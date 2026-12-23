import { COVER_STYLES } from './covers';

export const STYLES = `${COVER_STYLES}
  :host {
    display: block;
    height: 100%;
    -webkit-tap-highlight-color: transparent;
  }
  ha-card {
    --tile-color: var(--state-inactive-color);
    -webkit-tap-highlight-color: transparent;
    transition:
      box-shadow 180ms ease-in-out,
      border-color 180ms ease-in-out;
    position: relative;
    height: 100%;
    min-height: var(--row-height, 56px);
    overflow: hidden;
    box-sizing: border-box;
  }
  ha-card.active {
    --tile-color: var(--state-icon-color);
  }
  ha-card.vertical {
    min-height: calc(var(--row-height, 56px) * 2 + var(--row-gap, 8px));
  }
  ha-card {
    display: flex;
    flex-direction: column;
  }
  .main {
    position: relative;
    flex: 1;
    min-height: calc(var(--row-height, 56px) - 2 * var(--ha-card-border-width, 1px));
  }
  hui-card-features.below {
    --feature-color: var(--tile-color);
    padding: 0 var(--ha-space-3, 12px) var(--ha-space-3, 12px) var(--ha-space-3, 12px);
    box-sizing: border-box;
    margin: 0 calc(-1 * var(--ha-card-border-width, 1px)) calc(-1 * var(--ha-card-border-width, 1px));
    width: auto;
  }
  /* Inline feature: on the right of the row, half of the width, as in the built-in tile card */
  ha-card.has-inline-feature .main {
    display: flex;
    align-items: center;
  }
  ha-card.has-inline-feature .container {
    flex: 1;
    min-width: 0;
    margin-inline-end: 0;
  }
  /* The row above features below is 1px shorter than the built-in one: centre the inline feature the same way */
  ha-card.has-features hui-card-features.inline {
    margin-top: calc(-2 * var(--ha-card-border-width, 1px));
  }
  hui-card-features.inline {
    --feature-color: var(--tile-color);
    --feature-columns: 2;
    --feature-height: var(--ha-space-9, 36px);
    position: relative;
    flex: none;
    /* 50% of the row including the card border, like the built-in tile card's container */
    width: calc(50% + var(--ha-card-border-width, 1px) - var(--column-gap, 0px) / 2 - var(--ha-space-3, 12px));
    padding: 0 var(--ha-space-3, 12px);
    padding-inline-start: 0;
    margin-inline-end: calc(-1 * var(--ha-card-border-width, 1px));
    box-sizing: border-box;
    pointer-events: auto;
  }
  /* With more features below in a fixed-height grid cell, the inline one keeps its normal height (built-in tile) */
  ha-card.has-features.fixed-info-height hui-card-features.inline {
    --feature-height: 42px;
  }
  .fill {
    position: absolute;
    top: 0;
    bottom: 0;
    inset-inline-start: calc(var(--tile-slider-start, 0) * 100%);
    inset-inline-end: calc((1 - var(--tile-slider-end, 0)) * 100%);
    background-color: var(--tile-slider-color, var(--tile-color));
    opacity: var(--tile-slider-fill-opacity, 0.2);
    transition: inset-inline-start 300ms ease-in-out, inset-inline-end 300ms ease-in-out, background-color 180ms ease-in-out;
    pointer-events: none;
  }
  ha-card.vertical-slider .fill {
    inset-inline-start: 0;
    inset-inline-end: 0;
    top: calc((1 - var(--tile-slider-end, 0)) * 100%);
    bottom: calc(var(--tile-slider-start, 0) * 100%);
    transition: top 300ms ease-in-out, bottom 300ms ease-in-out, background-color 180ms ease-in-out;
  }
  /* Countdown bar: one step per second, at an even pace. */
  ha-card.countdown-bar .fill {
    display: block;
    transition: inset-inline-end 1s linear, background-color 180ms ease-in-out;
  }
  ha-card:not(.has-slider):not(.countdown-bar) .fill,
  ha-card.no-slider-color:not(.editing) .fill {
    display: none;
  }
  ha-card.dragging .fill {
    transition: none;
  }
  /* Optional mark at the end of the fill, like Home Assistant's sliders (4px wide, half the height),
     in the card's color, only while sliding. Below the texts so it never hides them. */
  .handle {
    display: none;
    position: absolute;
    top: 25%;
    height: 50%;
    width: 4px;
    border-radius: 4px;
    background-color: var(--tile-slider-color, var(--tile-color));
    inset-inline-start: calc(var(--tile-slider-end, 0) * 100% - 10px);
    transition: inset-inline-start 300ms ease-in-out;
    pointer-events: none;
  }
  ha-card.show-handle.sliding .handle {
    display: block;
  }
  ha-card.vertical-slider .handle {
    inset-inline-start: 25%;
    width: 50%;
    height: 4px;
    top: calc((1 - var(--tile-slider-end, 0)) * 100% + 6px);
    transition: top 300ms ease-in-out;
  }
  ha-card.dragging .handle {
    transition: none;
  }
  ha-card.no-slider-color:not(.editing) .handle {
    display: none;
  }
  .background {
    position: absolute;
    inset: 0;
    cursor: pointer;
    outline: none;
    user-select: none;
  }
  ha-card.controllable .background {
    touch-action: pan-y;
  }
  ha-card.controllable.vertical-slider .background {
    touch-action: pan-y;
  }
  /* Same ripple as the built-in tile card (ha-tile-container) */
  .background {
    --ha-ripple-color: var(--tile-color);
    --ha-ripple-hover-opacity: 0.04;
    --ha-ripple-pressed-opacity: 0.12;
  }
  /* No ripple while sliding: the fill shows what is happening */
  ha-card.dragging ha-ripple {
    display: none;
  }
  /* Same focus as the built-in tile card (tile-card-style.ts) */
  ha-card:has(.background:focus-visible) {
    --shadow-default: var(--ha-card-box-shadow, 0 0 0 0 transparent);
    --shadow-focus: 0 0 0 1px var(--tile-color);
    border-color: var(--tile-color);
    box-shadow: var(--shadow-default), var(--shadow-focus);
  }
  .container {
    position: relative;
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 10px;
    height: calc(100% + 2 * var(--ha-card-border-width, 1px));
    margin: calc(-1 * var(--ha-card-border-width, 1px));
    padding: 0 10px;
    box-sizing: border-box;
    pointer-events: none;
  }
  ha-card.has-features .container {
    height: calc(100% + var(--ha-card-border-width, 1px));
    margin-bottom: 0;
  }
  ha-card.vertical .container {
    flex-direction: column;
    justify-content: center;
    text-align: center;
    padding: 10px var(--ha-space-2, 8px);
  }
  /* Same fixed info height as the built-in tile card in a sections grid */
  ha-card.vertical.fixed-info-height .container {
    gap: 2px;
    --_tile-info-fixed-gap: 2px;
    --_tile-info-fixed-primary-min-height: var(--ha-space-8);
    --_tile-info-fixed-min-height: var(--ha-space-12);
  }
  ha-tile-icon {
    --tile-icon-color: var(--tile-color);
    position: relative;
    flex: none;
    padding: 6px;
    margin: -6px;
  }
  ha-tile-icon[interactive] {
    pointer-events: auto;
    touch-action: manipulation;
  }
  /* While sliding from the icon, it doesn't stay pressed (bigger) */
  ha-card.dragging ha-tile-icon {
    transform: none;
  }
  /* Horizontal drags that start on the icon move the slider */
  ha-card.controllable ha-tile-icon[interactive] {
    touch-action: pan-y;
  }
  ha-card.controllable.vertical-slider ha-tile-icon[interactive] {
    touch-action: pan-y;
  }
  ha-tile-icon.image {
    --tile-icon-border-radius: var(--ha-tile-icon-border-radius, var(--ha-picture-border-radius));
  }
  ha-tile-icon.image[data-domain="update"] {
    --tile-icon-border-radius: var(--ha-border-radius-square);
  }
  ha-tile-icon.image[data-domain="media_player"] {
    --tile-icon-border-radius: min(var(--ha-tile-icon-border-radius, var(--ha-border-radius-sm)), var(--ha-border-radius-sm));
  }
  ha-tile-icon[data-domain="alarm_control_panel"][data-state="pending"],
  ha-tile-icon[data-domain="alarm_control_panel"][data-state="arming"],
  ha-tile-icon[data-domain="alarm_control_panel"][data-state="triggered"],
  ha-tile-icon[data-domain="lock"][data-state="jammed"] {
    animation: pulse 1s infinite;
  }
  @keyframes pulse {
    0% { opacity: 1; }
    50% { opacity: 0; }
    100% { opacity: 1; }
  }
  ha-tile-icon:not(:defined) {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    color: var(--tile-color);
  }
  ha-tile-badge {
    position: absolute;
    top: 3px;
    right: 3px;
    inset-inline-end: 3px;
    inset-inline-start: initial;
  }
  ha-tile-info {
    flex: 1;
    min-width: 0;
  }
  ha-card.vertical ha-tile-info {
    width: 100%;
    flex: none;
  }
  ha-tile-info:not(:defined) {
    display: flex;
    flex-direction: column;
  }
  .primary,
  .secondary {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  ha-tile-info:not(:defined) .primary {
    font-size: var(--ha-font-size-m, 14px);
    font-weight: var(--ha-font-weight-medium, 500);
    line-height: var(--ha-line-height-normal, 20px);
    color: var(--primary-text-color);
  }
  ha-tile-info:not(:defined) .secondary {
    font-size: var(--ha-font-size-s, 12px);
    line-height: var(--ha-line-height-condensed, 16px);
    color: var(--primary-text-color);
  }
  .slider-value {
    font-variant-numeric: tabular-nums;
  }
  [hidden] {
    display: none !important;
  }
  ha-card.warning {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 16px;
    color: var(--primary-text-color);
  }
  ha-card.warning ha-icon {
    color: var(--warning-color);
  }
  @media (prefers-reduced-motion: reduce) {
    .fill,
    ha-card.countdown-bar .fill,
    .handle {
      transition: none;
    }
  }
`;
