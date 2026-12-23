import { SliderEditorData, configFromEditorData, editorData, editorRange } from './editor-config';
import { ICON_FEATURES, editorSchema } from './editor-schema';
import { EDITOR, languageOf, ownString, t } from './i18n';
import { stateContentHasTimestamp } from './model';
import { HassEntity, HomeAssistant, TileSliderCardConfig, TileSliderCardEditorData } from './types';

export class TileSliderCardEditor extends HTMLElement {
  private _hass?: HomeAssistant;
  private _config?: TileSliderCardConfig;
  private _form?: any;
  private _schemaKey?: string;

  set hass(hass: HomeAssistant) {
    this._hass = hass;
    this.update();
  }

  setConfig(config: TileSliderCardConfig) {
    this._config = { ...config };
    this.update();
  }

  private entityFor(entityId?: string): HassEntity | undefined {
    return entityId && this._hass ? this._hass.states[entityId] : undefined;
  }

  private update() {
    if (!this._config || !this._hass) return;
    if (!this._form) {
      this._form = document.createElement('ha-form');
      // ha-form fails if it renders before it has a schema.
      this._form.schema = [];
      this._form.computeLabel = (schema: any) => this.computeLabel(schema);
      this._form.computeHelper = (schema: any) => this.computeHelper(schema);
      this._form.addEventListener('value-changed', (ev: CustomEvent) => this.valueChanged(ev));
      this.appendChild(this._form);
      this.buildFeaturesPanel();
    }
    this.updateFeaturesPanel();
    const entity = this.entityFor(this._config.entity);
    const valueEntity = this.entityFor(this._config.slider?.entity) || entity;
    const data = editorData(this._config, entity, valueEntity);
    const schemaKey = JSON.stringify([
      languageOf(this._hass),
      data.entity,
      entity ? Object.keys(entity.attributes).sort() : null,
      valueEntity ? Object.keys(valueEntity.attributes).sort() : null,
      this._config.slider?.entity,
      data.hide_state,
      data.content_layout,
      (data.slider as SliderEditorData)?.mode,
      (data.slider as SliderEditorData)?.value,
      !!data.slider?.service,
      !!data.cover_drawing,
      Object.keys((this._hass as any)?.services || {}).length,
      stateContentHasTimestamp(entity, data.state_content),
    ]);
    const ui = data.slider as SliderEditorData;
    const range = editorRange(valueEntity, ui?.value, (this._hass as any)?.config?.unit_system?.temperature);
    this._form.hass = this._hass;
    if (schemaKey !== this._schemaKey) {
      this._schemaKey = schemaKey;
      this._form.schema = editorSchema(this._hass, entity, data, valueEntity, range);
    }
    this._form.data = data;
  }

  private _featuresPanel?: HTMLElement;

  /** The same "Features" panel as the built-in tile card editor. */
  private buildFeaturesPanel() {
    const style = document.createElement('style');
    style.textContent = `
      ha-form { display: block; margin-bottom: 24px; }
      ha-expansion-panel h3 { margin: 0; font-size: inherit; font-weight: inherit; }
      ha-expansion-panel .content { padding: 12px 0; }
      ha-form.features-form { margin-top: 24px; margin-bottom: 0; }
    `;
    const panel = document.createElement('ha-expansion-panel') as any;
    panel.outlined = true;
    panel.innerHTML = `
      <ha-svg-icon slot="leading-icon"></ha-svg-icon>
      <h3 slot="header"></h3>
      <div class="content"><hui-card-features-editor></hui-card-features-editor><ha-form class="features-form"></ha-form></div>
    `;
    (panel.querySelector('ha-svg-icon') as any).path = ICON_FEATURES;
    (panel.querySelector('ha-form.features-form') as any).schema = [];
    const editor = panel.querySelector('hui-card-features-editor') as HTMLElement;
    editor.addEventListener('features-changed', (ev: Event) => {
      ev.stopPropagation();
      this.saveFeatures((ev as CustomEvent).detail.features);
    });
    editor.addEventListener('edit-detail-element', (ev: Event) => {
      ev.stopPropagation();
      const index = (ev as CustomEvent).detail.subElementConfig.index;
      this.dispatchEvent(
        new CustomEvent('edit-sub-element', {
          bubbles: true,
          composed: true,
          detail: {
            config: this._config?.features?.[index],
            saveConfig: (feature: Record<string, any>) => {
              const features = [...(this._config?.features || [])];
              features[index] = feature;
              this.saveFeatures(features);
            },
            context: { entity_id: this._config?.entity },
            type: 'feature',
          },
        })
      );
    });
    this.append(style, panel);
    this._featuresPanel = panel;
  }

  private updateFeaturesPanel() {
    const panel = this._featuresPanel;
    if (!panel || !this._config) return;
    (panel.querySelector('h3') as HTMLElement).textContent = this._hass?.localize?.(`${EDITOR}.generic.features`) || 'Features';
    const editor = panel.querySelector('hui-card-features-editor') as any;
    editor.hass = this._hass;
    editor.context = { entity_id: this._config.entity };
    editor.features = this._config.features || [];

    // Features position, as in the built-in tile card editor: only with features; inline is not possible vertically.
    const form = panel.querySelector('ha-form.features-form') as any;
    const hasFeatures = !!this._config.features?.length;
    form.hidden = !hasFeatures;
    if (!hasFeatures) return;
    const vertical = this._config.vertical === true;
    const localize = (key: string) => this._hass?.localize?.(`${EDITOR}.tile.${key}`) || '';
    if (!form._wired) {
      form._wired = true;
      form.addEventListener('value-changed', (ev: CustomEvent) => {
        ev.stopPropagation();
        const config: TileSliderCardConfig = { ...this._config! };
        if (ev.detail.value.features_position === 'inline') config.features_position = 'inline';
        else delete config.features_position;
        this._config = config;
        this.update();
        this.dispatchEvent(new CustomEvent('config-changed', { bubbles: true, composed: true, detail: { config } }));
      });
      form.computeLabel = () => localize('features_position');
      form.computeHelper = () => (this._config?.vertical ? localize('features_position_helper_vertical') : undefined);
    }
    form.hass = this._hass;
    form.schema = [
      {
        name: 'features_position',
        required: true,
        selector: {
          select: {
            mode: 'box',
            options: ['bottom', 'inline'].map((value) => ({
              label: localize(`features_position_options.${value}`),
              description: localize(`features_position_options.${value}_description`),
              value,
              image: {
                src: `/static/images/form/tile_features_position_${value}.svg`,
                src_dark: `/static/images/form/tile_features_position_${value}_dark.svg`,
                flip_rtl: true,
              },
              disabled: vertical && value === 'inline',
            })),
          },
        },
      },
    ];
    form.data = { features_position: !vertical && this._config.features_position === 'inline' ? 'inline' : 'bottom' };
  }

  private saveFeatures(features: Record<string, any>[]) {
    const config: TileSliderCardConfig = { ...this._config!, features };
    if (!features.length) delete config.features;
    this._config = config;
    this.update();
    this.dispatchEvent(new CustomEvent('config-changed', { bubbles: true, composed: true, detail: { config } }));
  }

  private valueChanged(ev: CustomEvent) {
    ev.stopPropagation();
    const value = ev.detail.value as TileSliderCardEditorData;
    // Switching to another entity starts again from its default slider.
    if (value.entity !== this._config?.entity && value.slider) {
      value.slider = {} as any;
    }
    // Another value entity: its own default value and range.
    const ui = value.slider as SliderEditorData | undefined;
    if (ui && (ui.entity || undefined) !== (this._config?.slider?.entity || undefined)) {
      delete ui.value;
      delete ui.min;
      delete ui.max;
      delete ui.step;
    }
    const entity = this.entityFor(value.entity);
    const config = configFromEditorData(value, entity, this.entityFor(ui?.entity) || entity);
    this._config = config;
    this.update();
    this.dispatchEvent(new CustomEvent('config-changed', { bubbles: true, composed: true, detail: { config } }));
  }

  private computeLabel(schema: { name?: string; label_key?: string; label_text?: string }) {
    if (schema.label_text) return schema.label_text;
    if (schema.label_key) return t(this._hass, schema.label_key);
    const name = schema.name || '';
    return t(this._hass, name);
  }

  private computeHelper(schema: { name?: string; label_key?: string }) {
    if (schema.label_key) return ownString(this._hass, `${schema.label_key}_helper`);
    switch (schema.name) {
      case 'max': {
        // Checked here, without rebuilding the form, so typing is never interrupted.
        const ui = this._config?.slider;
        const min = ui?.min;
        const max = ui?.max;
        return typeof min === 'number' && typeof max === 'number' && max <= min ? ownString(this._hass, 'max_below_min') : undefined;
      }
      case 'color':
        return t(this._hass, 'color_helper');
      case 'service':
      case 'service_data':
        return ownString(this._hass, `${schema.name}_helper`);
      default:
        return undefined;
    }
  }
}
