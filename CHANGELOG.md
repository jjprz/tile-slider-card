# Changelog

## 1.16.0

- New option **Realistic drawing** (`cover_drawing`), for covers: instead of the plain fill, the card draws the blind, shutter, shade, awning, curtain, garage door, gate or door by its device class, with the same shapes and colors as Home Assistant's own cover control. It works with any layout and size, e.g. two tall cards (`vertical: true`, 3 columns) side by side. The slider follows the way each one moves: up for blinds, down for awnings, sideways for curtains and gates.
- License: `src/covers.ts` is adapted from the Home Assistant frontend (Apache License 2.0, `LICENSE-APACHE`).

## 1.15.2

- Fix: with `badge_entity`, an unavailable entity now shows the orange unavailable badge, as the built-in tile card does, instead of no badge.

## 1.15.1

- License: `src/colors.ts` is adapted from the Home Assistant frontend, so the repository now includes the Apache License 2.0 for that file (`LICENSE-APACHE`). The rest of the card stays MIT.

## 1.15.0

- Touch screens: vertical sliders (`slider.vertical`) no longer block page scrolling. A quick swipe scrolls the page; rest the finger for 200 ms (short vibration) and then slide to move the value. Hold on those cards takes 800 ms.

## 1.14.0

- Touch screens: touches while the page is scrolling (or within 300 ms after) only stop the scroll; they no longer tap or slide.
- Touch screens: a drag needs 12 px and must be clearly along the slider (twice as much as across), so scrolling no longer moves it by accident.

## 1.13.1

- The vertical slider fills from the bottom again (the value that is shown), as in 1.12.0.

## 1.13.0

- `slider.vertical` now works with the horizontal layout too, and colors the part above the value, like a cover coming down from the top.
- Smooth dragging: the bar follows your finger continuously; with a step, the text and the value sent still go by steps and the bar settles on the step when you let go.

## 1.12.0

- `slider.min` and `slider.max` can be the name of an attribute of the entity, e.g. `max: temperature`: a water heater's current temperature fills the card up to its target temperature. The editor keeps the attribute and shows an attribute picker for it.

## 1.11.0

- New option **Countdown** (`countdown_duration`): while the entity is on, the state line shows the time left (`Open · 3:42`), counted from when it turned on. Cards without a slider of their own also show it as a read-only bar that shrinks to the start. The length comes from an entity (e.g. an `input_number` in minutes, or seconds/hours by its unit) or a number of minutes in YAML.

## 1.10.0

- New option **Badge by entity** (`badge_entity`): the small badge on the icon shows the state icon of another entity, e.g. what a water heater is doing according to its status sensor. Shown only while the card's entity is on, in the card's color.
- New option **Hide badge** (`hide_badge`): no badge at all, not even the automatic one of climate, humidifier or person.

## 1.9.0

- New options **Color by entity** (`color_entity`) and **Colors by state** (`state_colors`): a color for each state of another entity (or of the card's own entity), e.g. a water heater red while its status sensor says heating. One color picker per state in the editor, with Home Assistant's names for the states.

## 1.8.0

- **Hide state** now hides the whole state line, as in the built-in tile card (before, attributes in `state_content` were still shown). To show only attributes, choose them in `state_content` without the state. As in the tile card editor, State content is not offered while the state is hidden.
- **Hide state when off** and **No slider color when off** apply to any inactive state (off, closed, idle, standby…), the same rule as the grey color.

## 1.7.1

- **Hide state when off** now hides the whole state line while off (state and attributes, e.g. the target temperature), so a single card looks like an "off" card with no state.

## 1.7.0

- New option **Icon when off** (`icon_off`): another icon while the entity is off, e.g. `mdi:hvac-off` for an air conditioner.
- Fix: the editor showed a console error when it opened (Home Assistant's form rendered before having its fields).

## 1.6.4

- Smaller file (144 → 117 KB): texts in other scripts are stored as UTF-8 instead of `\u` escapes.

## 1.6.3

- Fix: the fill could take the color of a theme variable with the same name (for example purple instead of the light's amber in Catppuccin). The card's CSS variables now have their own names.

## 1.6.2

- Sliding an entity that is off (a light off, a closed blind…) colors the fill and the mark with its "on" color right away, instead of grey until Home Assistant reports it on. Also with "No slider color when off".

## 1.6.1

- The value mark is in the card's color and only shows while sliding.
- A drag that starts on the icon now moves the slider; a tap on the icon still runs its action.

## 1.6.0

- New option **Show value mark** (`slider.show_handle`): a white mark at the end of the fill, like Home Assistant's sliders, below the texts. Off by default.

## 1.5.4

- Same badges on the icon as the built-in tile card: what a climate or humidifier is doing (heating, cooling, idle…) in the color of that mode, and the zone of a person or device tracker (home, away or the zone's icon).

## 1.5.3

- Same animations as the built-in tile card: Home Assistant's ripple when hovering and pressing (it grows from where you touch, with the same touch delay), the same focus ring on the card border, and the same 180 ms border and shadow transitions.
- No ripple while sliding, and none when tapping the card does nothing and it can't slide.

## 1.5.2

- "Hide state when off" next to "Hide state" in the editor (it disappears when the state is always hidden).

## 1.5.1

- Minimum, maximum and step back on one row.

## 1.5.0

- Features position, as in the built-in tile card: **Inline** puts the first feature on the right of the row (the slider keeps the rest) and the others below in two columns. Same sizes as the built-in tile card; not available with the vertical layout.

## 1.4.2

- The Value list no longer offers attributes that are not values (supported features, limits and steps of other values).

## 1.4.1

- Minimum, maximum and step in the editor: the unit is inside the field (%, °C, W…), the entity's own value is shown in grey when empty, values are kept within the device's limits, and a note appears if the maximum is not above the minimum.
- Step only appears when the card can slide.

## 1.4.0

- The card's own texts are now in every language Home Assistant offers (65, with Brazilian Portuguese, Serbian in Latin script and Norwegian Nynorsk as their own).
- More labels taken from Home Assistant itself (Slider, Step size, Action data, Icon), so they follow its translations.
- Labels Home Assistant only has in its settings pages (not loaded in dashboards) are no longer used.

## 1.3.1

- Space before the percent sign only in the languages that use it, with the same rule as Home Assistant (`0%` in English, `0 %` in French).

## 1.3.0

- New `slider.entity` option ("Value entity" in the editor): take the value from another entity, e.g. a plug that shows the power of its sensor while on, with the plug's own state, icon and actions.

## 1.2.4

- After letting go, the state line shows the new value until the device confirms it, instead of the old one for a few seconds.
- Values are written by Home Assistant's own formatter (`47%`, not `47 %`).

## 1.2.3

- Only values the device accepts can be slid, read from its supported features: lights that only turn on and off, fans without speed, covers without set position and media players without volume set no longer show a slider that does nothing.
- Media players that are off no longer show an empty volume bar.
- A climate target range needs the target range feature.

## 1.2.2

- Code split into modules, more tests and TypeScript strict mode. No change in behavior.

## 1.2.1

- Faster updates: only what changed is written, so there is no style or layout work when nothing visible changes.
- One stylesheet shared by all cards and a minified file (68 KB, about 20 KB compressed).

## 1.2.0

- Simpler **Slider** group in the editor: one **Mode** selector (can slide, show only, hidden), one **Value** list, brightness and volume limits in percent, custom action picked from a list.
- "No slider color when off" moved to the Slider group.

## 1.1.0

- Features under the card, with the built-in features editor.
- Vertical slider for the vertical layout (`slider.vertical`).
- Climate in heat/cool mode: drag either end of the target range.
- Same state line, configuration error and warnings as the built-in tile card.
- Card texts in 27 languages.
- Unit tests and a tool to compare the card with the built-in tile card.

## 1.0.1

- Same colors, sizes, spacing and grid options as the built-in tile card.

## 1.0.0

- Built with Home Assistant's own tile parts (`ha-tile-icon`, `ha-tile-info`, `state-display`) and translations.
- Tile card options: `time_format`, default icon action per domain, clean YAML.
- New slider: follows your finger, lets the page scroll, shows the value while dragging, keeps the new value until confirmed, tap, hold and double tap on the whole card, keyboard and screen reader support, right-to-left.
- More domains: valve, humidifier and media player volume; number ranges from the entity.
- HACS validation, license and documentation.
