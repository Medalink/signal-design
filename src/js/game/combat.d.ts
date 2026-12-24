import type { GameEvent, Health, Meter, School } from "./types.js";

export interface ScreenAnchor {
  x: number;
  y: number;
  scale?: number;
  visible?: boolean;
}

export type CombatTextEvent = Extract<GameEvent, { type: "damage" | "heal" | "miss" }>;

export interface CombatTextOptions {
  playerId?: string;
  unitKey?: string;
  merge?: boolean;
  mergeWindow?: number;
  now?: number;
  maxPool?: number;
  isCrit?: boolean;
  small?: boolean;
}

export interface CombatTextStats {
  active: number;
  pooled: number;
  peak: number;
  merged: number;
}

export interface AlertWarning {
  text: string;
  school: School;
  duration: number;
  icon?: number;
}

export interface AlertStats {
  active: number;
  queued: number;
}

export interface VignetteOptions {
  low?: number;
  critical?: number;
}

export interface ReticleState {
  spread?: number;
  state?: "ready" | "aiming" | "reload";
}

export interface DirectionOptions {
  radius?: number;
  durationMs?: number;
}

export interface ControlEffect {
  name: string;
  school: School;
  icon: number;
  start: number;
  end: number;
}

export type PressRefusal = "resource" | "range" | "cooldown" | "dead" | "casting";

export interface ErrorOptions {
  resourceName?: string;
  durationMs?: number;
}

export interface DeathRecapHit {
  id: string;
  ability: string;
  source: string;
  school: School;
  icon?: number;
  amount: number;
  time: number;
  absorbed?: number;
  crit?: boolean;
}

export interface DeathRecapOptions {
  deathTime?: number;
  onRelease?: () => void;
}

export interface LevelUpOptions {
  xpNow?: number;
  xpMax?: number;
  remainder?: number;
  onComplete?: () => void;
}

export function formatCompactNumber(value: number): string;
export function spawnCombatText(
  layer: HTMLElement | null,
  event: CombatTextEvent,
  anchor: ScreenAnchor,
  options?: CombatTextOptions,
): HTMLElement | null;
export function stepCombatText(layer: HTMLElement | null, now?: number): void;
export function clearCombatText(layer: HTMLElement | null): void;
export function getCombatTextStats(layer: HTMLElement | null): CombatTextStats;
export function spawnAlert(layer: HTMLElement | null, warning: AlertWarning): HTMLElement | null;
export function clearAlerts(layer: HTMLElement | null): void;
export function getAlertStats(layer: HTMLElement | null): AlertStats;
export function renderVignette(
  el: HTMLElement | null,
  health: Pick<Meter, "now" | "max"> | Partial<Health>,
  now?: number,
  options?: VignetteOptions,
): void;
export function triggerVignetteHit(el: HTMLElement | null, strength?: number): void;
export function triggerVignetteHeal(el: HTMLElement | null, strength?: number): void;
export function renderComboPips(el: HTMLElement | null, combo: Meter, now?: number): void;
export function renderReticle(el: HTMLElement | null, state?: ReticleState, now?: number): void;
export function triggerHitMarker(el: HTMLElement | null, crit?: boolean): void;
export function spawnDamageDirection(
  layer: HTMLElement | null,
  angleDeg: number,
  strength?: number,
  options?: DirectionOptions,
): HTMLElement | null;
export function renderControlLoss(
  el: HTMLElement | null,
  effect: ControlEffect | null,
  now?: number,
): void;
export function showGameError(
  el: HTMLElement | null,
  reasonOrText: PressRefusal | string,
  options?: ErrorOptions,
): void;
export function renderDeathRecap(
  el: HTMLElement | null,
  hits: DeathRecapHit[],
  options?: DeathRecapOptions,
): void;
export function renderLevelUp(
  el: HTMLElement | null,
  level: number,
  xp?: Meter,
): void;
export function triggerLevelUp(
  el: HTMLElement | null,
  level: number,
  options?: LevelUpOptions,
): void;
