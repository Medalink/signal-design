// Types for signal-design/js.

export type Theme = "ink" | "graphite" | "paper" | "auto";
/** "light" is the older name for "paper" and is still accepted. */
export type ThemeName = Theme | "light";
export type Font = "system" | "geist" | "leon-sans" | "source-code-pro";
export type Tone = "accent" | "success" | "danger" | "warning" | "pending" | "extra" | "neutral";

/** Wire up every behavior (delegated, so later markup works too). Call once. */
export function init(options?: {
  /** Restore the remembered theme. Default true. */
  theme?: boolean;
  /** Restore the remembered text font. Default true. */
  font?: boolean;
  /** "auto" hides scrollbars 2s after scrolling stops. Default "auto". */
  scrollbars?: "auto" | "always";
  /** Key combo that steps the theme; false turns it off. Default "shift+t". */
  themeKey?: string | false;
}): void;

/* Dialogs */
export function openDialog(target: string | HTMLDialogElement): HTMLDialogElement | null;
export function closeDialog(target: string | HTMLDialogElement, returnValue?: string): HTMLDialogElement | null;

/* Typed confirmation */
/**
 * Locks every `[data-sd-confirm-action]` in a `[data-sd-confirm]` root until its `[data-sd-confirm-input]`
 * holds exactly the root's phrase (no trimming), and sets `data-matched`. Returns whether it matched.
 * `init()` wires it to input, Enter and dialog close.
 */
export function syncConfirm(root: HTMLElement): boolean;
/** Locks the actions of every `[data-sd-confirm]` under `root`. `init()` calls it. */
export function initConfirm(root?: ParentNode): void;

/* Labels: the words Signal's JS writes into the page. English by default. */
export type LabelKey =
  | "copy.done"
  | "copy.failed"
  | "list.empty"
  | "tags.remove"
  | "spark.trend"
  | "fps.value"
  | "table.resize"
  | "table.width"
  | "shell.pin"
  | "shell.collapse"
  | "window.maximize"
  | "window.restore"
  | "spoiler.label"
  | "inputhint.text"
  | "inputhint.fix"
  | `inputhint.${WhitespaceIssueId}`
  | `arcs.${ArcState}`
  | "sort.picked"
  | "sort.moved"
  | "sort.dropped"
  | "sort.back"
  | "countdown.remaining"
  | "countdown.running"
  | "countdown.paused"
  | "countdown.complete"
  | "deck.count"
  | "deck.slide"
  | "json.expand"
  | "json.collapse"
  | "json.copy"
  | "sales.users" | "sales.revenue" | "sales.costs" | "sales.roi"
  | "sales.newUsers" | "sales.existingUsers" | "sales.acquisitionCost" | "sales.operatingCost"
  | "sales.costPerUser" | "sales.net" | "sales.margin" | "sales.period"
  | "sales.total" | "sales.metric" | "sales.range" | "sales.viewData"
  | "sales.empty" | "sales.usersTitle" | "sales.revenueTitle" | "sales.costsTitle"
  | "sales.roiTitle" | "sales.revenueFormula" | "sales.costsFormula" | "sales.roiFormula"
  | `stream.${AlertKind}.${"label" | "detail"}`;
/** A string with `{name}` placeholders, or a function of the values (for plurals). */
export type LabelValue = string | ((vars: Record<string, string | number>) => string);
/** The English defaults. Read-only; `setLabels` does not change it. */
export const DEFAULT_LABELS: Readonly<Record<LabelKey, LabelValue>>;
/**
 * Replace some labels, once at startup. Unknown keys throw. A value of
 * `undefined` restores that key's English default. `data-sd-empty` and an
 * `aria-label` on the element still win over the table.
 * Placeholders: `tags.remove` {value}; `spark.trend` {values}; `fps.value`
 * {value}; `table.width` {value}; `countdown.remaining` {count} {state}.
 */
export function setLabels(labels: { [K in LabelKey]?: LabelValue | undefined }): void;
/** The label for `key` with placeholders filled from `vars`. */
export function getLabel(key: LabelKey, vars?: Record<string, string | number>): string;

/* Tabs, expand */
export function selectTab(tab: HTMLElement): void;
export function setExpanded(target: string | HTMLElement, open?: boolean): void;

/* Toast */
export function toast(
  message: string | Node,
  options?: { tone?: Tone; timeout?: number; action?: { label: string; onClick?: () => void } },
): () => void;

/* Keyboard */
export function hotkeys(
  map: Record<string, (event: KeyboardEvent) => void>,
  options?: {
    target?: EventTarget;
    /** Milliseconds between sequence keys, such as "g t". Default 900. */
    sequenceTimeout?: number;
    /** Allow repeated single-key bindings. Default true. Sequences never repeat. */
    repeat?: boolean;
    enabled?: boolean | ((event: KeyboardEvent) => boolean);
  },
): () => void;
export function keyOf(event: KeyboardEvent): string;

/* Countdowns */
export interface CountdownState {
  state: "running" | "paused" | "complete";
  remainingMs: number;
  running: boolean;
}
export interface CountdownMount {
  /** Supply authoritative time. Zero or negative time completes the display. */
  set(value: { remainingMs: number; running: boolean }): void;
  /** Stop future updates. Later set() calls have no effect. */
  dispose(): void;
}
/** Explicit mount, independent of init(). Progress uses the largest remaining
 * time since mount or the last completion as its duration. Remount for a new task. */
export function mountCountdown(root: HTMLElement): CountdownMount;

export interface JsonOptions {
  /** Levels open on mount and after `set()`; the root is level 0. Default 2. */
  expandDepth?: number;
  /** Show the Copy JSON button. Default true. */
  copy?: boolean;
  /** The viewer's name, shown in its header and used as its accessible name. Default "JSON". */
  label?: string;
}
export interface JsonMount {
  /** Replace the data and redraw with `expandDepth`. */
  set(next: unknown): void;
  expandAll(): void;
  collapseAll(): void;
  dispose(): void;
}
/**
 * Explicit mount, independent of init(): draws any value into `root` as nested native
 * <details> (`sd-json`). Circular references, functions, `undefined` and BigInt are shown as
 * text and never throw. Arrow keys move between nodes; the header expands, collapses and copies.
 */
export function mountJson(root: HTMLElement, data: unknown, options?: JsonOptions): JsonMount;

/* Slide deck */
/**
 * A place in a deck: a slide's index from 0, its element or id, or a step from the slide in
 * view. The four step words are steps even when a slide has one as its id; pass its element.
 */
export type DeckTarget = number | string | Element | "first" | "prev" | "next" | "last";
/** `detail` of `sd:deck`, fired on the deck when another slide comes into view. */
export interface DeckState {
  /** The slide in view, from 0. */
  index: number;
  count: number;
  slide: HTMLElement;
}
/**
 * Bring every `[data-sd-deck]`'s count, progress bar and buttons in line with the slide in
 * view, and on a `data-sd-deck="page"` deck (one per page) open the slide the address names,
 * or the slide that holds the element it names. `init()` calls it; call it again after adding
 * a deck or slides. It writes `aria-current` on the slide in view, `data-arrived` on a slide a
 * key or a button cut to in a deck with `data-enter`, `data-focus="moved"` on a slide that took
 * the focus without the Tab key and not straight from a slide that showed its ring, and nothing
 * else on the slides, so a framework can render them.
 */
export function initDeck(): void;
/** Show a slide of `deck` (the `[data-sd-deck]` element). An unknown target does nothing. */
export function goToSlide(deck: Element, to: DeckTarget): void;

/* Stream scenes */
export type AlertKind = "follow" | "sub" | "raid" | "bits";
export interface StreamAlert {
  /** follow, sub, raid and bits have default tones and labels; any other string needs `tone`. */
  kind: AlertKind | (string & {});
  name: string;
  detail?: string;
  label?: string;
  tone?: Tone;
  size?: "big";
  /** Added to a matching [data-sd-goal]. Default 1. */
  amount?: number;
  /** Milliseconds on screen. */
  hold?: number;
}
export const ALERT_KINDS: Record<AlertKind, { tone: Tone; label: string; detail: string; size?: "big" }>;
export interface StreamMount {
  /** Queue an alert; each shows in turn. Dispatches `sd:alert` on the scene. */
  alert(alert: StreamAlert): void;
  readonly pending: number;
  dispose(): void;
}
/** Alerts, latest-event labels, goals and timers for an `.sd-scene`. */
export function mountStream(scene: HTMLElement, options?: { hold?: number; burst?: boolean }): StreamMount;

export type SceneName = "start" | "game" | "brb" | "end";
export type SceneLayer = "bg" | "title" | "latest" | "socials" | "cam" | "goal" | "alerts" | "credits" | "stats";
export type SceneField = "kicker" | "title" | "line" | "away" | "timer" | "follow" | "sub" | "goal" | "goallabel" | "name" | "socials";
/** What a scene draws: its layers and the default text of each field it reads. */
export interface SceneSpec {
  /** The scene's name for a person: "Starting soon". */
  title: string;
  /** Drawn over a native game capture, with no background of its own. */
  clear: boolean;
  layers: SceneLayer[];
  fields: Partial<Record<SceneField, string>>;
}
export const SCENE_TABLE: Record<SceneName, SceneSpec>;
export const SCENE_LAYERS: SceneLayer[];
export const SCENE_FIELDS: SceneField[];
/** Field text is user input and only ever becomes text: `\n` breaks a line and `*word*` is emphasis. */
export type SceneFields = Partial<Record<Exclude<SceneField, "socials">, string>> & {
  /** `label:value` pairs joined by `|`, or `[label, value]` pairs. Empty removes the socials. */
  socials?: string | [label: string, value: string][];
};
export interface SceneRect {
  /** In the scene's 1920x1080 units. */
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface SceneView {
  /** The root, now the `.sd-scene`; pass it to `mountStream`. */
  scene: HTMLElement;
  /** Every `data-sd-slot` that is showing, by name. */
  slots(): Record<string, SceneRect>;
  dispose(): void;
}
/**
 * Draw a named scene into `root`, which becomes the `.sd-scene`. Drawing again
 * on the same root replaces the scene, so dispose the old `mountStream` first
 * and mount the new one.
 *
 * `layers` defaults to the scene's own. A layer left out stays in the markup,
 * hidden, so alerts still reach it. `camera: "hole"` leaves the `game` scene's
 * camera frame empty and transparent for a native camera: no rain, no
 * background, marked `data-sd-slot="cam"`.
 */
export function renderScene(
  root: HTMLElement,
  options: { scene: SceneName; fields?: SceneFields; layers?: Iterable<SceneLayer>; camera?: "frame" | "hole" },
): SceneView;
/** The rectangle of every `data-sd-slot` under a scene that is showing, in 1920x1080 units. */
export function sceneSlots(root: HTMLElement): Record<string, SceneRect>;

/* Live feeds */
export interface FeedState {
  activeId: string | null;
  /** Rows entirely above the viewport. */
  aboveCount: number;
  returnPending: boolean;
}
export interface FeedNavigation {
  scroll?: boolean;
  /** Smooth movement takes 180ms, or is immediate under reduced motion. */
  behavior?: "auto" | "smooth";
}
export interface FeedMount {
  select(id: string, options?: FeedNavigation): void;
  /** Move in DOM order, clamped at either end. */
  move(delta: number, options?: FeedNavigation): void;
  /** Select the lowest or highest numeric data-order. */
  oldest(options?: FeedNavigation): void;
  newest(options?: FeedNavigation): void;
  /** Bracket a synchronous DOM change with beforeUpdate() and afterUpdate(). */
  beforeUpdate(): void;
  afterUpdate(): void;
  refresh(): void;
  suspend(value?: boolean): void;
  dispose(): void;
}
export function mountFeed(root: HTMLElement, options?: {
  itemSelector?: string;
  activeId?: string | null;
  /** A row ID or marker element. No idle return without a target. */
  returnTarget?: () => string | HTMLElement | null;
  /** Default blocks return while a descendant has aria-expanded="true". */
  canReturn?: () => boolean;
  idleMs?: number;
  returnDistance?: number;
  /** Target position as a fraction of viewport height. Default 0.45. */
  align?: number;
}): FeedMount;

/* Pie */
/** One slice of a pie: its label and its share of the whole. */
export interface PieSlice {
  label: string;
  value: number;
}
export interface PieMount {
  destroy(): void;
}
/** Draw a rounded-slice pie with a linked legend into `root`. Slices take the series slot of their place in the list. */
export function mountPie(root: HTMLElement, slices: PieSlice[]): PieMount;

export interface SalesPeriod {
  label: string;
  newUsers: number;
  existingUsers: number;
  revenue: number;
  acquisitionCost: number;
  operatingCost: number;
}
export interface SalesTrendOptions {
  ranges: readonly { label: string; periods: readonly SalesPeriod[] }[];
  currency?: string;
  locale?: string;
}
export function mountSalesTrend(root: HTMLElement, options: SalesTrendOptions): { destroy(): void };

/* Network of weights */
export interface NetOptions {
  /** The number of units in each layer, first to last. Two layers or more. */
  layers: number[];
  /** Draws every weight that `weights` does not give; the same seed draws the same network. Default 1. */
  seed?: number;
  /** `weights[layer][from][to]`, from -1 to 1: the line from unit `from` of a layer to unit `to` of the next. A weight that is missing or not a number comes from `seed`. */
  weights?: number[][][];
}
export interface NetMount {
  /**
   * Light the layers first to last, one every `--sd-motion-move`. Resolves when the last is
   * lit, or as soon as `clear()`, `set()`, `destroy()` or another `pass()` cuts it short. The
   * layers stay lit until then.
   */
  pass(): Promise<void>;
  /** Put out every lit layer and stop a pass that is running. */
  clear(): void;
  /** Draw again with some options replaced. Nothing stays lit. */
  set(next: Partial<NetOptions>): void;
  destroy(): void;
}
/** Draw a layered network into `root` (`sd-net`): a square per unit and a line per weight, heavier the larger the weight and dashed when it is negative. Not mounted by `init()`. */
export function mountNet(root: HTMLElement, options: NetOptions): NetMount;
export * from "./replay/index.js";

/* Link graph */
/** One site in a link graph: its label, its type and the ring it sits on. */
export interface LinkGraphNode {
  id: string;
  label: string;
  type: string;
  /** "link" who links to us, "cite" who we cite, "mention" who mentions us. */
  ring: "link" | "cite" | "mention";
  /** Links between the two sites; sizes the dot and the edge. */
  weight?: number;
}
export interface LinkGraphData {
  site: string;
  nodes: LinkGraphNode[];
}
export interface LinkGraphMount {
  destroy(): void;
}
/** Draw a link graph with search, type and ring filters, pan, zoom and a details readout into `root`. */
export function mountLinkGraph(root: HTMLElement, data: LinkGraphData): LinkGraphMount;

/* Machines */
/** A point on the machine's grid, in cells (spec.cell px each). */
export type MachineCell = [number, number];
/** Seconds of machine time: one value, or a range picked at random. */
export type MachineSpan = number | [number, number];
export type MachineStatus = "done" | "running" | "waiting" | "failed" | (string & {});
export interface MachineOutcome {
  /** The node the token goes to next; a list sends a copy to each; none ends it. */
  to?: string | string[];
  /** Relative chance. Default 1. */
  weight?: number;
  /** Written to the token, and to the line's dots when the node has judge: true. */
  status?: MachineStatus;
  /** A checks node: set chips by name when the hold ends (the failed step lights red). The rest end done. */
  items?: Record<string, MachineCheckStatus>;
  /** In a finish() outcome: take the named outcome from the node's `out` table and add to it. */
  outcome?: string;
}
/** The state of one chip in a checks node. "skipped" never ran. */
export type MachineCheckStatus = "queued" | "running" | "done" | "failed" | "skipped";
export interface MachineNode {
  id: string;
  /** box (default), press, scan, checks, line, source, sink, or a kind from defineKind(). */
  kind?: string;
  at: MachineCell;
  size: MachineCell;
  label?: string;
  /** Mono text after the label; {in}, {done}, {failed}, {queue} and {busy} fill in live. */
  meta?: string;
  note?: string;
  /** The note by the line's status (line only). */
  notes?: Partial<Record<MachineStatus, string>>;
  noteTone?: Tone;
  labelSide?: "top" | "top-start" | "bottom" | "left" | "right";
  /** How long a token stays in a slot. */
  hold?: MachineSpan;
  /** Slots that hold at once (box). Default 1. */
  capacity?: number;
  /** Slot columns (box). */
  cols?: number;
  /** "latest" keeps one waiting token and folds every later arrival into it. */
  queue?: "fifo" | "latest";
  /** Color the line dots this node's tokens came from with each outcome's status. */
  judge?: boolean;
  /** Where a finished token goes: a node id, or outcomes by name. */
  out?: string | Record<string, string | MachineOutcome>;
  /** source: workers, how often each writes, and where it sends what it wrote. */
  agents?: number;
  every?: MachineSpan;
  to?: string;
  /** checks: the names of the checks, or { name, status } to start a chip in a state. */
  items?: (string | { name: string; status?: MachineCheckStatus })[];
  /** checks: leave the finished chips until the next run starts, instead of resetting them after a moment. */
  keep?: boolean;
  /** line: px between dots. sink: the counter's text, with {n}, and its first value. */
  gap?: number;
  format?: string;
  start?: number;
  /** sink: show this instead of the count (a release tag); set() flips to it. */
  value?: string | null;
  /** Paused: drawn muted with a dashed outline. Settable live. */
  frozen?: boolean;
  /** A click (or Enter) on the node fires an "open" event with this, unless the machine is selectable. Settable live. */
  link?: string;
  bare?: boolean;
  ports?: boolean;
  tone?: Tone;
  [key: string]: unknown;
}
export interface MachineWire {
  from: string;
  to: string;
  /** Override the ports: the wire's first and last point. */
  start?: MachineCell;
  end?: MachineCell;
  /** Corners to pass through; between points the wire runs in right angles. */
  via?: MachineCell[];
  dashed?: boolean;
}
export interface MachineSpec {
  seed?: number;
  /** Nothing starts by itself: sources stay quiet, holds wait for finish() and lines send no copies. The host drives it with emit, start, finish and land. */
  driven?: boolean;
  /** px per grid cell. Default 20. */
  cell?: number;
  size: MachineCell;
  /** How fast tokens travel, px per machine second. Default 300. */
  travel?: number;
  /** One turn of the .sd-machine-clock hand, in machine seconds. Default 60. */
  clock?: { period?: number };
  nodes: MachineNode[];
  wires?: MachineWire[];
  text?: { at: MachineCell; lines: string | string[]; align?: "left" | "center" | "right"; tone?: Tone }[];
}
export interface MachineEvent {
  type: "emit" | "enter" | "start" | "finish" | "fold" | "land" | "select" | "state" | "load" | "status" | "clear" | "open" | "predict";
  /** predict: the pointer is heading for a linked node or token; the rest is as "open". */
  via?: PredictVia;
  eta?: number;
  /** Machine time in seconds. */
  t: number;
  node?: string | null;
  outcome?: string;
  token?: { id: number; key?: MachineKey; label: string; status: string; count: number };
  /** fold: the token that merged away. */
  from?: { id: number; key?: MachineKey; label: string; status: string; count: number };
  /** open: the key of the clicked token, and what it or the clicked node links to. */
  key?: MachineKey;
  link?: string;
  playing?: boolean;
  speed?: number;
  nodes?: string[];
}
/** The host's name for a token, so it can finish what it started. */
export type MachineKey = string | number;
export interface MachineToken {
  key?: MachineKey;
  label?: string;
  status?: MachineStatus;
  /** start(): makes the token a button; a click fires an "open" event with this and the token's key. */
  link?: string;
  /** Land at once instead of gliding: for drawing what is already true. */
  instant?: boolean;
}
export interface MachineNodeInfo {
  id: string;
  spec: MachineNode;
  count: { in: number; done: number; failed: number };
  queue: number;
  busy: number;
  capacity: number;
  state: Record<string, unknown>;
}
export interface Machine {
  readonly time: number;
  readonly playing: boolean;
  /** 1 is real time; 0.25 is slow motion. */
  speed: number;
  /** A copy of the running spec, with every set() applied. */
  readonly spec: MachineSpec;
  readonly selected: string | null;
  play(): void;
  pause(): void;
  toggle(): void;
  /** Run machine time forward, playing or not. */
  advance(seconds?: number): void;
  /** Swap the whole machine. */
  load(spec: MachineSpec): void;
  /**
   * Change one node while it runs: its behavior (hold, capacity, out…) and its look: `tone`, `frozen`, `label`, `meta`,
   * `link`, a checks node's `items` (rebuilds the chips), a sink's `value`.
   */
  set(id: string, patch: Partial<MachineNode>): void;
  node(id: string): MachineNodeInfo | undefined;
  /** True while a token with this key is on the board. */
  has(key: MachineKey): boolean;
  /**
   * A token leaves the node (a source's row, or its out side) for its `to` or first wire. False when the node is missing or the key is taken.
   * A sink sends a copy down each of its wires, keyed `<key>:<node>`.
   */
  emit(id: string, token?: MachineToken & { row?: number; kind?: string }): boolean;
  /**
   * A token enters the node and starts there: from a line's dot with the same key or label, from another node, or
   * from nowhere. `hold` is the expected seconds, `since` how long it has already run, `count` how many it covers.
   */
  start(id: string, token?: MachineToken & { from?: string; hold?: MachineSpan; since?: number; count?: number; kind?: string }): boolean;
  /** End a keyed token's hold with an outcome from its node's `out` ("pass", "fail"), or a plain one. */
  finish(key: MachineKey, outcome?: string | MachineOutcome): boolean;
  /** Put a dot on a line at once, judged when `status` is given. */
  land(id: string, token?: Omit<MachineToken, "instant">): boolean;
  /** Retone a held or moving keyed token, such as "waiting" for a stalled run. An empty status clears it. False when the key is missing. */
  status(key: MachineKey, status: MachineStatus): boolean;
  /** Glide a keyed token into another keyed token and merge it: the counts add up. False when either key is missing. */
  fold(key: MachineKey, intoKey: MachineKey, options?: { instant?: boolean }): boolean;
  /** Empty every token, dot and count without rebuilding, so a replay can start over. Looks set with `set()` stay. */
  clear(): void;
  select(id: string | null): void;
  destroy(): void;
}
/** A node kind: every hook is optional. See src/js/machine-kinds.js. */
export interface MachineKind {
  ports?: boolean;
  build?(node: any, helpers: any): void;
  capacity?(node: any): number;
  slots?(node: any, count: number): [number, number][];
  decorate?(node: any, helpers: any): void;
  ready?(node: any, helpers: any): void;
  accept?(node: any, token: any, helpers: any): boolean | void;
  start?(node: any, slot: any, token: any, helpers: any): void;
  progress?(node: any, slot: any, p: number, helpers: any): void;
  finish?(node: any, slot: any, token: any, outcome: MachineOutcome & { key: string }, helpers: any): void;
  tick?(node: any, helpers: any): void;
  patch?(node: any, patch: Partial<MachineNode>, helpers: any): void;
  judged?(node: any, helpers: any): void;
  emit?(node: any, token: MachineToken & { row?: number; kind?: string }, helpers: any): boolean | void;
  /** A working token left its slot without an outcome (it folded into another). */
  release?(node: any, slot: any, token: any, helpers: any): void;
  /** machine.clear() emptied the board: reset what the kind draws. */
  clear?(node: any, helpers: any): void;
}
/** Draw a spec into a .sd-machine figure (or its .sd-machine-board). Plays at once unless the user asks for reduced motion. */
export function mountMachine(root: HTMLElement, spec: MachineSpec, options?: {
  autoplay?: boolean;
  speed?: number;
  /** Nodes become buttons with aria-pressed; a click selects one and fires a select event. */
  select?: boolean;
  /** The smallest scale before the board scrolls instead. Default 0.5, raised so two linked tokens' 24px hit areas stay 24px apart on screen, and 1 on a touch screen when a node is a button or a token has a link. */
  minScale?: number;
}): Machine;
export function defineKind(name: string, kind: MachineKind): void;
export function machineKinds(): string[];

/* Globes */
export type GlobeTone = "accent" | "success" | "danger" | "warning" | "pending" | "extra";
export interface GlobePoint {
  id: string;
  lat: number;
  lon: number;
  label?: string;
  tone?: GlobeTone;
  /** Side of the square in CSS pixels. Default 5; hover adds 2, selection 4. */
  size?: number;
  /** A soft glow behind the square in its tone; with atmosphere, a brighter two-layer bloom like a city light seen from orbit. */
  halo?: boolean;
  /** true always draws the canvas label, false never does (for a DOM callout placed with project()). Default: when selected, hovered or the end of an active route. */
  showLabel?: boolean;
}
export interface GlobeArc {
  id: string;
  from: string;
  to: string;
  /** Lat/lon pairs the great circle passes through, in order. */
  via?: [lat: number, lon: number][];
  tone?: GlobeTone;
  state?: "idle" | "active" | "pending" | "cut";
  /** "route" (default) as before; "mesh" a fine translucent constellation line, also seen through the sphere with backside; "stream" a river of squares travelling from `from` to `to` in three lanes that spread mid-arc and meet at both ends (with atmosphere the leading ones glow), a faint dashed line when cut. */
  style?: "route" | "mesh" | "stream";
  /** Stream density: 8 squares for each, at most 240. Default 6. */
  particles?: number;
  /** Stream speed: 1 crosses the arc in exactly 2.4s on a flat globe; with atmosphere each particle's pace varies by up to 4% either way. Default 1. */
  speed?: number;
}
/** A geodesic circle on the surface: a true spherical cap, foreshortened as the globe turns. */
export interface GlobeRing {
  id: string;
  lat: number;
  lon: number;
  /** Angular radius in degrees. Default 8, clamped to 0.5..90. */
  radiusDeg?: number;
  /** Default accent. */
  tone?: GlobeTone;
  /** A ripple that grows out of the centre and fades over 2.4s. Off under reduced motion. */
  pulse?: boolean;
  dashed?: boolean;
  /** A glow and a square core at the centre. */
  halo?: boolean;
}
export interface GlobeSweepOptions {
  /** Where the wavefront starts. Default 0, 0. */
  lat?: number;
  lon?: number;
  /** Default success. */
  tone?: GlobeTone;
  /** Milliseconds to cross the sphere. Default 1600. */
  duration?: number;
  /** Called when the wavefront reaches the far side, at once under reduced motion. Not called after destroy(). */
  onComplete?: () => void;
}
/** CSS pixels from the canvas's top left. */
export interface GlobeProjected {
  x: number;
  y: number;
  /** False when the point is on the far side. */
  visible: boolean;
  /** View-space depth: 1 faces the viewer, a point is visible above 1/4.5. */
  z: number;
}
/** CSS pixels: the sphere's centre and radius within the canvas. */
export interface GlobeGeometry {
  cx: number;
  cy: number;
  radius: number;
  width: number;
  height: number;
}
export interface GlobeView {
  lat: number;
  lon: number;
  /** 1 fits the sphere in the canvas; clamped to 1..6. */
  zoom: number;
}
export interface GlobeOptions {
  points?: GlobePoint[];
  arcs?: GlobeArc[];
  view?: Partial<GlobeView>;
  rings?: GlobeRing[];
  /** spinRate degrees per second eastward; stops while dragged, hidden, off screen, or under reduced motion. */
  spin?: boolean;
  /** Degrees per second for spin. Default 6. */
  spinRate?: number;
  /** The sphere's radius at zoom 1 as a share of half the canvas's smaller side. Default 0.92, clamped to 0.3..1. */
  radiusScale?: number;
  /** 30 degree graticule on the front hemisphere. Default true. */
  graticule?: boolean;
  /** The orbital look: a corona and limb light in rimTone around a smoothly shaded ocean, land as an organic stipple with lit 1:50m shorelines, sparse ocean points, bloomed halos, and a 22 degree sweep band that tints the land it has passed. Default false. */
  atmosphere?: boolean;
  /** The rim's tone. Default null: --sd-fg. */
  rimTone?: GlobeTone | null;
  /** Far-side land (its shorelines with atmosphere) and mesh arcs, faint, through the sphere. Default false. */
  backside?: boolean;
  /** Shoreline dots in --sd-fg over a dimmer interior on the flat globe; the atmosphere globe always lights its shorelines. Default false. */
  coast?: boolean;
  /** Natural Earth 1:50m country borders as fine --sd-fg lines on the front hemisphere, in the sweep tone inside a sweep's band (with atmosphere, everywhere the sweep has passed). Default false. */
  borders?: boolean;
  /** The 640 most populous Natural Earth places as --sd-fg lights on the front hemisphere, sized by log population; on dark themes each glows and the 76 largest metros bloom. Lights inside a sweep's band take its tone. Default false. */
  cities?: boolean;
  /** false draws no canvas labels, for hosts that place DOM callouts with project(). Default true. */
  autoLabels?: boolean;
  /** Drag to rotate, wheel and pinch to zoom, click and keyboard to select. Default true. */
  interactive?: boolean;
  selected?: string | null;
  /** The canvas aria-label. Default "Globe", or the attribute already on it. */
  label?: string;
}
export interface GlobeMount {
  readonly canvas: HTMLCanvasElement;
  readonly view: GlobeView;
  /** Replaces only the keys given, then redraws. */
  update(options: Partial<GlobeOptions>): void;
  /** Eases along the shortest rotation, 200ms by default, instant under reduced motion. */
  flyTo(view: Partial<GlobeView>, options?: { duration?: number }): void;
  /** Fly back to the view the globe was mounted with. */
  reset(): void;
  zoomBy(factor: number): void;
  select(id: string | null): void;
  /** Where a point is now, in CSS pixels, or null for an unknown id. Call it from sd:globe-view to keep a callout on its point. */
  project(id: string): GlobeProjected | null;
  projectLatLon(lat: number, lon: number): GlobeProjected;
  /** The sphere's centre and radius in CSS pixels, to align rings drawn around it. */
  geometry(): GlobeGeometry;
  /** A wavefront from lat/lon across the whole sphere, lighting the land in a 14 degree band behind it (22 with atmosphere, which also tints the land it has passed). A new sweep finishes the one running. */
  sweep(options?: GlobeSweepOptions): void;
  destroy(): void;
}
/** Mount a globe on a canvas. */
export function mountGlobe(canvas: HTMLCanvasElement, options?: GlobeOptions): GlobeMount;
/** The mount for a canvas, or undefined. */
export function getGlobe(canvas: HTMLCanvasElement): GlobeMount | undefined;

/* Arc rings */
export type ArcState = "wait" | "think" | "work" | "search" | "write" | "step" | "parallel" | "progress" | "done";
/** Every state the rings can show, in the order the engine blends them. */
export const ARC_STATES: readonly ArcState[];
export type ArcLine = "flat" | "bold" | "hairline" | "squares" | "cells" | "ticks" | "taper";
/** Every line style a host may name in `data-line`. */
export const ARC_LINES: readonly ArcLine[];
/** How a `--sd-arcs-sweep` gradient moves: `pinned` stays put, `spin` turns at the base pace, `ride` turns with each ring's arcs. */
export type ArcSweep = "pinned" | "spin" | "ride";
export interface ArcsMount {
  /** Stops the loop, disconnects every observer and listener, and removes the canvas. */
  destroy(): void;
}
/**
 * Draws rings on a host element and follows its attributes: `data-state`, `data-value`, `data-active`, `data-lines`,
 * `data-cuts`, `data-paused`, `data-line` and `data-sweep`, and its custom properties `--sd-arcs-colors` (one color per
 * ring, cycling from the outer ring) and `--sd-arcs-sweep` (a gradient around the rings; wins over the colors).
 * Reads them and never writes them, nor any ARIA. Mounting twice returns the same handle.
 */
export function mountArcs(host: HTMLElement): ArcsMount;
/** Mounts every `[data-sd-arcs]` under `root`, then the ones added later. `init()` calls it. */
export function initArcs(root?: ParentNode): void;

export interface ParticleOptions {
  trigger?: "always" | "hover" | "busy";
  motion?: "assemble" | "trail" | "wave" | "scatter";
  path?: "edge" | "bottom" | "line" | "svg" | "text" | "silhouette";
  render?: "replace" | "overlay";
  mask?: (context: CanvasRenderingContext2D, width: number, height: number) => void;
  radius?: number;
  attraction?: number;
  repulsion?: number;
  trail?: number;
  lifetime?: number;
  reassembly?: number;
  glow?: number;
  halo?: number;
  aura?: number;
  pulse?: number;
  sparks?: number;
  color?: string;
  density?: number;
  speed?: number;
  size?: number;
  spread?: number;
  opacity?: number;
  seed?: number;
  paused?: boolean;
}
export interface ParticleMount {
  update(options: ParticleOptions): void;
  burst(): void;
  destroy(): void;
}
export function mountParticles(host: HTMLElement | SVGElement, options?: ParticleOptions): ParticleMount;
export function initParticles(root?: ParentNode): void;

/* Row decorators */
export type DecorKind = "embers" | "march" | "snow" | "rain" | "circuit" | "confetti" | "mesh" | "leaves" | "sparkles" | "dapple" | "voice";
/** Every kind, in the order the library lists them. */
export const DECOR_KINDS: readonly DecorKind[];
/** How the particles are colored: the host's own `color`, `--sd-decor-color`, Signal's palette as a spectrum, a sweep across the row, a radiance that is hottest at the text, or a heat ramp over each particle's life, or `person`: the host's `--who`, else its own `color`. */
export type DecorColor = "element" | "custom" | "spectrum" | "sweep" | "radiance" | "heat" | "person";
/** Every color mode. */
export const DECOR_COLORS: readonly DecorColor[];
/** What the particles do at the host's text: `around` goes around its box, `behind` passes behind it, `front` passes in front of it. */
export type DecorText = "around" | "behind" | "front";
/** Every text mode. */
export const DECOR_TEXT: readonly DecorText[];
/** The versions of the `voice` kind: how its level history is drawn. */
export type DecorVoice = "envelope" | "scope" | "segments" | "loudness" | "memo" | "waves" | "strata" | "words" | "trail" | "skyline";
/** Every version, the first being the default. */
export const DECOR_VOICES: readonly DecorVoice[];
/** What happened to a moment of a voice row's audio: it arrived, it was rebuilt or guessed, or it never came. */
export type DecorFate = "heard" | "repaired" | "dropped";
export const DECOR_FATES: readonly DecorFate[];
/** The mark a voice row in a group wears while it is the active talker: a tint across the row, a lit edge with a falloff inside the row, or nothing. */
export type DecorTalker = "fill" | "glow" | "off";
/** The color of that mark: the waveform's own coloring, the person's `--who`, or `--sd-decor-highlight`. */
export type DecorHighlight = "match" | "person" | "custom";
/** Where a voice row stands in its group: `active` holds the floor, `recent` has gone quiet or held it a moment ago, `idle` is neither. */
export type DecorTalkerState = "active" | "recent" | "idle";
/** The detail of the `sd:talker` event, which fires on a voice row's host whenever its state changes and bubbles. */
export interface TalkerDetail {
  state: DecorTalkerState;
}
export interface DecorOptions {
  /** Default `embers`. An unknown name falls back to it. */
  kind?: DecorKind | undefined;
  /** Default `radiance`; `element` for mesh and `person` for voice. */
  color?: DecorColor | undefined;
  /** Default: the kind's own (`behind` for embers, mesh and dapple; `around` for the rest, voice included). */
  text?: DecorText | undefined;
  /** Which way the particles travel. Default: the kind's own (`rtl` for voice, `ltr` for the rest). */
  direction?: "ltr" | "rtl" | undefined;
  /** Speed of the clock, 0.25 to 3. Default 1. A new value is reached over about 2 s (a time constant of 0.8 s), not at once. */
  tempo?: number | undefined;
  /** How many particles, 0.25 to 2.5. Default 1. A new value is reached over about 2 s (a time constant of 0.8 s), not at once, by the kinds made of loose particles; mesh, circuit, dapple and march follow it at once. */
  density?: number | undefined;
  /** How strongly particles are pushed off the text when `text` is `around`, 0 to 3. Default 1; 0 is no avoidance. */
  avoid?: number | undefined;
  /** How far `leaves` build up on the row's bottom edge before the oldest fade, 0 to 3: it holds `round(pile * row width / 9)` leaves. Default 1; 0 fades a leaf as it lands. Other kinds ignore it. */
  pile?: number | undefined;
  /** The version of the `voice` kind. Default `envelope`. Other kinds ignore it. */
  voice?: DecorVoice | undefined;
  /** A group key: voice rows with the same key share one active talker. `data-sd-decor-group` on the host or an ancestor does the same; this wins. Default none: the row draws at full strength with no talker logic. */
  group?: string | undefined;
  /** What the active talker's row wears. Default `fill`. */
  talker?: DecorTalker | undefined;
  /** The color of the talker's mark. Default `match`: the waveform's coloring. */
  highlight?: DecorHighlight | undefined;
  /** How strong the fill and glow are, 0 to 1. Default 0.65. */
  strength?: number | undefined;
  /** `on` draws a 3px bar on the row's start edge for the talker. Default `off`. */
  edge?: "on" | "off" | undefined;
  /** How far the voice rows that are not the talker dim and shorten, 0 to 1. Default 0.75; a row in no group is never dimmed. */
  recede?: number | undefined;
  /** Holds the last frame and stops drawing until it is false again, as an off-screen canvas does. `data-sd-decor-paused` on the host does the same (any value but `off`); this wins. Default false. */
  paused?: boolean | undefined;
}
export interface DecorMount {
  /** Changes the options named in `options`; a field set to `undefined` goes back to the host's attribute or the default. */
  update(options: DecorOptions): void;
  /** The same as `decorLevel(host, peak, average)` for the host this mount draws on. */
  level(peak: number, average?: number): void;
  /** The same as `decorQuality(host, quality, fate)` for the host this mount draws on. */
  quality(quality: number | null, fate?: DecorFate): void;
  /**
   * Leaves gracefully: stops adding particles, lets the ones in flight finish, fades them out over twice
   * `--sd-motion-move` (embers lose lift and fall), then does what `destroy()` does. Under reduced motion, forced
   * colors, or while the canvas is off screen or the tab is hidden it destroys at once. `stay()` cancels it.
   */
  leave(): void;
  /** Cancels a `leave()` that is still running: the same canvas fades back in and the particles resume. Does nothing otherwise. */
  stay(): void;
  /** Stops drawing at once, disconnects every observer and listener, and removes the canvas the engine created (a canvas it was given stays). */
  destroy(): void;
}
/**
 * Draws a decorator inside a host element, behind its text, around it or in front of it, without changing the
 * element's own text. Reads the host's `data-sd-decor` (the kind), `data-sd-decor-color`, `data-sd-decor-text`,
 * `data-sd-decor-direction`, `data-sd-decor-tempo`, `data-sd-decor-density`, `data-sd-decor-avoid` and `data-sd-decor-pile`, for the voice
 * kind `data-sd-decor-voice`, `data-sd-decor-group` (on the host or an ancestor), `data-sd-decor-talker`, `data-sd-decor-highlight`,
 * `data-sd-decor-strength`, `data-sd-decor-edge` and `data-sd-decor-recede`, and the custom properties `--sd-decor-color`, `--sd-decor-highlight`
 * and a person's `--who`; `options` overrides the attributes field by field. Without `options.canvas` it appends a
 * `<canvas class="sd-decor">` as the host's last child and owns that canvas's attributes; with one it only draws
 * into it. A voice row in a group also gets `data-sd-talker` on the host and fires `sd:talker`. Mounting twice returns the same
 * handle, and cancels an exit that is running.
 */
export function mountDecor(host: HTMLElement, options?: DecorOptions & { canvas?: HTMLCanvasElement | undefined }): DecorMount;
/**
 * Mounts every `[data-sd-decor]` under `root`, then the ones added later. Removing the attribute makes the mount
 * `leave()`, and setting it again during the exit keeps the same canvas. `init()` calls it.
 */
export function initDecor(root?: ParentNode): void;
/**
 * Feeds the voice row on `host` one reading: `peak` and `average` are linear amplitudes from 0 to 1 (a sample's
 * peak and the RMS of a buffer; `average` defaults to `peak`). Call it as often as you have a reading. The row
 * keeps the loudest peak and the mean between its own steps, holds the last reading for 250ms and then draws
 * silence. Works before the host is mounted and after it is mounted again.
 */
export function decorLevel(host: HTMLElement, peak: number, average?: number): void;
/**
 * Tells the voice row on `host` about the link its voice came over. `quality` runs from 0 (best) to 4 (worst) and
 * stays until the next call; `null` is "not measured". `fate` is what happened to the audio of this moment and
 * holds 250ms, like a reading. The `skyline` version colors each bar by the quality it arrived with (`--sd-success`
 * through `--sd-pending` and `--sd-warning` to a red), draws a repaired bar in `--sd-fg-muted` and a dropped one as a
 * mark on the base line; the other versions ignore it.
 */
export function decorQuality(host: HTMLElement, quality: number | null, fate?: DecorFate): void;
/**
 * Reads `analyser` on every frame and feeds `host` with its peak and RMS (times 3, so ordinary speech reaches the
 * middle of the scale). Returns a function that stops reading; it also stops by itself once `host` is out of the document.
 */
export function decorMeter(host: HTMLElement, analyser: AnalyserNode): () => void;

/* Call link */
/** The names of the five steps of a call link, from 0 (best) to 4 (worst). */
export const LINK_TIERS: readonly ["Excellent", "Good", "Constrained", "Degraded", "Emergency"];
/** The vitals of a call link, or of one person's path in it. A field that is missing, `null` or not a finite number is not measured. */
export interface LinkVitals {
  /** Round trip, 95th percentile, in ms. */
  rttP95?: number | null | undefined;
  /** Jitter, 95th percentile, in ms. */
  jitterP95?: number | null | undefined;
  /** Packet loss in percent. */
  loss?: number | null | undefined;
  /** Share of frames that reached playout, in percent. */
  delivery?: number | null | undefined;
}
/**
 * Folds the vitals into one number from 0 (Excellent) to 4 (Emergency), for `--call-link` on a call dock and for
 * `decorQuality`. Each vital is placed on its own cuts, linearly between them, so the number never jumps; the worst
 * one leads and several middling ones add up to a little worse than any alone. A vital that is not measured adds
 * nothing; `null` when none is measured.
 */
export function linkQuality(vitals: LinkVitals): number | null;
/** Folds traffic in kbps onto 0 (silent) to 1 (a full mesh) on a log scale, for the embers' density and tempo. */
export function linkLoad(kbps: number): number;
/** Moves a shown quality toward `goal` over `seconds`: quickly when it gets worse, slowly when it recovers. */
export function linkEase(shown: number, goal: number, seconds: number): number;
/** The step of a shown quality, an index into `LINK_TIERS`. It keeps `held` until the quality is clearly past it, so a value on a border does not flicker. */
export function linkTier(shown: number, held?: number | null): number;

/* Living tables */
export interface LivingTableState {
  width: number;
  collapsed: string[];
}
export interface LivingTableMount {
  toggle(id: string, open?: boolean): void;
  /** Width in CSS pixels. null restores fluid parent width. */
  resize(value: { width: number | null }): void;
  /** Reconcile rows, groups, and parent width after moving containers. Remount after changing the column schema. */
  refresh(): void;
  /** Restore authored markup. Later calls have no effect. */
  dispose(): void;
}
/** Explicit mount, independent of init(). Duplicate live mounts throw. */
export function mountLivingTable(root: HTMLElement): LivingTableMount;

/* Theme */
export const THEMES: readonly Theme[];
export function setTheme(name: ThemeName, options?: { persist?: boolean }): void;
export function getTheme(): Theme;
export function restoreTheme(fallback?: ThemeName): void;
/** Step to the next theme: ink → graphite → paper → auto. */
export function cycleTheme(): void;

/* Font */
export const FONTS: readonly Font[];
/** Resolves once the font applies (after its face loads, or a short wait). The last overlapping call wins. */
export function setFont(name: Font, options?: { persist?: boolean }): Promise<void>;
export function getFont(): Font;
export function restoreFont(fallback?: Font): void;

/* Positioning */
/**
 * What an element can be placed beside: an element, anything with `getBoundingClientRect`, a rect, or a `{ x, y }` point.
 * A rect needs `left` and `top`. A missing `right` or `bottom` is `left` or `top` plus `width` or `height`, or just `left` or `top` when there is none.
 */
export type PlaceAnchor =
  | { getBoundingClientRect(): { left: number; top: number; right: number; bottom: number } }
  | { left: number; top: number; right?: number | undefined; bottom?: number | undefined; width?: number | undefined; height?: number | undefined }
  | { x: number; y: number };
/**
 * Places a `position: fixed` element beside the anchor, flipped to the other side at the viewport edge.
 * A point has no size, so its default `offset` is 0 and the element's corner sits 2px up and left of it (6 otherwise).
 * Where the element flips above or left of the point or shifts at an edge it overlaps the point by a few pixels, so it always contains it.
 * Nothing happens when the element or the anchor is null.
 */
export function place(
  floating: HTMLElement | null,
  anchor: PlaceAnchor | null,
  options?: { side?: "top" | "bottom" | "left" | "right"; align?: "start" | "center" | "end"; offset?: number },
): void;

/* App shell */
export function setSidebar(shell: HTMLElement, state: "pinned" | "collapsed"): void;
/** Set the sidebar width in CSS px, clamped to the resize handle's aria-valuemin and aria-valuemax, and remember it; null returns to the width the page was authored with. `target` is the .sd-shell, or a .sd-sidebar used on its own; only a shell fires sd:shell. */
export function setSidebarWidth(target: HTMLElement, width: number | null): void;
export function setAside(shell: HTMLElement, open: boolean): void;
export function setDrawer(shell: HTMLElement, open: boolean): void;
export function selectSection(shell: HTMLElement, name: string): void;
/**
 * Shake an `sd-rail-tile` once and ring its edge: something new arrived in a place that is not open.
 * Sets `data-nudge` and clears it when the shake ends. Reduced motion shows no shake.
 */
export function nudgeTile(tile: HTMLElement): void;
export function windowAction(action: "minimize" | "maximize" | "close", titlebar?: HTMLElement | null): Promise<void>;

/* Digital rain */
export interface RainMount {
  readonly canvas: HTMLCanvasElement;
  readonly playing: boolean;
  play(): void;
  pause(): void;
  update(options: Record<string, unknown>): void;
  destroy(): void;
}
export function mountRain(canvas: HTMLCanvasElement, options?: { playing?: boolean; style?: "glyphs" | "squares" }): RainMount;
export const rain: {
  play(): void;
  pause(): void;
  /** The user's switch, remembered across visits. */
  toggle(): void;
  /** Work started or finished; respects the user's explicit on or off. */
  busy(isBusy: boolean): void;
};

export interface TelemetryStats {
  cpuPercent?: number | null;
  residentBytes?: number | null;
  virtualBytes?: number | null;
  threads?: number | null;
  uptimeSecs?: number | null;
  readBytes?: number | null;
  writeBytes?: number | null;
}
export function initTelemetry(root?: ParentNode): void;
export function mountTelemetry(wrap: HTMLElement, options?: { command?: string | undefined }): () => void;
export function updateTelemetry(wrap: HTMLElement, stats: TelemetryStats): void;

/* FPS */
export const fps: {
  readonly value: number;
  subscribe(listener: (value: number) => void): () => void;
};

/* Ornaments */
export const ORNAMENT_STYLES: Record<"blocks" | "dust" | "circuit", { cell: number; metric: string; falloff: number; merge: number; mix: number[] }>;
export function ornamentShapes(options?: {
  size?: number;
  width?: number;
  edge?: boolean;
  color?: string;
  seed?: number;
  strength?: number;
  style?: "blocks" | "dust" | "circuit";
}): string;
export type OrnamentArtStyle = "contours" | "lattice" | "waveform" | "dashed" | "book" | "stack";
export const ORNAMENT_ART: Record<OrnamentArtStyle, { crisp: boolean; figure: boolean; gain: number }>;
export function ornamentArt(options?: {
  style?: OrnamentArtStyle;
  size?: number;
  width?: number;
  edge?: boolean;
  center?: boolean;
  right?: boolean;
  bottom?: boolean;
  color?: string;
  seed?: number;
  strength?: number;
}): string;
export function paintOrnaments(element: HTMLElement): void;

/* Art, mascots and scenes */
export * from "./art/index.js";

/* Scrollbars */
export function setScrollbars(mode?: "auto" | "always"): void;
/**
 * The auto-hiding scrollbars without `init()`: sets `data-sd-scrollbars` on
 * `<html>` and starts the scroll listener once. Safe to call again to change
 * the mode, and beside React, since it writes only that attribute and
 * `data-sd-scrolling` on whatever scrolls. Does nothing without a `document`, and
 * `signal-design/js` imports in Node, so a client entry that is also run on the server does not throw. Default "auto".
 */
export function initScrollbars(mode?: "auto" | "always"): void;

/* On-screen keyboard */
/**
 * Keeps a full-height app in view while the phone keyboard is up: sets
 * `data-sd-keyboard`, `--sd-view-height` and `--sd-view-top` on `<html>`, and
 * `sd-shell` fits the part of the screen above the keyboard. `init()` calls
 * it; a framework app can call it on its own, since it writes only those.
 * Does nothing without `visualViewport`.
 */
export function initKeyboard(): void;

/**
 * Mirrors which parts a shell holds into the `data-has-*` attributes its CSS
 * keys on (`data-has-sidebar`, `data-has-user`, `data-has-call`, `data-has-topbar-label`, and
 * `data-has-flush-dock` and `data-has-composer-status` on `.sd-shell-main`),
 * now and on every later change. `init()` and React `AppShell` call it; a page
 * that renders `.sd-shell` by hand calls it once with that element.
 */
export function watchStructure(shell: HTMLElement): void;

export type RelativeTimeStyle = "long" | "short" | "narrow";
export type TimeInput = Date | number | string;

/** "3m ago", "in 2h", "now"; an empty string for an invalid date. `now` defaults to `Date.now()`, `style` to "narrow". */
export function formatRelativeTime(date: TimeInput, options?: { now?: TimeInput; locale?: string; style?: RelativeTimeStyle }): string;

/** The exact time in the viewer's zone (`local`), in UTC (`utc`) and as ISO 8601 (`iso`); all empty for an invalid date. */
export function formatExactTimestamp(date: TimeInput, options?: { locale?: string }): { local: string; utc: string; iso: string };

/**
 * Writes the relative text and a `data-sd-tip` with the exact local and UTC time on every
 * `[data-sd-reltime]` `<time datetime>` under `root`. Returns how many it found.
 */
export function syncRelativeTimes(root?: ParentNode, now?: TimeInput): number;

/**
 * Runs `syncRelativeTimes()` and refreshes every 30 seconds while the page is visible, with
 * no timer when no `[data-sd-reltime]` element exists. `init()` calls it.
 */
export function initRelativeTime(): void;

/** @deprecated Hover uses CSS colors. Existing calls have no effect. */
export function initSweep(): void;

/**
 * Wire the edge glow modes that need the pointer or the keyboard: `follow`,
 * `keys` and `press` in `data-sd-glow`, `data-sd-glow-key` on a glow span, and
 * a `data-sd-key` part that flashes when its hotkey fires. `init()` calls it; a
 * framework app can call it on its own, since it writes only custom properties
 * and an animation on the glow span, never ARIA. Safe to call twice.
 */
export function initGlow(): void;
/**
 * Flash an edge glow: it jumps to bright and fades out over
 * `--sd-motion-glow-flash`. `target` is the `.sd-glow` span or the part that
 * holds it. A repeat restarts the flash.
 */
export function flashGlow(target: Element): void;

/** What an `sd:sort` event carries: the item that moved, the lists it left and landed in, and its new place. */
export interface SortDetail {
  item: HTMLElement;
  from: HTMLElement;
  to: HTMLElement;
  /** The item's place among the movable items of `to`, from 0. */
  index: number;
}

/* Pointer prediction */
export type PredictVia = "path" | "hover" | "touch" | "focus";
export interface PredictDetail {
  /** What made the prediction: the mouse's path, a hover, a touch or keyboard focus. */
  via: PredictVia;
  /** On a path prediction, the milliseconds until the pointer arrives, at the rate it is slowing. */
  eta?: number;
}

/**
 * Watch where the mouse is heading. A `[data-sd-predict]` or
 * `[data-sd-prefetch]` element on its path, under it, touched or focused
 * gets `data-sd-predicted` and an `sd:predict` event, once per approach.
 * `.sd-rail-tile`, `.sd-thread-chip`, `button.sd-shot`, `[data-sd-open]` and
 * a row decorator (`[data-sd-decor]`, or an element holding a
 * `canvas.sd-decor`) are targets without the attribute; `data-sd-predict="off"`
 * on a target or an ancestor opts out.
 * `[data-sd-prefetch]` also prefetches its URL. `init()` calls it; a
 * framework app can call it on its own, since it writes only that attribute
 * and `<link rel="prefetch">` in the head.
 */
export function initPredict(): void;
/** Make `el` a prediction target and call `fn` on each prediction. Returns a function that undoes both. */
export function predict(el: Element, fn: (detail: PredictDetail) => void): () => void;
/** Prefetch a same-origin URL once. False when skipped: Save-Data, another origin, this page, or already fetched. */
export function prefetch(href: string): boolean;
/** Prerender a same-origin page once with a speculation rule; prefetches it where speculation rules are missing. False when skipped, as prefetch(). */
export function prerender(href: string): boolean;

/* Listboxes: palette and combobox */
export interface PaletteOption {
  label: string;
  hint?: string;
  /** Text or a node (an icon, an avatar) shown before the label. */
  leading?: string | Node;
  group?: string;
  href?: string;
  keywords?: string;
  run?: (event: MouseEvent) => void;
}
export function setOptions(palette: HTMLDialogElement, options: PaletteOption[]): void;
export function filterList(list: HTMLElement, query: string): number;

/* Charts */
/**
 * Draws a `.sd-spark` from its `data-values` (and `data-min` / `data-max`, which keep the scale at least that wide).
 * `init()` draws every sparkline on the page and then redraws one whenever those attributes change, so call this
 * only for a sparkline you build without `init()`. Fewer than two values clears it.
 */
export function drawSpark(element: HTMLElement): void;

/* Hidden-character hints */
export type WhitespaceIssueId = "leading" | "trailing" | "tab" | "newline" | "nbsp" | "zero-width" | "separator";
export interface WhitespaceIssue {
  id: WhitespaceIssueId;
  /** The label for this issue, from `setLabels` (`inputhint.<id>`). */
  label: string;
}
/** What is wrong with a value: leading or trailing spaces, tabs, exotic spaces, zero-width characters, separators, and line breaks unless `multiline`. */
export function findWhitespaceIssues(value: string, options?: { multiline?: boolean }): WhitespaceIssue[];
/** The value without those characters. Exotic spaces become plain spaces first, then the ends are trimmed. */
export function cleanWhitespace(value: string, options?: { multiline?: boolean }): string;
/** Wires `[data-sd-input-hint]` fields under `root`, checking values already filled in. `init()` calls it. */
export function initInputHints(root?: ParentNode): void;

export interface PinmapSelection {
  id: string;
  spot: HTMLButtonElement;
}
export interface PinmapPosition extends PinmapSelection {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface PinmapOptions {
  mode?: "select" | "manual" | "calibrate";
}
export interface PinmapZoom {
  scale: number;
  tx: number;
  ty: number;
  min: number;
  max: number;
}
export interface PinmapMount {
  setZoom(scale: number): void;
  resetZoom(): void;
  destroy(): void;
}
export function mountPinmap(root: HTMLElement, options?: PinmapOptions): PinmapMount;

/* Events the library dispatches */
declare global {
  interface HTMLElementEventMap {
    "sd:living-table": CustomEvent<LivingTableState>;
    "sd:countdown": CustomEvent<CountdownState>;
    "sd:deck": CustomEvent<DeckState>;
    "sd:feed": CustomEvent<FeedState>;
    "sd:machine": CustomEvent<MachineEvent>;
    "sd:globe-select": CustomEvent<{ id: string | null; point: GlobePoint | null }>;
    "sd:globe-hover": CustomEvent<{ id: string | null; point: GlobePoint | null }>;
    "sd:globe-view": CustomEvent<GlobeView>;
    "sd:pinmap-select": CustomEvent<PinmapSelection>;
    "sd:pinmap-move": CustomEvent<PinmapPosition>;
    "sd:pinmap-change": CustomEvent<PinmapPosition>;
    "sd:pinmap-zoom": CustomEvent<PinmapZoom>;
    "sd:predict": CustomEvent<PredictDetail>;
    "sd:sort": CustomEvent<SortDetail>;
    "sd:sortstart": CustomEvent<{ item: HTMLElement }>;
  }
  interface DocumentEventMap {
    "sd:living-table": CustomEvent<LivingTableState>;
    "sd:countdown": CustomEvent<CountdownState>;
    "sd:deck": CustomEvent<DeckState>;

    "sd:feed": CustomEvent<FeedState>;
    "sd:machine": CustomEvent<MachineEvent>;
    "sd:globe-select": CustomEvent<{ id: string | null; point: GlobePoint | null }>;
    "sd:globe-hover": CustomEvent<{ id: string | null; point: GlobePoint | null }>;
    "sd:globe-view": CustomEvent<GlobeView>;
    "sd:pinmap-select": CustomEvent<PinmapSelection>;
    "sd:pinmap-move": CustomEvent<PinmapPosition>;
    "sd:pinmap-change": CustomEvent<PinmapPosition>;
    "sd:pinmap-zoom": CustomEvent<PinmapZoom>;
    "sd:theme": CustomEvent<{ theme: Theme }>;
    "sd:font": CustomEvent<{ font: Font }>;
    "sd:shell": CustomEvent<{ sidebar: "pinned" | "collapsed"; aside: "open" | "closed"; drawer: boolean; section?: string; width?: number }>;
    "sd:window": CustomEvent<{ action: "minimize" | "maximize" | "close" }>;
    "sd:reaction": CustomEvent<{ on: boolean }>;
    "sd:spoiler": CustomEvent<{ open: boolean }>;
    "sd:cw": CustomEvent<{ open: boolean }>;
    "sd:contextmenu": CustomEvent<{ target: HTMLElement }>;
    "sd:tab": CustomEvent<{ tab: HTMLElement }>;
    "sd:predict": CustomEvent<PredictDetail>;
    "sd:sort": CustomEvent<SortDetail>;
    "sd:sortstart": CustomEvent<{ item: HTMLElement }>;
  }
}
