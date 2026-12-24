import { OPTIONAL_ACTION_KEYS, STATE_COLOR_PREFIX, domainOf } from './const';
import { VALUE_SERVICES, defaultRange, defaultSliderAttribute, supportsAttribute, num, sliderAttribute, stateContentHasTimestamp } from './model';
import { HassEntity, SliderConfig, TileSliderCardConfig, TileSliderCardEditorData } from './types';

// Values shown in percent in the editor and on the card, stored in the entity's own unit.
export const PERCENT_SCALE: Record<string, number> = { brightness: 100 / 255, volume_level: 100 };

export function toDisplay(attribute: string | undefined, value: number | undefined) {
  const scale = attribute ? PERCENT_SCALE[attribute] : undefined;
  if (value === undefined || !scale) return value;
  return Math.round(value * scale * 100) / 100;
}

export function fromDisplay(attribute: string | undefined, value: number | undefined) {
  const scale = attribute ? PERCENT_SCALE[attribute] : undefined;
  if (value === undefined || !scale) return value;
  return Number((value / scale).toFixed(4));
}

export function canWrite(entity: HassEntity | undefined, attribute: string | undefined, service?: string) {
  if (!entity || !attribute || domainOf(entity.entity_id) === 'sensor') return false;
  return !!service || (supportsAttribute(entity, attribute) && !!VALUE_SERVICES[attribute]?.(domainOf(entity.entity_id), 0));
}

export type SliderEditorData = {
  mode?: 'slide' | 'show' | 'hidden';
  value?: string;
  min?: number | string;
  max?: number | string;
  step?: number;
  sensitivity?: number;
  hide_when_off?: boolean;
  show_handle?: boolean;
  vertical?: boolean;
  service?: string;
  service_data?: Record<string, any>;
  entity?: string;
};

/** Form data shown by the editor for a card configuration. */
/** A limit given as an attribute name (YAML), e.g. max: temperature. */
export const isAttributeLimit = (limit: unknown): limit is string => typeof limit === 'string' && limit !== '' && isNaN(Number(limit));

export function editorData(
  config: TileSliderCardConfig,
  entity: HassEntity | undefined,
  valueEntity: HassEntity | undefined = entity
): TileSliderCardEditorData {
  const cfg = config.slider || {};
  const value = valueEntity ? sliderAttribute({ ...config, slider: { ...cfg, enabled: true } }, valueEntity) : undefined;
  const slider: SliderEditorData = {
    mode: cfg.enabled === false ? 'hidden' : cfg.controllable === false || !canWrite(valueEntity, value, cfg.service) ? 'show' : 'slide',
    value,
    min: isAttributeLimit(cfg.min) ? cfg.min : toDisplay(value, num(cfg.min)),
    max: isAttributeLimit(cfg.max) ? cfg.max : toDisplay(value, num(cfg.max)),
    step: toDisplay(value, num(cfg.step)),
    sensitivity: num(cfg.sensitivity),
    hide_when_off: config.hide_slider_when_off === true,
    show_handle: cfg.show_handle === true,
    vertical: cfg.vertical === true,
    service: cfg.service,
    service_data: cfg.service_data,
    entity: cfg.entity,
  };
  const stateColors = Object.fromEntries(
    Object.entries(config.state_colors || {}).map(([state, color]) => [`${STATE_COLOR_PREFIX}${state}`, color])
  );
  const data: TileSliderCardEditorData = { ...config, ...stateColors, slider: slider as any, content_layout: config.vertical ? 'vertical' : 'horizontal' };
  if (config.state?.show === false && data.hide_state === undefined) data.hide_state = true;
  if (!data.icon_tap_action && config.icon_action) data.icon_tap_action = config.icon_action;
  return data;
}


/** Card configuration saved from the form data, as clean as the built-in tile card YAML. */
export function configFromEditorData(
  data: TileSliderCardEditorData,
  entity: HassEntity | undefined,
  valueEntity: HassEntity | undefined = entity
): TileSliderCardConfig {
  const { content_layout: layout, ...config } = { ...data } as TileSliderCardEditorData;

  if (layout === 'vertical') config.vertical = true;
  else delete config.vertical;

  // One color per state, from the form fields; kept only with a color entity.
  const stateColors: Record<string, string> = { ...(config.state_colors || {}) };
  for (const key of Object.keys(config)) {
    if (!key.startsWith(STATE_COLOR_PREFIX)) continue;
    const state = key.slice(STATE_COLOR_PREFIX.length);
    const color = (config as any)[key];
    if (color) stateColors[state] = color;
    else delete stateColors[state];
    delete (config as any)[key];
  }
  if (config.color_entity && Object.keys(stateColors).length) config.state_colors = stateColors;
  else delete config.state_colors;
  if (!config.color_entity) delete config.color_entity;
  if (!config.badge_entity || config.hide_badge) delete config.badge_entity;
  if (!config.countdown_duration) delete config.countdown_duration;

  // Same clean YAML as the built-in tile card: no legacy keys and no empty or default values.
  delete config.state;
  delete config.icon_action;
  // Kept only with features and when inline (bottom is the default, as in the built-in tile card).
  if (!config.features?.length || config.features_position !== 'inline' || config.vertical) delete config.features_position;
  if (config.hide_state || !config.state_content || (Array.isArray(config.state_content) && !config.state_content.length)) {
    delete config.state_content;
  }
  if (config.hide_state) delete config.hide_state_when_off;
  if (!stateContentHasTimestamp(entity, config.state_content)) delete config.time_format;
  for (const key of ['show_entity_picture', 'hide_state', 'hide_state_when_off', 'hide_slider_when_off', 'icon_off', 'hide_badge', 'cover_drawing'] as const) {
    if (!config[key]) delete config[key];
  }
  if (domainOf(valueEntity?.entity_id) !== 'cover' && valueEntity) delete config.cover_drawing;
  for (const key of OPTIONAL_ACTION_KEYS) {
    if (!config[key]?.action) delete config[key];
  }

  const ui = (config.slider || {}) as SliderEditorData;
  const slider: SliderConfig = {};
  const value = ui.value;
  const fallback = defaultSliderAttribute(valueEntity);
  const writable = canWrite(valueEntity, value, ui.service);
  if (ui.entity && ui.entity !== config.entity) slider.entity = ui.entity;
  if (ui.mode === 'hidden') slider.enabled = false;
  else if (ui.mode === 'show' && writable) slider.controllable = false;
  if (value && value !== fallback) {
    if (value === 'state') slider.value_source = 'state';
    else slider.attribute = value;
  }
  for (const key of ['min', 'max', 'step'] as const) {
    const limit = ui[key];
    if (key !== 'step' && isAttributeLimit(limit)) {
      slider[key] = limit;
      continue;
    }
    const n = fromDisplay(value, num(limit));
    if (n !== undefined) slider[key] = n;
  }
  const sensitivity = num(ui.sensitivity);
  if (ui.mode === 'slide' && sensitivity !== undefined && sensitivity > 0 && sensitivity !== 1) slider.sensitivity = sensitivity;
  if (ui.vertical && ui.mode === 'slide') slider.vertical = true;
  if (ui.show_handle) slider.show_handle = true;
  if (ui.service && ui.mode === 'slide') {
    slider.service = ui.service;
    if (ui.service_data && Object.keys(ui.service_data).length) slider.service_data = ui.service_data;
  }
  if (ui.hide_when_off) config.hide_slider_when_off = true;
  else delete config.hide_slider_when_off;
  if (Object.keys(slider).length) config.slider = slider;
  else delete config.slider;
  return config;
}


/** What the editor shows for minimum, maximum and step: defaults, unit and the limits of the device. */
export type EditorRange = {
  min: number;
  max: number;
  step: number;
  unit?: string;
  lower?: number;
  upper?: number;
};

const PERCENT_ATTRIBUTES = new Set(['brightness', 'volume_level', 'current_position', 'current_tilt_position', 'percentage', 'humidity']);
const TEMPERATURE_ATTRIBUTES = new Set(['temperature', 'target_temp_low', 'target_temp_high', 'current_temperature']);

export function editorRange(
  entity: HassEntity | undefined,
  attribute: string | undefined,
  temperatureUnit?: string
): EditorRange {
  const range = defaultRange(entity, attribute);
  const out: EditorRange = {
    min: toDisplay(attribute, range.min)!,
    max: toDisplay(attribute, range.max)!,
    step: toDisplay(attribute, range.step)!,
  };
  if (!entity || !attribute) return out;
  const attrs = entity.attributes || {};
  const domain = domainOf(entity.entity_id);
  if (PERCENT_ATTRIBUTES.has(attribute)) {
    out.unit = '%';
    out.lower = 0;
    out.upper = 100;
  } else if (TEMPERATURE_ATTRIBUTES.has(attribute)) {
    out.unit = attrs.unit_of_measurement || temperatureUnit;
    // Limits of the device for its target; a reading (current temperature) can go beyond them.
    if (attribute !== 'current_temperature') {
      out.lower = num(attrs.min_temp);
      out.upper = num(attrs.max_temp);
    }
  } else if (attribute === 'color_temp_kelvin') {
    out.unit = 'K';
    out.lower = num(attrs.min_color_temp_kelvin);
    out.upper = num(attrs.max_color_temp_kelvin);
  } else if (attribute === 'state') {
    out.unit = attrs.unit_of_measurement;
    if (domain === 'number' || domain === 'input_number') {
      out.lower = num(attrs.min);
      out.upper = num(attrs.max);
    }
  }
  return out;
}
