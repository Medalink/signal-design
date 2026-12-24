import { encounterSpec } from "./encounter.js";
import { EQUIP_SLOTS } from "../../src/js/game/item.js";
import { generateTalentTree } from "../../src/js/game/character.js";

export const BAG_CAPACITY = 24;
export const QUICK_WHEEL_KEY = "G";
export const WINDOW_KEYS = {
  c: "character",
  n: "talents",
  p: "spellbook",
  b: "bags",
  m: "map",
  l: "quests",
  o: "social",
};

export const WINDOW_TITLES = {
  character: "Character",
  talents: "Talents",
  spellbook: "Spellbook",
  bags: "Bags",
  map: "World map",
  quests: "Quests",
  social: "Social",
  settings: "Settings",
  loot: "Loot",
  "loot-roll": "Loot roll",
};

export const ITEM_CATALOG = [
  { id: "slag-ingot", name: "Tempered Slag Ingot", icon: 601, rarity: "common", slot: "reagent", type: "Reagent", level: 60, stats: [], text: "Dense foundry alloy prized by armourers.", count: 6, maxStack: 20, price: 45, school: "physical" },
  { id: "soot-vial", name: "Soot-Sealed Phial", icon: 608, rarity: "common", slot: "consumable", type: "Consumable", level: 60, stats: [], text: "Restores 4,800 health over 3 seconds.", count: 4, maxStack: 20, price: 65, school: "nature" },
  { id: "verdigris-clasp", name: "Verdigris Clasp", icon: 602, rarity: "uncommon", slot: "wrist", type: "Plate wrist", level: 61, stats: [{ name: "Power", value: 18 }, { name: "Grit", value: 14 }], text: "Green-stained bronze cuff from a fallen warden.", count: 1, price: 140, school: "nature" },
  { id: "ash-wrap", name: "Ash-Woven Mantle", icon: 607, rarity: "rare", slot: "shoulders", type: "Cloth shoulders", level: 62, stats: [{ name: "Grit", value: 31 }, { name: "Resolve", value: 28 }], text: "Stiff soot-cured linen over iron ribs.", count: 1, price: 290, school: "frost" },
  { id: "chime-tread", name: "Chime-Etched Greaves", icon: 603, rarity: "rare", slot: "legs", type: "Plate legs", level: 62, stats: [{ name: "Power", value: 36 }, { name: "Haste", value: 22 }, { name: "Grit", value: 29 }], text: "Ringing steel plates that lighten every stride.", count: 1, price: 320, school: "frost" },
  { id: "cantor-signet", name: "Cantor's Iron Signet", icon: 604, rarity: "epic", slot: "finger", type: "Finger", level: 63, stats: [{ name: "Power", value: 52 }, { name: "Crit", value: 38 }, { name: "Resolve", value: 24 }], text: "Heavy seal warm with furnace soot.", count: 1, price: 780, school: "shadow" },
  { id: "vesper-maul", name: "Vesper Bellhammer", icon: 605, rarity: "legendary", slot: "weapon", type: "Two-hand mace", level: 64, stats: [{ name: "Power", value: 94 }, { name: "Crit", value: 62 }, { name: "Haste", value: 48 }], text: "Every strike tolls low enough to crack basalt.", count: 1, price: 2100, school: "fire" },
  { id: "nave-heart", name: "Core of the Sunken Nave", icon: 606, rarity: "mythic", slot: "trinket", type: "Trinket", level: 65, stats: [{ name: "Power", value: 128 }, { name: "Crit", value: 84 }, { name: "Resolve", value: 64 }], text: "A humming shard that remembers the first toll.", count: 1, price: 4800, school: "holy" },
  { id: "kiln-helm", name: "Kiln-Forged Helm", icon: 615, rarity: "epic", slot: "head", type: "Plate head", level: 63, stats: [{ name: "Power", value: 48 }, { name: "Grit", value: 44 }, { name: "Haste", value: 19 }], text: "Fluted visor forged to shed falling slag.", count: 1, price: 840, school: "shadow" },
  { id: "bell-chain", name: "Foundry Link Gorget", icon: 616, rarity: "rare", slot: "neck", type: "Neck", level: 61, stats: [{ name: "Crit", value: 29 }, { name: "Resolve", value: 21 }], text: "Hammered bronze links braided tightly.", count: 1, price: 360, school: "frost" },
  { id: "slag-cuirass", name: "Bellows Plate Cuirass", icon: 617, rarity: "epic", slot: "chest", type: "Plate chest", level: 62, stats: [{ name: "Power", value: 60 }, { name: "Grit", value: 52 }], text: "Triple-layered chest plate stamped in the nave.", count: 1, price: 920, school: "shadow" },
  { id: "iron-grips", name: "Tongsman Gauntlets", icon: 618, rarity: "uncommon", slot: "hands", type: "Plate hands", level: 60, stats: [{ name: "Power", value: 22 }, { name: "Haste", value: 16 }], text: "Thick heat-cured gloves lined with ash.", count: 1, price: 185, school: "nature" },
  { id: "foundry-belt", name: "Cinder-Clasp Girdle", icon: 619, rarity: "rare", slot: "waist", type: "Plate waist", level: 61, stats: [{ name: "Grit", value: 28 }, { name: "Crit", value: 24 }], text: "Weighted iron belt worn by bell casters.", count: 1, price: 310, school: "frost" },
  { id: "rivet-boots", name: "Riveted Nave Boots", icon: 620, rarity: "uncommon", slot: "feet", type: "Plate feet", level: 60, stats: [{ name: "Grit", value: 24 }, { name: "Haste", value: 14 }], text: "Heavy treads built for hot floor grates.", count: 1, price: 160, school: "nature" },
];

let uidSeq = 1;

export function byCatalogId(id) {
  return ITEM_CATALOG.find((it) => it.id === id) || ITEM_CATALOG[0];
}

export function cloneItem(template, overrides = {}) {
  return {
    ...template,
    stats: (template.stats || []).map((s) => ({ ...s })),
    id: overrides.id ?? `${template.id}-${uidSeq++}`,
    ...overrides,
  };
}

export function isEquippable(item) {
  return Boolean(item && EQUIP_SLOTS.some((s) => s.id === item.slot));
}

export function canStack(a, b) {
  if (!a || !b || a === b) return false;
  const max = b.maxStack ?? 20;
  return a.name === b.name && a.rarity === b.rarity && max > 1 && b.count < max;
}

export function computeDropAction(items, fromIdx, toIdx) {
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return null;
  const src = items[fromIdx];
  const dst = items[toIdx];
  if (!src) return null;
  if (!dst) return "move";
  if (canStack(src, dst)) return "stack";
  return "swap";
}

export function createInitialEquipped() {
  return {
    head: cloneItem(byCatalogId("kiln-helm"), { equipped: true, bound: true }),
    neck: cloneItem(byCatalogId("bell-chain"), { equipped: true, bound: true }),
    shoulders: cloneItem(byCatalogId("ash-wrap"), { equipped: true, bound: true }),
    chest: cloneItem(byCatalogId("slag-cuirass"), { equipped: true, bound: true }),
    wrist: cloneItem(byCatalogId("verdigris-clasp"), { equipped: true, bound: true }),
    hands: cloneItem(byCatalogId("iron-grips"), { equipped: true, bound: true }),
    waist: cloneItem(byCatalogId("foundry-belt"), { equipped: true, bound: true }),
    legs: cloneItem(byCatalogId("chime-tread"), { equipped: true, bound: true }),
    feet: cloneItem(byCatalogId("rivet-boots"), { equipped: true, bound: true }),
    finger: cloneItem(byCatalogId("cantor-signet"), {
      equipped: true,
      bound: true,
      stats: [{ name: "Power", value: 38 }, { name: "Crit", value: 24 }, { name: "Resolve", value: 20 }],
    }),
    trinket: null,
    weapon: cloneItem(byCatalogId("vesper-maul"), {
      equipped: true,
      bound: true,
      rarity: "rare",
      name: "Hammer of Cold Iron",
      level: 61,
      stats: [{ name: "Power", value: 62 }, { name: "Crit", value: 34 }, { name: "Haste", value: 20 }],
    }),
  };
}

export function createInitialBag() {
  const bag = new Array(BAG_CAPACITY).fill(null);
  [
    cloneItem(byCatalogId("vesper-maul"), { isNew: true, upgrade: true }),
    cloneItem(byCatalogId("nave-heart"), { isNew: true, upgrade: true, bound: false }),
    cloneItem(byCatalogId("cantor-signet"), { upgrade: true }),
    cloneItem(byCatalogId("slag-ingot"), { count: 12 }),
    cloneItem(byCatalogId("soot-vial"), { count: 5 }),
    cloneItem(byCatalogId("ash-wrap"), { bound: true }),
    cloneItem(byCatalogId("chime-tread")),
    cloneItem(byCatalogId("verdigris-clasp"), { count: 1 }),
    cloneItem(encounterSpec.vendorItems[0]),
    cloneItem(encounterSpec.vendorItems[1]),
  ].forEach((item, i) => {
    bag[i] = item;
  });
  return bag;
}

export const INITIAL_REPUTATION = [
  { id: "iron-choir", name: "Iron Choir", standing: "Trusted", now: 8400, max: 12000, nextStanding: "Sworn" },
  { id: "salt-dock", name: "Salt Dock Guild", standing: "Neutral", now: 4100, max: 6000, nextStanding: "Trusted" },
  { id: "briar-wardens", name: "Briar Wardens", standing: "Sworn", now: 21000, max: 21000, nextStanding: null },
  { id: "kilnwright", name: "Kilnwright Order", standing: "Wary", now: 2200, max: 3000, nextStanding: "Neutral" },
  { id: "ashen-watch", name: "Ashen Watch", standing: "Hostile", now: 1650, max: 3000, nextStanding: "Wary" },
];

export function computeCharacterSheet(equipped, purseSilver) {
  let ilvlSum = 0;
  let ilvlCount = 0;
  const totals = { Power: 0, Crit: 0, Haste: 0, Grit: 0, Resolve: 0 };
  for (const slot of EQUIP_SLOTS) {
    const it = equipped[slot.id];
    if (!it) continue;
    ilvlCount += 1;
    ilvlSum += it.level || 0;
    for (const st of it.stats || []) totals[st.name] = (totals[st.name] || 0) + st.value;
  }
  const power = 1120 + totals.Power;
  const grit = 1280 + totals.Grit;
  const focus = 740 + totals.Haste;
  const resolve = 890 + totals.Resolve;
  const critRating = 980 + totals.Crit;
  const hasteRating = 720 + totals.Haste;
  const mitRating = 1210 + totals.Grit;
  const wardRating = 580 + totals.Resolve;
  return {
    name: "Corvin",
    className: "Kilnblade",
    who: "var(--sd-extra)",
    level: 60,
    itemLevel: ilvlCount > 0 ? Math.round(ilvlSum / ilvlCount) : 0,
    primary: [
      { id: "power", name: "Power", value: power },
      { id: "grit", name: "Grit", value: grit },
      { id: "focus", name: "Focus", value: focus },
      { id: "resolve", name: "Resolve", value: resolve },
    ],
    secondary: [
      { id: "crit", name: "Crit chance", rating: critRating, percent: Number((8 + critRating / 55).toFixed(1)), description: "Chance for direct hits and heals to strike critically for 200% effect." },
      { id: "haste", name: "Attack speed", rating: hasteRating, percent: Number((4 + hasteRating / 64).toFixed(1)), description: "Reduces global cooldown, cast times and interval between ticks." },
      { id: "mitigation", name: "Mitigation", rating: mitRating, percent: Number((12 + mitRating / 68).toFixed(1)), description: "Reduces all incoming physical and foundry damage before shields." },
      { id: "ward", name: "Ward strength", rating: wardRating, percent: Number((6 + wardRating / 76).toFixed(1)), description: "Increases the size of absorb barriers granted by your abilities." },
    ],
    reputation: INITIAL_REPUTATION,
    currency: [
      { id: "marks", name: "Foundry Marks", amount: 1840, max: 2500, icon: 801, school: "holy" },
      { id: "slag", name: "Slag Shards", amount: 428, max: 1000, icon: 802, school: "fire" },
      { id: "sovereign", name: "Sovereign Coins", amount: Math.round(purseSilver), icon: 803, school: "physical" },
      { id: "seals", name: "Honour Seals", amount: 36, max: 100, icon: 804, school: "frost" },
    ],
  };
}

export function createTalentSetup() {
  const tree = generateTalentTree(42, { tiers: 6, cols: 5, totalPoints: 18, title: "Kilnblade" });
  const tier0 = tree.nodes.filter((n) => n.tier === 0);
  const tier1 = tree.nodes.filter((n) => n.tier === 1);
  const tier2 = tree.nodes.filter((n) => n.tier === 2);

  const singleRanks = {};
  for (const n of tier0.slice(0, 2)) singleRanks[n.id] = Math.min(n.maxRank, 2);
  if (tier1[0]) singleRanks[tier1[0].id] = Math.min(tier1[0].maxRank, 2);
  if (tier2[0]) singleRanks[tier2[0].id] = 1;

  const cleaveRanks = {};
  for (const n of tier0.slice(-2)) cleaveRanks[n.id] = Math.min(n.maxRank, 2);
  if (tier1[tier1.length - 1]) cleaveRanks[tier1[tier1.length - 1].id] = Math.min(tier1[tier1.length - 1].maxRank, 2);
  if (tier2[tier2.length - 1]) cleaveRanks[tier2[tier2.length - 1].id] = 1;

  return {
    tree,
    loadouts: {
      single: { label: "Single target", ranks: singleRanks, choices: {} },
      cleave: { label: "Cleave", ranks: cleaveRanks, choices: {} },
    },
  };
}

export function createSpellbookAbilities() {
  const extras = [
    { id: "ember-cadence", name: "Ember Cadence", icon: 121, school: "fire", key: "", cost: null, castTime: 0, cooldown: 0, charges: 1, gcd: false, range: 0, passive: true, text: "Critical strikes with fire or blood skills have a chance to awaken Kiln Surge." },
    { id: "tempered-stride", name: "Tempered Stride", icon: 122, school: "physical", key: "", cost: null, castTime: 0, cooldown: 0, charges: 1, gcd: false, range: 0, passive: true, text: "Reduces periodic damage taken by 8% while standing still for 2 seconds." },
    { id: "bell-choir", name: "Choir of Iron", icon: 123, school: "holy", key: "U", cost: { kind: "energy", amount: 30 }, castTime: 1.8, cooldown: 60, charges: 1, gcd: true, range: 30, learnLevel: 62, text: "Summons three echoing chimes that shield nearby allies." },
    { id: "cinder-crown", name: "Ashen Crown", icon: 124, school: "shadow", key: "Y", cost: { kind: "energy", amount: 25 }, castTime: 0, cooldown: 90, charges: 1, gcd: true, range: 34, learnLevel: 64, text: "Marks the target to echo 20% of shadow damage across nearby foes." },
  ];
  return [...encounterSpec.playerAbilities, ...extras];
}

export function createInitialQuests() {
  return [
    {
      id: "silence-foundry",
      zone: "The Sunken Bellfoundry",
      level: 60,
      title: "Silence the Foundry",
      text: "Kethar's lowest bell still rings through the flooded nave. Break the chorus guarding the iron dais and end the toll before the vault cracks.",
      tracked: true,
      objectives: [
        { id: "q-bell", label: "Defeat Kethar, Iron Cantor", now: 0, max: 1 },
        { id: "q-chorus", label: "Destroy Foundry Adds", now: 0, max: 6 },
        { id: "q-interrupt", label: "Interrupt Mourning Hymn", now: 0, max: 3 },
      ],
      rewards: {
        items: [
          { name: "Vesper Bellhammer", rarity: "legendary", icon: 605, school: "fire" },
          { name: "Cantor's Iron Signet", rarity: "epic", icon: 604, school: "shadow" },
        ],
        xp: 4800,
        gold: 320,
      },
    },
    {
      id: "ashfall-lanterns",
      zone: "Ashfall Quays",
      level: 58,
      title: "Relight the Harbor Braziers",
      text: "Sea fog hangs low over the timber piers. Carry kiln embers along the breakwater and relight all four harbor beacons.",
      tracked: false,
      objectives: [{ id: "q-braz", label: "Braziers relit", now: 3, max: 4 }],
      rewards: {
        items: [{ name: "Chime-Etched Greaves", rarity: "rare", icon: 603, school: "frost" }],
        xp: 2400,
        gold: 145,
      },
    },
    {
      id: "causeway-ledger",
      zone: "Warden's Causeway",
      level: 59,
      title: "Recover the Copper Ledger",
      text: "Foundry clerks abandoned their shift tallies inside the gatehouse when the bells began swinging on their own.",
      tracked: false,
      objectives: [{ id: "q-pages", label: "Etched copper leaves recovered", now: 5, max: 8 }],
      rewards: {
        items: [{ name: "Verdigris Clasp", rarity: "uncommon", icon: 602, school: "nature" }],
        xp: 1900,
        gold: 95,
      },
    },
  ];
}

export const SOCIAL_FRIENDS = [
  { name: "Braska", status: "online", tone: "success", who: "var(--sd-warning)", activity: "The Sunken Bellfoundry · Tank" },
  { name: "Maren", status: "online", tone: "success", who: "var(--sd-success)", activity: "The Sunken Bellfoundry · Healer" },
  { name: "Oswin", status: "away", tone: "pending", who: "var(--sd-accent)", activity: "Ashfall Quays · Idle" },
  { name: "Tamsin", status: "offline", tone: "neutral", who: "var(--sd-extra)", activity: "Offline · 4h ago" },
];

export const SOCIAL_DATA = {
  guild: [
    { name: "Braska", rank: "Lead", level: 60, role: "Tank", zone: "Bellfoundry", lastSeen: "Now", who: "var(--sd-warning)" },
    { name: "Maren", rank: "Keeper", level: 60, role: "Healer", zone: "Bellfoundry", lastSeen: "Now", who: "var(--sd-success)" },
    { name: "Oswin", rank: "Member", level: 60, role: "Damage", zone: "Ashfall Quays", lastSeen: "12m", who: "var(--sd-accent)" },
    { name: "Soren", rank: "Officer", level: 60, role: "Damage", zone: "Causeway", lastSeen: "35m", who: "var(--sd-pending)" },
    { name: "Dahlia", rank: "Member", level: 59, role: "Healer", zone: "Cistern Nave", lastSeen: "2h", who: "var(--sd-success)" },
  ],
  readyGroup: [
    { name: "Corvin (You)", role: "Damage", who: "var(--sd-extra)" },
    { name: "Braska", role: "Tank", who: "var(--sd-warning)" },
    { name: "Maren", role: "Healer", who: "var(--sd-success)" },
    { name: "Oswin", role: "Damage", who: "var(--sd-accent)" },
    { name: "Tamsin", role: "Damage", who: "var(--sd-pending)" },
  ],
};

export const INITIAL_SETTINGS = {
  preset: "high",
  renderScale: 100,
  shadowDistance: 75,
  fov: 78,
  dust: 60,
  shafts: true,
  motionBlur: false,
  vsync: true,
  resolution: "1920x1080",
  frameCap: "120",
  sound: { master: 80, music: 55, effects: 90, ambience: 65, voice: 75 },
  scale: 1,
  combatText: true,
  shapesWithColor: false,
  reducedMotion: false,
  textStep: "0",
  binds: [
    { id: "character", label: "Character", primary: "C", secondary: "None" },
    { id: "talents", label: "Talents", primary: "N", secondary: "None" },
    { id: "spellbook", label: "Spellbook", primary: "P", secondary: "None" },
    { id: "bags", label: "Bags", primary: "B", secondary: "None" },
    { id: "map", label: "World map", primary: "M", secondary: "None" },
    { id: "quests", label: "Quests", primary: "L", secondary: "None" },
    { id: "social", label: "Social", primary: "O", secondary: "None" },
    { id: "vault-step", label: "Vault Step", primary: "Z", secondary: "None" },
    { id: "quick-wheel", label: "Quick wheel", primary: QUICK_WHEEL_KEY, secondary: "None" },
    { id: "pause", label: "Pause menu", primary: "Escape", secondary: "None" },
  ],
};

export const ROLL_PARTY_NAMES = ["Braska", "Maren", "Oswin", "Tamsin"];
