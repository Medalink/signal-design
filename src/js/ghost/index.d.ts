export type GhostId = string | number | bigint;
export type GhostTheme = import("../index.js").ThemeName;
export type GhostDrawing = "small" | "medium" | "large";
export type GhostMotion = "still" | "bob" | "full";
export type GhostPresence = "awake" | "sleepy" | "offline";
export type GhostTone = 0 | 1 | 2;
export type GhostMood = "laughing" | "love" | "surprised" | "sad" | "celebrate" | "approve" | "annoyed" | "happy" | "greet" | "typing" | "calm" | "curious" | "focused";

export interface GhostCue {
  mood: GhostMood;
  emoji?: string | undefined;
}
export interface GhostFeet {
  /** Waves (0), two feet (1) or wisps (2). */
  shape: number;
  /** Percent of the original depth. */
  depth: number;
  /** Percent of the original sway. Zero holds the feet still. */
  sway: number;
  cycleMs: number;
}
/** Zero keeps the ID's own feature. Start with ghostDefaults(id).style to edit individual features. */
export interface GhostStyle {
  eyes: number;
  mouth: number;
  hem: number;
  arms: number;
  accessory: number;
  cheeks: number;
  persona: number;
  /** Full (0), gentle (1) or still (2). */
  energy: number;
  feet: GhostFeet | null;
}
export interface GhostTint {
  hue: number;
  tone: GhostTone;
  style?: GhostStyle | null | undefined;
}
export interface GhostImageOptions {
  theme?: GhostTheme | undefined;
  /** Detail level, independent of the CSS dimensions. */
  size?: GhostDrawing | undefined;
  presence?: GhostPresence | undefined;
  tint?: GhostTint | null | undefined;
  robot?: boolean | undefined;
  /** The resting expression between reactions. */
  mood?: GhostMood | null | undefined;
}
export interface GhostOptions extends GhostImageOptions {
  /** Live SVG by default. Use image for long lists of avatars. */
  mode?: "live" | "image" | undefined;
  motion?: GhostMotion | undefined;
  follow?: boolean | undefined;
  paused?: boolean | undefined;
}
export interface GhostHandle {
  setMood(mood: GhostMood, emoji?: string): void;
  react(emoji: string): void;
}
export interface GhostMount extends GhostHandle {
  setRestingMood(mood: GhostMood | null): void;
  setPaused(paused: boolean): void;
  destroy(): void;
}

/** Deterministic, self-contained SVG. The ID is hashed as UTF-8 text and never included in the markup. */
export function ghostSvg(id: GhostId, options?: GhostImageOptions): string;
export function ghostDataUri(id: GhostId, options?: GhostImageOptions): string;
/** Owns the contents of a dedicated element until destroyed. Remounting replaces the previous ghost. */
export function mountGhost(el: HTMLElement, id: GhostId, options?: GhostOptions): GhostMount;
export { mountGhostEditor, type GhostEditorLabels, type GhostEditorOptions, type GhostEditorMount } from "./editor.js";

export function drawingFor(px: number): GhostDrawing;
export function resolveGhostTheme(theme?: string | null, prefersLight?: boolean): "ink" | "paper";
export function parseGhostTint(value: unknown): GhostTint | null;
export const ghostAvatarMark: Readonly<{ "data-art-player": "" }>;
export function moodForReaction(emoji: string): GhostMood;
export function moodForText(text: string): GhostMood | null;

export const EYE_KINDS: readonly ["round", "tall", "sleepy", "content", "curious", "wide"];
export const MOUTH_COUNT: 6;
export const LOBES: Readonly<{ min: 2; count: 5 }>;
export const FEET: Readonly<{ waves: 0; two: 1; wisps: 2 }>;
export const DEFAULT_FEET: Readonly<GhostFeet>;
export function ghostDefaults(id: GhostId): GhostTint & { style: GhostStyle };
export function allowedMotion(tier: GhostMotion, style?: GhostStyle | null): GhostMotion;
export function sameTint(a?: GhostTint | null, b?: GhostTint | null): boolean;
export function ghostLineColour(theme: GhostTheme, hue: number, tone?: GhostTone): string;
type Preview = Pick<GhostImageOptions, "theme" | "tint">;
export function ghostFeaturePreview(id: GhostId, field: "eyes" | "mouth" | "cheeks", options?: Preview): string;
export function ghostFeetPreview(id: GhostId, options?: Preview & { animate?: boolean }): string;

/** A compact, approximate appearance for drawing without the ID. */
export function ghostLook(id: GhostId, tint?: GhostTint | null): string;
export function isGhostLook(look: string): boolean;
export function ghostLookDataUri(look: string, options?: Omit<GhostImageOptions, "tint" | "robot">): string | null;
type Drift = { "--sd-art-duration": string; "--sd-art-delay": string };
export function ghostDrift(id: GhostId, sleepy?: boolean, style?: GhostStyle | null): Drift;
export function ghostLookDrift(look: string, sleepy?: boolean): Drift | null;
