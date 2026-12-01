import { HomeAssistant } from './types';

import strings from './strings.json';


// Labels Home Assistant already translates into every language it supports.
export const EDITOR = 'ui.panel.lovelace.editor.card';
export const HA_KEYS: Record<string, string> = {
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
  slider: 'ui.dialogs.helper_settings.input_number.slider',
  step: 'ui.dialogs.helper_settings.input_number.step',
  service_data: 'ui.components.service-control.action_data',
  icon_action: 'ui.components.selectors.selector.types.icon',
};

// Only the texts that exist in this card and not in Home Assistant, in src/strings.json.
export const STRINGS: Record<string, Record<string, string>> = strings;

export function languageOf(hass?: HomeAssistant): string {
  return String(hass?.locale?.language || hass?.language || (typeof navigator !== 'undefined' ? navigator.language : 'en') || 'en');
}

export function ownString(hass: HomeAssistant | undefined, key: string): string | undefined {
  const full = languageOf(hass).toLowerCase();
  const base = full.split('-')[0];
  return STRINGS[full]?.[key] ?? STRINGS[base]?.[key] ?? STRINGS.en[key];
}

/** Home Assistant's own translation first, then this card's texts, then the key. */
export function t(hass: HomeAssistant | undefined, key: string): string {
  const haKey = HA_KEYS[key];
  if (haKey && hass?.localize) {
    const text = hass.localize(haKey);
    if (text && text !== haKey) return text;
  }
  return ownString(hass, key) ?? key;
}

/** Space before the percent sign, with the same rule as Home Assistant (blank_before_percent.ts). */
export function blankBeforePercent(language: string): string {
  return ['cs', 'de', 'fi', 'fr', 'sk', 'sv'].includes(language.split('-')[0]) ? '\u00A0' : '';
}
