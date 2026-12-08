/**
 * The level history a voice row draws, one per host so it outlives a resize, a
 * remount and a change of kind. An app feeds linear amplitudes (peak and RMS,
 * 0 to 1); the history applies the meter shaping (a power of 0.6, so quiet
 * speech still shows) and keeps a ring of peak and average readings at a fixed
 * rate on the mount's own clock, so tempo only changes how fast it scrolls.
 * The last reading holds for HOLD_MS, then reads as silence, so a feed that
 * stops goes quiet.
 */
import { clamp } from "./paint.js";

export const HZ = 120;
export const SPEED = 60;
export const LEN = 4096;
export const MASK = LEN - 1;
export const HOLD_MS = 250;
const STEP = 1 / HZ;
const POWER = 0.6;

const shape = (linear) => (Number.isFinite(linear) ? Math.pow(clamp(linear), POWER) : 0);

class Level {
  constructor() {
    this.pk = new Float32Array(LEN);
    this.av = new Float32Array(LEN);
    this.n = 0;
    this.acc = 0;
    this.T = 0;
    this.peak = 0;
    this.avg = 0;
    this.at = -Infinity;
    this.max = 0;
    this.sum = 0;
    this.count = 0;
    this.talk = 0;
    this.wall = 0;
    this.wake = null;
  }
}

const levels = new WeakMap();

/** The history of a host, made on first use. */
export function levelOf(host) {
  let level = levels.get(host);
  if (!level) {
    level = new Level();
    levels.set(host, level);
  }
  return level;
}

/** Feed one reading: linear peak and RMS amplitude, 0 to 1. Out of range is held to it; a value that is not a number is silence. */
export function feedLevel(level, peak, average, now = performance.now()) {
  const p = shape(peak);
  const a = shape(average);
  level.peak = p;
  level.avg = a;
  level.at = now;
  if (p > level.max) level.max = p;
  level.sum += a;
  level.count++;
  if (p > level.talk) level.talk = p;
  level.wake?.();
}

function take(level, now, i) {
  let p = 0;
  let a = 0;
  if (now - level.at <= HOLD_MS) {
    if (level.count) {
      p = level.max;
      a = level.sum / level.count;
      level.max = 0;
      level.sum = 0;
      level.count = 0;
    } else {
      p = level.peak;
      a = level.avg;
    }
  } else {
    level.max = 0;
    level.sum = 0;
    level.count = 0;
  }
  level.pk[i] = p;
  level.av[i] = a;
}

/** Move the history's clock on by `dt` seconds (already scaled by tempo), writing a reading at every step. */
export function advance(level, dt, now) {
  level.acc += dt;
  while (level.acc >= STEP) {
    level.acc -= STEP;
    take(level, now, level.n & MASK);
    level.n++;
  }
  level.T = level.n / HZ + level.acc;
  level.wall = now;
}

/** Write `seconds` of silence, for the time a row slept. */
export function blank(level, seconds) {
  const steps = Math.min(LEN, Math.floor(seconds * HZ));
  for (let k = 0; k < steps; k++) {
    const i = level.n & MASK;
    level.pk[i] = 0;
    level.av[i] = 0;
    level.n++;
  }
  level.max = 0;
  level.sum = 0;
  level.count = 0;
  level.T = level.n / HZ + level.acc;
}

/** The loudest shaped peak since the last call, held for HOLD_MS: what a talker group hears. */
export function hear(level, now) {
  const held = now - level.at <= HOLD_MS ? level.peak : 0;
  const heard = level.talk > held ? level.talk : held;
  level.talk = 0;
  return heard;
}
