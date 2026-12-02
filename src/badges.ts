import { stateActive, stateColorCss } from './colors';
import { domainOf } from './const';
import { HassEntity, HomeAssistant } from './types';

/** Badge on the icon, with the same rules as the built-in tile card (tile/badges/*.ts). */
export type TileBadge = {
  color: string;
  /** mdi icon, or an attribute whose icon Home Assistant draws (ha-attribute-icon). */
  icon?: string;
  attribute?: string;
  label?: string;
};

const CLIMATE_HVAC_ACTION_TO_MODE: Record<string, string> = {
  cooling: 'cool',
  defrosting: 'heat',
  drying: 'dry',
  fan: 'fan_only',
  heating: 'heat',
  idle: 'off',
  off: 'off',
  preheating: 'heat',
};

const HUMIDIFIER_ACTION_MODE: Record<string, string> = { drying: 'on', humidifying: 'on', idle: 'off', off: 'off' };

const colorFor = (entity: HassEntity, state: string) => stateColorCss(entity, stateActive(entity, state), state) || 'var(--state-icon-color)';

function zoneOf(entity: HassEntity, hass: HomeAssistant): HassEntity | undefined {
  const state = entity.state;
  if (state === 'home' || state === 'not_home') return undefined;
  const ids: string[] = [...(entity.attributes?.in_zones ?? []), ...Object.keys(hass.states).filter((id) => id.startsWith('zone.'))];
  return ids
    .map((id) => hass.states[id])
    .find((zone) => {
      if (!zone) return false;
      const name = zone.entity_id === 'zone.home' ? 'home' : zone.attributes?.friendly_name ?? zone.entity_id.split('.')[1].replace(/_/g, ' ');
      return state === name;
    });
}

export function tileBadge(entity: HassEntity, hass: HomeAssistant | undefined): TileBadge | undefined {
  if (entity.state === 'unknown') return undefined;
  if (entity.state === 'unavailable') return { color: 'var(--orange-color)', icon: 'mdi:exclamation-thick' };
  switch (domainOf(entity.entity_id)) {
    case 'person':
    case 'device_tracker': {
      if (!hass) return undefined;
      const zoneIcon = zoneOf(entity, hass)?.attributes?.icon;
      return {
        color: stateColorCss(entity, stateActive(entity)) || 'var(--state-icon-color)',
        icon: zoneIcon || (entity.state === 'not_home' ? 'mdi:home-export-outline' : 'mdi:home'),
      };
    }
    case 'climate': {
      const action = entity.attributes?.hvac_action;
      if (!action || action === 'off') return undefined;
      return {
        color: colorFor(entity, CLIMATE_HVAC_ACTION_TO_MODE[action] ?? action),
        attribute: 'hvac_action',
        label: hass?.formatEntityAttributeValue?.(entity, 'hvac_action'),
      };
    }
    case 'humidifier': {
      const action = entity.attributes?.action;
      if (!action || action === 'off') return undefined;
      return {
        color: colorFor(entity, HUMIDIFIER_ACTION_MODE[action] ?? action),
        attribute: 'action',
        label: hass?.formatEntityAttributeValue?.(entity, 'action'),
      };
    }
    default:
      return undefined;
  }
}
