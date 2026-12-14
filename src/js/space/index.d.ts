export interface SpaceOptions {
  ra?: number;
  dec?: number;
  width?: number;
  stars?: number;
  faint?: number;
  dust?: number;
  galaxies?: number;
  glow?: number;
  rays?: number;
  twinkle?: number;
  drift?: number;
  playing?: boolean;
}

export const SPACE_DEFAULTS: Readonly<Required<SpaceOptions>>;

export interface SpacePlayer {
  update(options: SpaceOptions): void;
  play(): void;
  pause(): void;
  destroy(): void;
}

export function mountSpace(host: HTMLElement, options?: SpaceOptions): SpacePlayer;
