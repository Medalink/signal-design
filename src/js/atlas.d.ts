import type { Tone } from "./index.js";

export interface AtlasUnit {
  id: string;
  chapter?: number | string;
  label?: string;
  reference?: string;
  text?: string;
  length?: number;
}
export interface AtlasSection {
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
export interface AtlasOptions {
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
export interface AtlasSpec {
  title: string;
  columns?: number;
  sections: AtlasSection[];
  layers?: AtlasLayer[];
  groups?: { id: string; label: string; tone?: Exclude<Tone, "neutral"> | `chart-${1 | 2 | 3 | 4 | 5 | 6}` }[];
  links?: AtlasLink[] | AtlasLinkTable;
  presets?: AtlasPreset[];
  initialView?: AtlasTarget;
  resolveText?(sectionId: string, position: number): string | null | undefined | Promise<string | null | undefined>;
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
export interface AtlasController {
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
    "sd:atlas-view": CustomEvent<AtlasCamera & { view: AtlasView }>;
    "sd:atlas-viewmode": CustomEvent<{ view: AtlasView }>;
    "sd:atlas-filter": CustomEvent<AtlasFilter>;
    "sd:atlas-select": CustomEvent<{ view: AtlasView; selection: AtlasSelection | null }>;
  }
  interface DocumentEventMap {
    "sd:atlas-view": CustomEvent<AtlasCamera & { view: AtlasView }>;
    "sd:atlas-viewmode": CustomEvent<{ view: AtlasView }>;
    "sd:atlas-filter": CustomEvent<AtlasFilter>;
    "sd:atlas-select": CustomEvent<{ view: AtlasView; selection: AtlasSelection | null }>;
  }
}
