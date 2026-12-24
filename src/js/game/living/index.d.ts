/** CSS colors, or linear RGB from 0 to 1. */
export type LivingColor = string | [number, number, number];

export interface LivingOptions {
  /** Defaults: `--sd-accent`, `--sd-danger`, `--sd-pending`, `--sd-success`, `--sd-warning`. */
  colors?: { own?: LivingColor; danger?: LivingColor; gold?: LivingColor; good?: LivingColor; fire?: LivingColor };
  /** Follows the system setting when left out. */
  reducedMotion?: boolean;
  /** Canvas pixels per CSS pixel. Default: the screen's, from 1.5 to 2. A canvas that is not on the page keeps its own size. */
  pixelRatio?: number;
}

export interface LivingPart<State> {
  /** Call once per frame. `now` is your clock in seconds. */
  render(state: State, now: number): void;
  /** Reads the colors again after a theme change. */
  refreshColors(): void;
  destroy(): void;
}

interface LivingChoices {
  /** The entry under a pointer, or -1. */
  indexAt(clientX: number, clientY: number): number;
  /** The center of an entry, as fractions of the canvas from its top left. Known after the first render. Use it to place a button or a label. */
  place(index: number): { x: number; y: number };
}

export interface AbilityDropsState {
  /** Up to 8. `ready` runs from 0 (just used) to 1 (ready). */
  abilities: { ready: number; icon?: "slash" | "bolt" | "shield" | "star"; ultimate?: boolean }[];
  hover?: number;
}
export interface AbilityDrops extends LivingPart<AbilityDropsState>, LivingChoices {
  /** A short flash for a press while the ability is not ready. */
  deny(index: number): void;
}
export function createAbilityDrops(canvas: HTMLCanvasElement, options?: LivingOptions): AbilityDrops | null;

export interface EnemyFire extends LivingPart<{ health: number }> {
  /** Knocks a piece off. `angle` is in radians from straight up, growing to the right. `amount` is 0 to 1. */
  hit(event?: { angle?: number; amount?: number }): void;
  angleAt(clientX: number, clientY: number): number;
}
export function createEnemyFire(canvas: HTMLCanvasElement, options?: LivingOptions): EnemyFire | null;

export interface Attack {
  shape: "cone" | "ring" | "lines";
  /** 0 to 1. The attack lands at 1. */
  progress?: number;
  /** Radians, growing to the right. */
  angle?: number;
}
export interface AttackShapesState {
  attack?: Attack | null;
  /** From the center, up positive. 1 is half the height, or a third of the width when the picture is narrower than 3:2. `hurt` is 0 to 1. */
  player?: { x: number; y: number; hurt?: number } | null;
}
export interface AttackShapes extends LivingPart<AttackShapesState> {
  land(): void;
  unitsAt(clientX: number, clientY: number): { x: number; y: number };
}
export function createAttackShapes(canvas: HTMLCanvasElement, options?: LivingOptions): AttackShapes | null;
export function attackCovers(attack: Pick<Attack, "shape" | "angle">, x: number, y: number, margin?: number): boolean;

export interface GroupPoolsState {
  /** Your own health, 0 to 1. */
  health?: number;
  /** Up to 8, clockwise from the top. */
  members: { health: number; healing?: boolean }[];
}
export interface GroupPools extends LivingPart<GroupPoolsState>, LivingChoices {}
export function createGroupPools(canvas: HTMLCanvasElement, options?: LivingOptions): GroupPools | null;

export interface CastStar extends LivingPart<{ progress: number | null }> {
  finish(): void;
  interrupt(): void;
}
export function createCastStar(canvas: HTMLCanvasElement, options?: LivingOptions): CastStar | null;

export interface EffectOrbitsState {
  /** Up to 4 good and 4 bad. `remaining` runs from 1 to 0. */
  effects: { id: string | number; kind: "good" | "bad"; remaining: number }[];
}
export function createEffectOrbits(canvas: HTMLCanvasElement, options?: LivingOptions): LivingPart<EffectOrbitsState> | null;

export interface LivingTerrain {
  /** Heights from 0 to 1, row by row from the north west corner. */
  heights: Float32Array;
  columns: number;
  rows: number;
  /** Size in map units. */
  width: number;
  height: number;
  /** Center in map units. Default 0. */
  x?: number;
  y?: number;
}
export interface LivingMapState {
  x: number;
  y: number;
  /** Radians from north, growing clockwise. */
  heading?: number;
  /** Map units from the center to the top, or two thirds of the way to the sides when the picture is narrower than 3:2. Default 1. */
  span?: number;
  goal?: { x: number; y: number } | null;
  /** The 8 nearest are drawn. */
  units?: { x: number; y: number; kind: "enemy" | "friend" }[];
}
export interface LivingMap extends LivingPart<LivingMapState> {
  pointAt(clientX: number, clientY: number): { x: number; y: number };
}
export function createLivingMap(
  canvas: HTMLCanvasElement,
  options?: LivingOptions & { terrain?: LivingTerrain; /** Heights below this are water. Default 0.4. */ waterline?: number },
): LivingMap | null;

export interface ItemCrystalsState {
  /** Up to 8. Set an entry to `null` when it is taken and it flies to the bag. */
  items: ({ rarity: "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic" } | null)[];
  hover?: number;
}
export interface ItemCrystals extends LivingPart<ItemCrystalsState>, LivingChoices {}
export function createItemCrystals(canvas: HTMLCanvasElement, options?: LivingOptions): ItemCrystals | null;

export interface PoolMenu extends LivingPart<{ count: number; selected?: number }>, LivingChoices {
  /** A ripple for a press. */
  press(index: number): void;
}
export function createPoolMenu(canvas: HTMLCanvasElement, options?: LivingOptions): PoolMenu | null;

/** Eight rings at most. `progress` toward the next level is 0 to 1. */
export function createExperienceRings(
  canvas: HTMLCanvasElement,
  options?: LivingOptions,
): LivingPart<{ level: number; progress: number }> | null;
