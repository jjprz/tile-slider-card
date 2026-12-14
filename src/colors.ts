// Adapted from the Home Assistant frontend (https://github.com/home-assistant/frontend),
// licensed under the Apache License 2.0 (see LICENSE-APACHE).
import { TIMESTAMP_STATE_DOMAINS, UNAVAILABLE_STATES, domainOf } from './const';
import { HassEntity } from './types';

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

export function stateColorCss(entity: HassEntity, active: boolean, state: string = entity.state): string | undefined {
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


/** Same rules as Home Assistant's stateActive(). */
export function stateActive(entity: HassEntity, state: string = entity.state): boolean {
  const domain = domainOf(entity.entity_id);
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
export function tileColor(entity: HassEntity, color?: string): string | undefined {
  const domain = domainOf(entity.entity_id);
  if (color && color !== 'state') {
    if (!stateActive(entity)) return undefined;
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
  return stateColorCss(entity, stateActive(entity));
}

/** State the entity will be in once the slider turns it on (light on, cover open…). */
function onState(entity: HassEntity): string {
  const attrs = entity.attributes || {};
  switch (domainOf(entity.entity_id)) {
    case 'cover':
    case 'valve':
      return 'open';
    case 'climate':
      return (attrs.hvac_modes || []).find((mode: string) => mode !== 'off') || 'heat';
    case 'humidifier':
      return 'on';
    case 'media_player':
      return 'playing';
    case 'water_heater':
      return (attrs.operation_list || []).find((mode: string) => mode !== 'off') || 'on';
    default:
      return 'on';
  }
}

/**
 * Color of the slider while it is being changed: the color the entity will have once it is on,
 * so sliding a light that is off is not grey until Home Assistant reports it on.
 */
export function slidingColor(entity: HassEntity, color?: string): string | undefined {
  if (stateActive(entity)) return tileColor(entity, color);
  if (color && color !== 'state') return THEME_COLORS.has(color) ? `var(--${color}-color)` : color;
  const state = onState(entity);
  return stateColorCss(entity, stateActive(entity, state), state);
}

const themeColor = (color: string) => (THEME_COLORS.has(color) ? `var(--${color}-color)` : color);

/** Color chosen in state_colors for the current state of color_entity (or of the card's entity). */
export function stateMappedColor(
  entity: HassEntity,
  config: { color_entity?: string; state_colors?: Record<string, string> } | undefined,
  states: Record<string, HassEntity> | undefined
): string | undefined {
  const map = config?.state_colors;
  if (!map) return undefined;
  const reference = config?.color_entity ? states?.[config.color_entity] : entity;
  const color = reference ? map[reference.state] : undefined;
  return color ? themeColor(color) : undefined;
}
