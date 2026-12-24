import type { Unit } from "./types.js";
import type { CastOptions } from "./cast.js";

export interface ScreenAnchor {
  x: number;
  y: number;
  scale?: number;
  visible: boolean;
}

export interface NameplateUnit extends Unit {
  threatState?: "aggro" | "high" | "none";
}

export interface NameplateOptions {
  targetId?: string | null;
  playerId?: string;
  executeAt?: number;
  showFriendly?: boolean;
  showAllCasts?: boolean;
  poolSize?: number;
  width?: number;
  height?: number;
  castOptions?: CastOptions;
  onTarget?: (unitId: string) => void;
}

export function renderNameplates(
  layer: HTMLElement | null,
  units: NameplateUnit[],
  screenOf: (unitId: string) => ScreenAnchor | null | undefined,
  now?: number,
  options?: NameplateOptions,
): void;
