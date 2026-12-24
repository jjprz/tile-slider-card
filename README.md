# Tile Slider Card

[Español](README.es.md) · [Changelog](CHANGELOG.md)

A Home Assistant card that looks and behaves like the built-in **Tile** card, but the whole card is also a slider. Drag across it to dim a light, move a blind, set a temperature or change the volume, without spending an extra row on a slider feature.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="img/example-dark.png">
  <img alt="Tile Slider Card in the default light and dark themes" src="img/example-light.png">
</picture>

## Features

- **Built-in look.** It uses Home Assistant's own tile parts (`ha-tile-icon`, `ha-tile-info`, `state-display`), so icons, colors, badges, fonts and spacing match the Tile card and follow your theme.
- **Your language.** Every label that exists in Home Assistant is taken from Home Assistant itself, so the editor is translated into all its languages. The few texts that are specific to this card are translated into every language Home Assistant offers (65). Values are formatted in your language and units.
- **Same editor as the Tile card**, including **features** (buttons, mode selectors… under the card): name (with the entity name picker), icon, color, entity picture, state content, time format, vertical layout, and all six tap, hold and double-tap actions for the card and the icon. The default icon action is the same as the Tile card's (toggle for lights, fans, switches…, nothing for the rest).
- **A better slider:**
  - It follows your finger: dragging moves the value from where it was, it never jumps to the point you touched.
  - Vertical swipes scroll the page as usual; only horizontal drags move the slider.
  - While you drag, the state line shows the new value. The bar moves smoothly with your finger; with a step (e.g. 5 %), the text and the value sent go by steps and the bar settles on the step when you let go.
  - After you let go, the bar and the text keep the new value until the device confirms it, so they don't jump back to the old one for a few seconds.
  - Tap, hold and double tap still work on the whole card. A drag that starts on the icon also moves the slider.
  - Keyboard support (arrows, Page Up/Down, Home/End) and screen reader support (`role="slider"`).
  - Right-to-left languages are supported.
  - It can slide up and down (`slider.vertical`), with either layout: the bar fills from the bottom. Handy for covers.
  - Climate in heat/cool mode: the slider shows the target range, and you drag either end.
- **Only what the device accepts.** Like Home Assistant, the card reads the entity's supported features: a light that only turns on and off, a fan without speed or a cover without set position get no slider (or a read-only one).
- Lights and fans that are off can be turned on by sliding.
- **Value from another entity**, for example a plug card that shows the power of its sensor while on.
- Numeric sensors are shown as read-only bars.
- **Light on resources:** it only writes what changed, all cards share one stylesheet and the file is minified (about 20 KB compressed).

## Installation

### Marketplace (HACS)

[![Open in your Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=jjprz&repository=tile-slider-card&category=plugin)

Search for **Tile Slider Card**, install it and reload the browser.

Until it is listed, add `https://github.com/jjprz/tile-slider-card` as a custom repository of type **Dashboard**.

### Manual

1. Download `tile-slider-card.js` from the [latest release](https://github.com/jjprz/tile-slider-card/releases/latest) and copy it to `/config/www/`.
2. Add it under **Settings → Dashboards → ⋮ → Resources** as `/local/tile-slider-card.js` (JavaScript module).

Requires Home Assistant 2025.11 or newer.

## Usage

Add it from the card picker (**Tile Slider Card**) or in YAML:

```yaml
type: custom:tile-slider-card
entity: light.living_room
```

The card chooses what to slide from the entity:

| Domain | Slider value | Range | Action |
| --- | --- | --- | --- |
| `light` (dimmable) | `brightness` | 0–100 % (0 turns it off) | `light.turn_on` |
| `cover` (with set position) | `current_position` | 0–100 % | `cover.set_cover_position` |
| `valve` (with set position) | `current_position` | 0–100 % | `valve.set_valve_position` |
| `fan` (with speed) | `percentage` | 0–100 %, in the fan's own steps | `fan.set_percentage` |
| `climate`, `water_heater` | `temperature` | `min_temp`–`max_temp`, step `target_temp_step` (0.5 °C or 1 °F if not set) | `set_temperature` |
| `climate` in heat/cool mode | `target_temp_low` and `target_temp_high` | as above | `climate.set_temperature` |
| `humidifier` | `humidity` | `min_humidity`–`max_humidity` | `humidifier.set_humidity` |
| `media_player` (while on) | `volume_level` | 0–100 % | `media_player.volume_set` |
| `input_number`, `number` | state | the entity's `min`, `max` and `step` | `set_value` |
| numeric `sensor` | state | 0 to a round number above the value | read-only |

You can also pick another numeric attribute, for example `current_tilt_position` of a cover or `color_temp_kelvin` of a light.

## Editor

The editor is the Tile card's one, with the same **Content**, **Interactions** and **Features** groups, plus a **Slider** group:

| Field | What it does |
| --- | --- |
| Mode | **Can slide**, **Show only** (a read-only bar) or **Hidden**. Sensors only offer the last two. |
| Value entity | Optional. Takes the value from another entity (see `slider.entity`). |
| Value | The state or one of the numeric attributes. The default one comes first. |
| Minimum, Maximum, Step | With the unit inside the field (%, °C, W…). Empty means the entity's own value, shown in grey. Values are kept within the device's limits, and a note appears if the maximum is not above the minimum. Step only appears when the card can slide. Brightness and volume are in %. |
| No slider color when off | Hides the bar while the entity is off. |
| Show value mark | Optional mark at the end of the fill (`slider.show_handle`). |
| Slide up and down | Fills from the bottom; good for covers. |
| Custom action | Picked from the actions of your Home Assistant, with **Action data** once one is chosen. |

Options that don't apply are hidden, and the YAML is kept as clean as the Tile card's: default values are not written.

## Options

All the options of the [Tile card](https://www.home-assistant.io/dashboards/tile/) are supported: `name`, `icon`, `color`, `show_entity_picture`, `hide_state`, `state_content`, `time_format`, `vertical`, `features` and `features_position` (`inline` puts the first feature on the right of the row, the slider keeps the rest), `tap_action`, `hold_action`, `double_tap_action`, `icon_tap_action`, `icon_hold_action` and `icon_double_tap_action`.

Extra options:

| Option | Default | Description |
| --- | --- | --- |
| `color_entity` | – | Entity whose state picks the color from `state_colors` (the card's own entity if not set). |
| `state_colors` | – | A color for each state, e.g. `heating: red`. The editor shows one color picker per state when the entity has a known list of states. States without a color keep the normal one, and the card is still grey while its entity is off. |
| `badge_entity` | – | Small badge on the icon with the state icon of this entity, e.g. what a water heater is doing. Shown only while the card's entity is on, in the card's color. Replaces the automatic badge. |
| `hide_badge` | `false` | No badge at all, not even the automatic one (climate action, humidifier action, person zone). |
| `countdown_duration` | – | Countdown while the entity is on: an entity with the length (e.g. an `input_number` in minutes; seconds or hours if that is its unit) or a number of minutes. The state line shows the time left (`Open · 3:42`), counted from when the entity turned on. Without a slider of its own, the card also shows it as a read-only bar that shrinks to the start. |
| `icon_off` | – | Icon while the entity is off (closed, idle…), e.g. `mdi:hvac-off`. |
| `hide_state_when_off` | `false` | Hides the whole state line (state and attributes) while the entity is off. |
| `hide_slider_when_off` | `false` | Hides the slider color while the entity is off. |
| `slider.enabled` | `true` | `false` hides the slider (editor: Mode → Hidden). |
| `slider.controllable` | `true` | `false` shows the value without letting you change it (editor: Mode → Show only). |
| `slider.show_handle` | `false` | While sliding, a mark at the end of the fill in the card's color, like Home Assistant's sliders. |
| `cover_drawing` | `false` | Covers only. Draws the blind, awning, curtain, garage door… by its device class, like Home Assistant, instead of the plain fill. The slider then follows the way the cover moves (`slider.vertical` is ignored). |
| `slider.vertical` | `false` | Slide up and down, with either layout. Dragging on the card then doesn't scroll the page sideways. |
| `slider.value_source` | automatic | `state` or `attribute`. |
| `slider.attribute` | automatic | Numeric attribute to show and change. |
| `slider.entity` | the card's entity | Take the value from another entity, e.g. the power sensor of a plug. The card keeps the state, icon and actions of its own entity, and shows the value while that entity is on. |
| `slider.min` / `slider.max` / `slider.step` | from the entity | Range of the slider, in the entity's unit (brightness 0–255, volume 0–1). The editor shows brightness and volume in %. `step` is in the same unit: 5 % brightness is `12.75`, 5 % volume is `0.05`. `min` and `max` can also be an attribute of the entity (YAML), e.g. `max: temperature` so a water heater's current temperature fills up to its target. |
| `slider.sensitivity` | `1` | How fast the value follows the finger. `1`: dragging across the whole card goes through the whole range. `0.5`: twice as far for the same change, for finer control on small cards. From `0.1` to `3`. |
| `slider.service` | – | Action called instead of the default one, as `domain.action`. |
| `slider.service_data` | – | Data for that action. `{{ value }}` and `{{ entity_id }}` are replaced. Without a target, the card's entity is used. |

`hide_state` hides the whole state line, as in the Tile card. "When off" options apply to any inactive state (off, closed, idle…), the same rule Home Assistant uses for the grey color.

## Examples

Blind with its position on the state line, opening the details on hold:

```yaml
type: custom:tile-slider-card
entity: cover.bedroom_blind
state_content:
  - state
  - current_position
hold_action:
  action: more-info
```

Thermostat that shows the target but can't be changed from the card:

```yaml
type: custom:tile-slider-card
entity: climate.living_room
state_content:
  - current_temperature
  - temperature
slider:
  controllable: false
```

Power sensor as a bar from 0 to 3,000 W:

```yaml
type: custom:tile-slider-card
entity: sensor.washing_machine_power
slider:
  max: 3000
```

Blind that slides to a position, with open/stop/close buttons on the same row:

```yaml
type: custom:tile-slider-card
entity: cover.living_room_blind
features:
  - type: cover-open-close
features_position: inline
```

Water heater colored by the state of another sensor (red while heating, cyan otherwise), with that state as a badge on the icon:

```yaml
type: custom:tile-slider-card
entity: water_heater.boiler
color_entity: sensor.boiler_status
badge_entity: sensor.boiler_status
state_colors:
  heating: red
  keeping_warm: cyan
  standby: cyan
```

Irrigation valve with the time left while open:

```yaml
type: custom:tile-slider-card
entity: valve.garden
countdown_duration: input_number.garden_watering_minutes
```

Plug that shows its power while on (and "Off" with a grey icon while off):

```yaml
type: custom:tile-slider-card
entity: switch.plug
slider:
  entity: sensor.plug_power
  max: 2000
```

Custom action:

```yaml
type: custom:tile-slider-card
entity: input_number.radio_volume
slider:
  service: script.set_radio_volume
  service_data:
    volume: "{{ value }}"
```

## Theming

| Variable | Default | Description |
| --- | --- | --- |
| `--tile-slider-fill-opacity` | `0.2` | Opacity of the slider fill. |

## Upgrading from 0.x

Existing cards keep working. Options of older versions (`state.show`, `display_attribute*`, `attributes`, `icon_action`, `features_position`) are still read, and the editor removes them the next time you save the card.

Two changes to be aware of:

- `hide_state` hides the whole state line, as in the Tile card (before, attributes in `state_content` were still shown). To show only attributes, leave `hide_state` off and choose them in `state_content`.
- Like the Tile card, the icon only toggles entities that can be toggled. For covers, climate and similar entities the icon does nothing unless you set `icon_tap_action`.
- `climate` and `water_heater` now use `max_temp` as the top of the slider.
- Lights that only turn on and off, fans without speed and media players that are off no longer show a slider that did nothing.

See the [changelog](CHANGELOG.md) for every change.

## Development

```bash
npm ci
npm run build   # writes dist/tile-slider-card.js
npm test        # build and unit tests (node --test)
```

The CI checks the HACS requirements, TypeScript in strict mode, the tests and that `dist/` is up to date.

Code in `src/`:

| File | What it does |
| --- | --- |
| `tile-slider-card.ts` | Entry point: registers the card and the editor. |
| `card.ts` | The card: rendering, gestures and keyboard. |
| `model.ts` | Slider values, ranges and the actions that change them (no DOM). |
| `actions.ts` | Tap, hold and double tap actions (no DOM). |
| `colors.ts` | Active state and colors, as in Home Assistant's frontend. |
| `covers.ts` | Drawings of `cover_drawing` by type of cover, adapted from Home Assistant's frontend. |
| `badges.ts` | Badge on the icon, with the same rules as the built-in tile card. |
| `countdown.ts` | Countdown: length, time left and the bar (no DOM). |
| `editor.ts`, `editor-schema.ts`, `editor-config.ts` | Visual editor, its form and the conversion between the form and the YAML. |
| `i18n.ts`, `strings.json` | Translations: Home Assistant's own texts first, then this card's. |
| `dom.ts`, `styles.ts`, `const.ts`, `types.ts` | Helpers, styles, constants and types. |

`tools/compare-with-tile.py` renders this card next to the built-in tile card in a real Home Assistant and fails if size, colors, positions or texts differ. It needs Python Playwright and Chromium, and is worth running after each Home Assistant update:

```bash
HA_URL=http://homeassistant.local:8123 HA_TOKEN=<long-lived token> python tools/compare-with-tile.py light.kitchen cover.blind
```

Texts specific to this card are in `src/strings.json`. Translations are welcome.

## License

MIT, except `src/colors.ts` and `src/covers.ts`, which are adapted from the Home Assistant frontend and licensed under the Apache License 2.0 (see [LICENSE-APACHE](LICENSE-APACHE)).
