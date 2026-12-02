import { stateActive } from './colors';
import { HassEntity } from './types';

const UNIT_SECONDS: Record<string, number> = { s: 1, min: 60, h: 3600, d: 86400 };

/** Length of the countdown in seconds: a number of minutes, or an entity with its unit (minutes when it has none). */
export function countdownSeconds(duration: number | string | undefined, states: Record<string, HassEntity> | undefined): number | undefined {
  if (duration === undefined || duration === '') return undefined;
  if (typeof duration === 'number') return duration > 0 ? duration * 60 : undefined;
  const entity = states?.[duration];
  const value = entity ? Number(entity.state) : Number(duration);
  if (!Number.isFinite(value) || value <= 0) return undefined;
  const unit = entity?.attributes?.unit_of_measurement;
  return value * (UNIT_SECONDS[unit] ?? 60);
}

/** Seconds left: counted from when the entity turned on. Undefined while off or once it is over. */
export function countdownLeft(entity: HassEntity, seconds: number | undefined, now = Date.now()): number | undefined {
  if (!seconds || !stateActive(entity) || !entity.last_changed) return undefined;
  const left = Math.ceil((Date.parse(entity.last_changed) + seconds * 1000 - now) / 1000);
  return left > 0 ? left : undefined;
}

/** Part of the countdown still to go, from 1 (just turned on) to 0. */
export function countdownRatio(entity: HassEntity, seconds: number, now = Date.now()): number {
  if (!entity.last_changed || seconds <= 0) return 0;
  const left = Date.parse(entity.last_changed) + seconds * 1000 - now;
  return Math.min(1, Math.max(0, left / (seconds * 1000)));
}

/** 4:05, or 1:04:05 from one hour. */
export function formatCountdown(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
