export const HOLD_DELAY = 500;
export const DOUBLE_TAP_DELAY = 250;
export const DRAG_THRESHOLD = 6;
/** On touch screens a drag must be longer and clearly along the slider, so scrolling never moves it. */
export const TOUCH_DRAG_THRESHOLD = 12;
export const TOUCH_DIRECTION_RATIO = 2;
/** Touches during a scroll, or this long after it, only stop the page: no tap, no drag. */
export const SCROLL_GUARD = 300;
/** Vertical sliders on touch: the finger must rest this long before sliding; a quick swipe scrolls the page. */
export const TOUCH_VERTICAL_ARM_DELAY = 200;
/** With that wait, hold needs a bit longer so there is time to start sliding. */
export const TOUCH_VERTICAL_HOLD_DELAY = 800;
export const PENDING_TIMEOUT = 5000;
/** Time the cover drawing takes to reach a new position, like the plain fill. */
export const COVER_MOVE = 300;
export const KEYBOARD_COMMIT_DELAY = 600;

export const OPTIONAL_ACTION_KEYS = ['hold_action', 'icon_hold_action', 'double_tap_action', 'icon_double_tap_action'] as const;

// Same lists Home Assistant's frontend uses for the tile card.
const DOMAINS_TOGGLE = new Set(['fan', 'input_boolean', 'light', 'switch', 'group', 'automation', 'humidifier', 'valve']);
export const TIMESTAMP_STATE_DOMAINS = new Set([
  'ai_task', 'button', 'conversation', 'event', 'image', 'infrared', 'input_button', 'notify',
  'radio_frequency', 'scene', 'stt', 'tag', 'tts', 'wake_word', 'datetime',
]);
export const TIMESTAMP_CONTENTS = ['last_updated', 'last_changed', 'last_triggered'];
export const UNAVAILABLE_STATES = ['unavailable', 'unknown'];

export const domainOf = (entityId?: string) => (entityId || '').split('.')[0];

export function defaultIconAction(entityId?: string): string {
  if (!entityId) return 'more-info';
  const domain = domainOf(entityId);
  return DOMAINS_TOGGLE.has(domain) || ['button', 'input_button', 'scene'].includes(domain) ? 'toggle' : 'none';
}

/** Editor fields for one color per state (state_colors). */
export const STATE_COLOR_PREFIX = 'state_color__';
