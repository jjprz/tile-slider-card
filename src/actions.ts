import { defaultIconAction } from './const';
import { ActionConfig, ActionSurface, HassAction, TileSliderCardConfig } from './types';

export function hasAction(action?: ActionConfig): boolean {
  return !!action?.action && action.action !== 'none';
}

/** Icon tap action, with the same default as the built-in tile card. */
export function iconTapAction(config: TileSliderCardConfig): ActionConfig {
  return config.icon_tap_action || config.icon_action || { action: defaultIconAction(config.entity) };
}

export function hasIconAction(config: TileSliderCardConfig): boolean {
  return hasAction(iconTapAction(config)) || hasAction(config.icon_hold_action) || hasAction(config.icon_double_tap_action);
}

export function surfaceActions(config: TileSliderCardConfig, surface: ActionSurface): Record<HassAction, ActionConfig | undefined> {
  return surface === 'icon'
    ? { tap: iconTapAction(config), hold: config.icon_hold_action, double_tap: config.icon_double_tap_action }
    : { tap: config.tap_action || { action: 'more-info' }, hold: config.hold_action, double_tap: config.double_tap_action };
}

/** Old `call-service` actions written as `perform-action`. */
export function normalizeAction(action?: ActionConfig): ActionConfig | undefined {
  if (!action || action.action !== 'call-service') return action;
  const { service, service_data, ...rest } = action;
  return { ...rest, action: 'perform-action', perform_action: action.perform_action || service, data: action.data || service_data };
}

/** Config of the `hass-action` event Home Assistant handles. */
export function actionEventConfig(config: TileSliderCardConfig, surface: ActionSurface) {
  const actions = surfaceActions(config, surface);
  return {
    entity: config.entity,
    tap_action: normalizeAction(actions.tap),
    hold_action: normalizeAction(actions.hold),
    double_tap_action: normalizeAction(actions.double_tap),
  };
}
