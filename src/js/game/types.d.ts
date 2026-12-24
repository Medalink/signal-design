export type Resource = "health" | "mana" | "energy" | "rage" | "focus" | "aether";
export type School = "physical" | "fire" | "frost" | "nature" | "shadow" | "holy" | "blood";
export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";
export type Reaction = "friendly" | "neutral" | "hostile";
export type Role = "tank" | "healer" | "damage";
export type DispelKind = "magic" | "curse" | "poison" | "bleed";

export interface Meter {
  now: number;
  max: number;
}

export interface Health extends Meter {
  absorb: number;
  incoming: number;
}

export interface Cast {
  name: string;
  icon: number;
  school: School;
  start: number;
  end: number;
  channel: boolean;
  interruptible: boolean;
  state: "casting" | "done" | "interrupted";
}

export interface Aura {
  id: string;
  name: string;
  icon: number;
  school: School;
  harmful: boolean;
  dispel: DispelKind | null;
  stacks: number;
  start: number;
  end: number;
}

export interface Unit {
  id: string;
  name: string;
  level: number;
  reaction: Reaction;
  role: Role | null;
  who: string | null;
  rank: "normal" | "elite" | "boss";
  health: Health;
  resource: (Meter & { kind: Resource }) | null;
  cast: Cast | null;
  auras: Aura[];
  target: string | null;
  threat: number;
  dead: boolean;
  x: number;
  y: number;
  facing: number;
}

export interface Ability {
  id: string;
  name: string;
  icon: number;
  school: School;
  key: string;
  cost: { kind: Resource; amount: number } | null;
  castTime: number;
  cooldown: number;
  charges: number;
  gcd: boolean;
  range: number;
  text: string;
}

export interface SlotState {
  ability: Ability;
  cooldown: { start: number; end: number } | null;
  gcd: { start: number; end: number } | null;
  charges: number;
  usable: "yes" | "resource" | "range" | "dead";
  proc: boolean;
  active: boolean;
}

export interface Item {
  id: string;
  name: string;
  icon: number;
  rarity: Rarity;
  slot: string;
  level: number;
  stats: { name: string; value: number }[];
  text: string;
  count: number;
  price: number;
}

export type GameEvent =
  | { type: "damage" | "heal"; time: number; source: string; target: string; ability: string; school: School; amount: number; crit: boolean; absorbed: number }
  | { type: "miss"; time: number; source: string; target: string; ability: string; reason: "dodge" | "parry" | "immune" | "miss" }
  | { type: "cast"; time: number; unit: string; cast: Cast }
  | { type: "interrupt"; time: number; source: string; target: string; ability: string }
  | { type: "aura"; time: number; unit: string; aura: Aura; change: "apply" | "refresh" | "fade" }
  | { type: "death"; time: number; unit: string }
  | { type: "phase"; time: number; phase: number; name: string }
  | { type: "warning"; time: number; text: string; school: School; duration: number }
  | { type: "loot"; time: number; unit: string; item: Item }
  | { type: "chat"; time: number; channel: "say" | "party" | "raid" | "guild" | "whisper" | "system"; from: string; text: string }
  | { type: "xp"; time: number; amount: number }
  | { type: "level"; time: number; level: number }
  | { type: "quest"; time: number; quest: string; objective: string; now: number; max: number };
