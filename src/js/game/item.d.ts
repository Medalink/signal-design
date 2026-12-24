import type { Item, Rarity, School } from "./types.js";

export interface ItemRequirement {
  label: string;
  met: boolean;
}

export interface GameItem extends Item {
  type?: string;
  maxStack?: number;
  school?: School;
  bound?: boolean;
  isNew?: boolean;
  equipped?: boolean;
  upgrade?: boolean;
  requirement?: ItemRequirement | null;
  cooldown?: { start: number; end: number } | null;
}

export interface CurrencyBreakdown {
  gold: number;
  silver: number;
  copper: number;
}

export type CurrencyValue = number | Partial<CurrencyBreakdown>;

export interface CurrencyOptions {
  showZero?: boolean;
  animate?: boolean;
  tone?: "danger" | "success" | null;
  label?: string;
}

export interface ItemTooltipOptions {
  context?: string;
  compare?: GameItem | null;
  replacesText?: string;
  hint?: string;
  mode?: "hover" | "focus" | "click";
  side?: "bottom" | "top" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
}

export interface BagState {
  items: (GameItem | null)[];
  capacity?: number;
  query?: string;
  selectedIndex?: number;
  liftedIndex?: number;
  dropIndex?: number;
  dropAction?: "move" | "swap" | "stack" | null;
}

export interface EquipSlotDef {
  id: string;
  label: string;
  side: "left" | "right";
}

export interface EquipState {
  equipped: Record<string, GameItem | null>;
  slots?: EquipSlotDef[];
  activeSlot?: string | null;
  figure?: EquipFigureHandle | null;
}

export interface EquipFigureHandle {
  update(equipped: Record<string, GameItem | null>): void;
  setPreviewSlot(slotId: string | null): void;
  setAngle(radians: number): void;
  destroy(): void;
}

export interface EquipPreviewOptions {
  equipped?: Record<string, GameItem | null>;
  equipHost?: HTMLElement | null;
  sheetHost?: HTMLElement | null;
  figure?: EquipFigureHandle | null;
  deltas?: Record<string, number>;
  replaceText?: string;
}

export interface ItemLinkHandle {
  update(): void;
  clear(): void;
}

export interface ItemLinkOptions {
  root?: HTMLElement | null;
}

export interface FlyItemOptions {
  root?: HTMLElement | null;
  duration?: number;
  hideTarget?: boolean;
  pulse?: boolean;
  startRect?: DOMRect | null;
  targetRect?: DOMRect | null;
  arcHeight?: number;
}

export interface LootRollEntry {
  unit: string;
  choice: "need" | "greed" | "pass";
  roll: number;
  winner?: boolean;
}

export interface LootRollState {
  item: GameItem;
  start: number;
  end: number;
  choice: "need" | "greed" | "pass" | null;
  resolved: boolean;
  revealStart?: number;
  results: LootRollEntry[];
}

export interface VendorItem extends GameItem {
  stock?: number;
  soldPrice?: number;
}

export interface VendorState {
  tab: "goods" | "buyback";
  goods: VendorItem[];
  buyback: VendorItem[];
  purse: number;
}

export interface CraftMaterial {
  id: string;
  name: string;
  icon: number;
  rarity: Rarity;
  need: number;
  have: number;
  school?: School;
}

export interface CraftRecipe {
  id: string;
  output: GameItem;
  castTime: number;
  materials: CraftMaterial[];
}

export interface CraftState {
  recipes: CraftRecipe[];
  selectedId: string;
  casting?: { start: number; end: number } | null;
  lastCraftedId?: string | null;
}

export const EQUIP_SLOTS: EquipSlotDef[];

export function splitCurrency(value: CurrencyValue): CurrencyBreakdown;
export function currencyToSilver(value: CurrencyValue): number;
export function formatCurrencyText(value: CurrencyValue): string;
export function renderCurrency(el: HTMLElement | null, value: CurrencyValue, options?: CurrencyOptions): void;
export function renderItem(el: HTMLElement | null, item: GameItem | null | undefined, now?: number): void;
export function renderItemTooltip(el: HTMLElement | null, item: GameItem | null | undefined, options?: ItemTooltipOptions): void;
export function showItemTooltip(anchor: Element, item: GameItem, options?: ItemTooltipOptions): void;
export function hideItemTooltip(): void;
export function renderBag(host: HTMLElement | null, state: (GameItem | null)[] | BagState, now?: number): void;
export function sortBagItems(items: (GameItem | null)[]): (GameItem | null)[];
export function captureBagPositions(grid: HTMLElement | null): Map<string, DOMRect>;
export function animateBagSort(grid: HTMLElement | null, before: Map<string, DOMRect>): void;
export function renderEquip(host: HTMLElement | null, state: Record<string, GameItem | null> | EquipState, now?: number): void;
export function renderEquipPreview(host: HTMLElement | null, item: GameItem | null | undefined, options?: EquipPreviewOptions): void;
export function showItemLink(fromEl: Element | null, toEl: Element | null, options?: ItemLinkOptions): ItemLinkHandle;
export function clearItemLink(root?: HTMLElement | null): void;
export function pulseSlot(el: Element | null): void;
export function flyItem(fromEl: Element | null, toEl: Element | null, item: GameItem | null | undefined, options?: FlyItemOptions): Promise<void>;
export function mountEquipFigure(canvas: HTMLCanvasElement | null, equipped?: Record<string, GameItem | null>): EquipFigureHandle;
export function renderLoot(host: HTMLElement | null, drops: GameItem[], now?: number): void;
export function renderLootRoll(host: HTMLElement | null, state: LootRollState | null, now?: number): void;
export function renderVendor(host: HTMLElement | null, state: VendorState, now?: number): void;
export function renderCraft(host: HTMLElement | null, state: CraftState, now?: number): void;
export function compareStats(item: GameItem | null | undefined, equipped: GameItem | null | undefined): { name: string; value: number; delta: number }[];
