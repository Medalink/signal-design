/** Position relative to the player in ground units: `x` to the right, `y` forward. */
export interface LivingGroundThreat {
  x: number;
  y: number;
  /** 0 to 2. Below 1 it fades, above 1 it spreads. Default 1. The six strongest nearby threats are drawn. */
  weight?: number;
}

export interface LivingGroundState {
  health: number;
  shield?: number;
  energy?: number;
  charges?: number;
  /** 0 to 8. Default 3. */
  maxCharges?: number;
  threats?: LivingGroundThreat[];
  /** How much red is drawn, 0 to 1. Default 1. At 0 threats and lost ground are left out; the pool's edge still turns pink near death. */
  danger?: number;
  moved?: { x: number; y: number };
  heading?: number;
}

/** CSS colors, or linear RGB from 0 to 1. Defaults: `--sd-accent`, `--sd-danger`, `--sd-pending`. */
export interface LivingGroundColors {
  own?: string | [number, number, number];
  threat?: string | [number, number, number];
  charge?: string | [number, number, number];
}

export interface LivingGroundOptions {
  colors?: LivingGroundColors;
  reducedMotion?: boolean;
  /**
   * Brightest light the canvas can carry, 1 to 16. Default 1. Above 1 the canvas is stored darker by that
   * factor, so decode the color as sRGB and multiply it by `ground.peak` to get highlights that bloom.
   * Leave it at 1 unless your game renders to a floating-point target.
   */
  peak?: number;
  simSize?: number;
  /** Canvas width and height in pixels. Default 1024. */
  pixelSize?: number;
}

export interface LivingGround {
  /** Width and depth of the canvas in ground units. */
  readonly size: number;
  readonly peak: number;
  /** 1 on each heartbeat, fading to 0. Drive a light or a sound with it. */
  readonly beat: number;
  /** `now` is your clock in seconds. */
  render(state: LivingGroundState, now: number): void;
  /** Angles are radians from forward, growing to the right. */
  hit(event?: { angle?: number; amount?: number }): void;
  heal(event?: { amount?: number }): void;
  spend(event?: { angle?: number }): void;
  /** Reads the colors again after a theme change. */
  refreshColors(): void;
  resize(px: number): void;
  destroy(): void;
}

export function createLivingGround(canvas: HTMLCanvasElement, options?: LivingGroundOptions): LivingGround | null;
