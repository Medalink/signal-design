import type { Aura, DispelKind } from "./types.js";

export type AuraSize = "sm" | "md" | "lg";
export type AuraAnchor = "top-start" | "top-end" | "bottom-start" | "bottom-end";

export interface AuraData extends Aura {
  text?: string;
}

export interface AuraOptions {
  size?: AuraSize;
  canDispel?: DispelKind[] | ((aura: AuraData) => boolean);
  removable?: boolean;
  host?: HTMLElement | null;
}

export function formatAuraTime(seconds: number): string;
export function renderAura(el: HTMLElement | null, aura: AuraData, now?: number, options?: AuraOptions): void;
export function renderAuras(host: HTMLElement | null, auras: AuraData[], now?: number, options?: AuraOptions): void;
export function initAuras(): void;
export function hideAuraTooltip(): void;
