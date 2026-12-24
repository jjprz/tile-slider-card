import { stateActive } from './colors';
import { TIMESTAMP_CONTENTS, TIMESTAMP_STATE_DOMAINS, UNAVAILABLE_STATES, domainOf } from './const';
import { blankBeforePercent, languageOf } from './i18n';
import { HassEntity, HomeAssistant, SliderInfo, TileSliderCardConfig } from './types';

export const num = (value: any, fallback?: number): number | undefined => {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean' || Array.isArray(value)) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

function isMeasurementSensor(entity: HassEntity): boolean {
  if (domainOf(entity.entity_id) !== 'sensor' || num(entity.state) === undefined) return false;
  const attrs = entity.attributes || {};
  return Boolean(attrs.unit_of_measurement || attrs.state_class === 'measurement');
}

export function defaultSliderAttribute(entity?: HassEntity): string | undefined {
  if (!entity) return undefined;
  switch (domainOf(entity.entity_id)) {
    case 'light':
      return 'brightness';
    case 'cover':
    case 'valve':
      return 'current_position';
    case 'climate':
    case 'water_heater':
      return 'temperature';
    case 'fan':
      return 'percentage';
    case 'humidifier':
      return 'humidity';
    case 'media_player':
      return 'volume_level';
    case 'input_number':
    case 'number':
      return 'state';
    case 'sensor':
      return isMeasurementSensor(entity) ? 'state' : undefined;
    default:
      return undefined;
  }
}

export function sliderAttribute(config: TileSliderCardConfig | undefined, entity: HassEntity): string | undefined {
  const cfg = config?.slider || {};
  if (cfg.enabled === false) return undefined;
  if (cfg.value_source === 'state') return 'state';
  const fallback = defaultSliderAttribute(entity);
  if (cfg.value_source === 'attribute') {
    if (cfg.attribute && cfg.attribute !== 'state') return cfg.attribute;
    return fallback === 'state' ? undefined : fallback;
  }
  return cfg.attribute || fallback;
}

function defaultSensorMax(value: number): number {
  const abs = Math.abs(value);
  if (abs <= 1) return 1;
  if (abs <= 100) return 100;
  const magnitude = 10 ** Math.floor(Math.log10(abs));
  return Math.ceil(abs / magnitude) * magnitude;
}

/** Natural range of a value, read from the entity whenever possible. */
export function defaultRange(entity: HassEntity | undefined, attribute: string | undefined, value?: number) {
  const attrs = entity?.attributes || {};
  const domain = domainOf(entity?.entity_id);
  if (!entity || !attribute) return { min: 0, max: 100, step: 1 };

  if (attribute === 'state') {
    if (domain === 'input_number' || domain === 'number') {
      return { min: num(attrs.min, 0)!, max: num(attrs.max, 100)!, step: num(attrs.step, 1)! };
    }
    return { min: 0, max: defaultSensorMax(value ?? num(entity.state, 0)!), step: 1 };
  }

  switch (attribute) {
    case 'brightness':
      return { min: 0, max: 255, step: 2.55 };
    case 'color_temp_kelvin':
      return { min: num(attrs.min_color_temp_kelvin, 2000)!, max: num(attrs.max_color_temp_kelvin, 6500)!, step: 50 };
    case 'percentage':
      return { min: 0, max: 100, step: num(attrs.percentage_step, 1)! };
    case 'volume_level':
      return { min: 0, max: 1, step: 0.01 };
    case 'humidity':
      return { min: num(attrs.min_humidity, 0)!, max: num(attrs.max_humidity, 100)!, step: 1 };
    case 'temperature':
    case 'target_temp_low':
    case 'target_temp_high':
    case 'current_temperature': {
      const fahrenheit = String(attrs.unit_of_measurement || '').includes('F');
      return {
        min: num(attrs.min_temp, fahrenheit ? 45 : 7)!,
        max: num(attrs.max_temp, fahrenheit ? 95 : 35)!,
        step: num(attrs.target_temp_step, fahrenheit ? 1 : 0.5)!,
      };
    }
    default:
      return { min: 0, max: 100, step: 1 };
  }
}

// Action called for each attribute the slider can change.
export type ServiceCall = [string, string, Record<string, any>];
export const VALUE_SERVICES: Record<string, (domain: string, value: number) => ServiceCall | undefined> = {
  brightness: (d, v) => (d === 'light' ? ['light', 'turn_on', { brightness: Math.round(v) }] : undefined),
  color_temp_kelvin: (d, v) => (d === 'light' ? ['light', 'turn_on', { color_temp_kelvin: Math.round(v) }] : undefined),
  current_position: (d, v) =>
    d === 'cover'
      ? ['cover', 'set_cover_position', { position: Math.round(v) }]
      : d === 'valve'
        ? ['valve', 'set_valve_position', { position: Math.round(v) }]
        : undefined,
  current_tilt_position: (d, v) => (d === 'cover' ? ['cover', 'set_cover_tilt_position', { tilt_position: Math.round(v) }] : undefined),
  temperature: (d, v) => (d === 'climate' || d === 'water_heater' ? [d, 'set_temperature', { temperature: v }] : undefined),
  humidity: (d, v) => (d === 'humidifier' || d === 'climate' ? [d, 'set_humidity', { humidity: Math.round(v) }] : undefined),
  percentage: (d, v) => (d === 'fan' ? ['fan', 'set_percentage', { percentage: Math.round(v) }] : undefined),
  volume_level: (d, v) => (d === 'media_player' ? ['media_player', 'volume_set', { volume_level: v }] : undefined),
  state: (d, v) => (d === 'input_number' || d === 'number' ? [d, 'set_value', { value: v }] : undefined),
};

// Attributes that disappear when the entity is off (brightness, percentage…): the slider shows them as empty.
// Attributes that disappear when the entity is off (brightness, speed…): the slider shows them as empty,
// so the entity can be turned on by sliding. Not the volume: a media player that is off can't take it.
const EMPTY_WHEN_OFF = new Set(['brightness', 'percentage', 'color_temp_kelvin']);

// Feature flags of Home Assistant core that allow setting each value.
const FEATURE_FLAGS: Record<string, Record<string, number>> = {
  fan: { percentage: 1 }, // FanEntityFeature.SET_SPEED
  cover: { current_position: 4, current_tilt_position: 128 }, // SET_POSITION, SET_TILT_POSITION
  valve: { current_position: 4 }, // ValveEntityFeature.SET_POSITION
  climate: { temperature: 1, humidity: 4 }, // TARGET_TEMPERATURE, TARGET_HUMIDITY
  water_heater: { temperature: 1 }, // WaterHeaterEntityFeature.TARGET_TEMPERATURE
  media_player: { volume_level: 4 }, // MediaPlayerEntityFeature.VOLUME_SET
};
const CLIMATE_TARGET_RANGE = 2;

const hasFeature = (entity: HassEntity, flag: number) => ((Number(entity.attributes?.supported_features) || 0) & flag) !== 0;

/** Whether the entity can take a new value for this attribute (e.g. a light that only turns on and off has no brightness). */
export function supportsAttribute(entity: HassEntity, attribute: string): boolean {
  const domain = domainOf(entity.entity_id);
  if (domain === 'light') {
    const modes = entity.attributes?.supported_color_modes;
    if (!Array.isArray(modes)) return num(entity.attributes?.[attribute]) !== undefined;
    if (attribute === 'brightness') return modes.some((mode: string) => mode !== 'onoff');
    if (attribute === 'color_temp_kelvin') return modes.includes('color_temp');
    return true;
  }
  const flag = FEATURE_FLAGS[domain]?.[attribute];
  return flag === undefined || hasFeature(entity, flag);
}

export function readSliderInfo(config: TileSliderCardConfig | undefined, entity: HassEntity): SliderInfo | null {
  const attribute = sliderAttribute(config, entity);
  if (!attribute) return null;

  const range = defaultRange(entity, attribute, num(attribute === 'state' ? entity.state : entity.attributes?.[attribute]));
  const cfg = config?.slider || {};
  // A limit can be an attribute of the entity, e.g. a water heater up to its target temperature.
  const bound = (limit: number | string | undefined, fallback: number) =>
    num(typeof limit === 'string' && isNaN(Number(limit)) ? entity.attributes?.[limit] : limit, fallback)!;
  const min = bound(cfg.min, range.min);
  const max = bound(cfg.max, range.max);
  const step = num(cfg.step, 0)! > 0 ? num(cfg.step)! : range.step > 0 ? range.step : 1;
  if (!(max > min)) return null;

  // Climate in heat/cool mode: no single target, but a low and a high one.
  if (attribute === 'temperature' && domainOf(entity.entity_id) === 'climate' && num(entity.attributes?.temperature) === undefined) {
    const low = num(entity.attributes?.target_temp_low);
    const high = num(entity.attributes?.target_temp_high);
    if (low !== undefined && high !== undefined) return { attribute, value: high, values: [low, high], min, max, step };
  }

  let value = attribute === 'state' ? num(entity.state) : num(entity.attributes?.[attribute]);
  if (value === undefined) {
    if (EMPTY_WHEN_OFF.has(attribute) && entity.state === 'off' && supportsAttribute(entity, attribute)) value = min;
    else return null;
  }
  return { attribute, value, values: [value], min, max, step };
}

export function stepPrecision(step: number) {
  const text = String(step);
  if (text.includes('e-')) return Number(text.split('e-')[1]);
  return text.includes('.') ? text.split('.')[1].length : 0;
}

export function snap(value: number, slider: Pick<SliderInfo, 'min' | 'max' | 'step'>) {
  const clamped = Math.min(slider.max, Math.max(slider.min, value));
  const snapped = slider.min + Math.round((clamped - slider.min) / slider.step) * slider.step;
  return Number(Math.min(slider.max, snapped).toFixed(stepPrecision(slider.step)));
}

export function templateData(data: any, value: number, entity: HassEntity): any {
  if (typeof data === 'string') {
    if (/^\s*\{\{\s*value\s*\}\}\s*$/.test(data)) return value;
    return data.replace(/\{\{\s*value\s*\}\}/g, String(value)).replace(/\{\{\s*entity_id\s*\}\}/g, entity.entity_id);
  }
  if (Array.isArray(data)) return data.map((item) => templateData(item, value, entity));
  if (data && typeof data === 'object') {
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, templateData(v, value, entity)]));
  }
  return data;
}

export function stateContentHasTimestamp(entity: HassEntity | undefined, content?: string | string[]): boolean {
  const items = content === undefined || content === null ? [] : Array.isArray(content) ? content : [content];
  if (items.some((item) => TIMESTAMP_CONTENTS.includes(item))) return true;
  if (!entity) return false;
  if (!items.length || items.includes('state')) {
    if (TIMESTAMP_STATE_DOMAINS.has(domainOf(entity.entity_id))) return true;
    if (domainOf(entity.entity_id) === 'sensor' && ['timestamp', 'uptime'].includes(entity.attributes?.device_class)) return true;
  }
  return false;
}

/** New values after moving one of them; the two ends of a range never cross. */
export function moveThumb(values: number[], thumb: number, value: number, slider: SliderInfo): number[] {
  const next = [...values];
  let min = slider.min;
  let max = slider.max;
  if (next.length > 1) {
    if (thumb === 0) max = next[1] - slider.step;
    else min = next[0] + slider.step;
  }
  next[thumb] = snap(Math.min(max, Math.max(min, value)), slider);
  return next;
}

export function sliderControllable(config: TileSliderCardConfig | undefined, entity: HassEntity, slider: SliderInfo | null): boolean {
  if (!slider || config?.slider?.controllable === false) return false;
  if (domainOf(entity.entity_id) === 'sensor' || UNAVAILABLE_STATES.includes(entity.state)) return false;
  if (config?.slider?.service) return true;
  if (slider.values.length > 1) return hasFeature(entity, CLIMATE_TARGET_RANGE);
  return supportsAttribute(entity, slider.attribute) && !!VALUE_SERVICES[slider.attribute]?.(domainOf(entity.entity_id), 0);
}

/** Action that sets the slider values: [domain, service, data]. */
export function serviceCall(
  config: TileSliderCardConfig | undefined,
  entity: HassEntity,
  attribute: string,
  values: number[]
): ServiceCall | undefined {
  const cfg = config?.slider || {};
  const value = values[values.length - 1];
  if (cfg.service) {
    const [domain, service] = cfg.service.split('.');
    const data = templateData(cfg.service_data || {}, value, entity);
    const hasTarget = ['entity_id', 'device_id', 'area_id', 'floor_id', 'label_id'].some((key) => key in data);
    return [domain, service, hasTarget ? data : { entity_id: entity.entity_id, ...data }];
  }
  if (values.length > 1) {
    return ['climate', 'set_temperature', { entity_id: entity.entity_id, target_temp_low: values[0], target_temp_high: values[1] }];
  }
  const call = VALUE_SERVICES[attribute]?.(domainOf(entity.entity_id), value);
  return call && [call[0], call[1], { entity_id: entity.entity_id, ...call[2] }];
}

/** state_content, or the display_attribute* and attributes options of older versions. */
export function stateContent(config: TileSliderCardConfig): string | string[] | undefined {
  const content = config.state_content;
  if (content && !(Array.isArray(content) && !content.length)) return content;
  const attrs = Array.isArray(config.attributes) ? config.attributes : config.attributes ? [config.attributes] : [];
  const legacy = [config.display_attribute, config.display_attribute_2, config.display_attribute_3, ...attrs]
    .map((item: any) => (typeof item === 'string' ? item : item?.attribute))
    .filter(Boolean);
  return legacy.length ? ['state', ...legacy] : undefined;
}

export function showState(config: TileSliderCardConfig, entity: HassEntity): boolean {
  if (config.hide_state || config.state?.show === false) return false;
  return !(config.hide_state_when_off && !stateActive(entity));
}

export function entityPictureUrl(hass: HomeAssistant | undefined, entity: HassEntity): string | undefined {
  const raw = entity.attributes?.entity_picture;
  if (typeof raw !== 'string' || !raw) return undefined;
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  return hass?.hassUrl ? hass.hassUrl(raw) : raw;
}

/** Slider value as text, written by Home Assistant itself (language, unit and spacing as everywhere else). */
export function formatSliderValue(
  hass: HomeAssistant | undefined,
  config: TileSliderCardConfig | undefined,
  entity: HassEntity,
  attribute: string,
  value: number
): string {
  const rounded = Number(value.toFixed(stepPrecision(readSliderInfo(config, entity)?.step ?? 1)));
  try {
    if (attribute === 'state' && hass?.formatEntityState) return hass.formatEntityState(entity, String(rounded));
    // Home Assistant shows brightness and volume in percent.
    if (attribute !== 'state' && hass?.formatEntityAttributeValue) return hass.formatEntityAttributeValue(entity, attribute, value);
  } catch (_err) {
    // Fall back below.
  }
  const percent = attribute === 'brightness' ? value / 2.55 : attribute === 'volume_level' ? value * 100 : undefined;
  if (percent !== undefined) return `${Math.round(percent)}${blankBeforePercent(languageOf(hass))}%`;
  return new Intl.NumberFormat(languageOf(hass), { maximumFractionDigits: stepPrecision(readSliderInfo(config, entity)?.step ?? 1) }).format(rounded);
}

/** Where the features go, with the same rules as the built-in tile card (feature-layout.ts). */
export function featureLayout(config: TileSliderCardConfig | undefined): {
  inline: Record<string, any>[];
  below: Record<string, any>[];
  columns: number;
} {
  const features = config?.features || [];
  const inline = !config?.vertical && config?.features_position === 'inline';
  if (!inline) return { inline: [], below: features, columns: 1 };
  const below = features.slice(1);
  return { inline: features.slice(0, 1), below, columns: Math.min(below.length, 2) };
}

export function featureRows(config: TileSliderCardConfig | undefined): number {
  const { below, columns } = featureLayout(config);
  return Math.ceil(below.length / Math.max(columns, 1));
}

export const SENSITIVITY_MIN = 0.1;
export const SENSITIVITY_MAX = 3;

/** Drag speed factor (slider.sensitivity): 1 by default, kept between 0.1 and 3. */
export function sliderSensitivity(config: TileSliderCardConfig | undefined): number {
  const value = Number(config?.slider?.sensitivity);
  if (!isFinite(value) || value <= 0) return 1;
  return Math.min(SENSITIVITY_MAX, Math.max(SENSITIVITY_MIN, value));
}
