import type { GameEvent, Item, Role, School } from "./types.d.ts";

export type ChatChannel = "say" | "party" | "raid" | "guild" | "whisper" | "system" | "combat";

export interface ChatMessage {
  type?: "chat";
  time: number;
  channel: ChatChannel;
  from?: string;
  who?: string | null;
  text?: string;
  item?: Item;
  key?: string;
}

export interface ChatOptions {
  maxLines?: number;
  idleSeconds?: number;
  playerName?: string;
  playerWho?: string;
  sendChannel?: ChatChannel;
  getTime?: () => number;
  whoByName?: Map<string, string>;
  item?: Item;
  onSend?: (message: ChatMessage) => void;
}

export interface LogOptions {
  maxRows?: number;
  unitName?: (id: string) => string;
  unitWho?: (id: string) => string | null;
}

export interface FeedKillEvent {
  type: "kill" | "death";
  time?: number;
  source?: string;
  who?: string | null;
  target?: string;
  unit?: string;
  ability?: string;
  school?: School;
}

export interface FeedLootEvent {
  type: "loot";
  time?: number;
  item: Item;
}

export type FeedEvent = FeedLootEvent | FeedKillEvent;

export interface FeedOptions {
  maxRows?: number;
  durationMs?: number;
}

export type MeterMode = "damage" | "healing" | "threat";

export interface MeterRow {
  id: string;
  name: string;
  role?: Role | null;
  who?: string | null;
  value: number;
  player?: boolean;
}

export interface MeterOptions {
  mode?: MeterMode;
  elapsed?: number;
  maxRows?: number;
  hysteresis?: number;
  onModeChange?: (mode: MeterMode) => void;
}

export interface ThreatData {
  playerName?: string;
  tankName?: string;
  playerThreat: number;
  tankThreat: number;
  top?: MeterRow[];
}

export interface ScoreRow {
  id: string;
  name: string;
  role?: Role | null;
  who?: string | null;
  damage: number;
  healing: number;
  deaths: number;
  interrupts: number;
  player?: boolean;
}

export interface ScoreOptions {
  elapsed?: number;
}

export function initChat(host: HTMLElement, options?: ChatOptions): void;
export function appendChat(host: HTMLElement, event: ChatMessage, options?: ChatOptions): HTMLLIElement | null;
export function setChatIdle(host: HTMLElement, idle: boolean): void;
export function updateChatIdle(host: HTMLElement, now: number): void;
export function wakeChat(host: HTMLElement, now?: number): void;

export function initLog(host: HTMLElement, options?: LogOptions): void;
export function appendLog(host: HTMLElement, event: GameEvent, options?: LogOptions): HTMLLIElement | null;
export function clearLog(host: HTMLElement): void;

export function spawnFeed(host: HTMLElement, event: FeedEvent, options?: FeedOptions): HTMLElement | null;
export function clearFeed(host: HTMLElement): void;

export function initMeter(host: HTMLElement, options?: Pick<MeterOptions, "onModeChange">): void;
export function getMeterMode(host: HTMLElement): MeterMode;
export function renderMeter(host: HTMLElement, rows: MeterRow[], now?: number, options?: MeterOptions): void;

export function renderThreat(host: HTMLElement, data: ThreatData): void;

export function initScoreboard(host: HTMLElement): void;
export function renderScoreboard(host: HTMLElement, rows: ScoreRow[], options?: ScoreOptions): void;
