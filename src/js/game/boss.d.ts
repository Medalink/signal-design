import type { Unit } from "./types.js";
import type { CastOptions } from "./cast.js";

export interface BossEncounterState {
  phase?: { index: number; name: string };
  enrage?: { start: number; end: number } | null;
}

export interface BossOptions {
  phaseMarks?: number[];
  formatHealth?: (now: number, max: number) => string;
  castOptions?: CastOptions;
}

export function renderBoss(el: HTMLElement | null, boss: Unit, state?: BossEncounterState, now?: number, options?: BossOptions): void;
export function triggerBossPhaseSweep(el: HTMLElement | null): void;
