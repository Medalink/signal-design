import type { Health, Meter } from "./types.js";

export interface BarOptions {
  label?: string;
  low?: number;
  critical?: number;
  segments?: number;
  maxText?: boolean;
  hit?: boolean;
  format?: (now: number, max: number) => string;
}

export function renderBar(el: HTMLElement | null, meter: Meter | Partial<Health>, options?: BarOptions): void;
export function triggerBarHit(el: HTMLElement | null): void;
