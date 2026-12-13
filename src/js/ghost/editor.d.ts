import type { GhostId, GhostOptions, GhostTint } from "./index.js";

export interface GhostEditorLabels {
  title: string;
  preview: string;
  greet: string;
  chatSize: string;
  fullSize: string;
  pause: string;
  play: string;
  limitedMotion: string;
  reactions: string;
  heart: string;
  laugh: string;
  love: string;
  surprise: string;
  tear: string;
  fire: string;
  star: string;
  skull: string;
  angry: string;
  thumb: string;
  celebrate: string;
  face: string;
  eyes: string;
  round: string;
  tall: string;
  sleepy: string;
  content: string;
  curiousEyes: string;
  wide: string;
  mouth: string;
  smile: string;
  open: string;
  flat: string;
  smirk: string;
  cat: string;
  grin: string;
  cheeks: string;
  none: string;
  blush: string;
  freckles: string;
  stars: string;
  body: string;
  feet: string;
  adjust: string;
  softWaves: string;
  twoFeet: string;
  wisps: string;
  depth: string;
  sway: string;
  cycle: string;
  hem: string;
  arms: string;
  smooth: string;
  withArms: string;
  accessory: string;
  sprout: string;
  halo: string;
  ears: string;
  flower: string;
  crown: string;
  bow: string;
  headphones: string;
  color: string;
  palette: string;
  hue: string;
  tone: string;
  soft: string;
  mid: string;
  deep: string;
  persona: string;
  mellow: string;
  playful: string;
  shy: string;
  curious: string;
  cheeky: string;
  mellowHint: string;
  playfulHint: string;
  shyHint: string;
  curiousHint: string;
  cheekyHint: string;
  movement: string;
  lively: string;
  gentle: string;
  still: string;
  shuffle: string;
  reset: string;
  undo: string;
  save: string;
  saving: string;
  saved: string;
  couldNotSave: string;
  hueValue(degrees: number): string;
  waves(count: number): string;
  percent(value: number): string;
  cycleMs(ms: number): string;
}

export interface GhostEditorOptions extends Pick<GhostOptions, "theme" | "motion" | "paused" | "tint"> {
  labels?: Partial<GhostEditorLabels> | undefined;
  /** Shown in the action row until the editor confirms a save. */
  status?: string | undefined;
  /** Receives each edited appearance, or null for the ID's original look. */
  onChange?: ((tint: GhostTint | null) => void) | undefined;
  /** Shows Save. Reject with a user-facing error to leave the draft editable. */
  onSave?: ((tint: GhostTint | null) => void | Promise<void>) | undefined;
}
export interface GhostEditorMount {
  readonly id: GhostId;
  setIdentity(id: GhostId, tint?: GhostTint | null): void;
  readonly tint: GhostTint | null;
  readonly dirty: boolean;
  /** A changed tint updates the saved baseline. Unsaved edits stay in the preview. */
  update(options: GhostEditorOptions): void;
  destroy(): void;
}
export function mountGhostEditor(el: HTMLElement, id: GhostId, options?: GhostEditorOptions): GhostEditorMount;
