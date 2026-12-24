import type { AuraSize } from "./aura.js";
import type { CastOptions } from "./cast.js";
import type { DispelKind, Meter, SlotState, Unit } from "./types.js";

export type UnitVariant = "player" | "target" | "target-of-target" | "tot" | "focus" | "pet";
export type RaidMark = "prism" | "diamond" | "cross" | "square" | "crescent" | "ring" | "chevron" | "beacon" | number;

export interface UnitData extends Unit {
  leader?: boolean;
  inCombat?: boolean;
  disconnected?: boolean;
  outOfRange?: boolean;
  targeted?: boolean;
  raidMark?: RaidMark | null;
}

export interface UnitOptions {
  variant?: UnitVariant;
  leader?: boolean;
  inCombat?: boolean;
  disconnected?: boolean;
  outOfRange?: boolean;
  targeted?: boolean;
  threat?: "warning" | "high" | null;
  maxThreat?: number;
  raidMark?: RaidMark | null;
  canDispel?: DispelKind[] | ((aura: { dispel: DispelKind | null }) => boolean);
  auraSize?: AuraSize;
  auras?: "above" | "below";
  showLevel?: boolean;
  showMarks?: boolean;
  showValue?: boolean;
  showPercent?: boolean;
  showCast?: boolean;
  castOptions?: CastOptions;
  compact?: boolean;
  low?: number;
  critical?: number;
  hit?: boolean;
}

export interface ClusterState {
  player: UnitData;
  slots?: SlotState[];
  combo?: Meter | null;
  inCombat?: boolean;
}

export interface ClusterOptions {
  slots?: SlotState[];
  combo?: Meter | null;
  inCombat?: boolean;
  alwaysShow?: string[];
  castOptions?: CastOptions;
  hit?: boolean;
}

export function formatUnitValue(now: number, max: number, compact?: boolean): string;
export function renderUnit(el: HTMLElement | null, unit: UnitData, now?: number, options?: UnitOptions): void;
export function triggerUnitHit(el: HTMLElement | null): void;
export function renderCluster(el: HTMLElement | null, state: ClusterState, now?: number, options?: ClusterOptions): void;