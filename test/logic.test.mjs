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
  assert.deepEqual(m.readSliderInfo({}, e('light.a', 'off')).values, [0]);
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
  const keys = Object.keys(m.STRINGS.en).sort();
  for (const [lang, texts] of Object.entries(m.STRINGS)) assert.deepEqual(Object.keys(texts).sort(), keys, lang);
  const hass = { locale: { language: 'es' }, localize: (k) => (k === m.HA_KEYS.name ? 'Nombre' : '') };
  assert.equal(m.t(hass, 'name'), 'Nombre');
  assert.equal(m.t(hass, 'step'), 'Paso');
  assert.equal(m.t({ locale: { language: 'zh-Hant' } }, 'step'), '間距');
  assert.equal(m.t({ locale: { language: 'xx' } }, 'step'), 'Step');
});
