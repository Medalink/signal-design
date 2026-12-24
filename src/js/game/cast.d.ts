import type { Cast } from "./types.js";

export interface CastData extends Cast {
  ticks?: number;
  interruptedBy?: string;
}

export interface CastOptions {
  queueWindow?: number;
  ticks?: number;
  interruptedBy?: string;
  hold?: boolean;
}

export function renderCast(el: HTMLElement | null, cast: CastData | null, now?: number, options?: CastOptions): void;
export function triggerCastPushback(el: HTMLElement | null, amount?: number): void;
