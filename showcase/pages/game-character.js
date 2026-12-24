import { mountLibrary } from "../library.js";
import { initWindows } from "../../src/js/game/window.js";
import {
  clearItemLink,
  flyItem,
  renderEquip,
  renderEquipPreview,
  renderItem,
  showItemLink,
} from "../../src/js/game/item.js";
import {
  generateTalentTree,
  mountAttributes,
  mountTalents,
  renderAchievements,
  renderReputation,
  renderSheet,
  renderSpellbook,
  renderXp,
} from "../../src/js/game/character.js";
import { encounterSpec } from "../game/encounter.js";
import { runEncounter } from "../game/run.js";

mountLibrary();
initWindows();

const STANDING_ORDER = ["Hostile", "Wary", "Neutral", "Trusted", "Sworn"];
const STANDING_MAX = { Hostile: 3000, Wary: 3000, Neutral: 6000, Trusted: 12000, Sworn: 21000 };

function createInitialReputation() {
  return [
    { id: "iron-choir", name: "Iron Choir", standing: "Trusted", now: 8400, max: 12000, nextStanding: "Sworn" },
    { id: "salt-dock", name: "Salt Dock Guild", standing: "Neutral", now: 4100, max: 6000, nextStanding: "Trusted" },
    { id: "briar-wardens", name: "Briar Wardens", standing: "Sworn", now: 21000, max: 21000, nextStanding: null },
    { id: "kilnwright", name: "Kilnwright Order", standing: "Wary", now: 2200, max: 3000, nextStanding: "Neutral" },
    { id: "ashen-watch", name: "Ashen Watch", standing: "Hostile", now: 1650, max: 3000, nextStanding: "Wary" },
  ];
}

let factions = createInitialReputation();

const CURRENCIES = [
  { id: "marks", name: "Foundry Marks", amount: 1840, max: 2500, icon: 801, school: "holy" },
  { id: "slag", name: "Slag Shards", amount: 428, max: 1000, icon: 802, school: "fire" },
  { id: "sovereign", name: "Sovereign Coins", amount: 9420, icon: 803, school: "physical" },
  { id: "seals", name: "Honour Seals", amount: 36, max: 100, icon: 804, school: "frost" },
];

const GEAR_SETS = [
  {
    label: "Foundry Plate",
    itemLevel: 462,
    primary: [
      { id: "power", name: "Power", value: 1480 },
      { id: "grit", name: "Grit", value: 1620 },
      { id: "focus", name: "Focus", value: 940 },
      { id: "resolve", name: "Resolve", value: 1120 },
    ],
    secondary: [
      { id: "crit", name: "Crit chance", rating: 1280, percent: 28.4, description: "Chance for direct hits and heals to strike critically for 200% effect." },
      { id: "haste", name: "Attack speed", rating: 960, percent: 18.2, description: "Reduces global cooldown, cast times and interval between ticks." },
      { id: "mitigation", name: "Mitigation", rating: 1540, percent: 34.6, description: "Reduces all incoming physical and foundry damage before shields." },
      { id: "ward", name: "Ward strength", rating: 710, percent: 14.2, description: "Increases the size of absorb barriers granted by your abilities." },
    ],
  },
  {
    label: "Vesper Regalia",
    itemLevel: 471,
    primary: [
      { id: "power", name: "Power", value: 1612 },
      { id: "grit", name: "Grit", value: 1548 },
      { id: "focus", name: "Focus", value: 1185 },
      { id: "resolve", name: "Resolve", value: 1244 },
    ],
    secondary: [
      { id: "crit", name: "Crit chance", rating: 1495, percent: 33.1, description: "Chance for direct hits and heals to strike critically for 200% effect." },
      { id: "haste", name: "Attack speed", rating: 1210, percent: 22.9, description: "Reduces global cooldown, cast times and interval between ticks." },
      { id: "mitigation", name: "Mitigation", rating: 1380, percent: 31.0, description: "Reduces all incoming physical and foundry damage before shields." },
      { id: "ward", name: "Ward strength", rating: 865, percent: 17.3, description: "Increases the size of absorb barriers granted by your abilities." },
    ],
  },
];

let gearIdx = 0;
const inlineSheet = document.getElementById("char-sheet-inline");
const dialogSheet = document.getElementById("char-sheet-dialog");
const gearStatus = document.getElementById("sheet-gear-status");

function buildCharacter() {
  const gear = GEAR_SETS[gearIdx];
  return {
    name: "Corvin",
    className: "Kilnblade",
    who: "var(--sd-extra)",
    level: 60,
    itemLevel: gear.itemLevel,
    primary: gear.primary,
    secondary: gear.secondary,
    reputation: factions,
    currency: CURRENCIES,
  };
}

function updateSheets() {
  const data = buildCharacter();
  renderSheet(inlineSheet, data);
  renderSheet(dialogSheet, data);
  gearStatus.textContent = `Set: ${GEAR_SETS[gearIdx].label}`;
}

document.getElementById("btn-swap-gear").addEventListener("click", () => {
  gearIdx = (gearIdx + 1) % GEAR_SETS.length;
  updateSheets();
});

updateSheets();

const mainTree = generateTalentTree(42, { tiers: 6, cols: 5, totalPoints: 18, title: "Kilnblade" });
const mainTalents = mountTalents(document.getElementById("talents-main"), mainTree);
const deepNode = mainTree.nodes.find((n) => n.tier === mainTree.tiers - 1);
const midNode = mainTree.nodes.find((n) => n.tier === 2);
document.getElementById("btn-tal-preview-ok")?.addEventListener("click", () => {
  mainTalents?.setLoadout("ashbreaker");
  if (midNode) mainTalents?.previewNode(midNode.id);
});
document.getElementById("btn-tal-preview-short")?.addEventListener("click", () => {
  mainTalents?.reset();
  const filler = mainTree.nodes.filter((n) => n.tier <= 3);
  const full = {};
  for (const n of filler.slice(0, 6)) full[n.id] = n.maxRank;
  mainTalents?.setState({ ranks: full, choices: {} });
  if (deepNode) mainTalents?.previewNode(deepNode.id);
});
document.getElementById("btn-tal-learn-path")?.addEventListener("click", () => {
  mainTalents?.reset();
  if (midNode) mainTalents?.learnNode(midNode.id);
});
document.getElementById("btn-tal-reset-demo")?.addEventListener("click", () => {
  mainTalents?.reset();
});

const seedTreeA = generateTalentTree(107, { tiers: 5, cols: 4, totalPoints: 12, title: "Seed 107" });
mountTalents(document.getElementById("talents-seed-a"), seedTreeA, { compact: true, showSearch: false });

const seedTreeB = generateTalentTree(842, { tiers: 5, cols: 4, totalPoints: 12, title: "Seed 842" });
mountTalents(document.getElementById("talents-seed-b"), seedTreeB, { compact: true, showSearch: false });

const EXTRA_ABILITIES = [
  {
    id: "ember-cadence",
    name: "Ember Cadence",
    icon: 121,
    school: "fire",
    key: "",
    cost: null,
    castTime: 0,
    cooldown: 0,
    charges: 1,
    gcd: false,
    range: 0,
    passive: true,
    text: "Critical strikes with fire or blood skills have a chance to awaken Kiln Surge.",
  },
  {
    id: "tempered-stride",
    name: "Tempered Stride",
    icon: 122,
    school: "physical",
    key: "",
    cost: null,
    castTime: 0,
    cooldown: 0,
    charges: 1,
    gcd: false,
    range: 0,
    passive: true,
    text: "Reduces periodic damage taken by 8% while standing still for 2 seconds.",
  },
  {
    id: "bell-choir",
    name: "Choir of Iron",
    icon: 123,
    school: "holy",
    key: "V",
    cost: { kind: "energy", amount: 30 },
    castTime: 1.8,
    cooldown: 60,
    charges: 1,
    gcd: true,
    range: 30,
    learnLevel: 62,
    text: "Summons three echoing chimes that shield nearby allies.",
  },
  {
    id: "cinder-crown",
    name: "Ashen Crown",
    icon: 124,
    school: "shadow",
    key: "B",
    cost: { kind: "energy", amount: 25 },
    castTime: 0,
    cooldown: 90,
    charges: 1,
    gcd: true,
    range: 34,
    learnLevel: 64,
    text: "Marks the target to echo 20% of shadow damage across nearby foes.",
  },
];

const spellbookEl = document.getElementById("char-spellbook");
const spellList = [...encounterSpec.playerAbilities, ...EXTRA_ABILITIES];
let spellSchool = "all";
let spellQuery = "";

function refreshSpellbook() {
  renderSpellbook(spellbookEl, spellList, { school: spellSchool, query: spellQuery, level: 60 });
}

document.getElementById("spellbook-school-filter").addEventListener("click", (event) => {
  const btn = event.target.closest("[data-school-filter]");
  if (!btn) return;
  spellSchool = btn.dataset.schoolFilter;
  for (const b of event.currentTarget.querySelectorAll("button")) {
    b.setAttribute("aria-pressed", String(b === btn));
  }
  refreshSpellbook();
});

document.getElementById("spellbook-search").addEventListener("input", (event) => {
  spellQuery = event.target.value;
  refreshSpellbook();
});

refreshSpellbook();

function createInitialAchievements() {
  return [
    { id: "first-toll", name: "First Toll", category: "Encounter", description: "Defeat Kethar, Iron Cantor in The Sunken Bellfoundry.", points: 25, now: 1, max: 1, earned: "2026-12-19", icon: 701, school: "holy" },
    { id: "furnace-breaker", name: "Furnace Breaker", category: "Encounter", description: "Interrupt Mourning Hymn six times across raid pulls.", points: 20, now: 4, max: 6, earned: null, icon: 702, school: "fire" },
    { id: "cold-step-master", name: "Unscathed Step", category: "Mastery", description: "Avoid every Slag Pool tick during a full encounter.", points: 30, now: 1, max: 1, earned: "2026-12-20", icon: 703, school: "frost" },
    { id: "deep-seams", name: "Deep Seams", category: "Mastery", description: "Maintain Open Seam for 90% of a boss phase.", points: 15, now: 72, max: 90, earned: null, icon: 704, school: "blood" },
    { id: "vault-cartographer", name: "Bellfoundry Survey", category: "Exploration", description: "Discover all seven foundry chambers.", points: 10, now: 5, max: 7, earned: null, icon: 705, school: "nature" },
    { id: "quiet-nave", name: "Silent Nave", category: "Exploration", description: "Complete an intermission without losing a single ally.", points: 15, now: 1, max: 1, earned: "2026-12-21", icon: 706, school: "shadow" },
  ];
}

let achItems = createInitialAchievements();
let achCategory = "all";
const achEl = document.getElementById("char-achievements");
const achStatus = document.getElementById("ach-live-status");

function refreshAchievements() {
  renderAchievements(achEl, { category: achCategory, items: achItems });
}

document.getElementById("ach-category-seg").addEventListener("click", (event) => {
  const btn = event.target.closest("[data-ach-cat]");
  if (!btn) return;
  achCategory = btn.dataset.achCat;
  for (const b of event.currentTarget.querySelectorAll("button")) {
    b.setAttribute("aria-pressed", String(b === btn));
  }
  refreshAchievements();
});

let achTimer = 0;
function startAchDemo() {
  if (achTimer) clearInterval(achTimer);
  achItems = createInitialAchievements();
  achStatus.textContent = "Tracking Furnace Breaker progress";
  achStatus.dataset.tone = "neutral";
  refreshAchievements();
  achTimer = setInterval(() => {
    if (document.hidden) return;
    const live = achItems.find((a) => a.id === "furnace-breaker");
    if (!live || live.earned) {
      clearInterval(achTimer);
      achTimer = 0;
      return;
    }
    live.now = Math.min(live.max, live.now + 1);
    if (live.now >= live.max) {
      live.earned = "2026-12-22";
      achStatus.textContent = "Earned: Furnace Breaker (+20 points)";
      achStatus.dataset.tone = "success";
      clearInterval(achTimer);
      achTimer = 0;
    } else {
      achStatus.textContent = `Furnace Breaker: ${live.now} of ${live.max}`;
    }
    refreshAchievements();
  }, 1400);
}

document.getElementById("btn-ach-replay").addEventListener("click", startAchDemo);
startAchDemo();

const repEl = document.getElementById("char-reputation");

function awardStanding(amount) {
  for (const f of factions) {
    if (!f.nextStanding) continue;
    f.now += amount;
    while (f.now >= f.max && f.nextStanding) {
      f.now -= f.max;
      const idx = STANDING_ORDER.indexOf(f.standing) + 1;
      f.standing = STANDING_ORDER[idx];
      f.max = STANDING_MAX[f.standing];
      f.nextStanding = STANDING_ORDER[idx + 1] ?? null;
      if (!f.nextStanding) f.now = f.max;
    }
  }
  renderReputation(repEl, factions);
  updateSheets();
}

document.getElementById("btn-rep-gain").addEventListener("click", () => awardStanding(350));
document.getElementById("btn-rep-reset").addEventListener("click", () => {
  factions = createInitialReputation();
  renderReputation(repEl, factions);
  updateSheets();
});

renderReputation(repEl, factions);

const xpEl = document.getElementById("char-xp");
let xpRested = 900;
let xpModel = { level: 1, now: 1200, max: 3000, rested: xpRested };

function showXp(gain = 0) {
  renderXp(xpEl, { ...xpModel, rested: xpRested, gain });
}

showXp();

function applyXpGain(amount) {
  const bonus = xpRested > 0 ? Math.min(amount, xpRested) : 0;
  const total = amount + bonus;
  xpRested = Math.max(0, xpRested - bonus);
  xpModel.now += total;
  while (xpModel.now >= xpModel.max) {
    xpModel.now -= xpModel.max;
    xpModel.level += 1;
    xpModel.max = Math.round(xpModel.max * 1.18);
  }
  showXp(total);
}

document.getElementById("btn-xp-grant").addEventListener("click", () => applyXpGain(900));

const restedBtn = document.getElementById("btn-xp-rested");
restedBtn.addEventListener("click", () => {
  xpRested = xpRested > 0 ? 0 : 900;
  restedBtn.setAttribute("aria-pressed", String(xpRested > 0));
  showXp();
});

const dockBtn = document.getElementById("btn-xp-dock");
dockBtn.addEventListener("click", () => {
  const pinned = xpEl.dataset.edge === "bottom";
  if (pinned) delete xpEl.dataset.edge;
  else xpEl.dataset.edge = "bottom";
  dockBtn.setAttribute("aria-pressed", String(!pinned));
  dockBtn.textContent = pinned ? "Pin bottom edge" : "Unpin bottom edge";
});

const attrEl = document.getElementById("char-attributes");
const attrStatus = document.getElementById("attr-status");
mountAttributes(
  attrEl,
  {
    pool: 6,
    attributes: [
      { id: "power", name: "Power", value: 48, effects: [{ perPoint: 14, label: "attack power" }, { perPoint: 0.2, unit: "%", label: "crit" }] },
      { id: "grit", name: "Grit", value: 52, effects: [{ perPoint: 180, label: "health" }, { perPoint: 0.3, unit: "%", label: "mitigation" }] },
      { id: "focus", name: "Focus", value: 36, effects: [{ perPoint: 0.4, unit: "%", label: "attack speed" }, { perPoint: 2, label: "max energy" }] },
      { id: "resolve", name: "Resolve", value: 41, effects: [{ perPoint: 0.5, unit: "%", label: "ward strength" }, { perPoint: 0.2, unit: "%", label: "heal taken" }] },
    ],
  },
  {
    onStage(state) {
      const staged = Object.values(state.staged).reduce((s, n) => s + n, 0);
      attrStatus.textContent = staged > 0 ? `${staged} ${staged === 1 ? "point" : "points"} staged` : "Adjust steppers to preview gains";
      attrStatus.dataset.tone = staged > 0 ? "success" : "neutral";
    },
    onConfirm(changed) {
      const total = changed.reduce((s, c) => s + c.added, 0);
      attrStatus.textContent = `Committed ${total} ${total === 1 ? "point" : "points"}`;
      attrStatus.dataset.tone = "success";
    },
  },
);

let lastXpAt = 0;
const sim = runEncounter({
  seed: 42,
  onFrame(state) {
    if (state.time - lastXpAt >= 2.2) {
      lastXpAt = state.time;
      applyXpGain(120);
    }
  },
});

sim.encounter.on("xp", (ev) => applyXpGain(ev.amount));
sim.encounter.on("level", () => {
  xpModel.level = Math.max(xpModel.level, sim.encounter.state.xp.level);
  showXp();
});

const cpRoot = document.getElementById("game-character-preview");
const cpSheet = document.getElementById("char-preview-sheet");
const cpEquipHost = document.getElementById("char-preview-equip");
const cpBagHost = document.getElementById("char-preview-bag");

const CP_SLOTS = [
  { id: "weapon", label: "Weapon", side: "right" },
  { id: "finger", label: "Finger", side: "right" },
  { id: "trinket", label: "Trinket", side: "right" },
];

function makeCpInitial() {
  return {
    equipped: {
      weapon: { id: "cp-w-old", name: "Hammer of Cold Iron", icon: 605, rarity: "rare", slot: "weapon", level: 61, stats: [{ name: "Power", value: 62 }, { name: "Crit", value: 34 }, { name: "Haste", value: 20 }], text: "", count: 1, price: 600, school: "frost", equipped: true },
      finger: { id: "cp-f-old", name: "Slag Seal", icon: 604, rarity: "uncommon", slot: "finger", level: 60, stats: [{ name: "Power", value: 24 }, { name: "Crit", value: 18 }, { name: "Resolve", value: 16 }], text: "", count: 1, price: 240, school: "nature", equipped: true },
      trinket: null,
    },
    bag: [
      { id: "cp-w-new", name: "Vesper Bellhammer", icon: 605, rarity: "legendary", slot: "weapon", level: 64, stats: [{ name: "Power", value: 94 }, { name: "Crit", value: 62 }, { name: "Haste", value: 12 }], text: "", count: 1, price: 2100, school: "fire", isNew: true, upgrade: true },
      { id: "cp-f-new", name: "Cantor's Iron Signet", icon: 604, rarity: "epic", slot: "finger", level: 63, stats: [{ name: "Power", value: 52 }, { name: "Crit", value: 38 }, { name: "Resolve", value: 24 }], text: "", count: 1, price: 780, school: "shadow", upgrade: true },
      { id: "cp-t-new", name: "Core of the Sunken Nave", icon: 606, rarity: "mythic", slot: "trinket", level: 65, stats: [{ name: "Power", value: 128 }, { name: "Crit", value: 84 }, { name: "Resolve", value: 64 }], text: "", count: 1, price: 4800, school: "holy", isNew: true, upgrade: true },
    ],
    previewIdx: -1,
  };
}

let cpState = makeCpInitial();

function buildCpSheet(eq) {
  const totals = { Power: 0, Crit: 0, Haste: 0, Resolve: 0 };
  let ilvlSum = 0;
  let ilvlCount = 0;
  for (const s of CP_SLOTS) {
    const it = eq[s.id];
    if (!it) continue;
    ilvlCount += 1;
    ilvlSum += it.level;
    for (const st of it.stats) totals[st.name] = (totals[st.name] || 0) + st.value;
  }
  const critRating = 980 + totals.Crit;
  const hasteRating = 720 + totals.Haste;
  const wardRating = 580 + totals.Resolve;
  return {
    name: "Corvin",
    className: "Kilnblade",
    who: "var(--sd-extra)",
    level: 60,
    itemLevel: ilvlCount ? Math.round(ilvlSum / ilvlCount) : 0,
    primary: [
      { id: "power", name: "Power", value: 1120 + totals.Power },
      { id: "focus", name: "Focus", value: 740 + totals.Haste },
      { id: "resolve", name: "Resolve", value: 890 + totals.Resolve },
    ],
    secondary: [
      { id: "crit", name: "Crit chance", rating: critRating, percent: Number((8 + critRating / 55).toFixed(1)), description: "Chance for direct hits to crit." },
      { id: "haste", name: "Attack speed", rating: hasteRating, percent: Number((4 + hasteRating / 64).toFixed(1)), description: "Reduces cast times." },
      { id: "ward", name: "Ward strength", rating: wardRating, percent: Number((6 + wardRating / 76).toFixed(1)), description: "Increases absorb barriers." },
    ],
    reputation: [],
    currency: [],
  };
}

function cpDeltas(item) {
  const cur = buildCpSheet(cpState.equipped);
  const nxt = buildCpSheet({ ...cpState.equipped, [item.slot]: item });
  const deltas = {};
  for (let i = 0; i < cur.primary.length; i++) {
    const d = nxt.primary[i].value - cur.primary[i].value;
    if (d) deltas[cur.primary[i].id] = d;
  }
  for (let i = 0; i < cur.secondary.length; i++) {
    const d = nxt.secondary[i].rating - cur.secondary[i].rating;
    if (d) deltas[cur.secondary[i].id] = d;
  }
  return deltas;
}

for (const def of CP_SLOTS) {
  const wrap = document.createElement("div");
  wrap.className = "flex flex-col items-center gap-1";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-item";
  btn.dataset.size = "compact";
  btn.dataset.equipSlot = def.id;
  btn.dataset.slotLabel = def.label;
  const lbl = document.createElement("span");
  lbl.className = "text-3xs text-fg-muted";
  lbl.textContent = def.label;
  wrap.append(btn, lbl);
  cpEquipHost.append(wrap);
}

const cpBagBtns = cpState.bag.map((_, idx) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-item";
  btn.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") cpPreview(idx);
  });
  btn.addEventListener("pointerleave", cpClear);
  btn.addEventListener("focus", () => cpPreview(idx));
  btn.addEventListener("blur", cpClear);
  btn.addEventListener("click", () => cpEquip(idx));
  cpBagHost.append(btn);
  return btn;
});

function syncCp() {
  renderEquip(cpEquipHost, { equipped: cpState.equipped, slots: CP_SLOTS }, 0);
  renderSheet(cpSheet, buildCpSheet(cpState.equipped));
  cpBagBtns.forEach((btn, i) => renderItem(btn, cpState.bag[i], 0));
}

function cpClear() {
  cpState.previewIdx = -1;
  clearItemLink(cpRoot);
  renderEquipPreview(cpSheet, null, { equipped: cpState.equipped, equipHost: cpEquipHost, sheetHost: cpSheet });
}

function cpPreview(idx) {
  const item = cpState.bag[idx];
  if (!item) {
    cpClear();
    return;
  }
  cpState.previewIdx = idx;
  renderEquipPreview(cpSheet, item, {
    equipped: cpState.equipped,
    equipHost: cpEquipHost,
    sheetHost: cpSheet,
    deltas: cpDeltas(item),
  });
  const toEl = cpEquipHost.querySelector(`.sd-game-item[data-equip-slot="${item.slot}"]`);
  if (toEl) showItemLink(cpBagBtns[idx], toEl, { root: cpRoot });
}

function cpEquip(idx) {
  const item = cpState.bag[idx];
  if (!item) return;
  const slotId = item.slot;
  const prev = cpState.equipped[slotId];
  const fromEl = cpBagBtns[idx];
  const toEl = cpEquipHost.querySelector(`.sd-game-item[data-equip-slot="${slotId}"]`);
  const fromRect = fromEl?.getBoundingClientRect();
  const toRect = toEl?.getBoundingClientRect();
  cpState.equipped[slotId] = { ...item, equipped: true, isNew: false, upgrade: false };
  cpState.bag[idx] = prev ? { ...prev, equipped: false, isNew: false } : null;
  cpClear();
  syncCp();
  if (fromEl && toEl && fromRect && toRect) {
    flyItem(fromEl, toEl, cpState.equipped[slotId], { root: cpRoot, startRect: fromRect, targetRect: toRect });
    if (prev) flyItem(toEl, fromEl, cpState.bag[idx], { root: cpRoot, startRect: toRect, targetRect: fromRect });
  }
}

document.getElementById("btn-cp-preview").addEventListener("click", () => cpPreview(0));
document.getElementById("btn-cp-equip").addEventListener("click", () => cpEquip(cpState.previewIdx >= 0 ? cpState.previewIdx : 0));
document.getElementById("btn-cp-clear").addEventListener("click", cpClear);
document.getElementById("btn-cp-reset").addEventListener("click", () => {
  cpState = makeCpInitial();
  cpClear();
  syncCp();
});

syncCp();
