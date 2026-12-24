import type { Rarity, School } from "./types.js";

export interface MenuListHandle {
  setIndex(index: number, focus?: boolean): void;
  getIndex(): number;
  refresh(): void;
  destroy(): void;
}

export interface MenuListOptions {
  onSelect?: (item: HTMLElement, index: number) => void;
  onActivate?: (action: string, item: HTMLElement, index: number) => void;
}

export interface PauseMenuHandle {
  open(trigger?: HTMLElement): void;
  close(): void;
  toggle(trigger?: HTMLElement): void;
  isOpen(): boolean;
  destroy(): void;
}

export interface PauseMenuOptions {
  onAction?: (action: string, item: HTMLElement) => void;
  onToggle?: (open: boolean) => void;
}

export interface GameBind {
  id: string;
  label: string;
  primary: string;
  secondary: string;
}

export interface GameSettingsState {
  preset: string;
  renderScale: number;
  shadowDistance: number;
  fov: number;
  dust: number;
  shafts: boolean;
  motionBlur: boolean;
  vsync: boolean;
  resolution: string;
  frameCap: string;
  sound: { master: number; music: number; effects: number; ambience: number; voice: number };
  scale: number;
  partyFrames?: boolean;
  combatText: boolean;
  shapesWithColor: boolean;
  reducedMotion: boolean;
  textStep: string;
  binds: GameBind[];
}

export interface SettingsHandle {
  getState(): GameSettingsState;
  updateMeters(nowSec: number, energy?: number): void;
  destroy(): void;
}

export interface SettingsOptions {
  initial?: GameSettingsState;
  confirmDialog?: HTMLDialogElement | null;
  live?: boolean;
  onPreview?: (state: GameSettingsState) => void;
  onChange?: (state: GameSettingsState) => void;
  onReset?: (state: GameSettingsState) => void;
  onApply?: (state: GameSettingsState, graphicsChanged: boolean) => void;
}

export interface SaveSlot {
  id: string;
  place: string;
  character: string;
  level: number;
  playtime: string;
  date: string;
  seed: number;
}

export interface SocialMember {
  name: string;
  rank: string;
  level: number;
  role: string;
  zone: string;
  lastSeen: string;
  who: string;
}

export interface ReadyMember {
  name: string;
  role: string;
  who: string;
}

export interface SocialData {
  guild: SocialMember[];
  readyGroup: ReadyMember[];
}

export interface QuestObjective {
  id: string;
  label: string;
  now: number;
  max: number;
}

export interface QuestRewardItem {
  name: string;
  rarity: Rarity;
  icon: number;
  school?: School;
}

export interface QuestEntry {
  id: string;
  zone: string;
  level: number;
  title: string;
  text: string;
  tracked?: boolean;
  objectives: QuestObjective[];
  rewards: { items: QuestRewardItem[]; xp: number; gold: number };
}

export interface DialogueNode {
  speaker: string;
  role?: string;
  who?: string;
  text: string;
  replies?: { label: string; next: string }[];
}

export interface GameToast {
  kind: "achievement" | "quest" | "item" | "invite";
  kindLabel?: string;
  title: string;
  text?: string;
  icon?: number;
  school?: School;
  rarity?: Rarity;
  duration?: number;
  onAccept?: () => void;
  onDecline?: () => void;
}

export interface ToastOptions {
  maxHeight?: number | null;
  maxVisible?: number | null;
}

export interface LoadingState {
  zone: string;
  note: string;
  step: number;
  total: number;
  label: string;
}

export function mountMenuList(listEl: HTMLElement, options?: MenuListOptions): MenuListHandle;
export function mountPauseMenu(root: HTMLElement, options?: PauseMenuOptions): PauseMenuHandle;
export function mountSettings(root: HTMLElement, options?: SettingsOptions): SettingsHandle;
export function drawSaveThumb(canvas: HTMLCanvasElement, seed?: number): void;
export function renderSaves(gridEl: HTMLElement, saves: (SaveSlot | null)[], options?: {
  onCreate?: (slotIndex: number) => void;
  onLoad?: (save: SaveSlot, slotIndex: number) => void;
  onDelete?: (save: SaveSlot, slotIndex: number, trigger: HTMLElement) => void;
}): void;
export function mountSocial(root: HTMLElement, data: SocialData, options?: {
  readyDialog?: HTMLDialogElement | null;
  onFriendAction?: (action: string, name: string) => void;
}): { openReadyCheck(): void; destroy(): void };
export function mountQuestLog(root: HTMLElement, quests: QuestEntry[], options?: {
  onTrack?: (quest: QuestEntry) => void;
  onAbandon?: (quest: QuestEntry) => void;
}): { syncObjectives(simQuests: { id: string; now: number; max: number }[]): void; destroy(): void };
export function mountDialogue(root: HTMLElement, nodes: Record<string, DialogueNode>, options?: {
  start?: string;
  onReply?: (reply: { label: string; next: string }, nodeId: string) => void;
}): { go(id: string): void; finishTyping(): void; destroy(): void };
export function fitToasts(layer: HTMLElement, maxHeight?: number | null): void;
export function spawnToast(layer: HTMLElement, toast: GameToast, options?: ToastOptions): { el: HTMLElement; dismiss(): void } | null;
export function mountPrompt(el: HTMLElement, options?: {
  key?: string;
  holdMs?: number;
  onTrigger?: () => void;
}): { destroy(): void };
export function mountWheel(stageEl: HTMLElement, options?: {
  key?: string;
  defaultOpen?: boolean;
  onPick?: (label: string, index: number) => void;
}): { setOpen(open: boolean): void; destroy(): void };
export function renderLoading(root: HTMLElement, data: LoadingState): void;