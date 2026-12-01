import { PERCENT_SCALE, SliderEditorData, configFromEditorData, editorData, toDisplay } from './editor-config';
import { ICON_FEATURES, editorSchema } from './editor-schema';
import { EDITOR, blankBeforePercent, languageOf, ownString, t } from './i18n';
import { defaultRange, stateContentHasTimestamp } from './model';
import { HassEntity, HomeAssistant, TileSliderCardConfig, TileSliderCardEditorData } from './types';

export class TileSliderCardEditor extends HTMLElement {
  private _hass?: HomeAssistant;
  private _config?: TileSliderCardConfig;
  private _form?: any;
  private _schemaKey?: string;
  private _range = { min: 0, max: 100, step: 1 };
  private _unit = '';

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
      Object.keys((this._hass as any)?.services || {}).length,
      stateContentHasTimestamp(entity, data.state_content),
    ]);
    const attribute = (data.slider as SliderEditorData)?.value;
    const range = defaultRange(valueEntity, attribute);
    this._range = { min: toDisplay(attribute, range.min)!, max: toDisplay(attribute, range.max)!, step: toDisplay(attribute, range.step)! };
    this._unit = attribute && PERCENT_SCALE[attribute] ? `${blankBeforePercent(languageOf(this._hass))}%` : '';
    this._form.hass = this._hass;
    if (schemaKey !== this._schemaKey) {
      this._schemaKey = schemaKey;
      this._form.schema = editorSchema(this._hass, entity, data, valueEntity);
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
    `;
    const panel = document.createElement('ha-expansion-panel') as any;
    panel.outlined = true;
    panel.innerHTML = `
      <ha-svg-icon slot="leading-icon"></ha-svg-icon>
      <h3 slot="header"></h3>
      <div class="content"><hui-card-features-editor></hui-card-features-editor></div>
    `;
    (panel.querySelector('ha-svg-icon') as any).path = ICON_FEATURES;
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

  private computeLabel(schema: { name?: string; label_key?: string }) {
    if (schema.label_key) return t(this._hass, schema.label_key);
    const name = schema.name || '';
    const label = t(this._hass, name);
    // Show the value used when the field is empty, read from the entity.
    if (name === 'min' || name === 'max' || name === 'step') return `${label} (${this._range[name]}${this._unit})`;
    return label;
  }

  private computeHelper(schema: { name?: string; label_key?: string }) {
    if (schema.label_key) return ownString(this._hass, `${schema.label_key}_helper`);
    switch (schema.name) {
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
