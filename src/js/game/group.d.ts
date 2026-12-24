import type { DispelKind, Role, Unit } from "./types.js";

export interface GroupUnit extends Unit {
  offline?: boolean;
  outOfRange?: boolean;
  inRange?: boolean;
  threatState?: "aggro" | "high" | "none" | null;
}

export interface GroupOptions {
  targetId?: string | null;
  canDispel?: DispelKind[] | ((aura: Unit["auras"][number]) => boolean);
  threatOf?: (unit: GroupUnit) => "aggro" | "high" | "none" | null;
  onTarget?: (unitId: string) => void;
  max?: number;
  groupSize?: number;
}

export function renderParty(host: HTMLElement | null, units: GroupUnit[], now?: number, options?: GroupOptions): void;
export function renderRaid(host: HTMLElement | null, units: GroupUnit[], now?: number, options?: GroupOptions): void;
export type { Role };
