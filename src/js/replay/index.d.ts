export interface ReplayLayer {
  layer: number;
  kind?: string;
  dense?: boolean;
  residNorm?: number | null;
  experts?: { id: number; weight?: number | null; hits?: number }[];
}

export interface ReplayToken {
  step: number;
  text: string;
  stepMs?: number | null;
  layers?: ReplayLayer[];
  draft?: {
    number: number;
    context: string;
    accepted: string[];
    verified: string;
    rejected: string[];
    position: number;
  };
}

export interface ReplayRun {
  title: string;
  source: string;
  date?: string;
  time?: string;
  model: {
    modelDesc: string;
    host?: string;
    engine?: string;
    precision?: string;
    nLayer?: number;
    nExpert?: number;
    dense?: number;
    shared?: boolean;
    streams?: number;
  };
  prompt?: string;
  input?: number | null;
  cached?: number | null;
  output?: number | null;
  firstMs?: number | null;
  firstStep?: number | null;
  windows?: boolean;
  tokens?: ReplayToken[];
  messages?: { role: string; text: string; time?: string }[];
  details?: [string, string][];
  related?: { label: string; id: string }[];
  reason?: string;
  note?: string;
}

export interface ReplaySelection {
  mode: "thread" | "dates";
  query?: string;
  from?: string;
  to?: string;
  host?: string;
  id?: string;
}

export interface ReplayPage {
  total: number;
  noun?: "recording" | "result";
  items: { id: string; title: string; detail: string; date?: string; time?: string }[];
  hosts?: string[];
  notice?: string;
}

type Result<T> = T | Promise<T>;

export interface ReplayQueue {
  length: number;
  unit: "turns" | "runs";
  at(index: number, signal: AbortSignal): Result<ReplayRun>;
}

export type ReplayLiveUpdate =
  | { status: string; detail?: string }
  | { id: string; run: ReplayRun };

export interface ReplayOptions {
  browse(filter: ReplaySelection & { offset: number; limit: number }, signal: AbortSignal): Result<ReplayPage>;
  open(selection: ReplaySelection, signal: AbortSignal): Result<ReplayQueue>;
  live?: {
    label: string;
    connect(signal: AbortSignal): AsyncIterable<ReplayLiveUpdate>;
  };
  initial?: ReplaySelection & { step?: number };
  actions?: HTMLElement;
  dates?: { from: string; to: string };
}

export interface ReplayMount {
  ready: Promise<boolean>;
  select(selection: ReplaySelection, step?: number): Promise<boolean>;
  pause(): void;
  showHistory(): void;
  refresh(): Promise<void> | undefined;
  destroy(): void;
}

export function mountReplay(root: HTMLElement, options: ReplayOptions): ReplayMount;
