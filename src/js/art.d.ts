export type ArtId = string | number | bigint;
export type ArtTheme = import("./index.js").ThemeName;
export type ArtDrawing = "small" | "medium" | "large";
export type ArtMotion = "still" | "bob" | "full";
export type ArtPresence = "awake" | "sleepy" | "offline";
export type ArtTone = 0 | 1 | 2;
export type ArtMood = "laughing" | "love" | "surprised" | "sad" | "celebrate" | "approve" | "annoyed" | "happy" | "greet" | "typing" | "calm" | "curious" | "focused";

export interface ArtCue {
  mood: ArtMood;
  emoji?: string | undefined;
}
export interface ArtFeet {
  /** Waves (0), two feet (1) or wisps (2). */
  shape: number;
  /** Percent of the original depth. */
  depth: number;
  /** Percent of the original sway. Zero holds the feet still. */
  sway: number;
  cycleMs: number;
}
/** Zero keeps the ID's own feature. Start with artDefaults(name, id).style to edit individual features. */
export interface ArtStyle {
  eyes: number;
  mouth: number;
  hem: number;
  arms: number;
  accessory: number;
  cheeks: number;
  persona: number;
  /** Full (0), gentle (1) or still (2). */
  energy: number;
  feet: ArtFeet | null;
}
export interface ArtTint {
  hue: number;
  tone: ArtTone;
  style?: ArtStyle | null | undefined;
}
export interface ArtImageOptions {
  id?: ArtId | undefined;
  theme?: ArtTheme | undefined;
  /** Detail level, independent of the CSS dimensions. */
  size?: ArtDrawing | undefined;
  presence?: ArtPresence | undefined;
  tint?: ArtTint | null | undefined;
  robot?: boolean | undefined;
  /** The resting expression between reactions. */
  mood?: ArtMood | MascotMood | null | undefined;
}
export interface ArtOptions extends ArtImageOptions {
  /** Live SVG by default. Use image for long lists of avatars. */
  mode?: "live" | "image" | undefined;
  motion?: ArtMotion | undefined;
  follow?: boolean | undefined;
  paused?: boolean | undefined;
}
export interface ArtHandle {
  setMood(mood: ArtMood, emoji?: string): void;
  react(emoji: string): void;
}
export interface ArtMount extends ArtHandle {
  setRestingMood(mood: ArtMood | null): void;
  setPaused(paused: boolean): void;
  destroy(): void;
}

export type TechName = "router" | "switch" | "server" | "database" | "chip" | "signal" | "wifi" | "mast" | "battery" | "globe" | "packet" | "terminal" | "laptop" | "shield" | "gear";
export type NatureName = "pine" | "oak" | "sprout" | "mountain" | "sun" | "moon" | "cloud" | "birds" | "rock" | "grass" | "flower" | "mushroom" | "acorn" | "leaf" | "waves" | "signpost";
export type CharacterName = "iris" | "eagle" | "squirrel" | "elephant" | "ghost";
export type ArtName = TechName | NatureName | CharacterName | (string & {});
export interface ArtSubject {
  name: ArtName;
  label: string;
  id: string;
}

export function artDefaults(name: ArtName, id?: ArtId): ArtTint & { style: ArtStyle };
export function artSVG(piece: ArtName | ArtPiece | Mascot | ArtSubject, options?: ArtImageOptions): string;
export function artDataUri(name: ArtName, options?: ArtImageOptions): string;
export function mountArt(element: HTMLElement, name: ArtName, options?: ArtOptions): ArtMount;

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
export const ART: Record<string, ArtPiece | ArtSubject>
  & Record<CharacterName, ArtSubject>
  & Record<TechName | NatureName, ArtPiece & ArtSubject>;
export const ART_SETS: { tech: TechName[]; nature: NatureName[]; mascots: CharacterName[]; custom: string[] };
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
export function artRects(piece: string | ArtPiece | ArtSubject): { w: number; h: number; layers: { layer: string; rects: ArtRect[] }[] } | null;
export interface ArtShape {
  label: string;
  profile: readonly (readonly [number, number] | readonly [number, number, number, number])[];
  top: number;
  cy: number;
  width?: number | undefined;
  bottom?: number | undefined;
  base?: number | undefined;
  front?: string | undefined;
  back?: string | undefined;
}
export function defineArt(name: string, shape: ArtShape): ArtSubject;
/** Register a piece for data-sd-art="name": an array of rows, or named layers. */
export function defineArt(name: string, rows: string[] | Record<string, string[]>): ArtPiece;
/** Register a mascot for data-sd-mascot="name". */
export function defineMascot(name: string, mascot: Mascot): Mascot;
/** A mascot as SVG markup, for frameworks that render it themselves. */
export function mascotSVG(name?: MascotName, mood?: MascotMood | ArtMood, options?: Omit<ArtImageOptions, "mood">): string;
/** IRIS as SVG markup. */
export function irisSVG(mood?: MascotMood | ArtMood, options?: Omit<ArtImageOptions, "mood">): string;
/** Set a mascot's mood (writes data-mood, redraws the face, fires sd:mascot). */
export function setMood(element: HTMLElement, mood: MascotMood | ArtMood): void;
/** Swap the character; the mood stays (writes data-sd-mascot, fires sd:mascot). */
export function setMascot(element: HTMLElement, name: MascotName): void;
export function lookAt(element: HTMLElement, x?: number, y?: number): void;
