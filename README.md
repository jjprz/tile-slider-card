# Tile Slider Card

A Home Assistant card that looks and behaves like the built-in **Tile** card, but the whole card is also a slider. Drag across it to dim a light, move a blind, set a temperature or change the volume, without spending an extra row on a slider feature.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="img/example-dark.png">
  <img alt="Tile Slider Card in the default light and dark themes" src="img/example-light.png">
</picture>

## Features

- **Built-in look.** It uses Home Assistant's own tile parts (`ha-tile-icon`, `ha-tile-info`, `state-display`), so icons, colors, badges, fonts and spacing match the Tile card and follow your theme.
- **Your language.** Every label that exists in Home Assistant is taken from Home Assistant itself, so the editor is translated into all its languages. The few texts that are specific to this card are included in 27 languages. Values are formatted in your language and units.
- **Same editor as the Tile card**, including **features** (buttons, mode selectors… under the card): name (with the entity name picker), icon, color, entity picture, state content, time format, vertical layout, and all six tap, hold and double-tap actions for the card and the icon. The default icon action is the same as the Tile card's (toggle for lights, fans, switches…, nothing for the rest).
- **A better slider:**
  - It follows your finger: dragging moves the value from where it was, it never jumps to the point you touched.
  - Vertical swipes scroll the page as usual; only horizontal drags move the slider.
  - While you drag, the state line shows the new value.
  - After you let go, it keeps the new value until Home Assistant confirms it, so it does not jump back and forth.
  - Tap, hold and double tap still work on the whole card.
  - Keyboard support (arrows, Page Up/Down, Home/End) and screen reader support (`role="slider"`).
  - Right-to-left languages are supported.
  - With the vertical layout, it can slide up and down (`slider.vertical`).
  - Climate in heat/cool mode: the slider shows the target range, and you drag either end.
- Lights and fans that are off can be turned on by sliding.
- Numeric sensors are shown as read-only bars.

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
| `light` | `brightness` | 0–100 % | `light.turn_on` |
| `cover` | `current_position` | 0–100 % | `cover.set_cover_position` |
| `valve` | `current_position` | 0–100 % | `valve.set_valve_position` |
| `fan` | `percentage` | 0–100 %, in the fan's own steps | `fan.set_percentage` |
| `climate`, `water_heater` | `temperature` | `min_temp`–`max_temp`, step `target_temp_step` | `set_temperature` |
| `humidifier` | `humidity` | `min_humidity`–`max_humidity` | `humidifier.set_humidity` |
| `media_player` | `volume_level` | 0–100 % | `media_player.volume_set` |
| `input_number`, `number` | state | the entity's `min`, `max` and `step` | `set_value` |
| numeric `sensor` | state | 0 to a round number above the value | read-only |

You can also pick another numeric attribute, for example `current_tilt_position` of a cover or `color_temp_kelvin` of a light.

## Options

All the options of the [Tile card](https://www.home-assistant.io/dashboards/tile/) are supported: `name`, `icon`, `color`, `show_entity_picture`, `hide_state`, `state_content`, `time_format`, `vertical`, `features` (always below the card, as the slider takes the inline place), `tap_action`, `hold_action`, `double_tap_action`, `icon_tap_action`, `icon_hold_action` and `icon_double_tap_action`.

Extra options:

| Option | Default | Description |
| --- | --- | --- |
| `hide_state_when_off` | `false` | Hides the state while the entity is off. |
| `hide_slider_when_off` | `false` | Hides the slider color while the entity is off. |
| `slider.enabled` | `true` | `false` hides the slider (editor: Mode → Hidden). |
| `slider.controllable` | `true` | `false` shows the value without letting you change it (editor: Mode → Show only). |
| `slider.vertical` | `false` | With `vertical: true`, slide up and down. Dragging on the card then doesn't scroll the page sideways. |
| `slider.value_source` | automatic | `state` or `attribute`. |
| `slider.attribute` | automatic | Numeric attribute to show and change. |
| `slider.entity` | the card's entity | Take the value from another entity, e.g. the power sensor of a plug. The card keeps the state, icon and actions of its own entity, and shows the value while that entity is on. |
| `slider.min` / `slider.max` / `slider.step` | from the entity | Range of the slider, in the entity's unit (brightness 0–255, volume 0–1). The editor shows brightness and volume in %. |
| `slider.service` | – | Action called instead of the default one, as `domain.action`. |
| `slider.service_data` | – | Data for that action. `{{ value }}` and `{{ entity_id }}` are replaced. Without a target, the card's entity is used. |

`hide_state` hides the state itself, but any attribute chosen in `state_content` is still shown.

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

- Like the Tile card, the icon only toggles entities that can be toggled. For covers, climate and similar entities the icon does nothing unless you set `icon_tap_action`.
- `climate` and `water_heater` now use `max_temp` as the top of the slider.

## Development

```bash
npm ci
npm run build   # writes dist/tile-slider-card.js
npm test        # unit tests
```

Code in `src/`:

| File | What it does |
| --- | --- |
| `tile-slider-card.ts` | Entry point: registers the card and the editor. |
| `card.ts` | The card: rendering, gestures and keyboard. |
| `model.ts` | Slider values, ranges and the actions that change them (no DOM). |
| `actions.ts` | Tap, hold and double tap actions (no DOM). |
| `colors.ts` | Active state and colors, as in Home Assistant's frontend. |
| `editor.ts`, `editor-schema.ts`, `editor-config.ts` | Visual editor, its form and the conversion between the form and the YAML. |
| `i18n.ts`, `strings.json` | Translations: Home Assistant's own texts first, then this card's. |
| `dom.ts`, `styles.ts`, `const.ts`, `types.ts` | Helpers, styles, constants and types. |

`tools/compare-with-tile.py` renders this card next to the built-in tile card in a real Home Assistant and fails if size, colors, positions or texts differ:

```bash
HA_URL=http://homeassistant.local:8123 HA_TOKEN=<long-lived token> python tools/compare-with-tile.py light.kitchen cover.blind
```

Texts specific to this card are in `src/strings.json`. Translations are welcome.

## License

MIT
