import type { Tone } from "./index.js";

export interface AtlasUnit {
  id: string;
  chapter?: number | string;
  label?: string;
  /** Isolated label whose first strong character sets its direction. */
  reference?: string;
  text?: string;
  length?: number;
}
export type AtlasDirection = "ltr" | "rtl" | "auto";
export interface AtlasSection {
  /** Passage body direction. Titles and references determine their own direction. */
  dir?: AtlasDirection;
  id: string;
  title: string;
  shortTitle?: string;
  group?: string;
  division?: string;
  unitCount?: number;
  units?: AtlasUnit[];
  chapterBreaks?: number[];
}
export interface AtlasPoint {
  sectionId: string;
  /** Zero-based unit offset within the section. A unitId takes precedence. */
  position?: number;
  unitId?: string;
  label?: string;
}
export interface AtlasHit extends AtlasPoint {
  /** Character offset of the term within the unit. */
  offset?: number;
  id?: string;
  term?: string;
}
export interface AtlasSpan {
  id?: string;
  label?: string;
  sectionId: string;
  /** Zero-based, inclusive. */
  start: number;
  end: number;
  callout?: boolean;
}
export interface AtlasLayer {
  id: string;
  label: string;
  slot?: 1 | 2 | 3 | 4 | 5 | 6;
  tone?: Exclude<Tone, "neutral">;
  summary?: string;
  hits?: AtlasHit[];
  spans?: AtlasSpan[];
}
export interface AtlasLink {
  id: string;
  from: AtlasPoint;
  to: AtlasPoint;
  kind: string;
  predicate?: string;
  label?: string;
  layerId?: string;
  weight?: number;
}
export interface AtlasLinkTable {
  from: Int32Array | number[];
  to: Int32Array | number[];
  weight?: Float32Array | number[];
  kind?: string;
}
export type AtlasView = "wall" | "arcs" | "bundle" | "ring" | "matrix" | "shelf" | "constellation" | "flow" | "reader" | "heat";
type AtlasNumber = (value: number) => string;
export type AtlasStrings = Record<AtlasView, string> & {
  view: string;
  preset: string;
  search: string;
  zoomOut: string;
  zoomIn: string;
  fit: string;
  read: string;
  close: string;
  showMore: string;
  sweep: string;
  links: string;
  previous: string;
  next: string;
  sequentialReading: string;
  selectedPassage: string;
  weight: string;
  loading: string;
  unavailable: string;
  searching: (count: number, format: AtlasNumber) => string;
  readMatches: (count: number, format: AtlasNumber) => string;
  noMatches: string;
  matches: (count: number, format: AtlasNumber) => string;
  linkedPassages: (count: number, format: AtlasNumber) => string;
  announcement: (name: string, count: number, format: AtlasNumber) => string;
  canvas: (name: string, view: string) => string;
  emptySection: (name: string) => string;
  chapter: (name: string) => string;
  linksFrom: (count: number, name: string, format: AtlasNumber) => string;
  linkCount: (count: number, format: AtlasNumber) => string;
  from: string;
  to: string;
  crossing: string;
  otherDivisions: string;
  linksPerUnit: string;
  selected: string;
  direct: string;
  twoHops: string;
  directCount: (count: number, format: AtlasNumber) => string;
  twoHopsCount: (count: number, format: AtlasNumber) => string;
  distance: string;
  linksShown: (shown: number, total: number, format: AtlasNumber) => string;
  linksPerPassage: string;
  linksPerCell: string;
};
export const atlasStrings: Readonly<AtlasStrings>;
export interface AtlasLanguage {
  strings?: Partial<AtlasStrings>;
  locale?: string;
}
export interface AtlasOptions extends AtlasLanguage {
  /** Search unread text in the background by default. False limits searches to loaded text and labels the count as partial. */
  completeSearch?: boolean;
  view?: AtlasView;
  views?: readonly AtlasView[];
  label?: string;
  preset?: string;
}
export type AtlasTarget = { mode: "overview" } | (AtlasPoint & { mode: "read"; zoom?: number });
export interface AtlasPreset {
  id: string;
  label: string;
  activeLayers?: string[];
  showLinks?: boolean;
  linkKinds?: string[];
  sweep?: boolean;
  view?: AtlasTarget;
}
/** Final interface message for a passage with no text in this edition. */
export interface AtlasTextStatus {
  status: string;
}
type AtlasText = string | AtlasTextStatus | null | undefined;
export interface AtlasSpec {
  /** Default passage body direction, overridable per section. */
  dir?: AtlasDirection;
  title: string;
  columns?: number;
  sections: AtlasSection[];
  layers?: AtlasLayer[];
  groups?: { id: string; label: string; tone?: Exclude<Tone, "neutral"> | `chart-${1 | 2 | 3 | 4 | 5 | 6}` }[];
  links?: AtlasLink[] | AtlasLinkTable;
  presets?: AtlasPreset[];
  initialView?: AtlasTarget;
  /**
   * Search requests missing units in chapter order. Share a chapter promise across calls.
   * After five seconds a pending batch stops blocking search. Late answers still count.
   * A status is excluded from search. Read the current language here or replace the resolver with update().
   */
  resolveText?(sectionId: string, position: number): AtlasText | Promise<AtlasText>;
}
export interface AtlasCamera { x: number; y: number; zoom: number }
export interface AtlasFilter { view: AtlasView; activeLayers: string[]; showLinks: boolean; search: string; preset: string | null }
export interface AtlasSelection extends AtlasPoint {
  position: number;
  unitId: string;
  start?: number;
  end?: number;
  type: "unit" | "section" | "block" | "hit" | "span" | "link";
  block?: number;
  linkIndex?: number;
  to?: AtlasPoint;
  id: string;
  layerId?: string;
}
export interface AtlasState extends AtlasFilter {
  camera: AtlasCamera | null;
  hover: AtlasSelection | null;
  selection: AtlasSelection | null;
  progress: number;
}
export interface AtlasSettle {
  view: AtlasView;
  /** Milliseconds through the final draw, including visible text reads. Background search may still be reading. */
  ms: number;
}
export interface AtlasController {
  /**
   * Like sd:atlas-settle, waits for the drawing and its visible text. A later match can trigger another draw and settle.
   * Rejects on paint failure or destruction.
   */
  whenSettled(): Promise<AtlasSettle>;
  /** Keeps loaded text and requests host statuses again when read. */
  setLanguage(language?: AtlasLanguage): void;
  update(spec: AtlasSpec): void;
  setView(id: AtlasView): void;
  setLabel(label?: string): void;
  setLayers(ids: string[]): void;
  setSearch(query: string): void;
  setShowLinks(on: boolean): void;
  applyPreset(id?: string, duration?: number): void;
  sweep(): void;
  flyTo(target: AtlasTarget, options?: { duration?: number }): void;
  zoomBy(factor: number, x?: number, y?: number): void;
  reset(): void;
  select(selection: AtlasSelection | (AtlasPoint & { type?: "unit" | "block" }) | { type: "section"; sectionId: string }
    | { type: "block"; block: number } | { type: "link"; linkIndex: number }
    | { type: "hit" | "span" | "link"; id: string } | null): void;
  getState(): AtlasState;
  destroy(): void;
}
export function mountAtlas(root: HTMLElement, spec: AtlasSpec, options?: AtlasOptions): AtlasController;
export function getAtlas(root: HTMLElement): AtlasController | undefined;

declare global {
  interface HTMLElementEventMap {
    "sd:atlas-settle": CustomEvent<AtlasSettle>;
    "sd:atlas-view": CustomEvent<AtlasCamera & { view: AtlasView }>;
    "sd:atlas-viewmode": CustomEvent<{ view: AtlasView }>;
    "sd:atlas-filter": CustomEvent<AtlasFilter>;
    "sd:atlas-select": CustomEvent<{ view: AtlasView; selection: AtlasSelection | null }>;
  }
  interface DocumentEventMap {
    "sd:atlas-settle": CustomEvent<AtlasSettle>;
    "sd:atlas-view": CustomEvent<AtlasCamera & { view: AtlasView }>;
    "sd:atlas-viewmode": CustomEvent<{ view: AtlasView }>;
    "sd:atlas-filter": CustomEvent<AtlasFilter>;
    "sd:atlas-select": CustomEvent<{ view: AtlasView; selection: AtlasSelection | null }>;
  }
}
