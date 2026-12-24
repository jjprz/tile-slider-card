// Unit tests: node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Minimal browser globals so the card module can be loaded in Node.
globalThis.HTMLElement = class {};
globalThis.window = globalThis;
globalThis.customElements = { get: () => undefined, define: () => {}, whenDefined: () => Promise.resolve() };
globalThis.navigator ??= { language: 'en' };

const m = await import('../dist/tile-slider-card.js');
const e = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes });

test('default slider attribute per domain', () => {
  assert.equal(m.defaultSliderAttribute(e('light.a', 'on')), 'brightness');
  assert.equal(m.defaultSliderAttribute(e('cover.a', 'open')), 'current_position');
  assert.equal(m.defaultSliderAttribute(e('valve.a', 'open')), 'current_position');
  assert.equal(m.defaultSliderAttribute(e('media_player.a', 'playing')), 'volume_level');
  assert.equal(m.defaultSliderAttribute(e('number.a', '3')), 'state');
  assert.equal(m.defaultSliderAttribute(e('sensor.a', '12', { unit_of_measurement: 'W' })), 'state');
  assert.equal(m.defaultSliderAttribute(e('sensor.a', 'abc')), undefined);
  assert.equal(m.defaultSliderAttribute(e('switch.a', 'on')), undefined);
});

test('ranges come from the entity', () => {
  assert.deepEqual(m.defaultRange(e('number.a', '3', { min: 2, max: 8, step: 0.5 }), 'state'), { min: 2, max: 8, step: 0.5 });
  assert.deepEqual(m.defaultRange(e('climate.a', 'heat', { min_temp: 7, max_temp: 30, target_temp_step: 0.5 }), 'temperature'), {
    min: 7, max: 30, step: 0.5,
  });
  assert.deepEqual(m.defaultRange(e('fan.a', 'on', { percentage_step: 33.333333333333336 }), 'percentage').step, 33.333333333333336);
  assert.deepEqual(m.defaultRange(e('sensor.a', '1234'), 'state', 1234).max, 2000);
});

test('slider info: off light is empty, config overrides', () => {
  assert.deepEqual(m.readSliderInfo({}, e('light.a', 'off', { supported_color_modes: ['brightness'] })).values, [0]);
  const info = m.readSliderInfo({ slider: { min: 10, max: 20, step: 2 } }, e('cover.a', 'open', { current_position: 15 }));
  assert.deepEqual([info.min, info.max, info.step, info.value], [10, 20, 2, 15]);
  assert.equal(m.readSliderInfo({}, e('switch.a', 'on')), null);
  assert.equal(m.readSliderInfo({ slider: { enabled: false } }, e('light.a', 'on', { brightness: 3 })), null);
});

test('climate with a target range gives two values', () => {
  const info = m.readSliderInfo({}, e('climate.a', 'heat_cool', { target_temp_low: 19, target_temp_high: 24, min_temp: 7, max_temp: 35 }));
  assert.deepEqual(info.values, [19, 24]);
});

test('snap to step and limits', () => {
  const s = { min: 0, max: 10, step: 0.5 };
  assert.equal(m.snap(3.26, s), 3.5);
  assert.equal(m.snap(-4, s), 0);
  assert.equal(m.snap(99, s), 10);
  assert.equal(m.snap(0.30000000000000004, { min: 0, max: 1, step: 0.1 }), 0.3);
});

test('service called for each attribute', () => {
  assert.deepEqual(m.VALUE_SERVICES.brightness('light', 127.6), ['light', 'turn_on', { brightness: 128 }]);
  assert.deepEqual(m.VALUE_SERVICES.current_position('valve', 40), ['valve', 'set_valve_position', { position: 40 }]);
  assert.deepEqual(m.VALUE_SERVICES.volume_level('media_player', 0.35), ['media_player', 'volume_set', { volume_level: 0.35 }]);
  assert.equal(m.VALUE_SERVICES.brightness('switch', 1), undefined);
});

test('templates in custom action data', () => {
  const ent = e('input_number.a', '1');
  assert.deepEqual(m.templateData({ v: '{{ value }}', s: 'id={{ entity_id }}', n: [{ x: '{{value}}' }] }, 7, ent), {
    v: 7, s: 'id=input_number.a', n: [{ x: 7 }],
  });
});

test('default icon action is the same as the built-in tile card', () => {
  assert.equal(m.defaultIconAction('light.a'), 'toggle');
  assert.equal(m.defaultIconAction('scene.a'), 'toggle');
  assert.equal(m.defaultIconAction('cover.a'), 'none');
  assert.equal(m.defaultIconAction(undefined), 'more-info');
});

test('state colors follow Home Assistant variables', () => {
  assert.equal(
    m.stateColorCss(e('cover.a', 'open', { device_class: 'blind' }), true),
    'var(--state-cover-blind-open-color, var(--state-cover-open-color, var(--state-cover-active-color, var(--state-active-color))))'
  );
  assert.equal(m.stateColorCss(e('sensor.a', '12'), true), undefined);
  assert.equal(m.stateColorCss(e('sensor.b', '20', { device_class: 'battery' }), true), 'var(--state-sensor-battery-low-color)');
  assert.equal(m.stateColorCss(e('light.a', 'unavailable'), false), 'var(--state-unavailable-color)');
});

test('timestamp content shows the time format option', () => {
  assert.equal(m.stateContentHasTimestamp(e('scene.a', '2026-01-01'), undefined), true);
  assert.equal(m.stateContentHasTimestamp(e('light.a', 'on'), ['state']), false);
  assert.equal(m.stateContentHasTimestamp(e('light.a', 'on'), ['last_changed']), true);
});

test('every language has every text, and Home Assistant texts are preferred', () => {
  // Texts Home Assistant translates itself are only kept in English, as a fallback.
  const keys = Object.keys(m.STRINGS.en).filter((k) => !(k in m.HA_KEYS)).sort();
  for (const [lang, texts] of Object.entries(m.STRINGS)) {
    assert.deepEqual(Object.keys(texts).filter((k) => !(k in m.HA_KEYS)).sort(), keys, lang);
  }
  // Every Home Assistant language is covered (en-GB and es-419 use en and es).
  const haLanguages = ['af','ar','bg','bn','bs','ca','cs','cy','da','de','el','en','eo','es','et','eu','fa','fi','fr','fy','ga','gl','gsw','he','hi','hr','hu','hy','id','is','it','ja','ka','ko','lb','lt','lv','mk','ml','ms','nb','nl','nn','pl','pt','pt-br','ro','ru','sk','sl','sq','sr','sr-latn','sv','ta','te','th','tr','uk','ur','vi','zh-hans','zh-hant'];
  assert.deepEqual(Object.keys(m.STRINGS).sort(), haLanguages.sort());
  const hass = { locale: { language: 'es' }, localize: (k) => (k === m.HA_KEYS.name ? 'Nombre' : '') };
  assert.equal(m.t(hass, 'name'), 'Nombre');
  assert.equal(m.t(hass, 'mode_slide'), 'Se puede deslizar');
  assert.equal(m.t({ locale: { language: 'zh-Hant' } }, 'mode_slide'), '可滑動');
  assert.equal(m.t({ locale: { language: 'pt-BR' } }, 'hide_slider_when_off'), 'Controle deslizante sem cor quando desligado');
  assert.equal(m.t({ locale: { language: 'es-419' } }, 'mode_slide'), 'Se puede deslizar');
  assert.equal(m.t({ locale: { language: 'xx' } }, 'mode_slide'), 'Can slide');
});

test('service calls, custom action and climate range', () => {
  const light = e('light.a', 'on', { brightness: 10 });
  assert.deepEqual(m.serviceCall({}, light, 'brightness', [127.5]), ['light', 'turn_on', { entity_id: 'light.a', brightness: 128 }]);
  assert.deepEqual(m.serviceCall({ slider: { service: 'script.x', service_data: { v: '{{ value }}' } } }, light, 'brightness', [9]), [
    'script', 'x', { entity_id: 'light.a', v: 9 },
  ]);
  assert.deepEqual(m.serviceCall({ slider: { service: 'script.x', service_data: { entity_id: 'light.b' } } }, light, 'brightness', [9]), [
    'script', 'x', { entity_id: 'light.b' },
  ]);
  assert.deepEqual(m.serviceCall({}, e('climate.a', 'heat_cool'), 'temperature', [19, 24]), [
    'climate', 'set_temperature', { entity_id: 'climate.a', target_temp_low: 19, target_temp_high: 24 },
  ]);
  assert.equal(m.serviceCall({}, e('sensor.a', '3'), 'state', [4]), undefined);
});

test('range ends never cross', () => {
  const s = { min: 10, max: 30, step: 0.5 };
  assert.deepEqual(m.moveThumb([19, 24], 0, 26, s), [23.5, 24]);
  assert.deepEqual(m.moveThumb([19, 24], 1, 5, s), [19, 19.5]);
  assert.deepEqual(m.moveThumb([50], 0, 99, { min: 0, max: 100, step: 1 }), [99]);
});

test('actions: icon default and old call-service', () => {
  assert.equal(m.hasIconAction({ entity: 'cover.a' }), false);
  assert.equal(m.hasIconAction({ entity: 'light.a' }), true);
  const cfg = m.actionEventConfig({ entity: 'light.a', hold_action: { action: 'call-service', service: 'light.toggle', service_data: { a: 1 } } }, 'tile');
  assert.deepEqual(cfg.hold_action, { action: 'perform-action', perform_action: 'light.toggle', data: { a: 1 } });
  assert.deepEqual(cfg.tap_action, { action: 'more-info' });
});

test('legacy state content is still shown', () => {
  assert.deepEqual(m.stateContent({ attributes: [{ attribute: 'brightness' }], state_content: [] }), ['state', 'brightness']);
  assert.equal(m.stateContent({}), undefined);
});

test('editor: opening and saving keeps the configuration', () => {
  const termo = e('water_heater.termo', 'off', { temperature: 50, current_temperature: 48, min_temp: 30, max_temp: 75 });
  const configs = [
    [{ type: 'custom:tile-slider-card', entity: 'light.a' }, e('light.a', 'on', { brightness: 3 })],
    [{ type: 'custom:tile-slider-card', entity: 'sensor.p', slider: { min: 0, max: 80 } }, e('sensor.p', '12', { unit_of_measurement: 'W' })],
    [{ type: 'custom:tile-slider-card', entity: 'water_heater.termo', state_content: ['current_temperature'], slider: { attribute: 'current_temperature', min: 25 } }, termo],
    [{ type: 'custom:tile-slider-card', entity: 'light.a', vertical: true, slider: { enabled: false } }, e('light.a', 'off')],
    [{ type: 'custom:tile-slider-card', entity: 'cover.a', slider: { controllable: false, attribute: 'current_tilt_position' } }, e('cover.a', 'open', { current_position: 3, current_tilt_position: 9, supported_features: 255 })],
  ];
  for (const [config, entity] of configs) {
    assert.deepEqual(m.configFromEditorData(m.editorData(config, entity), entity), config, config.entity);
  }
});

test('editor: brightness limits in percent, legacy options removed', () => {
  const light = e('light.a', 'on', { brightness: 3 });
  const data = m.editorData({ type: 'x', entity: 'light.a', slider: { max: 204 } }, light);
  assert.equal(data.slider.max, 80);
  assert.deepEqual(m.configFromEditorData({ ...data, slider: { ...data.slider, max: 50 } }, light).slider, { max: 127.5 });
  const legacy = m.configFromEditorData(
    m.editorData({ type: 'x', entity: 'light.a', state: { show: true }, features_position: 'inline', slider: { controllable: true }, icon_action: { action: 'toggle' } }, light),
    light
  );
  assert.deepEqual(legacy, { type: 'x', entity: 'light.a', icon_tap_action: { action: 'toggle' } });
});

test('only values the device accepts can be slid', () => {
  // Light that only turns on and off: no slider, not even when off.
  assert.equal(m.readSliderInfo({}, e('light.a', 'off', { supported_color_modes: ['onoff'] })), null);
  assert.deepEqual(m.readSliderInfo({}, e('light.a', 'off', { supported_color_modes: ['brightness'] })).values, [0]);
  // Fan without speed (like an extractor).
  assert.equal(m.readSliderInfo({}, e('fan.a', 'off', { supported_features: 48 })), null);
  const fan = e('fan.b', 'off', { supported_features: 59 });
  assert.equal(m.sliderControllable({}, fan, m.readSliderInfo({}, fan)), true);
  // Media player that is off: no volume to show or set.
  assert.equal(m.readSliderInfo({}, e('media_player.a', 'off', { supported_features: 152461 })), null);
  const player = e('media_player.a', 'playing', { supported_features: 152461, volume_level: 0.3 });
  assert.equal(m.sliderControllable({}, player, m.readSliderInfo({}, player)), true);
  const noVolume = e('media_player.b', 'playing', { supported_features: 1, volume_level: 0.3 });
  assert.equal(m.sliderControllable({}, noVolume, m.readSliderInfo({}, noVolume)), false);
  // Cover that reports its position but can't be sent to one.
  const cover = e('cover.a', 'open', { current_position: 50, supported_features: 3 });
  assert.equal(m.sliderControllable({}, cover, m.readSliderInfo({}, cover)), false);
  // Climate: single target needs TARGET_TEMPERATURE, a range needs TARGET_TEMPERATURE_RANGE.
  const heater = e('climate.a', 'off', { temperature: 19, min_temp: 18, max_temp: 28, supported_features: 385 });
  assert.deepEqual(m.readSliderInfo({}, heater).values, [19]);
  assert.equal(m.sliderControllable({}, heater, m.readSliderInfo({}, heater)), true);
  const range = e('climate.b', 'heat_cool', { target_temp_low: 19, target_temp_high: 24, supported_features: 1 });
  assert.equal(m.sliderControllable({}, range, m.readSliderInfo({}, range)), false);
  // A custom action can always take the value.
  assert.equal(m.sliderControllable({ slider: { service: 'script.x' } }, cover, m.readSliderInfo({}, cover)), true);
});

test('editor: value from another entity', () => {
  const plug = e('switch.plug', 'off', {});
  const power = e('sensor.power', '0.0', { unit_of_measurement: 'W', device_class: 'power' });
  const config = { type: 'x', entity: 'switch.plug', slider: { entity: 'sensor.power', max: 80 } };
  const data = m.editorData(config, plug, power);
  assert.equal(data.slider.value, 'state');
  assert.equal(data.slider.mode, 'show');
  assert.deepEqual(m.configFromEditorData(data, plug, power), config);
  assert.deepEqual(m.readSliderInfo(config, power).values, [0]);
});

test('editor: unit, defaults and device limits for min, max and step', () => {
  const light = e('light.a', 'on', { brightness: 3, supported_color_modes: ['brightness'] });
  assert.deepEqual(m.editorRange(light, 'brightness'), { min: 0, max: 100, step: 1, unit: '%', lower: 0, upper: 100 });
  const heater = e('climate.a', 'heat', { temperature: 21, min_temp: 7, max_temp: 30, target_temp_step: 0.5 });
  assert.deepEqual(m.editorRange(heater, 'temperature', '°C'), { min: 7, max: 30, step: 0.5, unit: '°C', lower: 7, upper: 30 });
  const termo = e('water_heater.t', 'eco', { current_temperature: 48, min_temp: 30, max_temp: 75 });
  assert.equal(m.editorRange(termo, 'current_temperature', '°C').upper, undefined);
  const power = e('sensor.p', '12', { unit_of_measurement: 'W' });
  assert.deepEqual(m.editorRange(power, 'state'), { min: 0, max: 100, step: 1, unit: 'W' });
  const n = e('number.n', '3', { min: 1, max: 9, step: 2, unit_of_measurement: 'h' });
  assert.deepEqual(m.editorRange(n, 'state'), { min: 1, max: 9, step: 2, unit: 'h', lower: 1, upper: 9 });
});

test('features: inline position like the built-in tile card', () => {
  const f = [{ type: 'a' }, { type: 'b' }, { type: 'c' }];
  assert.deepEqual(m.featureLayout({ features: f }), { inline: [], below: f, columns: 1 });
  assert.deepEqual(m.featureLayout({ features: f, features_position: 'inline' }), { inline: [f[0]], below: [f[1], f[2]], columns: 2 });
  assert.deepEqual(m.featureLayout({ features: f, features_position: 'inline', vertical: true }).inline, []);
  assert.equal(m.featureRows({ features: [f[0]], features_position: 'inline' }), 0);
  assert.equal(m.featureRows({ features: f }), 3);
  // The editor keeps it only with features and when inline.
  const light = e('light.a', 'on', { brightness: 3, supported_color_modes: ['brightness'] });
  const keep = { type: 'x', entity: 'light.a', features: [f[0]], features_position: 'inline' };
  assert.deepEqual(m.configFromEditorData(m.editorData(keep, light), light), keep);
  assert.equal(m.configFromEditorData(m.editorData({ type: 'x', entity: 'light.a', features_position: 'inline' }, light), light).features_position, undefined);
});

test('badges like the built-in tile card', () => {
  assert.equal(m.tileBadge(e('climate.a', 'heat', { hvac_action: 'heating' })).attribute, 'hvac_action');
  assert.equal(
    m.tileBadge(e('climate.a', 'heat', { hvac_action: 'cooling' })).color,
    'var(--state-climate-cool-color, var(--state-climate-active-color, var(--state-active-color)))'
  );
  assert.equal(m.tileBadge(e('climate.a', 'off', { hvac_action: 'off' })), undefined);
  assert.equal(m.tileBadge(e('climate.a', 'heat', {})), undefined);
  assert.equal(m.tileBadge(e('humidifier.a', 'on', { action: 'humidifying' })).attribute, 'action');
  assert.deepEqual(m.tileBadge(e('light.a', 'unavailable')), { color: 'var(--orange-color)', icon: 'mdi:exclamation-thick' });
  assert.equal(m.tileBadge(e('light.a', 'unknown')), undefined);
  assert.equal(m.tileBadge(e('light.a', 'on')), undefined);
  const hass = { states: { 'zone.work': e('zone.work', '1', { friendly_name: 'Trabajo', icon: 'mdi:briefcase' }) } };
  assert.equal(m.tileBadge(e('person.a', 'home'), hass).icon, 'mdi:home');
  assert.equal(m.tileBadge(e('person.a', 'not_home'), hass).icon, 'mdi:home-export-outline');
  assert.equal(m.tileBadge(e('person.a', 'Trabajo'), hass).icon, 'mdi:briefcase');
});

test('editor: value mark option is kept', () => {
  const light = e('light.a', 'on', { brightness: 3, supported_color_modes: ['brightness'] });
  const config = { type: 'x', entity: 'light.a', slider: { show_handle: true } };
  assert.deepEqual(m.configFromEditorData(m.editorData(config, light), light), config);
});

test('sliding an entity that is off already uses its "on" color', () => {
  assert.equal(m.slidingColor(e('light.a', 'off')), 'var(--state-light-on-color, var(--state-light-active-color, var(--state-active-color)))');
  assert.equal(
    m.slidingColor(e('cover.a', 'closed', { device_class: 'blind' })),
    'var(--state-cover-blind-open-color, var(--state-cover-open-color, var(--state-cover-active-color, var(--state-active-color))))'
  );
  assert.equal(m.slidingColor(e('climate.a', 'off', { hvac_modes: ['off', 'cool'] })).startsWith('var(--state-climate-cool-color'), true);
  assert.equal(m.slidingColor(e('light.a', 'off'), 'green'), 'var(--green-color)');
  assert.equal(m.slidingColor(e('light.a', 'on', { rgb_color: [255, 0, 0] })).startsWith('rgb('), true);
});

test('editor: icon when off is kept, and removed when empty', () => {
  const ac = e('climate.a', 'off', { temperature: 22, min_temp: 16, max_temp: 30, supported_features: 1 });
  const config = { type: 'x', entity: 'climate.a', icon_off: 'mdi:hvac-off' };
  assert.deepEqual(m.configFromEditorData(m.editorData(config, ac), ac), config);
  assert.equal(m.configFromEditorData({ ...m.editorData(config, ac), icon_off: '' }, ac).icon_off, undefined);
});

test('editor: hide state removes the state content, as in the built-in tile card', () => {
  const termo = e('water_heater.termo', 'off', { current_temperature: 48, min_temp: 30, max_temp: 75 });
  const config = { type: 'x', entity: 'water_heater.termo', hide_state: true, state_content: ['current_temperature'] };
  assert.deepEqual(m.configFromEditorData(m.editorData(config, termo), termo), { type: 'x', entity: 'water_heater.termo', hide_state: true });
});

test('colors by the state of another entity', () => {
  const termo = e('water_heater.termo', 'performance', {});
  const states = { 'sensor.termo_estado': e('sensor.termo_estado', 'heating', { options: ['heating', 'standby'] }) };
  const config = { color_entity: 'sensor.termo_estado', state_colors: { heating: 'red', standby: '#00ffff' } };
  assert.equal(m.stateMappedColor(termo, config, states), 'var(--red-color)');
  states['sensor.termo_estado'] = e('sensor.termo_estado', 'standby');
  assert.equal(m.stateMappedColor(termo, config, states), '#00ffff');
  states['sensor.termo_estado'] = e('sensor.termo_estado', 'reserve_only');
  assert.equal(m.stateMappedColor(termo, config, states), undefined);
  // Without color_entity, the card's own state picks the color.
  assert.equal(m.stateMappedColor(e('light.a', 'on'), { state_colors: { on: 'green' } }, {}), 'var(--green-color)');
  // Editor: one field per state, saved as state_colors.
  const data = m.editorData({ type: 'x', entity: 'water_heater.termo', ...config }, termo);
  assert.equal(data.state_color__heating, 'red');
  const saved = m.configFromEditorData({ ...data, state_color__heating: 'orange', state_color__standby: '' }, termo);
  assert.deepEqual(saved.state_colors, { heating: 'orange' });
  assert.equal(m.configFromEditorData({ ...data, color_entity: undefined }, termo).state_colors, undefined);
});

test('badge by another entity, or no badge', () => {
  const termo = e('water_heater.termo', 'performance', {});
  const base = { type: 'x', entity: 'water_heater.termo' };
  const keep = m.configFromEditorData(m.editorData({ ...base, badge_entity: 'sensor.termo_estado' }, termo), termo);
  assert.equal(keep.badge_entity, 'sensor.termo_estado');
  // Hiding the badge drops the entity; an empty entity is not saved.
  const hidden = m.configFromEditorData(m.editorData({ ...base, badge_entity: 'sensor.termo_estado', hide_badge: true }, termo), termo);
  assert.deepEqual(hidden, { ...base, hide_badge: true });
  assert.deepEqual(m.configFromEditorData(m.editorData({ ...base, badge_entity: '', hide_badge: false }, termo), termo), base);
});

test('countdown from when the entity turned on', () => {
  const states = { 'input_number.d': e('input_number.d', '5', { unit_of_measurement: 'min' }), 'number.s': e('number.s', '90', { unit_of_measurement: 's' }) };
  assert.equal(m.countdownSeconds('input_number.d', states), 300);
  assert.equal(m.countdownSeconds('number.s', states), 90);
  assert.equal(m.countdownSeconds(2, states), 120);
  assert.equal(m.countdownSeconds('input_number.missing', states), undefined);
  const start = Date.parse('2026-12-02T10:00:00Z');
  const open = { ...e('valve.patio', 'open'), last_changed: '2026-12-02T10:00:00Z' };
  assert.equal(m.countdownLeft(open, 300, start + 1000), 299);
  assert.equal(m.countdownLeft(open, 300, start + 301000), undefined);
  assert.equal(m.countdownLeft({ ...open, state: 'closed' }, 300, start), undefined);
  assert.equal(m.countdownRatio(open, 300, start + 75000), 0.75);
  assert.equal(m.countdownRatio(open, 300, start + 400000), 0);
  assert.equal(m.formatCountdown(245), '4:05');
  assert.equal(m.formatCountdown(3845), '1:04:05');
});

test('slider limit from an attribute', () => {
  const termo = e('water_heater.termo', 'performance', { current_temperature: 30, temperature: 60, min_temp: 40, max_temp: 80 });
  const config = { type: 'x', entity: 'water_heater.termo', slider: { attribute: 'current_temperature', min: 25, max: 'temperature', controllable: false } };
  const info = m.readSliderInfo(config, termo);
  assert.equal(info.min, 25);
  assert.equal(info.max, 60);
  // The editor keeps the attribute name.
  assert.equal(m.configFromEditorData(m.editorData(config, termo), termo).slider.max, 'temperature');
});


test('cover drawing: shape, direction and value by type of cover', () => {
  const on = { cover_drawing: true };
  const cover = (device_class, attributes = {}, state = 'open') => e('cover.a', state, { device_class, current_position: 40, ...attributes });
  const kinds = { blind: 'venetian', shutter: 'shutter', shade: 'roller', awning: 'awning', curtain: 'curtain', garage: 'garage', gate: 'gate', door: 'panel', window: 'panel' };
  for (const [type, kind] of Object.entries(kinds)) assert.equal(m.coverKind(on, cover(type)), kind);
  assert.equal(m.coverKind(on, cover(undefined)), 'panel');
  assert.equal(m.coverKind({}, cover('blind')), undefined);
  assert.equal(m.coverKind(on, e('light.a', 'on')), undefined);
  assert.equal(m.coverKind({ ...on, slider: { attribute: 'current_tilt_position' } }, cover('blind')), 'slats');
  assert.deepEqual(['venetian', 'awning', 'curtain', 'gate'].map(m.coverOpening), ['up', 'down', 'left', 'left']);
  // Covers without a position use their state
  assert.equal(m.coverValue(e('cover.a', 'closed'), 'garage'), 0);
  assert.equal(m.coverValue(e('cover.a', 'open'), 'garage'), 100);
  assert.equal(m.coverValue(e('cover.a', 'unavailable'), 'garage'), undefined);
  assert.equal(m.tiltOpenness(cover('blind'), 100), 100);
  assert.equal(m.tiltOpenness(cover('blind'), 0), 0);
  // Every shape draws valid numbers in a wide, a tall and a tiny card
  for (const kind of [...new Set(Object.values(kinds)), 'slats'])
    for (const [w, h] of [[194, 54], [93, 118], [40, 20]])
      for (const value of [0, 1, 50, 99, 100]) {
        const svg = m.coverDrawing(kind, w, h, value, value);
        assert.ok(svg.length > 0 && !/NaN|Infinity|undefined/.test(svg), `${kind} ${w}x${h} ${value}`);
      }
  assert.equal(m.coverDrawing('venetian', 90, 118, undefined), '');
});

test('editor: cover drawing is kept for covers only', () => {
  const blind = e('cover.a', 'open', { device_class: 'blind', current_position: 40, supported_features: 15 });
  const config = { type: 'x', entity: 'cover.a', cover_drawing: true, vertical: true };
  assert.deepEqual(m.configFromEditorData(m.editorData(config, blind), blind), config);
  const light = e('light.a', 'on', { brightness: 3 });
  assert.equal(m.configFromEditorData(m.editorData({ ...config, entity: 'light.a' }, light), light).cover_drawing, undefined);
});

test('slider sensitivity: 1 by default, kept in range, saved only when not 1', () => {
  assert.equal(m.sliderSensitivity({}), 1);
  assert.equal(m.sliderSensitivity({ slider: { sensitivity: 0.5 } }), 0.5);
  assert.equal(m.sliderSensitivity({ slider: { sensitivity: 0 } }), 1);
  assert.equal(m.sliderSensitivity({ slider: { sensitivity: 0.01 } }), 0.1);
  assert.equal(m.sliderSensitivity({ slider: { sensitivity: 9 } }), 3);
  const cover = e('cover.a', 'open', { current_position: 50, supported_features: 15 });
  const half = m.configFromEditorData({ type: 'custom:tile-slider-card', entity: 'cover.a', slider: { mode: 'slide', sensitivity: 0.5 } }, cover);
  assert.equal(half.slider.sensitivity, 0.5);
  const normal = m.configFromEditorData({ type: 'custom:tile-slider-card', entity: 'cover.a', slider: { mode: 'slide', sensitivity: 1 } }, cover);
  assert.equal(normal.slider?.sensitivity, undefined);
  assert.equal(m.editorData({ type: 'custom:tile-slider-card', entity: 'cover.a', slider: { sensitivity: 0.5 } }, cover).slider.sensitivity, 0.5);
});
