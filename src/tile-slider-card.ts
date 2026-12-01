/*
 * Tile Slider Card
 * A Home Assistant tile card whose whole surface is a slider.
 * It reuses Home Assistant's own tile building blocks (ha-tile-icon, ha-tile-info,
 * state-display) and translations, so it looks and reads like the built-in Tile card.
 */

import strings from './strings.json';

type HassEntity = {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
};

type EntityNameItem =
  | string
  | { type: 'text'; text: string }
  | { type: 'entity' | 'device' | 'area' | 'floor' };

type EntityNameConfig = string | EntityNameItem | EntityNameItem[];

type HomeAssistant = {
  states: Record<string, HassEntity>;
  entities?: Record<string, any>;
  devices?: Record<string, any>;
  areas?: Record<string, any>;
  locale?: { language: string };
  language?: string;
  callService: (domain: string, service: string, data?: Record<string, any>) => Promise<any>;
  localize?: (key: string, ...args: any[]) => string;
  formatEntityState?: (stateObj: HassEntity, state?: string) => string;
  formatEntityName?: (stateObj: HassEntity, name: EntityNameConfig | undefined, options?: any) => string;
  formatEntityAttributeName?: (stateObj: HassEntity, attribute: string) => string;
  formatEntityAttributeValue?: (stateObj: HassEntity, attribute: string, value?: any) => string;
  hassUrl?: (path: string) => string;
};

type AttributeConfig = string | { attribute: string };

type SliderValueSource = 'state' | 'attribute';

type SliderConfig = {
  enabled?: boolean;
  controllable?: boolean;
  value_source?: SliderValueSource;
  attribute?: string;
  min?: number;
  max?: number;
  step?: number;
  service?: string;
  service_data?: Record<string, any>;
  vertical?: boolean;
};

type ActionConfig = {
  action?: string;
  service?: string;
  service_data?: Record<string, any>;
  perform_action?: string;
  data?: Record<string, any>;
  [key: string]: any;
};

type TileSliderCardConfig = {
  type: string;
  entity?: string;
  name?: EntityNameConfig;
  icon?: string;
  color?: string;
  show_entity_picture?: boolean;
  hide_state?: boolean;
  hide_state_when_off?: boolean;
  hide_slider_when_off?: boolean;
  vertical?: boolean;
  state_content?: string | string[];
  time_format?: string;
  slider?: SliderConfig;
  features?: Record<string, any>[];
  tap_action?: ActionConfig;
  hold_action?: ActionConfig;
  double_tap_action?: ActionConfig;
  icon_tap_action?: ActionConfig;
  icon_hold_action?: ActionConfig;
  icon_double_tap_action?: ActionConfig;
  // Options of older versions, still read for backwards compatibility.
  state?: { show?: boolean };
  icon_action?: ActionConfig;
  features_position?: string;
  display_attribute?: string;
  display_attribute_2?: string;
  display_attribute_3?: string;
  attributes?: AttributeConfig[] | AttributeConfig;
};

type TileSliderCardEditorData = TileSliderCardConfig & { content_layout?: 'horizontal' | 'vertical' };

type HassAction = 'tap' | 'hold' | 'double_tap';
type ActionSurface = 'tile' | 'icon';

/** values: one value, or [low, high] for a climate with a target range. */
type SliderInfo = { attribute: string; value: number; values: number[]; min: number; max: number; step: number };

const VERSION = '1.2.1';
console.info(
  `%c TILE-SLIDER-CARD %c ${VERSION} `,
  'color: pink; background: purple; font-weight: 700;',
  'color: purple; background: pink; font-weight: 700;'
);

const HOLD_DELAY = 500;
const DOUBLE_TAP_DELAY = 250;
const DRAG_THRESHOLD = 6;
const PENDING_TIMEOUT = 5000;
const KEYBOARD_COMMIT_DELAY = 600;

const OPTIONAL_ACTION_KEYS = ['hold_action', 'icon_hold_action', 'double_tap_action', 'icon_double_tap_action'] as const;

// Same lists Home Assistant's frontend uses for the tile card.
const DOMAINS_TOGGLE = new Set(['fan', 'input_boolean', 'light', 'switch', 'group', 'automation', 'humidifier', 'valve']);
const TIMESTAMP_STATE_DOMAINS = new Set([
  'ai_task', 'button', 'conversation', 'event', 'image', 'infrared', 'input_button', 'notify',
  'radio_frequency', 'scene', 'stt', 'tag', 'tts', 'wake_word', 'datetime',
]);
const TIMESTAMP_CONTENTS = ['last_updated', 'last_changed', 'last_triggered'];
const UNAVAILABLE_STATES = ['unavailable', 'unknown'];

const domainOf = (entityId?: string) => (entityId || '').split('.')[0];

function defaultIconAction(entityId?: string): string {
  if (!entityId) return 'more-info';
  const domain = domainOf(entityId);
  return DOMAINS_TOGGLE.has(domain) || ['button', 'input_button', 'scene'].includes(domain) ? 'toggle' : 'none';
}

/* ------------------------------------------------------------------ */
/* Translations                                                        */
/* ------------------------------------------------------------------ */

// Labels Home Assistant already translates into every language it supports.
const EDITOR = 'ui.panel.lovelace.editor.card';
const HA_KEYS: Record<string, string> = {
  entity: `${EDITOR}.generic.entity`,
  name: `${EDITOR}.generic.name`,
  icon: `${EDITOR}.generic.icon`,
  color: `${EDITOR}.tile.color`,
  color_helper: `${EDITOR}.tile.color_helper`,
  show_entity_picture: `${EDITOR}.tile.show_entity_picture`,
  hide_state: `${EDITOR}.tile.hide_state`,
  state_content: `${EDITOR}.tile.state_content`,
  time_format: `${EDITOR}.generic.time_format`,
  content_layout: `${EDITOR}.tile.content_layout`,
  horizontal: `${EDITOR}.tile.content_layout_options.horizontal`,
  vertical: `${EDITOR}.tile.content_layout_options.vertical`,
  tap_action: `${EDITOR}.generic.tap_action`,
  hold_action: `${EDITOR}.generic.hold_action`,
  double_tap_action: `${EDITOR}.generic.double_tap_action`,
  icon_tap_action: `${EDITOR}.tile.icon_tap_action`,
  icon_hold_action: `${EDITOR}.tile.icon_hold_action`,
  icon_double_tap_action: `${EDITOR}.tile.icon_double_tap_action`,
  content: `${EDITOR}.generic.content`,
  interactions: `${EDITOR}.generic.interactions`,
  state: `${EDITOR}.generic.state`,
  min: `${EDITOR}.generic.minimum`,
  max: `${EDITOR}.generic.maximum`,
  slider_mode: 'ui.components.selectors.selector.mode',
  value_source: 'ui.card.common.value',
};

// Only the texts that exist in this card and not in Home Assistant, in src/strings.json.
const STRINGS: Record<string, Record<string, string>> = strings;

function languageOf(hass?: HomeAssistant): string {
  return String(hass?.locale?.language || hass?.language || (typeof navigator !== 'undefined' ? navigator.language : 'en') || 'en');
}

function ownString(hass: HomeAssistant | undefined, key: string): string | undefined {
  const full = languageOf(hass).toLowerCase();
  const base = full.split('-')[0];
  return STRINGS[full]?.[key] ?? STRINGS[base]?.[key] ?? STRINGS.en[key];
}

/** Home Assistant's own translation first, then this card's texts, then the key. */
function t(hass: HomeAssistant | undefined, key: string): string {
  const haKey = HA_KEYS[key];
  if (haKey && hass?.localize) {
    const text = hass.localize(haKey);
    if (text && text !== haKey) return text;
  }
  return ownString(hass, key) ?? key;
}

/* ------------------------------------------------------------------ */
/* Slider model                                                        */
/* ------------------------------------------------------------------ */

const num = (value: any, fallback?: number): number | undefined => {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean' || Array.isArray(value)) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

function isMeasurementSensor(entity: HassEntity): boolean {
  if (domainOf(entity.entity_id) !== 'sensor' || num(entity.state) === undefined) return false;
  const attrs = entity.attributes || {};
  return Boolean(attrs.unit_of_measurement || attrs.state_class === 'measurement');
}

function defaultSliderAttribute(entity?: HassEntity): string | undefined {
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

function sliderValueSourceFromConfig(config?: { slider?: SliderConfig }, entity?: HassEntity): SliderValueSource {
  const slider = config?.slider;
  if (slider?.value_source) return slider.value_source;
  if (slider?.attribute === 'state') return 'state';
  if (!slider?.attribute && defaultSliderAttribute(entity) === 'state') return 'state';
  return 'attribute';
}

function sliderAttribute(config: TileSliderCardConfig | undefined, entity: HassEntity): string | undefined {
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
function defaultRange(entity: HassEntity | undefined, attribute: string | undefined, value?: number) {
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
type ServiceCall = [string, string, Record<string, any>];
const VALUE_SERVICES: Record<string, (domain: string, value: number) => ServiceCall | undefined> = {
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
const EMPTY_WHEN_OFF = new Set(['brightness', 'percentage', 'color_temp_kelvin', 'volume_level']);

function readSliderInfo(config: TileSliderCardConfig | undefined, entity: HassEntity): SliderInfo | null {
  const attribute = sliderAttribute(config, entity);
  if (!attribute) return null;

  const range = defaultRange(entity, attribute, num(attribute === 'state' ? entity.state : entity.attributes?.[attribute]));
  const cfg = config?.slider || {};
  const min = num(cfg.min, range.min)!;
  const max = num(cfg.max, range.max)!;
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
    if (EMPTY_WHEN_OFF.has(attribute) && ['off', 'idle', 'standby'].includes(entity.state)) value = min;
    else return null;
  }
  return { attribute, value, values: [value], min, max, step };
}

function stepPrecision(step: number) {
  const text = String(step);
  if (text.includes('e-')) return Number(text.split('e-')[1]);
  return text.includes('.') ? text.split('.')[1].length : 0;
}

function snap(value: number, slider: Pick<SliderInfo, 'min' | 'max' | 'step'>) {
  const clamped = Math.min(slider.max, Math.max(slider.min, value));
  const snapped = slider.min + Math.round((clamped - slider.min) / slider.step) * slider.step;
  return Number(Math.min(slider.max, snapped).toFixed(stepPrecision(slider.step)));
}

function templateData(data: any, value: number, entity: HassEntity): any {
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

function stateContentHasTimestamp(entity: HassEntity | undefined, content?: string | string[]): boolean {
  const items = content === undefined || content === null ? [] : Array.isArray(content) ? content : [content];
  if (items.some((item) => TIMESTAMP_CONTENTS.includes(item))) return true;
  if (!entity) return false;
  if (!items.length || items.includes('state')) {
    if (TIMESTAMP_STATE_DOMAINS.has(domainOf(entity.entity_id))) return true;
    if (domainOf(entity.entity_id) === 'sensor' && ['timestamp', 'uptime'].includes(entity.attributes?.device_class)) return true;
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Colors, as in Home Assistant's frontend                             */
/* ------------------------------------------------------------------ */

const THEME_COLORS = new Set([
  'primary', 'accent', 'red', 'pink', 'purple', 'deep-purple', 'indigo', 'blue', 'light-blue', 'cyan', 'teal',
  'green', 'light-green', 'lime', 'yellow', 'amber', 'orange', 'deep-orange', 'brown', 'light-grey', 'grey',
  'dark-grey', 'blue-grey', 'black', 'white', 'primary-text', 'secondary-text', 'disabled',
]);

const STATE_COLORED_DOMAIN = new Set([
  'alarm_control_panel', 'alert', 'automation', 'binary_sensor', 'calendar', 'camera', 'climate', 'cover',
  'device_tracker', 'fan', 'group', 'humidifier', 'input_boolean', 'lawn_mower', 'light', 'lock', 'media_player',
  'person', 'plant', 'remote', 'schedule', 'script', 'siren', 'sun', 'switch', 'timer', 'timer_list', 'update',
  'vacuum', 'valve', 'water_heater', 'weather',
]);

const cssVariable = (props: string[]) => props.reduceRight((acc: string | undefined, v) => (acc ? `var(${v}, ${acc})` : `var(${v})`), undefined);

function stateColorCss(entity: HassEntity, active: boolean): string | undefined {
  const state = entity.state;
  if (state === 'unavailable') return 'var(--state-unavailable-color)';
  let domain = domainOf(entity.entity_id);
  const deviceClass = entity.attributes?.device_class;
  if (domain === 'sensor' && deviceClass === 'battery') {
    const value = Number(state);
    if (!isNaN(value)) {
      return `var(--state-sensor-battery-${value >= 70 ? 'high' : value >= 30 ? 'medium' : 'low'}-color)`;
    }
  }
  if (domain === 'group') {
    const members: string[] = entity.attributes?.entity_id || [];
    const groupDomain = members.length && members.every((id) => domainOf(id) === domainOf(members[0])) ? domainOf(members[0]) : undefined;
    if (!groupDomain || !STATE_COLORED_DOMAIN.has(groupDomain)) return undefined;
    domain = groupDomain;
  } else if (!STATE_COLORED_DOMAIN.has(domain)) {
    return undefined;
  }
  const stateKey = state.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const activeKey = active ? 'active' : 'inactive';
  const props = [
    ...(deviceClass ? [`--state-${domain}-${deviceClass}-${stateKey}-color`] : []),
    `--state-${domain}-${stateKey}-color`,
    `--state-${domain}-${activeKey}-color`,
    `--state-${activeKey}-color`,
  ];
  return cssVariable(props);
}

function rgb2hsv([r, g, b]: [number, number, number]): [number, number, number] {
  const v = Math.max(r, g, b);
  const c = v - Math.min(r, g, b);
  const h = c && (v === r ? (g - b) / c : v === g ? 2 + (b - r) / c : 4 + (r - g) / c);
  return [60 * (h < 0 ? h + 6 : h), v && c / v, v];
}

function hsv2rgb([h, s, v]: [number, number, number]): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  };
  return [f(5), f(3), f(1)];
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

const ICON_TEXT = 'M4,9H20V11H4V9M4,13H14V15H4V13Z';
const ICON_GESTURE =
  'M10,9A1,1 0 0,1 11,8A1,1 0 0,1 12,9V13.47L13.21,13.6L18.15,15.79C18.68,16.03 19,16.56 19,17.14V21.5C18.97,22.32 18.32,22.97 17.5,23H11C10.62,23 10.26,22.85 10,22.57L5.1,18.37L5.84,17.6C6.03,17.39 6.3,17.28 6.58,17.28H6.8L10,19V9M11,5A4,4 0 0,1 15,9C15,10.5 14.2,11.77 13,12.46V11.24C13.61,10.69 14,9.89 14,9A3,3 0 0,0 11,6A3,3 0 0,0 8,9C8,9.89 8.39,10.69 9,11.24V12.46C7.8,11.77 7,10.5 7,9A4,4 0 0,1 11,5Z';
const ICON_FEATURES = 'M19,5V19H5V5H19M21,3H3V21H21V3M17,17H7V15H17V17M17,13H7V11H17V13M17,9H7V7H17V9Z';
const ICON_SLIDER =
  'M3,17V19H9V17H3M3,5V7H13V5H3M13,21V19H21V17H13V15H11V21H13M7,9V11H3V13H7V15H9V9H7M21,13V11H11V13H21M15,9H17V7H21V5H17V3H15V9Z';

function attributeLabel(hass: HomeAssistant | undefined, entity: HassEntity, attribute: string) {
  if (attribute === 'state') return t(hass, 'state');
  return hass?.formatEntityAttributeName?.(entity, attribute) || attribute.replace(/_/g, ' ');
}

/** Values the slider can use: the default one first, then the state and the numeric attributes. */
function sliderValueOptions(hass: HomeAssistant | undefined, entity?: HassEntity) {
  if (!entity) return [];
  const fallback = defaultSliderAttribute(entity);
  const domain = domainOf(entity.entity_id);
  const list: string[] = [];
  if (fallback) list.push(fallback);
  if (num(entity.state) !== undefined || ['number', 'input_number'].includes(domain)) list.push('state');
  Object.keys(entity.attributes || {})
    .filter((attr) => typeof entity.attributes[attr] === 'number' && Number.isFinite(entity.attributes[attr]))
    .sort((a, b) => a.localeCompare(b))
    .forEach((attr) => list.push(attr));
  return [...new Set(list)].map((value) => ({ value, label: attributeLabel(hass, entity, value) }));
}

/** Actions that exist in this Home Assistant, with their translated names. */
function serviceOptions(hass: HomeAssistant | undefined) {
  const services = (hass as any)?.services || {};
  const options: { value: string; label: string }[] = [];
  for (const [domain, list] of Object.entries<Record<string, any>>(services)) {
    for (const service of Object.keys(list || {})) {
      const value = `${domain}.${service}`;
      const key = `component.${domain}.services.${service}.name`;
      const name = hass?.localize?.(key);
      options.push({ value, label: name && name !== key ? `${name} (${value})` : value });
    }
  }
  return options.sort((a, b) => a.value.localeCompare(b.value));
}

// Values shown in percent in the editor and on the card, stored in the entity's own unit.
const PERCENT_SCALE: Record<string, number> = { brightness: 100 / 255, volume_level: 100 };

function toDisplay(attribute: string | undefined, value: number | undefined) {
  const scale = attribute ? PERCENT_SCALE[attribute] : undefined;
  if (value === undefined || !scale) return value;
  return Math.round(value * scale * 100) / 100;
}

function fromDisplay(attribute: string | undefined, value: number | undefined) {
  const scale = attribute ? PERCENT_SCALE[attribute] : undefined;
  if (value === undefined || !scale) return value;
  return Number((value / scale).toFixed(4));
}

function canWrite(entity: HassEntity | undefined, attribute: string | undefined, service?: string) {
  if (!entity || !attribute || domainOf(entity.entity_id) === 'sensor') return false;
  return !!service || !!VALUE_SERVICES[attribute]?.(domainOf(entity.entity_id), 0);
}

type SliderEditorData = {
  mode?: 'slide' | 'show' | 'hidden';
  value?: string;
  min?: number;
  max?: number;
  step?: number;
  hide_when_off?: boolean;
  vertical?: boolean;
  service?: string;
  service_data?: Record<string, any>;
};

function editorSchema(hass: HomeAssistant | undefined, entity: HassEntity | undefined, data: TileSliderCardEditorData) {
  const ui = (data.slider || {}) as SliderEditorData;
  const writable = canWrite(entity, ui.value, ui.service) || canWrite(entity, ui.value, 'x');
  const showTimeFormat = stateContentHasTimestamp(entity, data.state_content);

  return [
    { name: 'entity', selector: { entity: {} } },
    {
      name: 'content',
      type: 'expandable',
      flatten: true,
      iconPath: ICON_TEXT,
      schema: [
        { name: 'name', selector: { entity_name: {} }, context: { entity: 'entity' } },
        {
          name: '',
          type: 'grid',
          schema: [
            { name: 'icon', selector: { icon: {} }, context: { icon_entity: 'entity' } },
            { name: 'color', selector: { ui_color: { default_color: 'state', include_state: true } } },
            { name: 'show_entity_picture', selector: { boolean: {} } },
            { name: 'hide_state', selector: { boolean: {} } },
          ],
        },
        {
          name: 'state_content',
          selector: { ui_state_content: { allow_context: true } },
          context: { filter_entity: 'entity' },
        },
        ...(showTimeFormat ? [{ name: 'time_format', selector: { ui_time_format: {} } }] : []),
        {
          name: '',
          type: 'grid',
          schema: [
            ...(data.hide_state ? [] : [{ name: 'hide_state_when_off', selector: { boolean: {} } }]),
          ],
        },
        {
          name: 'content_layout',
          required: true,
          selector: {
            select: {
              mode: 'box',
              options: ['horizontal', 'vertical'].map((value) => ({
                label: t(hass, value),
                value,
                image: {
                  src: `/static/images/form/tile_content_layout_${value}.svg`,
                  src_dark: `/static/images/form/tile_content_layout_${value}_dark.svg`,
                  flip_rtl: true,
                },
              })),
            },
          },
        },
      ],
    },
    {
      name: 'interactions',
      type: 'expandable',
      flatten: true,
      iconPath: ICON_GESTURE,
      schema: [
        { name: 'tap_action', selector: { ui_action: { default_action: 'more-info' } }, context: { entity_id: 'entity' } },
        { name: '', type: 'divider' },
        {
          name: 'icon_tap_action',
          selector: { ui_action: { default_action: defaultIconAction(data.entity) } },
          context: { entity_id: 'entity' },
        },
        {
          name: '',
          type: 'optional_actions',
          flatten: true,
          schema: OPTIONAL_ACTION_KEYS.map((name) => ({
            name,
            selector: { ui_action: { default_action: 'none' } },
            context: { entity_id: 'entity' },
          })),
        },
      ],
    },
    {
      name: 'slider',
      type: 'expandable',
      iconPath: ICON_SLIDER,
      schema: [
        {
          name: 'mode',
          label_key: 'slider_mode',
          selector: {
            select: {
              mode: 'dropdown',
              options: (writable && domainOf(entity?.entity_id) !== 'sensor' ? ['slide', 'show', 'hidden'] : ['show', 'hidden']).map((value) => ({
                value,
                label: ownString(hass, `mode_${value}`) || value,
              })),
            },
          },
        },
        ...(ui.mode === 'hidden'
          ? []
          : [
              { name: 'value', label_key: 'value_source', selector: { select: { mode: 'dropdown', options: sliderValueOptions(hass, entity) } } },
              {
                name: '',
                type: 'grid',
                column_min_width: '100px',
                schema: [
                  { name: 'min', selector: { number: { mode: 'box', step: 'any' } } },
                  { name: 'max', selector: { number: { mode: 'box', step: 'any' } } },
                  { name: 'step', selector: { number: { mode: 'box', step: 'any', min: 0 } } },
                ],
              },
              ...(['sensor', 'number', 'input_number'].includes(domainOf(entity?.entity_id))
                ? []
                : [{ name: 'hide_when_off', label_key: 'hide_slider_when_off', selector: { boolean: {} } }]),
              ...(ui.mode === 'slide' && data.content_layout === 'vertical'
                ? [{ name: 'vertical', label_key: 'vertical_slider', selector: { boolean: {} } }]
                : []),
              ...(ui.mode === 'slide'
                ? [
                    { name: 'service', selector: { select: { mode: 'dropdown', custom_value: true, options: serviceOptions(hass) } } },
                    ...(ui.service ? [{ name: 'service_data', selector: { object: {} } }] : []),
                  ]
                : []),
            ]),
      ],
    },
  ];
}

class TileSliderCardEditor extends HTMLElement {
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

  private editorData(config: TileSliderCardConfig): TileSliderCardEditorData {
    const entity = this.entityFor(config.entity);
    const cfg = config.slider || {};
    const value = entity ? sliderAttribute({ ...config, slider: { ...cfg, enabled: true } }, entity) : undefined;
    const slider: SliderEditorData = {
      mode: cfg.enabled === false ? 'hidden' : cfg.controllable === false || !canWrite(entity, value, cfg.service) ? 'show' : 'slide',
      value,
      min: toDisplay(value, num(cfg.min)),
      max: toDisplay(value, num(cfg.max)),
      step: toDisplay(value, num(cfg.step)),
      hide_when_off: config.hide_slider_when_off === true,
      vertical: cfg.vertical === true,
      service: cfg.service,
      service_data: cfg.service_data,
    };
    const data: TileSliderCardEditorData = { ...config, slider: slider as any, content_layout: config.vertical ? 'vertical' : 'horizontal' };
    if (config.state?.show === false && data.hide_state === undefined) data.hide_state = true;
    if (!data.icon_tap_action && config.icon_action) data.icon_tap_action = config.icon_action;
    return data;
  }

  private configFromEditorData(data: TileSliderCardEditorData): TileSliderCardConfig {
    const { content_layout: layout, ...config } = { ...data } as TileSliderCardEditorData;
    const entity = this.entityFor(config.entity);

    if (layout === 'vertical') config.vertical = true;
    else delete config.vertical;

    // Same clean YAML as the built-in tile card: no legacy keys and no empty or default values.
    delete config.state;
    delete config.icon_action;
    delete config.features_position;
    if (!config.state_content || (Array.isArray(config.state_content) && !config.state_content.length)) {
      delete config.state_content;
    }
    if (config.hide_state) delete config.hide_state_when_off;
    if (!stateContentHasTimestamp(entity, config.state_content)) delete config.time_format;
    for (const key of ['show_entity_picture', 'hide_state', 'hide_state_when_off', 'hide_slider_when_off'] as const) {
      if (!config[key]) delete config[key];
    }
    for (const key of OPTIONAL_ACTION_KEYS) {
      if (!config[key]?.action) delete config[key];
    }

    const ui = (config.slider || {}) as SliderEditorData;
    const slider: SliderConfig = {};
    const value = ui.value;
    const fallback = defaultSliderAttribute(entity);
    const writable = canWrite(entity, value, ui.service);
    if (ui.mode === 'hidden') slider.enabled = false;
    else if (ui.mode === 'show' && writable) slider.controllable = false;
    if (value && value !== fallback) {
      if (value === 'state') slider.value_source = 'state';
      else slider.attribute = value;
    }
    for (const key of ['min', 'max', 'step'] as const) {
      const n = fromDisplay(value, num(ui[key]));
      if (n !== undefined) slider[key] = n;
    }
    if (ui.vertical && config.vertical && ui.mode === 'slide') slider.vertical = true;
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
    const data = this.editorData(this._config);
    const entity = this.entityFor(data.entity);
    const schemaKey = JSON.stringify([
      languageOf(this._hass),
      data.entity,
      entity ? Object.keys(entity.attributes).sort() : null,
      data.hide_state,
      data.content_layout,
      (data.slider as SliderEditorData)?.mode,
      (data.slider as SliderEditorData)?.value,
      !!data.slider?.service,
      Object.keys((this._hass as any)?.services || {}).length,
      stateContentHasTimestamp(entity, data.state_content),
    ]);
    const attribute = (data.slider as SliderEditorData)?.value;
    const range = defaultRange(entity, attribute);
    this._range = { min: toDisplay(attribute, range.min)!, max: toDisplay(attribute, range.max)!, step: toDisplay(attribute, range.step)! };
    this._unit = attribute && PERCENT_SCALE[attribute] ? ' %' : '';
    this._form.hass = this._hass;
    if (schemaKey !== this._schemaKey) {
      this._schemaKey = schemaKey;
      this._form.schema = editorSchema(this._hass, entity, data);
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
    const config = this.configFromEditorData(value);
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

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

let tileElementsPromise: Promise<void> | undefined;

/** Home Assistant's tile building blocks are lazy loaded: load them through a built-in tile card. */
function loadTileElements(): Promise<void> {
  if (customElements.get('ha-tile-icon') && customElements.get('ha-tile-info')) return Promise.resolve();
  tileElementsPromise ??= (async () => {
    try {
      const helpers = await (window as any).loadCardHelpers?.();
      helpers?.createCardElement?.({ type: 'tile', entity: 'sun.sun' });
      await Promise.race([
        Promise.all([customElements.whenDefined('ha-tile-icon'), customElements.whenDefined('ha-tile-info')]),
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ]);
    } catch (_err) {
      // The card keeps working with its fallback styles.
    }
  })();
  return tileElementsPromise;
}

type Gesture = {
  pointerId: number;
  surface: ActionSurface;
  startX: number;
  startY: number;
  startValues?: number[];
  size: number;
  vertical: boolean;
  rtl: boolean;
  thumb: number;
  dragging: boolean;
  held: boolean;
  holdTimer?: number;
};

class TileSliderCard extends HTMLElement {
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
      languageOf(hass) !== this._lastLanguage ||
      previous.entities !== hass.entities ||
      previous.devices !== hass.devices ||
      previous.areas !== hass.areas ||
      previous.localize !== hass.localize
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
  }

  getCardSize() {
    return (this._config?.vertical ? 2 : 1) + (this._config?.features?.length || 0);
  }

  getGridOptions() {
    const vertical = this._config?.vertical === true;
    // Same as the built-in tile card.
    const rows = (vertical ? 2 : 1) + (this._config?.features?.length || 0);
    return { columns: 6, rows, min_columns: vertical ? 3 : 6, min_rows: rows };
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

    const slider = readSliderInfo(this._config, entity);
    const picture = this._config.show_entity_picture ? this.entityPicture(entity) : undefined;
    const hasFeatures = !!this._config.features?.length;
    const structure = JSON.stringify([entity.entity_id, !!picture, hasFeatures]);
    if (structure !== this._structure) this.build(structure, !!picture, hasFeatures);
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

  private build(structure: string, hasPicture: boolean, hasFeatures: boolean) {
    this._structure = structure;
    this._root.innerHTML = `
      ${sharedStyles(this._root)}
      <ha-card>
        <div class="main">
          <div class="fill"></div>
          <div class="background" tabindex="0" aria-labelledby="name"></div>
          <div class="container">
            <ha-tile-icon>${hasPicture ? '' : '<ha-state-icon slot="icon"></ha-state-icon>'}</ha-tile-icon>
            <ha-tile-info>
              <span slot="primary" class="primary" id="name"></span>
              <span slot="secondary" class="secondary"><state-display></state-display><span class="slider-value" hidden></span></span>
            </ha-tile-info>
          </div>
        </div>
        ${hasFeatures ? '<hui-card-features></hui-card-features>' : ''}
      </ha-card>
    `;
    const q = (sel: string) => this._root.querySelector(sel) as any;
    this._els = {
      card: q('ha-card'),
      fill: q('.fill'),
      background: q('.background'),
      icon: q('ha-tile-icon'),
      stateIcon: q('ha-state-icon'),
      primary: q('.primary'),
      secondary: q('.secondary'),
      stateDisplay: q('state-display'),
      label: q('.slider-value'),
      features: q('hui-card-features'),
    };
    this._textKey = undefined;
    const background = this._els.background as HTMLElement;
    const icon = this._els.icon as HTMLElement;
    this.bindGestures(background, 'tile');
    this.bindGestures(icon, 'icon');
    background.addEventListener('keydown', (ev) => this.onKeyDown(ev));
    icon.addEventListener('keydown', (ev) => {
      if ((ev.key === 'Enter' || ev.key === ' ') && this.hasIconAction()) {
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
    const controllable = this.sliderControllable(entity, slider);
    const iconInteractive = this.hasIconAction();
    const vertical = this.verticalSlider();

    const classes: Record<string, boolean> = {
      active: this.isActive(entity),
      vertical: config.vertical === true,
      'fixed-info-height': this._layout === 'grid' && (config as any).grid_options?.rows !== 'auto',
      'has-slider': !!slider,
      controllable,
      'no-slider-color': config.hide_slider_when_off === true && entity.state === 'off',
      'vertical-slider': vertical,
      'has-features': !!config.features?.length,
    };
    for (const [cls, on] of Object.entries(classes)) {
      if (el.card.classList.contains(cls) !== on) el.card.classList.toggle(cls, on);
    }
    setStyle(el.card, '--tile-color', this.color(entity) || '');

    setProp(el.icon, 'interactive', iconInteractive);
    setAttr(el.icon, 'interactive', iconInteractive ? '' : null);
    setProp(el.icon, 'accessibleLabel', `${name}: ${ownString(hass, 'icon_action')}`);
    setProp(el.icon, 'imageUrl', picture);
    if (el.icon.classList.contains('image') !== !!picture) el.icon.classList.toggle('image', !!picture);
    setAttr(el.icon, 'data-domain', domainOf(entity.entity_id));
    setAttr(el.icon, 'data-state', entity.state);
    if (el.stateIcon) {
      setProp(el.stateIcon, 'hass', hass);
      setProp(el.stateIcon, 'stateObj', entity);
      setProp(el.stateIcon, 'icon', config.icon);
    }
    this.updateBadge(el.icon, entity);

    if (el.primary.textContent !== name) el.primary.textContent = name;
    setProp(el.stateDisplay, 'hass', hass);
    setProp(el.stateDisplay, 'stateObj', entity);
    // Nothing configured: let state-display choose, like the built-in tile card (brightness, current temperature…).
    setProp(el.stateDisplay, 'content', this.stateContent() === undefined && this.showState(entity) ? undefined : this.visibleContent(entity));
    setProp(el.stateDisplay, 'timeFormat', config.time_format);
    setProp(el.stateDisplay, 'name', name);

    if (el.features) {
      setProp(el.features, 'hass', hass);
      if (el.features.context?.entity_id !== entity.entity_id) el.features.context = { entity_id: entity.entity_id };
      setProp(el.features, 'features', config.features);
      setProp(el.features, 'color', config.color);
      setProp(el.features, 'position', 'bottom');
    }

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
    return this._config?.vertical === true && this._config?.slider?.vertical === true;
  }

  private updateBadge(icon: HTMLElement, entity: HassEntity) {
    let badge = icon.querySelector('ha-tile-badge');
    const unavailable = entity.state === 'unavailable';
    if (unavailable && !badge) {
      badge = document.createElement('ha-tile-badge');
      badge.innerHTML = '<ha-icon icon="mdi:exclamation-thick"></ha-icon>';
      icon.appendChild(badge);
    } else if (!unavailable && badge) {
      badge.remove();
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

  private showValues(values: number[] | undefined, slider: SliderInfo | null, entity: HassEntity) {
    const el = this._els;
    if (!el) return;
    const editing = this._drag !== undefined;
    const ratio = (v: number) => (slider ? Math.min(1, Math.max(0, (v - slider.min) / (slider.max - slider.min))) : 0);
    setStyle(el.fill, '--slider-start', String(values && values.length > 1 ? ratio(values[0]) : 0));
    setStyle(el.fill, '--slider-end', String(values?.length ? ratio(values[values.length - 1]) : 0));

    // The text is only worked out when the value changes (number formatting is not free).
    const key = slider && values?.length ? `${slider.attribute}:${values.join(',')}:${languageOf(this._hass)}` : '';
    if (key !== this._textKey) {
      this._textKey = key;
      this._text = key ? values!.map((v) => this.formatSliderValue(entity, slider!.attribute, v)).join(' – ') : '';
    }
    if (el.background.getAttribute('role') === 'slider' && values?.length) {
      setAttr(el.background, 'aria-valuenow', String(values[values.length - 1]));
      setAttr(el.background, 'aria-valuetext', this._text);
    }
    // While sliding, the state line shows the new value, like the built-in slider features.
    const label = editing ? this._text : '';
    if (el.label.textContent !== label) el.label.textContent = label;
    setProp(el.label, 'hidden', !editing);
    setProp(el.stateDisplay, 'hidden', editing);
    setProp(el.secondary, 'hidden', !editing && this.visibleContent(entity).length === 0);
  }

  /* ----------------------------- helpers ----------------------------- */

  private entityName(entity: HassEntity): string {
    const configured = this._config?.name;
    if (this._hass?.formatEntityName) return this._hass.formatEntityName(entity, configured);
    if (typeof configured === 'string') return configured;
    return entity.attributes.friendly_name || entity.entity_id;
  }

  private stateContent(): string | string[] | undefined {
    const content = this._config?.state_content;
    if (content && !(Array.isArray(content) && !content.length)) return content;
    // display_attribute* and attributes of older versions.
    const config = this._config!;
    const attrs = Array.isArray(config.attributes) ? config.attributes : config.attributes ? [config.attributes] : [];
    const legacy = [config.display_attribute, config.display_attribute_2, config.display_attribute_3, ...attrs]
      .map((item: any) => (typeof item === 'string' ? item : item?.attribute))
      .filter(Boolean);
    return legacy.length ? ['state', ...legacy] : undefined;
  }

  /** Content of the state line. Hiding the state only removes the state itself, not the attributes chosen. */
  private visibleContent(entity: HassEntity): string[] {
    const content = this.stateContent();
    const items = content === undefined ? ['state'] : Array.isArray(content) ? content : [content];
    const result = this.showState(entity) ? items : items.filter((item) => item !== 'state');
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

  private showState(entity: HassEntity): boolean {
    const config = this._config!;
    if (config.hide_state || config.state?.show === false) return false;
    return !(config.hide_state_when_off && entity.state === 'off');
  }

  /** Same rules as Home Assistant's stateActive(). */
  private isActive(entity: HassEntity): boolean {
    const domain = domainOf(entity.entity_id);
    const state = entity.state;
    if (TIMESTAMP_STATE_DOMAINS.has(domain)) return state !== 'unavailable';
    if (UNAVAILABLE_STATES.includes(state)) return false;
    if (state === 'off' && domain !== 'alert') return false;
    switch (domain) {
      case 'alarm_control_panel':
        return state !== 'disarmed';
      case 'alert':
        return state !== 'idle';
      case 'cover':
      case 'valve':
        return state !== 'closed';
      case 'device_tracker':
      case 'person':
        return state !== 'not_home';
      case 'lawn_mower':
        return !['docked', 'paused', 'idle'].includes(state);
      case 'lock':
        return state !== 'locked';
      case 'media_player':
        return state !== 'standby';
      case 'vacuum':
        return !['idle', 'docked', 'paused'].includes(state);
      case 'plant':
        return state === 'problem';
      case 'group':
        return ['on', 'home', 'open', 'locked', 'problem'].includes(state);
      case 'timer':
        return state === 'active';
      case 'timer_list':
        return state !== '0';
      case 'camera':
        return ['streaming', 'recording'].includes(state);
      default:
        return true;
    }
  }

  /** Same color as the built-in tile card (hui-tile-card _computeStateColor). Undefined: theme default. */
  private color(entity: HassEntity): string | undefined {
    const color = this._config?.color;
    const domain = domainOf(entity.entity_id);
    if (color && color !== 'state') {
      if (!this.isActive(entity)) return undefined;
      return THEME_COLORS.has(color) ? `var(--${color}-color)` : color;
    }
    if (domain === 'person' || domain === 'device_tracker') return undefined;
    const rgb = entity.attributes?.rgb_color;
    if (domain === 'light' && Array.isArray(rgb) && rgb.length >= 3) {
      const hsv = rgb2hsv(rgb as [number, number, number]);
      if (hsv[1] < 0.4) {
        if (hsv[1] < 0.1) hsv[2] = 225;
        else hsv[1] = 0.4;
      }
      return `rgb(${hsv2rgb(hsv).map((v) => Math.round(v)).join(', ')})`;
    }
    return stateColorCss(entity, this.isActive(entity));
  }

  private entityPicture(entity: HassEntity): string | undefined {
    const raw = entity.attributes?.entity_picture;
    if (typeof raw !== 'string' || !raw) return undefined;
    if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
    return this._hass?.hassUrl ? this._hass.hassUrl(raw) : raw;
  }

  private sliderControllable(entity: HassEntity, slider: SliderInfo | null): boolean {
    if (!slider || this._config?.slider?.controllable === false) return false;
    if (domainOf(entity.entity_id) === 'sensor' || UNAVAILABLE_STATES.includes(entity.state)) return false;
    if (this._config?.slider?.service) return true;
    return !!VALUE_SERVICES[slider.attribute]?.(domainOf(entity.entity_id), 0);
  }

  private formatSliderValue(entity: HassEntity, attribute: string, value: number): string {
    const hass = this._hass;
    const language = languageOf(hass);
    const percent = (ratio: number) => {
      try {
        return new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(ratio);
      } catch (_err) {
        return `${Math.round(ratio * 100)}%`;
      }
    };
    if (attribute === 'brightness') return percent(value / 255);
    if (attribute === 'volume_level') return percent(value);
    const rounded = Number(value.toFixed(stepPrecision(readSliderInfo(this._config, entity)?.step ?? 1)));
    try {
      if (attribute === 'state' && hass?.formatEntityState) return hass.formatEntityState(entity, String(rounded));
      if (attribute !== 'state' && hass?.formatEntityAttributeValue) return hass.formatEntityAttributeValue(entity, attribute, rounded);
    } catch (_err) {
      // Fall back to a plain number below.
    }
    return String(rounded);
  }

  /* ----------------------------- actions ----------------------------- */

  private hasAction(action?: ActionConfig) {
    return !!action?.action && action.action !== 'none';
  }

  private iconTapAction(): ActionConfig {
    const config = this._config!;
    return config.icon_tap_action || config.icon_action || { action: defaultIconAction(config.entity) };
  }

  private hasIconAction(): boolean {
    const config = this._config!;
    return this.hasAction(this.iconTapAction()) || this.hasAction(config.icon_hold_action) || this.hasAction(config.icon_double_tap_action);
  }

  private actions(surface: ActionSurface): Record<HassAction, ActionConfig | undefined> {
    const config = this._config!;
    return surface === 'icon'
      ? { tap: this.iconTapAction(), hold: config.icon_hold_action, double_tap: config.icon_double_tap_action }
      : { tap: config.tap_action || { action: 'more-info' }, hold: config.hold_action, double_tap: config.double_tap_action };
  }

  private normalizeAction(action?: ActionConfig): ActionConfig | undefined {
    if (!action || action.action !== 'call-service') return action;
    const { service, service_data, ...rest } = action;
    return { ...rest, action: 'perform-action', perform_action: action.perform_action || service, data: action.data || service_data };
  }

  private fireAction(surface: ActionSurface, action: HassAction) {
    const actions = this.actions(surface);
    if (!this.hasAction(actions[action])) return;
    if (action === 'hold') navigator.vibrate?.(50);
    this.dispatchEvent(
      new CustomEvent('hass-action', {
        bubbles: true,
        composed: true,
        detail: {
          config: {
            entity: this._config?.entity,
            tap_action: this.normalizeAction(actions.tap),
            hold_action: this.normalizeAction(actions.hold),
            double_tap_action: this.normalizeAction(actions.double_tap),
          },
          action,
        },
      })
    );
  }

  /* ----------------------------- gestures ---------------------------- */

  private bindGestures(element: HTMLElement, surface: ActionSurface) {
    element.addEventListener('pointerdown', (ev) => this.onPointerDown(ev, surface, element));
    element.addEventListener('pointermove', (ev) => this.onPointerMove(ev, element));
    element.addEventListener('pointerup', (ev) => this.onPointerUp(ev, element));
    element.addEventListener('pointercancel', (ev) => this.onPointerCancel(ev));
    element.addEventListener('contextmenu', (ev) => {
      if (this._gesture || this.hasAction(this.actions(surface).hold)) ev.preventDefault();
    });
  }

  private onPointerDown(ev: PointerEvent, surface: ActionSurface, element: HTMLElement) {
    if (ev.button !== 0 || this._gesture) return;
    if (surface === 'icon') {
      if (!this.hasIconAction()) return; // the tile below handles it
      ev.stopPropagation();
    }
    const entity = this.entity;
    const slider = entity ? readSliderInfo(this._config, entity) : null;
    const canSlide = surface === 'tile' && !!entity && this.sliderControllable(entity, slider);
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
      rtl: getComputedStyle(this).direction === 'rtl',
      thumb,
      dragging: false,
      held: false,
      startValues,
    };
    // Mouse and pen are captured straight away; touch waits to know whether the user is scrolling.
    if (ev.pointerType !== 'touch') element.setPointerCapture?.(ev.pointerId);
    if (this.hasAction(this.actions(surface).hold)) {
      gesture.holdTimer = window.setTimeout(() => {
        if (this._gesture !== gesture || gesture.dragging) return;
        gesture.held = true;
        this.fireAction(surface, 'hold');
      }, HOLD_DELAY);
    }
    this._gesture = gesture;
    this.toggleAttribute('pressed', true);
  }

  private onPointerMove(ev: PointerEvent, element: HTMLElement) {
    const gesture = this._gesture;
    if (!gesture || gesture.pointerId !== ev.pointerId || gesture.held) return;
    const rtl = gesture.rtl;
    const dx = ev.clientX - gesture.startX;
    const dy = ev.clientY - gesture.startY;
    const along = gesture.vertical ? -dy : rtl ? -dx : dx;
    const across = gesture.vertical ? dx : dy;

    if (!gesture.dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
      if (!gesture.startValues || Math.abs(across) > Math.abs(along)) {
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
    const slider = entity ? readSliderInfo(this._config, entity) : null;
    if (!entity || !slider || !gesture.startValues) return;
    // Relative drag: the value moves with the finger, it never jumps to where the card was touched.
    const delta = (along / gesture.size) * (slider.max - slider.min);
    this._drag = this.moveThumb(gesture.startValues, gesture.thumb, gesture.startValues[gesture.thumb] + delta, slider);
    this.showValues(this._drag, slider, entity);
  }

  /** New values after moving one of them; the two ends of a range never cross. */
  private moveThumb(values: number[], thumb: number, value: number, slider: SliderInfo): number[] {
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
    if (this._gesture) window.clearTimeout(this._gesture.holdTimer);
    this._gesture = undefined;
    this._drag = undefined;
    this.toggleAttribute('pressed', false);
    this._root.querySelector('ha-card')?.classList.remove('dragging');
  }

  private handleTap(surface: ActionSurface) {
    if (!this.hasAction(this.actions(surface).double_tap)) {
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
    const slider = entity ? readSliderInfo(this._config, entity) : null;
    if (!entity || !slider || !this.sliderControllable(entity, slider)) return;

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
    this._drag = this.moveThumb(current, thumb, next, slider);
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
    const slider = entity ? readSliderInfo(this._config, entity) : null;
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
    this.callValueService(entity, slider.attribute, values).catch((err) => {
      this._pending = undefined;
      this.requestRender();
      this.dispatchEvent(
        new CustomEvent('hass-notification', { bubbles: true, composed: true, detail: { message: err?.message || String(err) } })
      );
    });
  }

  private async callValueService(entity: HassEntity, attribute: string, values: number[]) {
    const hass = this._hass!;
    const cfg = this._config?.slider || {};
    const value = values[values.length - 1];
    if (values.length > 1 && !cfg.service) {
      await hass.callService('climate', 'set_temperature', {
        entity_id: entity.entity_id,
        target_temp_low: values[0],
        target_temp_high: values[1],
      });
      return;
    }
    if (cfg.service) {
      const [domain, service] = cfg.service.split('.');
      const data = templateData(cfg.service_data || {}, value, entity);
      const hasTarget = ['entity_id', 'device_id', 'area_id', 'floor_id', 'label_id'].some((key) => key in data);
      await hass.callService(domain, service, hasTarget ? data : { entity_id: entity.entity_id, ...data });
      return;
    }
    const call = VALUE_SERVICES[attribute]?.(domainOf(entity.entity_id), value);
    if (call) await hass.callService(call[0], call[1], { entity_id: entity.entity_id, ...call[2] });
  }
}

function setProp(el: any, prop: string, value: any) {
  if (el && el[prop] !== value) el[prop] = value;
}

function setAttr(el: Element | undefined, name: string, value: string | null) {
  if (!el) return;
  if (value === null) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
  } else if (el.getAttribute(name) !== value) {
    el.setAttribute(name, value);
  }
}

const writtenStyles = new WeakMap<HTMLElement, Record<string, string>>();

function setStyle(el: HTMLElement | undefined, name: string, value: string) {
  if (!el) return;
  // Remember what was written instead of reading the style back, which is slower.
  const written = writtenStyles.get(el) || {};
  if (written[name] === value) return;
  written[name] = value;
  writtenStyles.set(el, written);
  if (value) el.style.setProperty(name, value);
  else el.style.removeProperty(name);
}

let sheet: CSSStyleSheet | undefined;

/** One stylesheet shared by every card instead of a copy in each one; a <style> tag where not supported. */
function sharedStyles(root: ShadowRoot): string {
  try {
    sheet ??= (() => {
      const s = new CSSStyleSheet();
      s.replaceSync(STYLES);
      return s;
    })();
    if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    return '';
  } catch (_err) {
    return `<style>${STYLES}</style>`;
  }
}

const STYLES = `
  :host {
    display: block;
    height: 100%;
    -webkit-tap-highlight-color: transparent;
  }
  ha-card {
    --tile-color: var(--state-inactive-color);
    -webkit-tap-highlight-color: transparent;
    position: relative;
    height: 100%;
    min-height: var(--row-height, 56px);
    overflow: hidden;
    box-sizing: border-box;
  }
  ha-card.active {
    --tile-color: var(--state-icon-color);
  }
  ha-card.vertical {
    min-height: calc(var(--row-height, 56px) * 2 + var(--row-gap, 8px));
  }
  ha-card {
    display: flex;
    flex-direction: column;
  }
  .main {
    position: relative;
    flex: 1;
    min-height: calc(var(--row-height, 56px) - 2 * var(--ha-card-border-width, 1px));
  }
  hui-card-features {
    --feature-color: var(--tile-color);
    padding: 0 var(--ha-space-3, 12px) var(--ha-space-3, 12px) var(--ha-space-3, 12px);
    box-sizing: border-box;
    margin: 0 calc(-1 * var(--ha-card-border-width, 1px)) calc(-1 * var(--ha-card-border-width, 1px));
    width: auto;
  }
  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    inset-inline-start: calc(var(--slider-start, 0) * 100%);
    inset-inline-end: calc((1 - var(--slider-end, 0)) * 100%);
    background-color: var(--tile-color);
    opacity: var(--tile-slider-fill-opacity, 0.2);
    transition: inset-inline-start 300ms ease-in-out, inset-inline-end 300ms ease-in-out, background-color 180ms ease-in-out;
    pointer-events: none;
  }
  ha-card.vertical-slider .fill {
    inset-inline-start: 0;
    inset-inline-end: 0;
    top: calc((1 - var(--slider-end, 0)) * 100%);
    bottom: calc(var(--slider-start, 0) * 100%);
    transition: top 300ms ease-in-out, bottom 300ms ease-in-out, background-color 180ms ease-in-out;
  }
  ha-card:not(.has-slider) .fill,
  ha-card.no-slider-color .fill {
    display: none;
  }
  ha-card.dragging .fill {
    transition: none;
  }
  .background {
    position: absolute;
    inset: 0;
    cursor: pointer;
    outline: none;
    user-select: none;
  }
  ha-card.controllable .background {
    touch-action: pan-y;
  }
  ha-card.controllable.vertical-slider .background {
    touch-action: pan-x;
  }
  .background::after {
    content: "";
    position: absolute;
    inset: 0;
    background-color: var(--tile-color);
    opacity: 0;
    transition: opacity 180ms ease-in-out;
    pointer-events: none;
  }
  @media (hover: hover) {
    .background:hover::after {
      opacity: 0.04;
    }
  }
  :host([pressed]) .background::after {
    opacity: 0.12;
  }
  .background:focus-visible {
    box-shadow: inset 0 0 0 2px var(--tile-color);
    border-radius: inherit;
  }
  .container {
    position: relative;
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 10px;
    height: calc(100% + 2 * var(--ha-card-border-width, 1px));
    margin: calc(-1 * var(--ha-card-border-width, 1px));
    padding: 0 10px;
    box-sizing: border-box;
    pointer-events: none;
  }
  ha-card.has-features .container {
    height: calc(100% + var(--ha-card-border-width, 1px));
    margin-bottom: 0;
  }
  ha-card.vertical .container {
    flex-direction: column;
    justify-content: center;
    text-align: center;
    padding: 10px var(--ha-space-2, 8px);
  }
  /* Same fixed info height as the built-in tile card in a sections grid */
  ha-card.vertical.fixed-info-height .container {
    gap: 2px;
    --_tile-info-fixed-gap: 2px;
    --_tile-info-fixed-primary-min-height: var(--ha-space-8);
    --_tile-info-fixed-min-height: var(--ha-space-12);
  }
  ha-tile-icon {
    --tile-icon-color: var(--tile-color);
    position: relative;
    flex: none;
    padding: 6px;
    margin: -6px;
  }
  ha-tile-icon[interactive] {
    pointer-events: auto;
    touch-action: manipulation;
  }
  ha-tile-icon.image {
    --tile-icon-border-radius: var(--ha-tile-icon-border-radius, var(--ha-picture-border-radius));
  }
  ha-tile-icon.image[data-domain="update"] {
    --tile-icon-border-radius: var(--ha-border-radius-square);
  }
  ha-tile-icon.image[data-domain="media_player"] {
    --tile-icon-border-radius: min(var(--ha-tile-icon-border-radius, var(--ha-border-radius-sm)), var(--ha-border-radius-sm));
  }
  ha-tile-icon[data-domain="alarm_control_panel"][data-state="pending"],
  ha-tile-icon[data-domain="alarm_control_panel"][data-state="arming"],
  ha-tile-icon[data-domain="alarm_control_panel"][data-state="triggered"],
  ha-tile-icon[data-domain="lock"][data-state="jammed"] {
    animation: pulse 1s infinite;
  }
  @keyframes pulse {
    0% { opacity: 1; }
    50% { opacity: 0; }
    100% { opacity: 1; }
  }
  ha-tile-icon:not(:defined) {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    color: var(--tile-color);
  }
  ha-tile-badge {
    position: absolute;
    top: 3px;
    right: 3px;
    inset-inline-end: 3px;
    inset-inline-start: initial;
    --tile-badge-background-color: var(--orange-color);
  }
  ha-tile-info {
    flex: 1;
    min-width: 0;
  }
  ha-card.vertical ha-tile-info {
    width: 100%;
    flex: none;
  }
  ha-tile-info:not(:defined) {
    display: flex;
    flex-direction: column;
  }
  .primary,
  .secondary {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  ha-tile-info:not(:defined) .primary {
    font-size: var(--ha-font-size-m, 14px);
    font-weight: var(--ha-font-weight-medium, 500);
    line-height: var(--ha-line-height-normal, 20px);
    color: var(--primary-text-color);
  }
  ha-tile-info:not(:defined) .secondary {
    font-size: var(--ha-font-size-s, 12px);
    line-height: var(--ha-line-height-condensed, 16px);
    color: var(--primary-text-color);
  }
  .slider-value {
    font-variant-numeric: tabular-nums;
  }
  [hidden] {
    display: none !important;
  }
  ha-card.warning {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 16px;
    color: var(--primary-text-color);
  }
  ha-card.warning ha-icon {
    color: var(--warning-color);
  }
  @media (prefers-reduced-motion: reduce) {
    .fill,
    .background::after {
      transition: none;
    }
  }
`;

if (!customElements.get('tile-slider-card-editor')) {
  customElements.define('tile-slider-card-editor', TileSliderCardEditor);
}
if (!customElements.get('tile-slider-card')) {
  customElements.define('tile-slider-card', TileSliderCard);
}

(window as any).customCards = (window as any).customCards || [];
if (!(window as any).customCards.some((card: any) => card.type === 'tile-slider-card')) {
  (window as any).customCards.push({
    type: 'tile-slider-card',
    name: 'Tile Slider Card',
    description: 'A tile card that is also a slider: lights, covers, fans, climate, media players and more.',
    preview: true,
    documentationURL: 'https://github.com/jjprz/tile-slider-card',
  });
}

// Exported for the tests in test/.
export {
  defaultIconAction,
  defaultRange,
  defaultSliderAttribute,
  readSliderInfo,
  snap,
  stateColorCss,
  stateContentHasTimestamp,
  templateData,
  t,
  STRINGS,
  HA_KEYS,
  VALUE_SERVICES,
  TileSliderCard,
  TileSliderCardEditor,
};
