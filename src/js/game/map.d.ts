import type { Reaction, School } from "./types.js";

export type MapTone = "accent" | "success" | "danger" | "warning" | "pending" | "extra" | "neutral";

export interface MapUnit {
  id: string;
  x: number;
  y: number;
  facing?: number;
  reaction: Reaction;
  rank?: "normal" | "elite" | "boss";
  dead?: boolean;
  isPlayer?: boolean;
  target?: boolean;
  label?: string;
}

export interface MapTelegraph {
  id?: string;
  kind: "cone" | "ring" | "pool";
  school: School;
  x: number;
  y: number;
  angle?: number;
  arc?: number;
  radius: number;
  start: number;
  end: number;
  burstEnd?: number;
  state?: "warning" | "active" | "burst";
}

export interface MapObjective {
  id: string;
  x: number;
  y: number;
  label?: string;
  kind?: "main" | "side" | "boss" | "exit";
  tone?: MapTone;
  tracked?: boolean;
}

export interface MapPing {
  id?: string;
  x: number;
  y: number;
  start: number;
  duration?: number;
  tone?: MapTone;
}

export interface MapArenaSpec {
  radius: number;
  pillars?: { x: number; z: number; width?: number; broken?: boolean; isGate?: boolean }[];
  rings?: number[];
}

export interface MinimapView {
  player: { x: number; y: number; facing: number };
  units?: MapUnit[];
  telegraphs?: MapTelegraph[];
  objectives?: MapObjective[];
  pings?: MapPing[];
  path?: [number, number][];
  arena?: MapArenaSpec | null;
  zone?: string;
  clock?: string;
  zoom?: number;
  northLock?: boolean;
}

export interface MinimapOptions {
  seed?: number | string;
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  northLock?: boolean;
  baseSpan?: number;
  arenaRadius?: number;
  gridSpacing?: number;
  zoneEl?: HTMLElement | null;
  coordsEl?: HTMLElement | null;
  clockEl?: HTMLElement | null;
  northEl?: HTMLElement | null;
}

export interface MinimapStats {
  terrainBuilds: number;
  frameDraws: number;
  lastFrameMs: number;
  avgFrameMs: number;
  cacheSize: number;
}

export interface MinimapController {
  render(view: MinimapView, now: number): void;
  ping(x: number, y: number, options?: { tone?: MapTone; duration?: number; time?: number }): void;
  setZoom(zoom: number): number;
  getZoom(): number;
  setNorthLock(locked: boolean): boolean;
  getNorthLock(): boolean;
  getView(): { x: number; y: number; span: number; zoom: number; pxPerUnit: number; width: number; height: number; northLock: boolean; arenaRadius: number };
  stats(): MinimapStats;
  destroy(): void;
}

export interface CompassObjective {
  id: string;
  bearing: number;
  distance?: number;
  label?: string;
  kind?: "main" | "side" | "boss" | "exit";
  tone?: MapTone;
  tracked?: boolean;
}

export interface CompassData {
  facing: number;
  fov?: number;
  objectives?: CompassObjective[];
  trackedId?: string | null;
}

export interface WorldRegion {
  id: string;
  name: string;
  level: string;
  x: number;
  y: number;
  discovered: boolean;
  summary?: string;
  polygon: [number, number][];
}

export interface WorldRoute {
  id: string;
  name: string;
  from: string;
  to: string;
  points: [number, number][];
}

export interface WorldMapSpec {
  seed: number | string;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  regions: WorldRegion[];
  routes: WorldRoute[];
  activeRouteId?: string | null;
}

export interface WorldMapState {
  player?: { x: number; y: number; facing: number };
  objectives?: MapObjective[];
  pings?: MapPing[];
  selectedRegionId?: string | null;
  activeRouteId?: string | null;
  routeSpeed?: number;
}

export interface WorldMapPin {
  id: string;
  name: string;
  kind?: "boss" | "quest" | "place" | "exit";
  tone?: MapTone;
  x: number;
  y: number;
  via?: [number, number][];
}

export interface WorldMapOptions {
  listEl?: HTMLElement | null;
  metaEl?: HTMLElement | null;
  pins?: WorldMapPin[];
  trackedPinId?: string | null;
  minZoom?: number;
  maxZoom?: number;
  onSelectRegion?: (region: WorldRegion) => void;
  onToggleDiscover?: (region: WorldRegion) => void;
  onSelectPin?: (pin: WorldMapPin | null, distance: number) => void;
  onTrackPin?: (pinId: string | null, pin: WorldMapPin | null, distance: number) => void;
}

export interface WorldMapController {
  render(state: WorldMapState & { pins?: WorldMapPin[]; trackedPinId?: string | null }, now: number): void;
  setView(view: { x?: number; y?: number; zoom?: number }): void;
  getView(): { x: number; y: number; zoom: number; pxPerUnit: number; width: number; height: number };
  travelFrom(fromView: { x?: number; y?: number; span?: number; zoom?: number; pxPerUnit?: number }, options?: { to?: { x: number; y: number; zoom: number }; coordScale?: number; durationMs?: number }): Promise<void>;
  selectPin(pinId: string | null): void;
  setTrackedPin(pinId: string | null): void;
  getTrackedPin(): WorldMapPin | null;
  getSelectedPin(): WorldMapPin | null;
  getPinDistance(pinId: string, player?: { x: number; y: number }): number | null;
  getPins(): WorldMapPin[];
  focusRegion(id: string): void;
  setDiscovered(id: string, discovered: boolean): void;
  setActiveRoute(routeId: string | null): void;
  resetView(): void;
  zoomBy(factor: number): number;
  getSpec(): WorldMapSpec;
  destroy(): void;
}

export interface MarkerData {
  id: string;
  label: string;
  x: number;
  y: number;
  distance: number;
  visible?: boolean;
  kind?: "main" | "side" | "boss" | "ping" | "exit";
  tone?: MapTone;
  urgent?: boolean;
}

export interface MarkerViewport {
  width: number;
  height: number;
  pad?: number;
}

export interface QuestObjective {
  id: string;
  text: string;
  now: number;
  max: number;
  done?: boolean;
  expiresAt?: number;
}

export interface QuestEntry {
  id: string;
  name: string;
  kind?: "main" | "side" | "raid" | "daily" | "pin";
  tone?: MapTone;
  distance?: number;
  removable?: boolean;
  expiresAt?: number;
  objectives: QuestObjective[];
}

export interface ZoneBannerData {
  name: string;
  subtitle?: string;
  discovered?: boolean;
  duration?: number;
}

export function generateWorldSpec(seed?: number | string): WorldMapSpec;
export function mountMinimap(canvas: HTMLCanvasElement, options?: MinimapOptions): MinimapController;
export function renderCompass(el: HTMLElement | null, data: CompassData, now?: number): void;
export function mountWorldMap(host: HTMLElement, spec?: WorldMapSpec, options?: WorldMapOptions): WorldMapController;
export function renderMarker(el: HTMLElement | null, data: MarkerData, viewport?: MarkerViewport): void;
export function renderMarkers(layer: HTMLElement | null, markers: MarkerData[], viewport: MarkerViewport): void;
export function renderTracker(host: HTMLElement | null, quests: QuestEntry[], now?: number, options?: { onUntrack?: (questId: string) => void }): void;
export function showZone(el: HTMLElement | null, zone: ZoneBannerData): void;
export function clearZone(el: HTMLElement | null): void;
