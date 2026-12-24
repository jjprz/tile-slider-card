export type HassEntity = {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
  last_changed?: string;
};

export type EntityNameItem =
  | string
  | { type: 'text'; text: string }
  | { type: 'entity' | 'device' | 'area' | 'floor' };

export type EntityNameConfig = string | EntityNameItem | EntityNameItem[];

export type HomeAssistant = {
  states: Record<string, HassEntity>;
  entities?: Record<string, any>;
  devices?: Record<string, any>;
  areas?: Record<string, any>;
  locale?: { language: string };
  themes?: { darkMode?: boolean };
  language?: string;
  callService: (domain: string, service: string, data?: Record<string, any>) => Promise<any>;
  localize?: (key: string, ...args: any[]) => string;
  formatEntityState?: (stateObj: HassEntity, state?: string) => string;
  formatEntityName?: (stateObj: HassEntity, name: EntityNameConfig | undefined, options?: any) => string;
  formatEntityAttributeName?: (stateObj: HassEntity, attribute: string) => string;
  formatEntityAttributeValue?: (stateObj: HassEntity, attribute: string, value?: any) => string;
  hassUrl?: (path: string) => string;
};

export type AttributeConfig = string | { attribute: string };

export type SliderValueSource = 'state' | 'attribute';

export type SliderConfig = {
  enabled?: boolean;
  controllable?: boolean;
  value_source?: SliderValueSource;
  attribute?: string;
  /** A number, or the name of an attribute of the value entity (e.g. max: temperature). */
  min?: number | string;
  max?: number | string;
  step?: number;
  service?: string;
  service_data?: Record<string, any>;
  vertical?: boolean;
  /** Mark at the end of the fill, like Home Assistant's sliders. */
  show_handle?: boolean;
  /** Entity the slider reads and changes, when it is not the card's entity. */
  entity?: string;
  /** How fast the value follows the finger: 1 = the whole card is the whole range, 0.5 = half as fast. */
  sensitivity?: number;
};

export type ActionConfig = {
  action?: string;
  service?: string;
  service_data?: Record<string, any>;
  perform_action?: string;
  data?: Record<string, any>;
  [key: string]: any;
};

export type TileSliderCardConfig = {
  type: string;
  entity?: string;
  name?: EntityNameConfig;
  icon?: string;
  /** Icon while the entity is off (closed, idle…). */
  icon_off?: string;
  color?: string;
  /** Entity whose state picks the color from state_colors (the card's entity if not set). */
  color_entity?: string;
  /** Badge on the icon with the state icon of another entity (e.g. what a water heater is doing). */
  badge_entity?: string;
  /** No badge at all, not even the automatic one of climate, humidifier or person. */
  hide_badge?: boolean;
  /** Countdown while on: minutes, or an entity with the length (e.g. an input_number), counted from when it turned on. */
  countdown_duration?: number | string;
  /** Color for each state of color_entity, e.g. { heating: 'red', keeping_warm: 'cyan' }. */
  state_colors?: Record<string, string>;
  show_entity_picture?: boolean;
  hide_state?: boolean;
  hide_state_when_off?: boolean;
  hide_slider_when_off?: boolean;
  vertical?: boolean;
  /** Covers: draw the blind, awning, curtain, door… by its device class, like Home Assistant, instead of the plain fill. */
  cover_drawing?: boolean;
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

export type TileSliderCardEditorData = TileSliderCardConfig & { content_layout?: 'horizontal' | 'vertical' };

export type HassAction = 'tap' | 'hold' | 'double_tap';
export type ActionSurface = 'tile' | 'icon';

/** values: one value, or [low, high] for a climate with a target range. */
export type SliderInfo = { attribute: string; value: number; values: number[]; min: number; max: number; step: number };
