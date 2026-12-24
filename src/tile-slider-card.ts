/*
 * Tile Slider Card
 * A Home Assistant tile card whose whole surface is a slider.
 * It reuses Home Assistant's own tile building blocks (ha-tile-icon, ha-tile-info,
 * state-display) and translations, so it looks and reads like the built-in Tile card.
 */

import { TileSliderCard } from './card';
import { TileSliderCardEditor } from './editor';

const VERSION = '1.17.0';
console.info(
  `%c TILE-SLIDER-CARD %c ${VERSION} `,
  'color: pink; background: purple; font-weight: 700;',
  'color: purple; background: pink; font-weight: 700;'
);

if (!customElements.get('tile-slider-card-editor')) {
  customElements.define('tile-slider-card-editor', TileSliderCardEditor);
}
if (!customElements.get('tile-slider-card')) {
  customElements.define('tile-slider-card', TileSliderCard);
}

(window as any).customCards = (window as any).customCards || [];
if (!(window as any).customCards.some((card: any) => card.type === 'tile-slider-card')) {
  (window as any).customCards.push({
    type: 'tile-slider-card',
    name: 'Tile Slider Card',
    description: 'A tile card that is also a slider: lights, covers, fans, climate, media players and more.',
    preview: true,
    documentationURL: 'https://github.com/jjprz/tile-slider-card',
  });
}

// Exported for the tests in test/.
export { defaultIconAction } from './const';
export { HA_KEYS, STRINGS, t } from './i18n';
export { defaultRange, defaultSliderAttribute, moveThumb, readSliderInfo, featureLayout, featureRows, serviceCall, sliderControllable, sliderSensitivity, snap, supportsAttribute, stateContent, stateContentHasTimestamp, templateData, VALUE_SERVICES } from './model';
export { actionEventConfig, hasIconAction } from './actions';
export { configFromEditorData, editorData, editorRange } from './editor-config';
export { slidingColor, stateColorCss, stateMappedColor } from './colors';
export { tileBadge } from './badges';
export { coverDrawing, coverKind, coverOpening, coverValue, tiltOpenness } from './covers';
export { countdownLeft, countdownRatio, countdownSeconds, formatCountdown } from './countdown';
export { TileSliderCard, TileSliderCardEditor };
