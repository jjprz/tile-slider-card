// Cover drawings by device class, adapted from the Home Assistant frontend
// (src/state-control/cover, https://github.com/home-assistant/frontend),
// licensed under the Apache License 2.0 (see LICENSE-APACHE).
// Changes: drawn in pixels for any card size (not only a square), as plain SVG text and without the frame, handle and wave.
import { domainOf } from './const';
import { num, sliderAttribute } from './model';
import { HassEntity, TileSliderCardConfig } from './types';

export type CoverKind = 'awning' | 'venetian' | 'curtain' | 'garage' | 'gate' | 'roller' | 'shutter' | 'panel' | 'slats';
/** Where the moving edge goes when the cover opens: the finger follows it. */
export type CoverOpening = 'up' | 'down' | 'left';

// Same shape for each device class as Home Assistant; door, window, damper and no class are a plain panel.
const KINDS: Record<string, CoverKind | undefined> = {
  awning: 'awning',
  blind: 'venetian',
  curtain: 'curtain',
  garage: 'garage',
  gate: 'gate',
  shade: 'roller',
  shutter: 'shutter',
};

/** Drawing for this card, or undefined when it has none (option off, or the value is not a cover position or tilt). */
export function coverKind(config: TileSliderCardConfig | undefined, entity: HassEntity | undefined): CoverKind | undefined {
  if (config?.cover_drawing !== true || !entity || domainOf(entity.entity_id) !== 'cover') return undefined;
  const attribute = sliderAttribute(config, entity);
  if (attribute === 'current_tilt_position') return 'slats';
  if (attribute !== undefined && attribute !== 'current_position') return undefined;
  return KINDS[entity.attributes?.device_class] || 'panel';
}

export const coverOpening = (kind: CoverKind): CoverOpening =>
  kind === 'awning' ? 'down' : kind === 'curtain' || kind === 'gate' ? 'left' : 'up';

/** Position (or tilt) to draw. Covers that don't report a position use their state. */
export function coverValue(entity: HassEntity, kind: CoverKind): number | undefined {
  if (['unavailable', 'unknown'].includes(entity.state)) return undefined;
  const value = num(entity.attributes?.[kind === 'slats' ? 'current_tilt_position' : 'current_position']);
  if (value !== undefined) return value;
  if (kind === 'slats') return undefined;
  return entity.state === 'closed' || entity.state === 'opening' ? 0 : 100;
}

/** How open the slats are (0-100) for a tilt value. */
export function tiltOpenness(entity: HassEntity, tilt: number): number {
  const attrs = entity.attributes || {};
  const start = num(attrs.tilt_start_angle);
  const end = num(attrs.tilt_end_angle);
  const open = num(attrs.open_tilt_position, 100)!;
  let angle: number;
  if (start !== undefined && end !== undefined) angle = start + ((end - start) * tilt) / 100;
  else if (tilt <= open) angle = open === 0 ? 0 : (-90 * (open - tilt)) / open;
  else angle = (90 * (tilt - open)) / (100 - open);
  return 100 * (1 - Math.min(1, Math.abs(angle) / 90));
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const n = (value: number) => String(Number(value.toFixed(2)));
const rect = (cls: string, x: number, y: number, w: number, h: number, extra = '') =>
  h > 0 && w > 0 ? `<rect class="${cls}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${extra}/>` : '';
const range = (count: number) => Array.from({ length: Math.max(0, count) }, (_, index) => index);

function slat(w: number, top: number, thickness: number) {
  const face = Math.max(0.4, thickness * 0.114);
  return (
    rect('fabric', 0, top, w, Math.max(1, thickness)) +
    (thickness > 2.2 ? rect('seam', 0, top + thickness - face, w, face) + rect('lift', 0, top, w, face * 0.55) : '')
  );
}

function awning(w: number, h: number, k: number, value: number) {
  const count = Math.max(4, Math.round(w / 16));
  const step = w / count;
  const bottom = Math.max(8 * k, (h * 0.9 * value) / 100);
  const hem = range(count).map((i) => ` Q${n(w - (i + 0.5) * step)},${n(bottom + 9 * k)} ${n(w - (i + 1) * step)},${n(bottom)}`).join('');
  return (
    `<path class="fabric" d="M0,0 H${n(w)} V${n(bottom)}${hem} Z"/>` +
    range(count - 1).map((i) => rect('seam faint', (i + 1) * step - 0.3, 0, 0.6, bottom)).join('') +
    rect('fabric rail', 0, 0, w, 10.4 * k)
  );
}

function rolling(kind: CoverKind, w: number, h: number, k: number, value: number) {
  const roll = 10 * k;
  const bottom = h + ((roll - h) * value) / 100;
  if (kind === 'panel') return rect('fabric', 0, 0, w, bottom) + rect('bottom-bar', 0, bottom - 2, w, 2);
  const bar = Math.max(2.5, 4 * k);
  const headrail = 10.4 * k;
  let details = '';
  if (kind === 'shutter') {
    const pitch = Math.max(8, 12 * k);
    for (let y = bottom - bar - pitch; y > 0; y -= pitch) {
      details += rect('slat-line', 0, y - 0.5, w, 1);
      // Light through the slots, as long as the shutter is not fully down.
      if (value > 0) for (let x = 5; x < w - 5; x += 13) details += rect('slot', x, y - 1, 6, 2, ' rx="1"');
    }
  } else if (kind === 'garage') {
    const panel = h / 5;
    for (const index of range(5)) {
      const top = bottom - h + index * panel;
      if (top + panel <= headrail) continue;
      details +=
        top < headrail
          ? rect('panel-shadow', 0, headrail, w, top + panel - headrail, ` opacity="${n((0.22 * (headrail - top)) / panel)}"`)
          : rect('seam', 0, top - 0.8, w, 1.6);
    }
  }
  return rect('fabric', 0, 0, w, bottom) + details + rect('bottom-bar', 0, bottom - bar, w, bar) + rect('fabric rail', 0, 0, w, headrail);
}

function venetian(w: number, h: number, k: number, value: number, openness: number) {
  const count = Math.ceil(h / Math.max(7, 10 * k)) + 1;
  const spacing = h / (count - 1);
  const thickness = spacing * (0.9 - 0.007 * clamp(openness, 0, 100));
  const flat = 0.8;
  const roll = 10 * k;
  const stack = Math.min(0.6, roll / count);
  const first = thickness / 2;
  const pitch = (h - thickness) / (count - 1);
  const rail = h + ((roll - h) * value) / 100;
  const centers = range(count).map((i) =>
    Math.max(first + i * stack, Math.min(first + i * pitch, rail - thickness / 2 - (count - 1 - i) * stack))
  );
  const spread = range(count).map((i) => {
    const j = Math.min(i, count - 2);
    return clamp((centers[j + 1] - centers[j] - stack) / (pitch - stack), 0, 1);
  });
  return (
    centers
      .map((center, i) => {
        const height = flat + (thickness - flat) * spread[i];
        return slat(w, center - Math.max(0.5, height / 2), height);
      })
      .join('') +
    [0.22, 0.78].map((at) => rect('cord', w * at - 0.7, 0, 1.4, centers[count - 1] + 1)).join('') +
    rect('fabric rail', 0, 0, w, 8.8 * k)
  );
}

function slats(w: number, h: number, k: number, openness: number) {
  const count = Math.max(3, Math.floor(h / Math.max(8, 12 * k)));
  const pitch = h / count;
  const thickness = Math.max(1.2, (pitch - 1) * (1 - openness / 100));
  return range(count).map((i) => slat(w, i * pitch + (pitch - thickness) / 2, thickness)).join('');
}

function curtain(w: number, h: number, k: number, value: number) {
  const open = value / 100;
  const gathered = Math.max(12, w * 0.12);
  const width = w + (gathered - w) * open;
  const folds = Math.max(4, Math.round(w / 30) * 2);
  // A slight sway at rest, more the more open it is.
  const sway = (t: number, delay: number) => Math.sin(t * Math.PI * 2 - delay) * t ** 1.3 * 1.5 * open;
  const line = (at: number) =>
    range(13).map((row) => {
      const t = row / 12;
      const weight = at ** 1.3;
      return `${n(width * at + sway(t, (1 - at) * 2.5) * (0.4 + 0.6 * weight))} ${n(h * t)}`;
    });
  const hem = `<path class="fabric" d="M0 0 L${line(1).join(' L')} L0 ${n(h)} Z"/>`;
  let stripes = '';
  for (let i = 1; i < folds; i += 2) {
    stripes += `<path class="stripe" d="M${line(i / (folds + 1)).join(' L')} L${line((i + 1) / (folds + 1)).reverse().join(' L')} Z"/>`;
  }
  return hem + stripes + rect('fabric rail', 0, 0, w, 6.4 * k);
}

function gate(w: number, h: number, k: number, value: number) {
  const ground = h - 20 * k;
  const top = h * 0.3;
  const height = ground - top;
  const gap = 4 * k;
  const boards = clamp(Math.round(height / 11), 3, 6);
  const board = (height - gap * (boards - 1)) / boards;
  const left = (-(w * 0.85) * value) / 100;
  const post = 7 * k;
  let grass = `M0,${n(h)} V${n(ground)}`;
  for (let x = 0, i = 0; x < w; x += 9, i++) grass += ` Q${n(x + 4.5)},${n(ground - (i % 3 === 1 ? 6 : 4))} ${n(x + 9)},${n(ground)}`;
  return (
    range(boards).map((i) => rect('metal', left, top + i * (board + gap), w, board, ' rx="1.5"')).join('') +
    rect('metal', left, top, post, height, ' rx="1.5"') +
    rect('metal', left + w - post, top, post, height, ' rx="1.5"') +
    `<path class="grass" d="${grass} V${n(h)} Z"/>`
  );
}

/** SVG content of a cover for a card of w x h pixels. Nothing to draw while the position is not known. */
export function coverDrawing(kind: CoverKind, w: number, h: number, value: number | undefined, openness = 0): string {
  if (!(w > 0) || !(h > 0) || value === undefined) return '';
  // Home Assistant draws in a 180 px opening: rails and slats shrink with lower cards, but stay visible.
  const k = clamp(h / 180, 0.5, 1.2);
  const position = clamp(value, 0, 100);
  switch (kind) {
    case 'awning':
      return awning(w, h, k, position);
    case 'venetian':
      return venetian(w, h, k, position, openness);
    case 'slats':
      return slats(w, h, k, openness);
    case 'curtain':
      return curtain(w, h, k, position);
    case 'gate':
      return gate(w, h, k, position);
    default:
      return rolling(kind, w, h, k, position);
  }
}

// Same colors as Home Assistant's drawings, light and dark.
export const COVER_STYLES = `
  .cover {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    --_sky-top: #9ed3f6;
    --_sky-bottom: #3f97e6;
    --_sky-warm: rgba(255, 255, 255, 0.55);
    --_sky-cool: rgba(43, 134, 217, 0.45);
    --_fabric: #e1e1e1;
    --_edge: #bdbdbd;
    --_seam: #bdbdbd;
    --_lift: #f5f5f5;
    --_stripe: #ffffff;
    --_slot: #cfe8fb;
    --_metal: #6f7a84;
    --_grass: #93c286;
    background:
      radial-gradient(circle at 22% 14%, var(--_sky-warm), transparent 58%),
      radial-gradient(circle at 82% 92%, var(--_sky-cool), transparent 62%),
      linear-gradient(var(--_sky-top), var(--_sky-bottom));
  }
  .cover.dark {
    --_sky-top: #1a2140;
    --_sky-bottom: #2c5490;
    --_sky-warm: rgba(62, 89, 166, 0.55);
    --_sky-cool: rgba(10, 23, 51, 0.45);
    --_fabric: #5a6069;
    --_edge: #858e99;
    --_seam: #464b53;
    --_lift: #6e757e;
    --_stripe: #676e78;
    --_slot: #3b5f96;
    --_metal: #9aa5b0;
    --_grass: #355b3b;
  }
  .cover.unavailable { opacity: 0.4; }
  .cover svg { display: block; width: 100%; height: 100%; }
  /* Curtains and gates open towards the start of the line, also in right-to-left languages */
  .cover.sideways:dir(rtl) svg { transform: scaleX(-1); }
  .cover .fabric { fill: var(--_fabric); }
  .cover .stripe { fill: var(--_stripe); }
  .cover .bottom-bar, .cover .slat-line { fill: var(--_edge); }
  .cover .seam, .cover .cord { fill: var(--_seam); }
  .cover .faint { opacity: 0.5; }
  .cover .cord { opacity: 0.85; }
  .cover .lift { fill: var(--_lift); opacity: 0.75; }
  .cover .slot { fill: var(--_slot); }
  .cover .panel-shadow { fill: #000; }
  .cover .metal { fill: var(--_metal); }
  .cover .grass { fill: var(--_grass); }
  .cover .rail { filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.18)); }
  /* The icon keeps its usual look over the drawing, and the texts get a soft halo */
  ha-card.has-cover ha-tile-icon:not(.image) {
    background: radial-gradient(circle closest-side, var(--ha-card-background, var(--card-background-color, #fff)) 74%, transparent 76%);
  }
  ha-card.has-cover .primary, ha-card.has-cover .secondary {
    --_halo: var(--ha-card-background, var(--card-background-color, #fff));
    text-shadow: 0 0 2px var(--_halo), 0 0 4px var(--_halo), 0 0 6px var(--_halo);
  }
  ha-card.has-cover .fill, ha-card.has-cover .handle { display: none !important; }
`;
