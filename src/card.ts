import { actionEventConfig, hasAction, hasIconAction, surfaceActions } from './actions';
import { TileBadge, tileBadge } from './badges';
import { countdownLeft, countdownRatio, countdownSeconds, formatCountdown } from './countdown';
import { slidingColor, stateActive, stateMappedColor, tileColor } from './colors';
import { CoverKind, coverDrawing, coverKind, coverOpening, coverValue, tiltOpenness } from './covers';
import { DOUBLE_TAP_DELAY, DRAG_THRESHOLD, HOLD_DELAY, SCROLL_GUARD, TOUCH_DIRECTION_RATIO, TOUCH_DRAG_THRESHOLD, TOUCH_VERTICAL_ARM_DELAY, TOUCH_VERTICAL_HOLD_DELAY, KEYBOARD_COMMIT_DELAY, PENDING_TIMEOUT, COVER_MOVE, domainOf } from './const';
import { loadTileElements, setAttr, setProp, setStyle, sharedStyles } from './dom';
import { languageOf, t } from './i18n';
import {
  entityPictureUrl,
  featureLayout,
  featureRows,
  formatSliderValue,
  moveThumb,
  readSliderInfo,
  serviceCall,
  showState,
  sliderControllable,
  stateContent,
  sliderSensitivity,
} from './model';
import { ActionSurface, HassAction, HassEntity, HomeAssistant, SliderInfo, TileSliderCardConfig } from './types';

// Time of the last scroll anywhere on the page (HA scrolls inside its own containers, hence capture).
let lastScroll = -Infinity;
if (typeof document !== 'undefined') document.addEventListener('scroll', () => (lastScroll = performance.now()), { capture: true, passive: true });

type Gesture = {
  pointerId: number;
  surface: ActionSurface;
  startX: number;
  startY: number;
  startValues?: number[];
  size: number;
  vertical: boolean;
  /** The value grows to the left or downwards (curtains, gates, awnings). */
  inverted: boolean;
  rtl: boolean;
  thumb: number;
  dragging: boolean;
  held: boolean;
  touch: boolean;
  holdTimer?: number;
  /** Vertical slider on touch: waiting for the finger to rest before it can slide. */
  needsArm: boolean;
  armed: boolean;
  armTimer?: number;
};

export class TileSliderCard extends HTMLElement {
  private _hass?: HomeAssistant;
  private _config?: TileSliderCardConfig;
  private _root: ShadowRoot;
  private _structure?: string;
  private _lastEntity?: HassEntity;
  private _lastLanguage?: string;
  private _renderQueued = false;

  private _els?: Record<string, any>;
  private _text = '';
  private _textKey?: string;
  private _gesture?: Gesture;
  private _drag?: number[];
  private _pending?: { values: number[]; until: number };
  private _pendingTimer?: number;
  private _tapTimer?: number;
  private _countdownTimer?: number;
  private _tapSurface?: ActionSurface;
  private _keyTimer?: number;

  constructor() {
    super();
    this._root = this.attachShadow({ mode: 'open' });
  }

  static getStubConfig(hass?: HomeAssistant) {
    const ids = Object.keys(hass?.states || {});
    const entity = ['light.', 'cover.', 'fan.', 'climate.', 'media_player.', 'input_number.', 'number.']
      .map((prefix) => ids.find((id) => id.startsWith(prefix)))
      .find(Boolean);
    return { type: 'custom:tile-slider-card', ...(entity ? { entity } : {}) };
  }

  static async getConfigElement() {
    await loadTileElements();
    // Loads the built-in tile editor, which brings the features editor with it.
    await (customElements.get('hui-tile-card') as any)?.getConfigElement?.();
    return document.createElement('tile-slider-card-editor');
  }

  setConfig(config: TileSliderCardConfig) {
    if (!config) throw new Error('Invalid configuration');
    // Same error as the built-in tile card: Home Assistant shows it as a configuration error.
    if (!config.entity) throw new Error('Specify an entity');
    this._config = { ...config };
    this._structure = undefined;
    this._pending = undefined;
    this.requestRender();
  }

  private _layout?: string;

  get layout() {
    return this._layout;
  }

  set layout(layout: string | undefined) {
    this._layout = layout;
    this.requestRender();
  }

  set hass(hass: HomeAssistant) {
    const previous = this._hass;
    this._hass = hass;
    const entity = this._config?.entity ? hass.states[this._config.entity] : undefined;
    if (
      !previous ||
      entity !== this._lastEntity ||
      (!!this._config?.slider?.entity && hass.states[this._config.slider.entity] !== previous?.states[this._config.slider.entity]) ||
      (!!this._config?.color_entity && hass.states[this._config.color_entity] !== previous?.states[this._config.color_entity]) ||
      (typeof this._config?.countdown_duration === 'string' && hass.states[this._config.countdown_duration] !== previous?.states[this._config.countdown_duration]) ||
      (!!this._config?.badge_entity && hass.states[this._config.badge_entity] !== previous?.states[this._config.badge_entity]) ||
      languageOf(hass) !== this._lastLanguage ||
      previous.entities !== hass.entities ||
      previous.devices !== hass.devices ||
      previous.areas !== hass.areas ||
      previous.localize !== hass.localize ||
      previous.themes?.darkMode !== hass.themes?.darkMode
    ) {
      this.requestRender();
    }
  }

  connectedCallback() {
    loadTileElements().then(() => {
      this._structure = undefined;
      this.requestRender();
    });
  }

  disconnectedCallback() {
    this.endGesture();
    window.clearTimeout(this._tapTimer);
    window.clearTimeout(this._keyTimer);
    window.clearTimeout(this._pendingTimer);
    window.clearInterval(this._countdownTimer);
    this._countdownTimer = undefined;
    this._coverResize?.disconnect();
    this._coverResize = undefined;
    window.cancelAnimationFrame(this._coverFrame!);
    this._coverFrame = undefined;
  }

  getCardSize() {
    return (this._config?.vertical ? 2 : 1) + featureRows(this._config);
  }

  getGridOptions() {
    const vertical = this._config?.vertical === true;
    // Same as the built-in tile card.
    const rows = (vertical ? 2 : 1) + featureRows(this._config);
    // Same as the built-in tile card: an inline feature needs the full width.
    const minColumns = vertical ? 3 : featureLayout(this._config).inline.length ? 12 : 6;
    return { columns: 6, rows, min_columns: minColumns, min_rows: rows };
  }

  private requestRender() {
    if (this._renderQueued) return;
    this._renderQueued = true;
    requestAnimationFrame(() => {
      this._renderQueued = false;
      this.render();
    });
  }

  /* ---------------------------- rendering ---------------------------- */

  /** Entity the slider reads and changes: slider.entity if set, else the card's entity. */
  private get valueEntity(): HassEntity | undefined {
    const id = this._config?.slider?.entity || this._config?.entity;
    return id && this._hass ? this._hass.states[id] : undefined;
  }

  private get entity(): HassEntity | undefined {
    return this._config?.entity && this._hass ? this._hass.states[this._config.entity] : undefined;
  }

  private render() {
    if (!this._config || !this._hass) return;
    const entity = this.entity;
    this._lastEntity = entity;
    this._lastLanguage = languageOf(this._hass);

    if (!this._config.entity || !entity) {
      this.renderWarning();
      return;
    }

    const valueEntity = this.valueEntity;
    const slider = valueEntity ? readSliderInfo(this._config, valueEntity) : null;
    const picture = this._config.show_entity_picture ? entityPictureUrl(this._hass, entity) : undefined;
    const layout = featureLayout(this._config);
    const structure = JSON.stringify([entity.entity_id, !!picture, layout.inline.length, layout.below.length, this.cover]);
    if (structure !== this._structure) this.build(structure, !!picture, layout.inline.length > 0, layout.below.length > 0, this.cover);
    this.update(entity, slider, picture);
  }

  private renderWarning() {
    this._structure = undefined;
    this._els = undefined;
    const hass = this._hass;
    const text =
      hass?.localize?.('ui.panel.lovelace.warning.entity_not_found', { entity: this._config?.entity || '[empty]' }) ||
      `Entity not available: ${this._config?.entity}`;
    // Same warning element as the built-in tile card.
    this._root.innerHTML = '<hui-warning></hui-warning>';
    this._root.querySelector('hui-warning')!.textContent = text;
  }

  private build(structure: string, hasPicture: boolean, hasInline: boolean, hasBelow: boolean, cover: CoverKind | undefined) {
    this._structure = structure;
    this._root.innerHTML = `
      ${sharedStyles(this._root)}
      <ha-card>
        <div class="main">
          ${cover ? `<div class="cover ${coverOpening(cover) === 'left' ? 'sideways' : ''}"><svg aria-hidden="true"></svg></div>` : ''}
          <div class="fill"></div>
          <div class="handle"></div>
          <div class="background" tabindex="0" aria-labelledby="name"><ha-ripple></ha-ripple></div>
          <div class="container">
            <ha-tile-icon>${hasPicture ? '' : '<ha-state-icon slot="icon"></ha-state-icon>'}</ha-tile-icon>
            <ha-tile-info>
              <span slot="primary" class="primary" id="name"></span>
              <span slot="secondary" class="secondary"><state-display></state-display><span class="countdown" hidden></span><span class="slider-value" hidden></span></span>
            </ha-tile-info>
          </div>
          ${hasInline ? '<hui-card-features class="inline"></hui-card-features>' : ''}
        </div>
        ${hasBelow ? '<hui-card-features class="below"></hui-card-features>' : ''}
      </ha-card>
    `;
    const q = (sel: string) => this._root.querySelector(sel) as any;
    this._els = {
      card: q('ha-card'),
      fill: q('.fill'),
      cover: q('.cover'),
      coverSvg: q('.cover svg'),
      background: q('.background'),
      icon: q('ha-tile-icon'),
      stateIcon: q('ha-state-icon'),
      primary: q('.primary'),
      secondary: q('.secondary'),
      stateDisplay: q('state-display'),
      label: q('.slider-value'),
      countdown: q('.countdown'),
      ripple: q('ha-ripple'),
      inlineFeatures: q('hui-card-features.inline'),
      features: q('hui-card-features.below'),
    };
    this._coverResize?.disconnect();
    this._coverResize = undefined;
    this._coverShown = undefined;
    this._coverTarget = undefined;
    if (cover) {
      this._coverResize = new ResizeObserver(() => this.paintCover());
      this._coverResize.observe(this._els.cover);
    }
    this._textKey = undefined;
    const background = this._els.background as HTMLElement;
    const icon = this._els.icon as HTMLElement;
    this.bindGestures(background, 'tile');
    this.bindGestures(icon, 'icon');
    background.addEventListener('keydown', (ev) => this.onKeyDown(ev));
    icon.addEventListener('keydown', (ev) => {
      if ((ev.key === 'Enter' || ev.key === ' ') && hasIconAction(this._config!)) {
        ev.preventDefault();
        ev.stopPropagation();
        if (!ev.repeat) this.fireAction('icon', 'tap');
      }
    });
  }

  private update(entity: HassEntity, slider: SliderInfo | null, picture: string | undefined) {
    // Only what changed is written, so the browser has nothing to recalculate on most updates.
    const hass = this._hass!;
    const config = this._config!;
    const el = this._els!;
    const name = this.entityName(entity);
    const controllable = !!this.valueEntity && sliderControllable(this._config, this.valueEntity, slider);
    const iconInteractive = hasIconAction(this._config!);
    const vertical = this.verticalSlider();

    const classes: Record<string, boolean> = {
      active: stateActive(entity),
      vertical: config.vertical === true,
      'fixed-info-height': this._layout === 'grid' && (config as any).grid_options?.rows !== 'auto',
      'has-slider': !!slider,
      controllable,
      // "When off" means any inactive state (off, closed, idle…), the same rule as the grey color.
      'no-slider-color': config.hide_slider_when_off === true && !stateActive(entity),
      'vertical-slider': vertical,
      'has-cover': !!this.cover,
      'show-handle': config.slider?.show_handle === true && !!slider,
      'has-features': !!featureLayout(config).below.length,
      'has-inline-feature': !!featureLayout(config).inline.length,
    };
    for (const [cls, on] of Object.entries(classes)) {
      if (el.card.classList.contains(cls) !== on) el.card.classList.toggle(cls, on);
    }
    // A color per state of another entity (state_colors) wins while the card's entity is on.
    const mapped = stateActive(entity) ? stateMappedColor(entity, config, hass.states) : undefined;
    setStyle(el.card, '--tile-color', mapped || tileColor(entity, config.color) || '');

    setProp(el.icon, 'interactive', iconInteractive);
    setAttr(el.icon, 'interactive', iconInteractive ? '' : null);
    setProp(el.icon, 'accessibleLabel', `${name}: ${t(hass, 'icon_action')}`);
    setProp(el.icon, 'imageUrl', picture);
    if (el.icon.classList.contains('image') !== !!picture) el.icon.classList.toggle('image', !!picture);
    setAttr(el.icon, 'data-domain', domainOf(entity.entity_id));
    setAttr(el.icon, 'data-state', entity.state);
    if (el.stateIcon) {
      setProp(el.stateIcon, 'hass', hass);
      setProp(el.stateIcon, 'stateObj', entity);
      setProp(el.stateIcon, 'icon', !stateActive(entity) && config.icon_off ? config.icon_off : config.icon);
    }
    this.updateBadge(el.icon, entity);

    if (el.primary.textContent !== name) el.primary.textContent = name;
    setProp(el.stateDisplay, 'hass', hass);
    setProp(el.stateDisplay, 'stateObj', entity);
    // Nothing configured: let state-display choose, like the built-in tile card (brightness, current temperature…).
    setProp(el.stateDisplay, 'content', stateContent(this._config!) === undefined && showState(this._config!, entity) ? undefined : this.visibleContent(entity));
    setProp(el.stateDisplay, 'timeFormat', config.time_format);
    setProp(el.stateDisplay, 'name', name);

    const layout = featureLayout(config);
    for (const [element, list, position, columns] of [
      [el.inlineFeatures, layout.inline, 'inline', 1],
      [el.features, layout.below, 'bottom', layout.columns],
    ] as const) {
      if (!element) continue;
      setProp(element, 'hass', hass);
      if (element.context?.entity_id !== entity.entity_id) element.context = { entity_id: entity.entity_id };
      if (JSON.stringify(element.features) !== JSON.stringify(list)) element.features = list;
      setProp(element, 'color', config.color);
      setProp(element, 'position', position);
      setProp(element, 'columns', columns);
    }

    // As in the built-in tile card: no ripple when tapping the card does nothing (here, unless it can slide).
    const tileActions = surfaceActions(config, 'tile');
    const interactive = controllable || hasAction(tileActions.tap) || hasAction(tileActions.hold) || hasAction(tileActions.double_tap);
    setProp(el.ripple, 'disabled', !interactive);
    setStyle(el.background, 'cursor', interactive ? '' : 'default');
    setAttr(el.background, 'role', controllable ? 'slider' : 'button');
    setAttr(el.background, 'aria-orientation', controllable ? (vertical ? 'vertical' : 'horizontal') : null);
    setAttr(el.background, 'aria-valuemin', controllable ? String(slider!.min) : null);
    setAttr(el.background, 'aria-valuemax', controllable ? String(slider!.max) : null);
    if (!controllable) {
      setAttr(el.background, 'aria-valuenow', null);
      setAttr(el.background, 'aria-valuetext', null);
    }

    if (this._drag === undefined) this.showValues(this.displayValues(slider), slider, entity);
  }

  private verticalSlider(): boolean {
    // A drawn cover slides the way it moves, whatever slider.vertical says.
    const cover = this.cover;
    return cover ? coverOpening(cover) !== 'left' : this._config?.slider?.vertical === true;
  }

  private invertedSlider(): boolean {
    const cover = this.cover;
    return !!cover && coverOpening(cover) !== 'up';
  }

  /* --------------------------- cover drawing ------------------------- */

  private _coverShown?: number;
  private _coverTarget?: number;
  private _coverFrame?: number;
  private _coverResize?: ResizeObserver;

  /** Drawing used instead of the plain fill (cover_drawing), by the type of cover. */
  private get cover(): CoverKind | undefined {
    return coverKind(this._config, this.valueEntity);
  }

  /** Follows the finger as it is; any other change moves the cover smoothly, like the plain fill. */
  private moveCover(value: number | undefined) {
    const el = this._els?.cover as HTMLElement | undefined;
    if (!el) return;
    const dark = this._hass?.themes?.darkMode === true;
    if (el.classList.contains('dark') !== dark) el.classList.toggle('dark', dark);
    const unavailable = this.valueEntity?.state === 'unavailable';
    if (el.classList.contains('unavailable') !== unavailable) el.classList.toggle('unavailable', unavailable);
    if (value === this._coverTarget && this._drag === undefined) return;
    this._coverTarget = value;
    window.cancelAnimationFrame(this._coverFrame!);
    const from = this._coverShown;
    const still = this._drag !== undefined || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (value === undefined || from === undefined || still) {
      this._coverShown = value;
      this.paintCover();
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / COVER_MOVE));
      this._coverShown = from + (value - from) * (t * t * (3 - 2 * t));
      this.paintCover();
      this._coverFrame = t < 1 ? window.requestAnimationFrame(step) : undefined;
    };
    this._coverFrame = window.requestAnimationFrame(step);
  }

  private paintCover() {
    const el = this._els?.cover as HTMLElement | undefined;
    const kind = this.cover;
    const entity = this.valueEntity;
    if (!el || !kind || !entity) return;
    // Tilt being changed, or the current one; a cover without tilt has its slats closed.
    const tilt = kind === 'slats' ? this._coverShown : (entity.attributes?.current_tilt_position as number | undefined);
    const openness = typeof tilt === 'number' ? tiltOpenness(entity, tilt) : 0;
    this._els!.coverSvg.innerHTML = coverDrawing(kind, el.clientWidth, el.clientHeight, this._coverShown, openness);
  }

  private updateBadge(icon: HTMLElement, entity: HassEntity) {
    const config = this._config!;
    let spec: TileBadge | undefined;
    let stateEntity: HassEntity | undefined;
    if (config.hide_badge) spec = undefined;
    // Unavailable always wins, as in the built-in tile card: the badge entity can't hide it.
    else if (config.badge_entity && entity.state !== 'unavailable') {
      // Like the climate badge: only while the card's entity is on, and only with a known state.
      stateEntity = this._hass?.states?.[config.badge_entity];
      const known = stateEntity && !['unknown', 'unavailable'].includes(stateEntity.state);
      spec = known && stateActive(entity) ? { color: 'var(--tile-color)', label: this._hass?.formatEntityState?.(stateEntity!) } : undefined;
    } else spec = tileBadge(entity, this._hass);
    let badge = icon.querySelector('ha-tile-badge') as HTMLElement | null;
    if (!spec) {
      badge?.remove();
      return;
    }
    const kind = stateEntity ? 'state' : spec.attribute ? `attr:${spec.attribute}` : `icon:${spec.icon}`;
    if (!badge || badge.dataset.kind !== kind) {
      badge?.remove();
      badge = document.createElement('ha-tile-badge');
      badge.dataset.kind = kind;
      badge.innerHTML = stateEntity ? '<ha-state-icon></ha-state-icon>' : spec.attribute ? '<ha-attribute-icon></ha-attribute-icon>' : '<ha-icon></ha-icon>';
      icon.appendChild(badge);
    }
    setStyle(badge, '--tile-badge-background-color', spec.color);
    if (spec.label) {
      setAttr(badge, 'role', 'img');
      setAttr(badge, 'aria-label', spec.label);
    } else {
      setAttr(badge, 'role', null);
      setAttr(badge, 'aria-label', null);
    }
    const inner = badge.firstElementChild as any;
    if (stateEntity) {
      setProp(inner, 'hass', this._hass);
      setProp(inner, 'stateObj', stateEntity);
    } else if (spec.attribute) {
      setProp(inner, 'hass', this._hass);
      setProp(inner, 'stateObj', entity);
      setProp(inner, 'attribute', spec.attribute);
    } else {
      setProp(inner, 'icon', spec.icon);
    }
  }

  /** Values the slider shows: the ones being dragged, the ones just sent, or the entity's. */
  private displayValues(slider: SliderInfo | null): number[] | undefined {
    if (!slider) return undefined;
    if (this._drag) return this._drag;
    if (this._pending) {
      const pending = this._pending.values;
      const reached =
        pending.length === slider.values.length &&
        pending.every((v, i) => Math.abs(slider.values[i] - v) <= slider.step / 2 + 1e-9);
      if (!reached && Date.now() < this._pending.until && pending.length === slider.values.length) return pending;
      this._pending = undefined;
    }
    return slider.values;
  }

  private showValues(values: number[] | undefined, slider: SliderInfo | null, entity: HassEntity, fill: number[] | undefined = values) {
    const el = this._els;
    if (!el) return;
    // While sliding, and after letting go until Home Assistant confirms the new value,
    // the state line shows that value: otherwise it would show the old one for a few seconds.
    const editing = this._drag !== undefined || (this._pending !== undefined && values === this._pending.values);
    // The value mark only shows while the value is being changed (pointer or keyboard).
    if (el.card.classList.contains('sliding') !== (this._drag !== undefined)) el.card.classList.toggle('sliding', this._drag !== undefined);
    // While changing (and until the device answers), the slider already has the "on" color.
    if (el.card.classList.contains('editing') !== editing) el.card.classList.toggle('editing', editing);
    setStyle(el.card, '--tile-slider-color', editing ? stateMappedColor(entity, this._config, this._hass?.states) || slidingColor(entity, this._config?.color) || '' : '');
    const ratio = (v: number) => (slider ? Math.min(1, Math.max(0, (v - slider.min) / (slider.max - slider.min))) : 0);
    // While dragging, the fill follows the finger smoothly; the text shows the value by steps.
    setStyle(el.card, '--tile-slider-start', String(fill && fill.length > 1 ? ratio(fill[0]) : 0));
    setStyle(el.card, '--tile-slider-end', String(fill?.length ? ratio(fill[fill.length - 1]) : 0));

    const cover = this.cover;
    if (cover) this.moveCover(fill?.length ? fill[fill.length - 1] : coverValue(this.valueEntity!, cover));

    // The text is only worked out when the value changes (number formatting is not free).
    const key = slider && values?.length ? `${slider.attribute}:${values.join(',')}:${languageOf(this._hass)}` : '';
    if (key !== this._textKey) {
      this._textKey = key;
      this._text = key ? values!.map((v) => formatSliderValue(this._hass, this._config, this.valueEntity!, slider!.attribute, v)).join(' – ') : '';
    }
    if (el.background.getAttribute('role') === 'slider' && values?.length) {
      setAttr(el.background, 'aria-valuenow', String(values[values.length - 1]));
      setAttr(el.background, 'aria-valuetext', this._text);
    }
    // Value from another entity (e.g. the power of a plug): shown while the card's entity is on.
    const otherValue = !editing && !!this._config?.slider?.entity && !!this._text && stateActive(entity);
    const showLabel = editing || otherValue;
    const label = showLabel ? this._text : '';
    if (el.label.textContent !== label) el.label.textContent = label;
    setProp(el.label, 'hidden', !showLabel);
    setProp(el.stateDisplay, 'hidden', showLabel);
    const countdown = showLabel ? '' : this.countdownText(entity);
    const content = this.visibleContent(entity).length > 0;
    const countdownText = countdown && content ? ` · ${countdown}` : countdown;
    if (el.countdown.textContent !== countdownText) el.countdown.textContent = countdownText;
    setProp(el.countdown, 'hidden', !countdown);
    setProp(el.secondary, 'hidden', !showLabel && !content && !countdown);
    // Without a slider of its own, the fill shows the time left and shrinks to the start (read only).
    const bar = !slider && !!countdown;
    if (el.card.classList.contains('countdown-bar') !== bar) el.card.classList.toggle('countdown-bar', bar);
    if (bar) {
      const seconds = countdownSeconds(this._config?.countdown_duration, this._hass?.states)!;
      setStyle(el.card, '--tile-slider-start', '0');
      setStyle(el.card, '--tile-slider-end', String(countdownRatio(entity, seconds)));
    }
  }

  /** Time left of countdown_duration, and a timer to refresh it every second while it runs. */
  private countdownText(entity: HassEntity): string {
    const left = countdownLeft(entity, countdownSeconds(this._config?.countdown_duration, this._hass?.states));
    if (left === undefined) {
      if (this._countdownTimer !== undefined) {
        window.clearInterval(this._countdownTimer);
        this._countdownTimer = undefined;
      }
      return '';
    }
    if (this._countdownTimer === undefined && this.isConnected) {
      this._countdownTimer = window.setInterval(() => this.requestRender(), 1000);
    }
    return formatCountdown(left);
  }

  /* ----------------------------- helpers ----------------------------- */

  private entityName(entity: HassEntity): string {
    const configured = this._config?.name;
    if (this._hass?.formatEntityName) return this._hass.formatEntityName(entity, configured);
    if (typeof configured === 'string') return configured;
    return entity.attributes.friendly_name || entity.entity_id;
  }

  /** Content of the state line. Hiding the state only removes the state itself, not the attributes chosen. */
  private visibleContent(entity: HassEntity): string[] {
    const content = stateContent(this._config!);
    const items = content === undefined ? ['state'] : Array.isArray(content) ? content : [content];
    const config = this._config!;
    // Same as the built-in tile card: "Hide state" hides the whole line; "Hide state when off" does it while inactive.
    const hidden = config.hide_state || config.state?.show === false || (config.hide_state_when_off === true && !stateActive(entity));
    const result = hidden ? [] : items;
    // Same array when nothing changed, so state-display does not render again.
    const key = result.join('\u0000');
    if (key !== this._contentKey) {
      this._contentKey = key;
      this._content = result;
    }
    return this._content!;
  }

  private _contentKey?: string;
  private _content?: string[];

  private fireAction(surface: ActionSurface, action: HassAction) {
    const config = this._config!;
    if (!hasAction(surfaceActions(config, surface)[action])) return;
    if (action === 'hold') navigator.vibrate?.(50);
    this.dispatchEvent(
      new CustomEvent('hass-action', { bubbles: true, composed: true, detail: { config: actionEventConfig(config, surface), action } })
    );
  }

  /* ----------------------------- gestures ---------------------------- */

  private bindGestures(element: HTMLElement, surface: ActionSurface) {
    element.addEventListener('pointerdown', (ev) => this.onPointerDown(ev, surface, element));
    element.addEventListener('pointermove', (ev) => this.onPointerMove(ev, element));
    element.addEventListener('pointerup', (ev) => this.onPointerUp(ev, element));
    element.addEventListener('pointercancel', (ev) => this.onPointerCancel(ev));
    // Once a vertical slider is armed, the page must not scroll (touch-action lets it pan vertically).
    element.addEventListener('touchmove', (ev) => { if (this._gesture?.armed && ev.cancelable) ev.preventDefault(); }, { passive: false });
    element.addEventListener('contextmenu', (ev) => {
      if (this._gesture || hasAction(surfaceActions(this._config!, surface).hold)) ev.preventDefault();
    });
  }

  private onPointerDown(ev: PointerEvent, surface: ActionSurface, element: HTMLElement) {
    if (ev.button !== 0 || this._gesture) return;
    // A touch while the page is scrolling (or just stopped) is only meant to stop it.
    if (ev.pointerType === 'touch' && performance.now() - lastScroll < SCROLL_GUARD) return;
    if (surface === 'icon') {
      if (!hasIconAction(this._config!)) return; // the tile below handles it
      ev.stopPropagation();
    }
    const entity = this.entity;
    const valueEntity = this.valueEntity;
    const slider = entity && valueEntity ? readSliderInfo(this._config, valueEntity) : null;
    // A drag that starts on the icon also moves the slider; a tap there still runs the icon action.
    const canSlide = !!valueEntity && sliderControllable(this._config, valueEntity, slider);
    const vertical = this.verticalSlider();
    const rect = (this._root.querySelector('.main') as HTMLElement | null)?.getBoundingClientRect() || this.getBoundingClientRect();
    const startValues = canSlide ? this.displayValues(slider) : undefined;
    let thumb = startValues ? startValues.length - 1 : 0;
    if (startValues && startValues.length > 1 && slider) {
      // Range: move the end closest to where the card was touched.
      const rtl = getComputedStyle(this).direction === 'rtl';
      const pos = vertical
        ? 1 - (ev.clientY - rect.top) / (rect.height || 1)
        : rtl
          ? 1 - (ev.clientX - rect.left) / (rect.width || 1)
          : (ev.clientX - rect.left) / (rect.width || 1);
      const ratios = startValues.map((v) => (v - slider.min) / (slider.max - slider.min));
      thumb = Math.abs(pos - ratios[0]) < Math.abs(pos - ratios[1]) ? 0 : 1;
    }
    const gesture: Gesture = {
      pointerId: ev.pointerId,
      surface,
      startX: ev.clientX,
      startY: ev.clientY,
      size: (vertical ? rect.height : rect.width) || 1,
      vertical,
      inverted: this.invertedSlider(),
      rtl: getComputedStyle(this).direction === 'rtl',
      thumb,
      touch: ev.pointerType === 'touch',
      needsArm: ev.pointerType === 'touch' && vertical && !!startValues,
      armed: false,
      dragging: false,
      held: false,
      startValues,
    };
    // Mouse and pen are captured straight away; touch waits to know whether the user is scrolling.
    if (ev.pointerType !== 'touch') element.setPointerCapture?.(ev.pointerId);
    if (gesture.needsArm) {
      gesture.armTimer = window.setTimeout(() => {
        if (this._gesture !== gesture) return;
        gesture.armed = true;
        this._root.querySelector('ha-card')?.classList.add('armed');
        navigator.vibrate?.(10);
      }, TOUCH_VERTICAL_ARM_DELAY);
    }
    if (hasAction(surfaceActions(this._config!, surface).hold)) {
      gesture.holdTimer = window.setTimeout(() => {
        if (this._gesture !== gesture || gesture.dragging) return;
        gesture.held = true;
        this.fireAction(surface, 'hold');
      }, gesture.needsArm ? TOUCH_VERTICAL_HOLD_DELAY : HOLD_DELAY);
    }
    this._gesture = gesture;
  }

  private onPointerMove(ev: PointerEvent, element: HTMLElement) {
    const gesture = this._gesture;
    if (!gesture || gesture.pointerId !== ev.pointerId || gesture.held) return;
    const rtl = gesture.rtl;
    const dx = ev.clientX - gesture.startX;
    const dy = ev.clientY - gesture.startY;
    const along = (gesture.vertical ? -dy : rtl ? -dx : dx) * (gesture.inverted ? -1 : 1);
    const across = gesture.vertical ? dx : dy;

    if (!gesture.dragging) {
      const strict = gesture.touch && !gesture.armed;
      const threshold = strict ? TOUCH_DRAG_THRESHOLD : DRAG_THRESHOLD;
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
      if (gesture.needsArm && !gesture.armed) {
        // Moved before resting: the page scrolls.
        this.endGesture();
        return;
      }
      const ratio = strict ? TOUCH_DIRECTION_RATIO : 1;
      if (!gesture.startValues || Math.abs(along) < Math.abs(across) * ratio) {
        // Scrolling, or nothing to slide: it is no longer a tap.
        element.releasePointerCapture?.(ev.pointerId);
        this.endGesture();
        return;
      }
      gesture.dragging = true;
      window.clearTimeout(gesture.holdTimer);
      element.setPointerCapture?.(ev.pointerId);
      this._root.querySelector('ha-card')?.classList.add('dragging');
    }

    ev.preventDefault();
    const entity = this.entity;
    const valueEntity = this.valueEntity;
    const slider = entity && valueEntity ? readSliderInfo(this._config, valueEntity) : null;
    if (!entity || !slider || !gesture.startValues) return;
    // Relative drag: the value moves with the finger, it never jumps to where the card was touched.
    // slider.sensitivity below 1 needs a longer drag for the same change (finer control).
    const delta = (along / gesture.size) * (slider.max - slider.min) * sliderSensitivity(this._config);
    const target = gesture.startValues[gesture.thumb] + delta;
    this._drag = moveThumb(gesture.startValues, gesture.thumb, target, slider);
    const smooth = moveThumb(gesture.startValues, gesture.thumb, target, { ...slider, step: (slider.max - slider.min) / 10000 });
    this.showValues(this._drag, slider, entity, smooth);
  }

  private onPointerUp(ev: PointerEvent, element: HTMLElement) {
    const gesture = this._gesture;
    if (!gesture || gesture.pointerId !== ev.pointerId) return;
    if (gesture.surface === 'icon') ev.stopPropagation();
    element.releasePointerCapture?.(ev.pointerId);

    const values = this._drag;
    this.endGesture();
    if (gesture.dragging) {
      if (values) this.commit(values);
    } else if (!gesture.held) {
      this.handleTap(gesture.surface);
    }
  }

  private onPointerCancel(ev: PointerEvent) {
    if (this._gesture?.pointerId !== ev.pointerId) return;
    this.endGesture();
    this.render();
  }

  private endGesture() {
    if (this._gesture) {
      window.clearTimeout(this._gesture.holdTimer);
      window.clearTimeout(this._gesture.armTimer);
    }
    this._gesture = undefined;
    this._drag = undefined;
    this._root.querySelector('ha-card')?.classList.remove('dragging', 'sliding', 'armed');
  }

  private handleTap(surface: ActionSurface) {
    if (!hasAction(surfaceActions(this._config!, surface).double_tap)) {
      this.fireAction(surface, 'tap');
      return;
    }
    if (this._tapTimer !== undefined && this._tapSurface === surface) {
      window.clearTimeout(this._tapTimer);
      this._tapTimer = undefined;
      this.fireAction(surface, 'double_tap');
      return;
    }
    window.clearTimeout(this._tapTimer);
    this._tapSurface = surface;
    this._tapTimer = window.setTimeout(() => {
      this._tapTimer = undefined;
      this.fireAction(surface, 'tap');
    }, DOUBLE_TAP_DELAY);
  }

  private onKeyDown(ev: KeyboardEvent) {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      if (!ev.repeat) this.fireAction('tile', 'tap');
      return;
    }
    const entity = this.entity;
    const valueEntity = this.valueEntity;
    const slider = entity && valueEntity ? readSliderInfo(this._config, valueEntity) : null;
    if (!entity || !valueEntity || !slider || !sliderControllable(this._config, valueEntity, slider)) return;

    const current = this._drag ?? this.displayValues(slider) ?? [slider.min];
    // In a range, the arrows move the high end, and with Shift the low end.
    const thumb = current.length > 1 && !ev.shiftKey ? 1 : 0;
    const value = current[thumb];
    const big = Math.max(slider.step, (slider.max - slider.min) / 10);
    const rtl = getComputedStyle(this).direction === 'rtl';
    const deltas: Record<string, number> = {
      ArrowUp: slider.step,
      ArrowDown: -slider.step,
      ArrowRight: rtl ? -slider.step : slider.step,
      ArrowLeft: rtl ? slider.step : -slider.step,
      PageUp: big,
      PageDown: -big,
    };
    let next: number | undefined;
    if (ev.key in deltas) next = value + deltas[ev.key];
    else if (ev.key === 'Home') next = slider.min;
    else if (ev.key === 'End') next = slider.max;
    if (next === undefined) return;

    ev.preventDefault();
    this._drag = moveThumb(current, thumb, next, slider);
    this.showValues(this._drag, slider, entity);
    // Sent after a short pause, so holding an arrow key makes a single call.
    window.clearTimeout(this._keyTimer);
    this._keyTimer = window.setTimeout(() => {
      const values = this._drag;
      this._drag = undefined;
      if (values) this.commit(values);
    }, KEYBOARD_COMMIT_DELAY);
  }

  private commit(values: number[]) {
    const entity = this.entity;
    const valueEntity = this.valueEntity;
    const slider = entity && valueEntity ? readSliderInfo(this._config, valueEntity) : null;
    if (!entity || !slider || !this._hass) return;
    if (values.length === slider.values.length && values.every((v, i) => v === slider.values[i])) {
      this._pending = undefined;
      this.showValues(values, slider, entity);
      return;
    }
    // Keep showing the new value until Home Assistant reports it, so the slider does not jump back.
    this._pending = { values, until: Date.now() + PENDING_TIMEOUT };
    window.clearTimeout(this._pendingTimer);
    this._pendingTimer = window.setTimeout(() => this.requestRender(), PENDING_TIMEOUT + 50);
    this.showValues(values, slider, entity);
    const call = serviceCall(this._config, valueEntity!, slider.attribute, values);
    if (!call) return;
    this._hass.callService(...call).catch((err) => {
      this._pending = undefined;
      this.requestRender();
      this.dispatchEvent(
        new CustomEvent('hass-notification', { bubbles: true, composed: true, detail: { message: err?.message || String(err) } })
      );
    });
  }
}
