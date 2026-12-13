import type { GhostId, GhostImageOptions, GhostMood, GhostMount, GhostOptions, GhostStyle, GhostTint } from "./ghost/index.js";

export type TechName = "router" | "switch" | "server" | "database" | "chip" | "signal" | "wifi" | "mast" | "battery" | "globe" | "packet" | "terminal" | "laptop" | "shield" | "gear";
export type NatureName = "pine" | "oak" | "sprout" | "mountain" | "sun" | "moon" | "cloud" | "birds" | "rock" | "grass" | "flower" | "mushroom" | "acorn" | "leaf" | "waves" | "signpost";
export type CharacterName = "iris" | "eagle" | "squirrel" | "elephant";
export type ArtName = TechName | NatureName | CharacterName | "ghost";
export type ArtImageOptions = Omit<GhostImageOptions, "robot" | "mood"> & {
  id?: GhostId | undefined;
  mood?: GhostMood | MascotMood | null | undefined;
};
export type ArtOptions = Omit<GhostOptions, "robot" | "mood"> & ArtImageOptions;
export interface ArtSubject {
  label: string;
  id: string;
}

export function artDefaults(name: ArtName, id?: GhostId): GhostTint & { style: GhostStyle };
export function artSVG(piece: ArtName | (string & {}) | ArtPiece | Mascot | ArtSubject, options?: ArtImageOptions): string;
export function artDataUri(name: ArtName, options?: ArtImageOptions): string;
export function mountArt(element: HTMLElement, name: ArtName, options?: ArtOptions): GhostMount;

export interface ArtPiece {
  w: number;
  h: number;
  layers: Record<string, string[]>;
}
export type MascotMood = "idle" | "calm" | "happy" | "curious" | "focused" | "sleepy" | "alert" | "offline";
/** @deprecated use MascotMood */
export type IrisMood = MascotMood;
export type MascotName = CharacterName | (string & {});
export interface Mascot {
  label: string;
  body: string[];
  ground?: string[];
  busy?: "scan" | "alt";
  alt?: string[];
  /** Full faces (11 by 7, "e" eyes, "m" mouth) placed at `face`, as IRIS has. */
  face?: [number, number];
  faces?: Partial<Record<MascotMood, string[]>>;
  /** Eye centres: two for a front view, one for a profile facing right. */
  eyes?: [number, number][];
  mouth?: [number, number] | null;
  flipMarks?: boolean;
}
export const ART: Record<string, ArtPiece> & Record<TechName | NatureName, ArtPiece & ArtSubject>;
export const ART_SETS: { tech: TechName[]; nature: NatureName[]; mascots: CharacterName[] };
export const MASCOTS: Record<string, ArtSubject | Mascot> & Record<CharacterName, ArtSubject>;
export const MASCOT_MOODS: MascotMood[];
/** @deprecated use MASCOT_MOODS */
export const IRIS_MOODS: MascotMood[];
/** Draws every [data-sd-art] and [data-sd-mascot] under root (init() does this). */
export function initArt(root?: ParentNode): void;
/** One merged run of cells: `signal` cells take the tone, the rest are ink at `opacity`. */
export interface ArtRect {
  x: number;
  y: number;
  width: number;
  signal: boolean;
  opacity: number;
}
export function artRects(piece: string | ArtPiece): { w: number; h: number; layers: { layer: string; rects: ArtRect[] }[] } | null;
/** Register a piece for data-sd-art="name": an array of rows, or named layers. */
export function defineArt(name: string, rows: string[] | Record<string, string[]>): ArtPiece;
/** Register a mascot for data-sd-mascot="name". */
export function defineMascot(name: string, mascot: Mascot): Mascot;
/** A mascot as SVG markup, for frameworks that render it themselves. */
export function mascotSVG(name?: MascotName, mood?: MascotMood | GhostMood, options?: Omit<ArtImageOptions, "mood">): string;
/** IRIS as SVG markup. */
export function irisSVG(mood?: MascotMood | GhostMood, options?: Omit<ArtImageOptions, "mood">): string;
/** Set a mascot's mood (writes data-mood, redraws the face, fires sd:mascot). */
export function setMood(element: HTMLElement, mood: MascotMood | GhostMood): void;
/** Swap the character; the mood stays (writes data-sd-mascot, fires sd:mascot). */
export function setMascot(element: HTMLElement, name: MascotName): void;
export function lookAt(element: HTMLElement, x?: number, y?: number): void;
