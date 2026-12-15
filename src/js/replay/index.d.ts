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

export interface ReplaySpecs {
  parameters?: number;
  routedParameters?: number;
  sharedParameters?: number;
  draftParameters?: number;
  visionParameters?: number;
  engramParameters?: number;
  parametersPerExpert?: number;
  maxContext?: number;
  bpw?: number;
  headBits?: number;
  draftBits?: number;
  hiddenSize?: number;
  vocabulary?: number;
  attentionHeads?: number;
  kvHeads?: number;
  headDim?: number;
  expertWidth?: number;
  expertsPerToken?: number;
  sharedExperts?: number;
  draftLayers?: number;
  weightBytes?: number;
  engramBytes?: number;
  weightFiles?: number;
  matrices?: number;
  codebook?: string;
  quantizerVersion?: string;
}

export interface ReplayDevice {
  id: string;
  name?: string;
  gpuPct?: number;
  recentGpuPct?: number[];
  clockMHz?: number;
  tempC?: number;
  powerW?: number;
  powerLimitW?: number;
  memoryTotalGiB?: number;
  memoryUsedGiB?: number;
  memoryAvailableGiB?: number;
  rxMbps?: number;
  txMbps?: number;
  errors?: number;
}

export interface ReplayRuntime {
  observedAt: string;
  contextLength?: number;
  slotsActive?: number;
  slotsTotal?: number;
  requestsRunning?: number;
  requestsWaiting?: number;
  genTps?: number;
  prefillTps?: number;
  acceptancePct?: number;
  kvCachePct?: number;
  busiestStreamPct?: number;
  perStreamTps?: number;
  totalPromptTokens?: number;
  totalCachedTokens?: number;
  totalOutputTokens?: number;
  meanFirstMs?: number;
  firstTokenSamples?: number;
  mtpDraftedTotal?: number;
  mtpAcceptedTotal?: number;
  decodeRoundsTotal?: number;
  prefillActive?: boolean;
  decodeActive?: boolean;
  devices?: ReplayDevice[];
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
    specs?: ReplaySpecs;
  };
  runtime?: ReplayRuntime;
  traceObservedAt?: string;
  traceTps?: number;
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
  mode: "thread" | "dates" | "requests" | "recordings";
  start?: number;
  end?: number;
  bins?: number;
  snapshot?: string;
  query?: string;
  from?: string;
  to?: string;
  host?: string;
  id?: string;
}

export interface ReplayPage {
  total: number;
  noun?: "recording" | "result" | "request";
  snapshot?: string;
  items: {
    id: string; title: string; detail: string; date?: string; time?: string;
    client?: string; input?: number | null; cached?: number | null; output?: number | null;
    latencyMs?: number | null; failed?: boolean; status?: string;
  }[];
  buckets?: { start: number; end: number; requests: number; output: number; failures: number }[];
  hosts?: string[];
  notice?: string;
}

type Result<T> = T | Promise<T>;

export interface ReplayQueue {
  length: number;
  unit: "turns" | "runs" | "requests";
  start?: number;
  at(index: number, signal: AbortSignal): Result<ReplayRun>;
}

export type ReplayLiveUpdate = { canDemo?: boolean } & (
  | { status: string; detail?: string; snapshot?: Pick<ReplayRun, "model" | "runtime"> }
  | { id: string; run: ReplayRun }
);

export interface ReplayOptions {
  browse(filter: ReplaySelection & { offset: number; limit: number }, signal: AbortSignal): Result<ReplayPage>;
  open(selection: ReplaySelection, signal: AbortSignal): Result<ReplayQueue>;
  activity?: {
    label: string;
    badge?: string;
    interval?: number;
    now?(): number;
    initialMode?: "requests" | "recordings";
    current(signal: AbortSignal): Result<{
      title: string; subtitle?: string; observedAt?: string; notice?: string;
      model?: ReplayRun["model"]; runtime?: ReplayRuntime;
      units?: { id: string; state: string; device?: ReplayDevice; history?: number[]; window?: string }[];
      recording?: { id: string; title: string; model: ReplayRun["model"]; token?: ReplayToken };
    }>;
  };
  live?: {
    label: string;
    connect(signal: AbortSignal): AsyncIterable<ReplayLiveUpdate>;
    demo?(signal: AbortSignal): Result<void>;
    demoHint?: string;
  };
  initial?: ReplaySelection & { step?: number };
  actions?: HTMLElement;
  dates?: { from: string; to: string };
}

export interface ReplayMount {
  ready: Promise<boolean>;
  select(selection: ReplaySelection, step?: number): Promise<boolean>;
  pause(): void;
  showHistory(mode?: "requests" | "recordings"): void;
  refresh(): Promise<void | boolean> | undefined;
  destroy(): void;
}

export function mountReplay(root: HTMLElement, options: ReplayOptions): ReplayMount;
