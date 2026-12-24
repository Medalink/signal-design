import type { Ability, Resource, School } from "./types.js";

export interface PrimaryStat {
  id?: string;
  name: string;
  value: number;
}

export interface SecondaryStat {
  id?: string;
  name: string;
  rating: number;
  percent: number;
  description: string;
}

export interface FactionStanding {
  id?: string;
  name: string;
  standing: "Hostile" | "Wary" | "Neutral" | "Trusted" | "Sworn";
  now: number;
  max: number;
  nextStanding: string | null;
}

export interface CurrencyEntry {
  id?: string;
  name: string;
  amount: number;
  max?: number;
  icon?: number | string;
  school?: School;
}

export interface CharacterSheetData {
  name: string;
  className: string;
  who: string | null;
  level: number;
  itemLevel: number;
  primary: PrimaryStat[];
  secondary: SecondaryStat[];
  reputation: FactionStanding[];
  currency: CurrencyEntry[];
}

export interface SpellbookAbility extends Ability {
  passive?: boolean;
  channel?: boolean;
  learnLevel?: number;
}

export interface SpellbookOptions {
  school?: School | "all";
  query?: string;
  level?: number;
}

export interface AchievementItem {
  id: string;
  name: string;
  category: string;
  description: string;
  points: number;
  now: number;
  max: number;
  earned: string | null;
  icon?: number | string;
  school?: School;
}

export interface AchievementsData {
  category?: string;
  items: AchievementItem[];
}

export interface ExperienceData {
  level: number;
  now: number;
  max: number;
  rested?: number;
  gain?: number;
}

export interface AttributeEffect {
  perPoint: number;
  unit?: string;
  label: string;
}

export interface AttributeEntry {
  id: string;
  name: string;
  value: number;
  effects: AttributeEffect[];
}

export interface AttributesState {
  pool: number;
  attributes: AttributeEntry[];
  staged: Record<string, number>;
}

export interface AttributesController {
  update(next: Partial<AttributesState> & Pick<AttributesState, "pool" | "attributes">): void;
  getState(): AttributesState;
  commit(): void;
  reset(): void;
  destroy(): void;
}

export interface TalentChoice {
  name: string;
  text: string;
}

export interface TalentNode {
  id: string;
  name: string;
  tier: number;
  col: number;
  school: School;
  icon: number;
  kind: "single" | "ranked" | "choice";
  maxRank: number;
  text: string;
  requires: string[];
  choices: [TalentChoice, TalentChoice] | null;
}

export interface TalentTree {
  seed: number | string;
  title: string;
  tiers: number;
  cols: number;
  tierReq: number[];
  totalPoints: number;
  nodes: TalentNode[];
}

export interface TalentLoadout {
  label?: string;
  ranks: Record<string, number>;
  choices?: Record<string, number>;
}

export interface TalentTreeOptions {
  tiers?: number;
  cols?: number;
  totalPoints?: number;
  title?: string;
}

export interface TalentsState {
  ranks: Record<string, number>;
  choices: Record<string, number>;
  left: number;
  loadout: string | null;
}

export interface MountTalentsOptions {
  loadouts?: Record<string, TalentLoadout>;
  initialRanks?: Record<string, number>;
  initialChoices?: Record<string, number>;
  initialLoadout?: string | null;
  compact?: boolean;
  showControls?: boolean;
  showSearch?: boolean;
  onChange?: (state: TalentsState) => void;
}

export interface TalentsController {
  setState(next: TalentLoadout | Record<string, number>): void;
  setLoadout(keyOrState: string | TalentLoadout | Record<string, number>): void;
  reset(): void;
  search(query: string): void;
  focusNode(nodeId: string): void;
  previewNode(nodeId: string | null): void;
  learnNode(nodeId: string): boolean;
  getState(): TalentsState;
  destroy(): void;
}

export function generateTalentTree(seed?: number | string, options?: TalentTreeOptions): TalentTree;
export interface TalentSpendPlan {
  steps: string[];
  nodeIds: string[];
  linkKeys: string[];
  cost: number;
  left: number;
  affordable: boolean;
  feasible: boolean;
  addedRanks: Record<string, number>;
  reason: string | null;
}

export function computeTalentPath(tree: TalentTree, nodeId: string): string[];
export function computeSpendPlan(tree: TalentTree, ranks: Record<string, number>, nodeId: string): TalentSpendPlan;
export function canSpendTalent(tree: TalentTree, ranks: Record<string, number>, nodeId: string): { ok: boolean; reason: string | null };
export function canRefundTalent(tree: TalentTree, ranks: Record<string, number>, nodeId: string): { ok: boolean; reason: string | null };
export function mountTalents(host: HTMLElement, tree: TalentTree, options?: MountTalentsOptions): TalentsController | null;

export function renderSheet(el: HTMLElement, character: CharacterSheetData): void;
export function renderSpellbook(el: HTMLElement, abilities: SpellbookAbility[], options?: SpellbookOptions): void;
export function renderAchievements(el: HTMLElement, data: AchievementsData): void;
export function renderReputation(el: HTMLElement, factions: FactionStanding[]): void;
export function renderXp(el: HTMLElement, xp: ExperienceData): void;
export function renderAttributes(el: HTMLElement, state: AttributesState): void;
export function mountAttributes(
  host: HTMLElement,
  initial: Pick<AttributesState, "pool" | "attributes">,
  options?: {
    onStage?: (state: AttributesState) => void;
    onConfirm?: (changed: { id: string; added: number; value: number }[], state: AttributesState) => void;
  },
): AttributesController | null;

export type { Resource };
