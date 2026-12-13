import type { ArtDrawing, ArtFeet, ArtId, ArtImageOptions, ArtMood, ArtMotion, ArtName, ArtOptions, ArtStyle, ArtTheme, ArtTint, ArtTone } from "../art.js";
export * from "../art.js";

export function drawingFor(px: number): ArtDrawing;
export function resolveArtTheme(theme?: string | null, prefersLight?: boolean): "ink" | "paper";
export function parseArtTint(value: unknown): ArtTint | null;
export const artAvatarMark: Readonly<{ "data-art-player": "" }>;
export function moodForReaction(emoji: string): ArtMood;
export function moodForText(text: string): ArtMood | null;

export const EYE_KINDS: readonly ["round", "tall", "sleepy", "content", "curious", "wide"];
export const MOUTH_COUNT: 6;
export const LOBES: Readonly<{ min: 2; count: 5 }>;
export const FEET: Readonly<{ waves: 0; two: 1; wisps: 2 }>;
export const DEFAULT_FEET: Readonly<ArtFeet>;
export function allowedMotion(tier: ArtMotion, style?: ArtStyle | null): ArtMotion;
export function sameTint(a?: ArtTint | null, b?: ArtTint | null): boolean;
export function artLineColour(theme: ArtTheme, hue: number, tone?: ArtTone): string;
type Preview = Pick<ArtImageOptions, "theme" | "tint" | "id">;
export function artFeaturePreview(name: ArtName, field: "eyes" | "mouth" | "cheeks", options?: Preview): string;
export function artFeetPreview(name: ArtName, options?: Preview & { animate?: boolean }): string;

/** A compact, approximate appearance for drawing without the ID. */
export function artCode(id: ArtId, tint?: ArtTint | null): string;
export function isArtCode(look: string): boolean;
export function artCodeDataUri(name: ArtName, code: string, options?: Omit<ArtImageOptions, "tint" | "robot" | "id">): string | null;
type Drift = { "--sd-art-duration": string; "--sd-art-delay": string };
export function artDrift(id: ArtId, sleepy?: boolean, style?: ArtStyle | null): Drift;
export function artCodeDrift(look: string, sleepy?: boolean): Drift | null;

export interface ArtEditorLabels {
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

export interface ArtLook {
  name: ArtName;
  id: string;
  tint: ArtTint | null;
}
interface EditorSettings extends Pick<ArtOptions, "theme" | "motion" | "paused"> {
  labels?: Partial<ArtEditorLabels> | undefined;
  status?: string | undefined;
  onChange?: ((look: ArtLook) => void) | undefined;
  onSave?: ((look: ArtLook) => void | Promise<void>) | undefined;
}
interface CatalogOptions {
  name?: ArtName | undefined;
  subjects?: readonly ArtName[] | undefined;
  load?: ((name: ArtName, id?: string) => { id?: ArtId; tint?: ArtTint | null } | null | undefined) | undefined;
  id?: undefined;
  tint?: undefined;
}
interface FixedOptions {
  name: ArtName;
  id: ArtId;
  tint?: ArtTint | null | undefined;
  subjects?: undefined;
  load?: undefined;
}
export type ArtEditorOptions = EditorSettings & (CatalogOptions | FixedOptions);
export interface ArtEditorHandle {
  readonly value: ArtLook;
  readonly dirty: boolean;
  select(name: ArtName): void;
  update(options: EditorSettings & { tint?: ArtTint | null | undefined; load?: CatalogOptions["load"] }): void;
  destroy(): void;
}
export function mountArtEditor(root: HTMLElement, options?: ArtEditorOptions): ArtEditorHandle;
