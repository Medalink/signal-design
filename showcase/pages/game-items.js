import { mountLibrary } from "../library.js";
import { runEncounter } from "../game/run.js";
import { encounterSpec } from "../game/encounter.js";
import {
  EQUIP_SLOTS,
  animateBagSort,
  captureBagPositions,
  clearItemLink,
  flyItem,
  hideItemTooltip,
  mountEquipFigure,
  renderBag,
  renderCraft,
  renderCurrency,
  renderEquip,
  renderEquipPreview,
  renderItem,
  renderItemTooltip,
  renderLoot,
  renderLootRoll,
  renderVendor,
  showItemLink,
  showItemTooltip,
  sortBagItems,
} from "../../src/js/game/item.js";

mountLibrary();

const BAG_CAPACITY = 24;
const RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];
const PARTY_NAMES = ["Braska", "Maren", "Oswin", "Tamsin"];

let nextUid = 1;
const uid = (prefix) => `${prefix}-${nextUid++}`;

function cloneItem(template, overrides = {}) {
  return {
    ...template,
    stats: (template.stats || []).map((s) => ({ ...s })),
    id: overrides.id ?? uid(template.id),
    ...overrides,
  };
}

const CATALOG = [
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

const byTemplateId = (id) => CATALOG.find((it) => it.id === id) || CATALOG[0];

const equipped = {
  head: cloneItem(byTemplateId("kiln-helm"), { equipped: true, bound: true }),
  neck: cloneItem(byTemplateId("bell-chain"), { equipped: true, bound: true }),
  shoulders: cloneItem(byTemplateId("ash-wrap"), { equipped: true, bound: true }),
  chest: cloneItem(byTemplateId("slag-cuirass"), { equipped: true, bound: true }),
  wrist: cloneItem(byTemplateId("verdigris-clasp"), { equipped: true, bound: true }),
  hands: cloneItem(byTemplateId("iron-grips"), { equipped: true, bound: true }),
  waist: cloneItem(byTemplateId("foundry-belt"), { equipped: true, bound: true }),
  legs: cloneItem(byTemplateId("chime-tread"), { equipped: true, bound: true }),
  feet: cloneItem(byTemplateId("rivet-boots"), { equipped: true, bound: true }),
  finger: cloneItem(byTemplateId("cantor-signet"), { equipped: true, bound: true, stats: [{ name: "Power", value: 38 }, { name: "Crit", value: 24 }, { name: "Resolve", value: 20 }] }),
  trinket: null,
  weapon: cloneItem(byTemplateId("vesper-maul"), { equipped: true, bound: true, rarity: "rare", name: "Hammer of Cold Iron", level: 61, stats: [{ name: "Power", value: 62 }, { name: "Crit", value: 34 }, { name: "Haste", value: 20 }] }),
};

const bagItems = new Array(BAG_CAPACITY).fill(null);
[
  cloneItem(byTemplateId("vesper-maul"), { isNew: true, upgrade: true }),
  cloneItem(byTemplateId("nave-heart"), { isNew: true, upgrade: true, bound: false }),
  cloneItem(byTemplateId("cantor-signet"), { upgrade: true }),
  cloneItem(byTemplateId("slag-ingot"), { count: 12 }),
  cloneItem(byTemplateId("soot-vial"), { count: 5, cooldown: { start: 0, end: 8 } }),
  cloneItem(byTemplateId("ash-wrap"), { bound: true }),
  cloneItem(byTemplateId("chime-tread")),
  cloneItem(byTemplateId("verdigris-clasp"), { count: 1 }),
  cloneItem(encounterSpec.vendorItems[0]),
  cloneItem(encounterSpec.vendorItems[1]),
].forEach((item, i) => {
  bagItems[i] = item;
});

let purse = 2650;
let bagQuery = "";
let selectedIndex = 0;
let liftedIndex = -1;
let dropIndex = -1;
let dropAction = null;
let activeEquipSlot = null;
let lootDrops = [
  cloneItem(byTemplateId("vesper-maul"), { isNew: true, upgrade: true }),
  cloneItem(byTemplateId("cantor-signet"), { isNew: true, upgrade: true }),
  cloneItem(byTemplateId("slag-ingot"), { count: 4 }),
];

let vendorState = {
  tab: "goods",
  goods: [
    { ...cloneItem(byTemplateId("soot-vial"), { count: 1, price: 65 }), stock: 12 },
    { ...cloneItem(byTemplateId("slag-ingot"), { count: 1, price: 45 }), stock: 24 },
    { ...cloneItem(byTemplateId("chime-tread"), { price: 320 }), stock: 2 },
    { ...cloneItem(byTemplateId("cantor-signet"), { price: 780 }), stock: 1 },
    { ...cloneItem(byTemplateId("nave-heart"), { price: 4800 }), stock: 1 },
  ],
  buyback: [cloneItem(encounterSpec.vendorItems[2], { soldPrice: 270 })],
  purse,
};

let rollCursor = 0;
const ROLL_POOL = ["nave-heart", "vesper-maul", "cantor-signet", "kiln-helm"];
let rollState = null;

function startNextRoll(now) {
  const tmpl = byTemplateId(ROLL_POOL[rollCursor % ROLL_POOL.length]);
  rollCursor += 1;
  rollState = {
    item: cloneItem(tmpl, { upgrade: true }),
    start: now,
    end: now + 15,
    choice: null,
    resolved: false,
    revealStart: now,
    results: [],
  };
}

const craftState = {
  recipes: [
    {
      id: "r-ingot-wrap",
      output: cloneItem(byTemplateId("ash-wrap"), { name: "Tempered Foundry Mantle", rarity: "rare", level: 63 }),
      castTime: 2.2,
      materials: [
        { id: "m-slag", name: "Tempered Slag Ingot", icon: 601, rarity: "common", need: 4, have: 12 },
        { id: "m-phial", name: "Soot-Sealed Phial", icon: 608, rarity: "common", need: 2, have: 5 },
      ],
    },
    {
      id: "r-cantor-band",
      output: cloneItem(byTemplateId("cantor-signet"), { name: "Furnace-Sealed Signet", rarity: "epic", level: 64 }),
      castTime: 2.8,
      materials: [
        { id: "m-slag", name: "Tempered Slag Ingot", icon: 601, rarity: "common", need: 8, have: 12 },
        { id: "m-dust", name: "Resonant Bell Dust", icon: 606, rarity: "rare", need: 3, have: 1 },
      ],
    },
    {
      id: "r-bellhammer",
      output: cloneItem(byTemplateId("vesper-maul"), { name: "Forged Vesper Maul", rarity: "legendary", level: 65 }),
      castTime: 3.4,
      materials: [
        { id: "m-slag", name: "Tempered Slag Ingot", icon: 601, rarity: "common", need: 16, have: 12 },
        { id: "m-core", name: "Quenched Nave Core", icon: 606, rarity: "mythic", need: 1, have: 1 },
      ],
    },
  ],
  selectedId: "r-ingot-wrap",
  casting: null,
  lastCraftedId: null,
};

let clock = 0;

function isEquippable(item) {
  return Boolean(item && EQUIP_SLOTS.some((s) => s.id === item.slot));
}

function getCompareTarget(item) {
  return item && isEquippable(item) ? equipped[item.slot] : null;
}

function setStatus(text) {
  const el = document.getElementById("bag-status");
  if (el && el.textContent !== text) el.textContent = text;
}

function announceAction(idx) {
  const item = bagItems[idx];
  if (liftedIndex >= 0) {
    const lifted = bagItems[liftedIndex];
    if (!lifted) return;
    if (idx === liftedIndex) {
      setStatus(`Lifted ${lifted.name}. Use arrows to pick a destination, Space to place, Escape to cancel.`);
      return;
    }
    if (!item) {
      setStatus(`Move ${lifted.name} to empty slot ${idx + 1}. Press Space to drop.`);
    } else if (canStack(lifted, item)) {
      setStatus(`Stack ${lifted.name} onto ${item.name} (${item.count} → ${item.count + lifted.count}). Press Space to merge.`);
    } else {
      setStatus(`Swap ${lifted.name} with ${item.name}. Press Space to swap.`);
    }
    return;
  }
  if (!item) {
    setStatus(`Empty slot ${idx + 1}. Focus an item and press Space to lift.`);
    return;
  }
  const hints = ["Space to lift"];
  if (isEquippable(item)) hints.push("E to equip");
  if (item.count > 1) hints.push("S to split");
  hints.push("Delete to destroy");
  setStatus(`${item.name} (${item.rarity}, level ${item.level}). ${hints.join(" · ")}.`);
}

function canStack(a, b) {
  if (!a || !b || a === b) return false;
  const max = b.maxStack ?? 20;
  return a.name === b.name && a.rarity === b.rarity && max > 1 && b.count < max;
}

function computeDropAction(fromIdx, toIdx) {
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return null;
  const src = bagItems[fromIdx];
  const dst = bagItems[toIdx];
  if (!src) return null;
  if (!dst) return "move";
  if (canStack(src, dst)) return "stack";
  return "swap";
}

function addToBag(item) {
  const existingIdx = bagItems.findIndex((it) => it && canStack(item, it));
  if (existingIdx >= 0) {
    const slot = bagItems[existingIdx];
    const max = slot.maxStack ?? 20;
    const room = max - slot.count;
    const add = Math.min(room, item.count || 1);
    slot.count += add;
    if ((item.count || 1) - add <= 0) {
      syncAll();
      return existingIdx;
    }
    item = { ...item, count: (item.count || 1) - add };
  }
  const emptyIdx = bagItems.findIndex((it) => !it);
  if (emptyIdx < 0) {
    setStatus("Bag is full. Sell or destroy an item first.");
    return -1;
  }
  bagItems[emptyIdx] = cloneItem(item, { isNew: true });
  syncAll();
  const cell = bagGrid.querySelector(`[data-index="${emptyIdx}"]`);
  cell?.animate?.(
    [{ transform: "scale(0.84)" }, { transform: "scale(1.12)", offset: 0.45 }, { transform: "scale(1)" }],
    { duration: 260, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
  );
  return emptyIdx;
}

function performPlace(fromIdx, toIdx) {
  const action = computeDropAction(fromIdx, toIdx);
  if (!action) return;
  const src = bagItems[fromIdx];
  const dst = bagItems[toIdx];
  if (action === "move") {
    bagItems[toIdx] = src;
    bagItems[fromIdx] = null;
    setStatus(`Moved ${src.name} to slot ${toIdx + 1}.`);
  } else if (action === "stack") {
    const max = dst.maxStack ?? 20;
    const move = Math.min(max - dst.count, src.count);
    dst.count += move;
    src.count -= move;
    if (src.count <= 0) bagItems[fromIdx] = null;
    setStatus(`Stacked ${dst.name} (${dst.count}).`);
  } else {
    bagItems[toIdx] = src;
    bagItems[fromIdx] = dst;
    setStatus(`Swapped ${src.name} with ${dst.name}.`);
  }
  selectedIndex = toIdx;
  liftedIndex = -1;
  dropIndex = -1;
  dropAction = null;
  syncAll();
  bagGrid.querySelector(`[data-index="${selectedIndex}"]`)?.focus({ preventScroll: true });
}

function equipFromBag(idx) {
  const item = bagItems[idx];
  if (!isEquippable(item)) {
    setStatus(item ? `${item.name} cannot be equipped.` : "Select an equippable item first.");
    return;
  }
  const slotId = item.slot;
  const prevWorn = equipped[slotId];
  equipped[slotId] = { ...item, equipped: true, isNew: false, upgrade: false };
  bagItems[idx] = prevWorn ? { ...prevWorn, equipped: false, isNew: false } : null;
  activeEquipSlot = slotId;
  liftedIndex = -1;
  dropIndex = -1;
  dropAction = null;
  setStatus(`Equipped ${item.name} in ${slotId}.`);
  syncAll();
}

function unequipSlot(slotId) {
  const item = equipped[slotId];
  if (!item) return;
  const emptyIdx = bagItems.findIndex((it) => !it);
  if (emptyIdx < 0) {
    setStatus("No free bag slot to unequip into.");
    return;
  }
  bagItems[emptyIdx] = { ...item, equipped: false, isNew: false };
  equipped[slotId] = null;
  activeEquipSlot = slotId;
  setStatus(`Unequipped ${item.name} to slot ${emptyIdx + 1}.`);
  syncAll();
}

function sellFromBag(idx) {
  const item = bagItems[idx];
  if (!item) return;
  const value = item.price * Math.max(1, item.count || 1);
  purse = Math.round((purse + value) * 100) / 100;
  vendorState.purse = purse;
  vendorState.buyback.unshift({ ...item, soldPrice: value, isNew: false });
  if (vendorState.buyback.length > 8) vendorState.buyback.pop();
  bagItems[idx] = null;
  liftedIndex = -1;
  dropIndex = -1;
  dropAction = null;
  setStatus(`Sold ${item.name}. Buy-back updated.`);
  syncAll();
  renderCurrency(currencyDemoEl, purse, { showZero: true, label: "Purse" });
}

const rarityRow = document.getElementById("items-rarity-row");
const raritySlots = RARITIES.map((rarity) => {
  const sample = CATALOG.find((i) => i.rarity === rarity);
  const col = document.createElement("div");
  col.className = "flex flex-col items-center gap-2";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-item";
  const lbl = document.createElement("span");
  lbl.className = "text-2xs font-medium";
  lbl.dataset.rarity = rarity;
  lbl.style.color = "var(--tone)";
  lbl.textContent = rarity[0].toUpperCase() + rarity.slice(1);
  const item = cloneItem(sample, { count: 1 });
  renderItem(btn, item, 0);
  wireTip(btn, () => item);
  col.append(btn, lbl);
  rarityRow.append(col);
  return { btn, item };
});

const statesGrid = document.getElementById("items-states-grid");
const cooldownItem = cloneItem(byTemplateId("soot-vial"), { count: 3, cooldown: { start: 0, end: 6 } });
const stateSpecs = [
  { label: "New item", item: cloneItem(byTemplateId("ash-wrap"), { isNew: true }) },
  { label: "Bound", item: cloneItem(byTemplateId("kiln-helm"), { bound: true }) },
  { label: "Equipped", item: cloneItem(byTemplateId("slag-cuirass"), { equipped: true, bound: true }) },
  { label: "Upgrade", item: cloneItem(byTemplateId("cantor-signet"), { upgrade: true }) },
  { label: "All marks", item: cloneItem(byTemplateId("vesper-maul"), { isNew: true, bound: true, upgrade: true }) },
  { label: "Stack", item: cloneItem(byTemplateId("slag-ingot"), { count: 14 }) },
  { label: "Cooldown", item: cooldownItem },
  { label: "Empty", item: null },
];
const stateSlots = stateSpecs.map((spec) => {
  const cell = document.createElement("div");
  cell.className = "flex flex-col items-start gap-2";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-item";
  renderItem(btn, spec.item, 0);
  if (spec.item) wireTip(btn, () => spec.item);
  const cap = document.createElement("span");
  cap.className = "text-2xs text-fg-muted";
  cap.textContent = spec.label;
  cell.append(btn, cap);
  statesGrid.append(cell);
  return { btn, item: spec.item };
});

const tipHost = document.getElementById("items-tooltip-host");
const tipModeBtn = document.getElementById("btn-tip-mode");
const tipReqBtn = document.getElementById("btn-tip-req");
let tipCompare = true;
let tipUnmet = false;

function drawTipDemo() {
  const item = cloneItem(byTemplateId("vesper-maul"), {
    isNew: true,
    upgrade: true,
    requirement: { label: tipUnmet ? "Requires level 65" : "Requires level 60", met: !tipUnmet },
  });
  renderItemTooltip(tipHost, item, {
    compare: tipCompare ? equipped.weapon : null,
    hint: "Space to lift · E to equip",
  });
}

tipModeBtn.addEventListener("click", () => {
  tipCompare = !tipCompare;
  tipModeBtn.setAttribute("aria-pressed", String(tipCompare));
  tipModeBtn.textContent = tipCompare ? "Show comparison" : "Show single";
  drawTipDemo();
});

tipReqBtn.addEventListener("click", () => {
  tipUnmet = !tipUnmet;
  tipReqBtn.setAttribute("aria-pressed", String(tipUnmet));
  drawTipDemo();
});

function wireTip(el, getItem) {
  el.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse" || draggingFrom >= 0) return;
    const item = getItem();
    if (item) showItemTooltip(el, item, { compare: getCompareTarget(item) });
  });
  el.addEventListener("pointerleave", () => hideItemTooltip());
  el.addEventListener("focus", () => {
    if (!el.matches(":focus-visible") || liftedIndex >= 0) return;
    const item = getItem();
    if (item) showItemTooltip(el, item, { compare: getCompareTarget(item) });
  });
  el.addEventListener("blur", () => hideItemTooltip());
}

const bagHost = document.getElementById("bag-host");
const bagGrid = document.getElementById("bag-grid");
const searchInput = document.getElementById("bag-search-input");
let draggingFrom = -1;
let dragGhost = null;

function bagColumns() {
  const cols = getComputedStyle(bagGrid).gridTemplateColumns.split(" ").filter(Boolean).length;
  return Math.max(1, cols || 6);
}

searchInput.addEventListener("input", () => {
  bagQuery = searchInput.value;
  renderBag(bagHost, { items: bagItems, capacity: BAG_CAPACITY, query: bagQuery, selectedIndex, liftedIndex, dropIndex, dropAction }, clock);
});

document.getElementById("btn-bag-sort").addEventListener("click", () => {
  const before = captureBagPositions(bagGrid);
  const sorted = sortBagItems(bagItems);
  for (let i = 0; i < BAG_CAPACITY; i++) bagItems[i] = sorted[i];
  liftedIndex = -1;
  dropIndex = -1;
  dropAction = null;
  renderBag(bagHost, { items: bagItems, capacity: BAG_CAPACITY, query: bagQuery, selectedIndex, liftedIndex, dropIndex, dropAction }, clock);
  animateBagSort(bagGrid, before);
  setStatus("Bag sorted by rarity, slot and level.");
});

document.getElementById("btn-bag-loot").addEventListener("click", () => {
  const pick = CATALOG[Math.floor((clock * 11 + nextUid) % CATALOG.length)];
  const idx = addToBag(cloneItem(pick, { count: pick.maxStack ? 2 : 1 }));
  if (idx >= 0) setStatus(`Looted ${bagItems[idx].name}.`);
});

document.getElementById("btn-bag-equip").addEventListener("click", () => equipFromBag(selectedIndex));
document.getElementById("btn-bag-sell").addEventListener("click", () => sellFromBag(selectedIndex));

const splitDlg = document.getElementById("dlg-split");
const splitInput = document.getElementById("split-amount");
const splitSummary = document.getElementById("split-item-summary");
let splitSourceIdx = -1;

function openSplitDialog(idx) {
  const item = bagItems[idx];
  if (!item || item.count <= 1) {
    setStatus("Only stacks of 2 or more can be split.");
    return;
  }
  splitSourceIdx = idx;
  splitSummary.textContent = `${item.name} (${item.count} in stack).`;
  splitInput.max = String(item.count - 1);
  splitInput.value = String(Math.floor(item.count / 2));
  splitDlg.showModal();
  splitInput.focus();
  splitInput.select();
}

document.getElementById("btn-bag-split").addEventListener("click", () => openSplitDialog(selectedIndex));

document.getElementById("form-split").addEventListener("submit", (e) => {
  e.preventDefault();
  const src = bagItems[splitSourceIdx];
  const amount = Math.max(1, Math.min((src?.count ?? 1) - 1, Number(splitInput.value) || 1));
  const emptyIdx = bagItems.findIndex((it) => !it);
  if (!src || emptyIdx < 0) {
    setStatus("Need a free slot to split this stack.");
    splitDlg.close();
    return;
  }
  src.count -= amount;
  bagItems[emptyIdx] = cloneItem(src, { count: amount, isNew: true });
  setStatus(`Split ${amount} ${src.name} to slot ${emptyIdx + 1}.`);
  splitDlg.close();
  syncAll();
});

const destroyDlg = document.getElementById("dlg-destroy");
const destroyName = document.getElementById("destroy-item-name");
const destroyPhrase = document.getElementById("destroy-phrase");
const destroyInput = document.getElementById("destroy-confirm-input");
const destroySubmit = document.getElementById("btn-destroy-submit");
let destroyTargetIdx = -1;
let expectedPhrase = "";

function openDestroyDialog(idx) {
  const item = bagItems[idx];
  if (!item) return;
  destroyTargetIdx = idx;
  expectedPhrase = item.name;
  destroyName.textContent = item.name;
  destroyPhrase.textContent = expectedPhrase;
  destroyInput.value = "";
  destroySubmit.disabled = true;
  destroyDlg.showModal();
  destroyInput.focus();
}

document.getElementById("btn-bag-destroy").addEventListener("click", () => openDestroyDialog(selectedIndex));

destroyInput.addEventListener("input", () => {
  destroySubmit.disabled = destroyInput.value.trim() !== expectedPhrase;
});

document.getElementById("form-destroy").addEventListener("submit", (e) => {
  e.preventDefault();
  if (destroyInput.value.trim() !== expectedPhrase) return;
  const item = bagItems[destroyTargetIdx];
  bagItems[destroyTargetIdx] = null;
  liftedIndex = -1;
  dropIndex = -1;
  dropAction = null;
  setStatus(`Destroyed ${item?.name ?? "item"}.`);
  destroyDlg.close();
  syncAll();
});

bagGrid.addEventListener("keydown", (e) => {
  const cell = e.target.closest?.(".sd-game-item");
  if (!cell) return;
  const idx = Number(cell.dataset.index);
  const cols = bagColumns();
  let next = idx;
  if (e.key === "ArrowRight") next = Math.min(BAG_CAPACITY - 1, idx + 1);
  else if (e.key === "ArrowLeft") next = Math.max(0, idx - 1);
  else if (e.key === "ArrowDown") next = Math.min(BAG_CAPACITY - 1, idx + cols);
  else if (e.key === "ArrowUp") next = Math.max(0, idx - cols);
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = BAG_CAPACITY - 1;
  else if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    hideItemTooltip();
    if (liftedIndex < 0) {
      if (bagItems[idx]) {
        liftedIndex = idx;
        selectedIndex = idx;
        dropIndex = -1;
        dropAction = null;
        announceAction(idx);
        syncBag();
      }
    } else if (liftedIndex === idx) {
      liftedIndex = -1;
      dropIndex = -1;
      dropAction = null;
      setStatus("Item put back.");
      syncBag();
    } else {
      performPlace(liftedIndex, idx);
    }
    return;
  } else if (e.key === "Escape") {
    if (liftedIndex >= 0) {
      e.preventDefault();
      const origin = liftedIndex;
      liftedIndex = -1;
      dropIndex = -1;
      dropAction = null;
      selectedIndex = origin;
      setStatus("Cancelled move.");
      syncBag();
      bagGrid.querySelector(`[data-index="${origin}"]`)?.focus({ preventScroll: true });
    }
    return;
  } else if (e.key.toLowerCase() === "e") {
    e.preventDefault();
    equipFromBag(idx);
    return;
  } else if (e.key.toLowerCase() === "s") {
    e.preventDefault();
    openSplitDialog(idx);
    return;
  } else if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    openDestroyDialog(idx);
    return;
  } else {
    return;
  }
  e.preventDefault();
  selectedIndex = next;
  if (liftedIndex >= 0) {
    dropIndex = next;
    dropAction = computeDropAction(liftedIndex, next);
  }
  syncBag();
  announceAction(next);
  bagGrid.querySelector(`[data-index="${next}"]`)?.focus({ preventScroll: true });
});

bagGrid.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  const cell = e.target.closest?.(".sd-game-item");
  if (!cell) return;
  const idx = Number(cell.dataset.index);
  selectedIndex = idx;
  if (!bagItems[idx]) {
    syncBag();
    announceAction(idx);
    return;
  }
  draggingFrom = idx;
  const startX = e.clientX;
  const startY = e.clientY;
  let moved = false;

  const onMove = (ev) => {
    if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
    if (!moved) {
      moved = true;
      hideItemTooltip();
      liftedIndex = idx;
      dragGhost = cell.cloneNode(true);
      dragGhost.classList.add("sd-game-item-drag");
      dragGhost.removeAttribute("data-lifted");
      document.body.append(dragGhost);
    }
    dragGhost.style.left = `${ev.clientX}px`;
    dragGhost.style.top = `${ev.clientY}px`;
    const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.("#bag-grid .sd-game-item");
    if (under) {
      const targetIdx = Number(under.dataset.index);
      dropIndex = targetIdx;
      dropAction = computeDropAction(draggingFrom, targetIdx);
      announceAction(targetIdx);
    } else {
      dropIndex = -1;
      dropAction = null;
    }
    syncBag();
  };

  const onUp = (ev) => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    dragGhost?.remove();
    dragGhost = null;
    if (moved) {
      const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.("#bag-grid .sd-game-item");
      const targetIdx = under ? Number(under.dataset.index) : -1;
      if (targetIdx >= 0 && targetIdx !== draggingFrom) {
        performPlace(draggingFrom, targetIdx);
      } else {
        liftedIndex = -1;
        dropIndex = -1;
        dropAction = null;
        setStatus("Move cancelled.");
        syncBag();
      }
    } else {
      announceAction(idx);
      syncBag();
    }
    draggingFrom = -1;
  };

  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
});

bagGrid.addEventListener("pointerover", (e) => {
  if (e.pointerType !== "mouse" || draggingFrom >= 0) return;
  const cell = e.target.closest?.(".sd-game-item");
  if (!cell) return;
  const item = bagItems[Number(cell.dataset.index)];
  if (item) showItemTooltip(cell, item, { compare: getCompareTarget(item), hint: "Space to lift · Drag to move" });
});
bagGrid.addEventListener("pointerout", (e) => {
  if (!e.relatedTarget || !bagGrid.contains(e.relatedTarget)) hideItemTooltip();
});
bagGrid.addEventListener("focusin", (e) => {
  const cell = e.target.closest?.(".sd-game-item");
  if (!cell) return;
  const idx = Number(cell.dataset.index);
  selectedIndex = idx;
  const item = bagItems[idx];
  if (item && cell.matches(":focus-visible") && liftedIndex < 0) {
    showItemTooltip(cell, item, { compare: getCompareTarget(item), hint: "Space to lift · E to equip" });
  }
});
bagGrid.addEventListener("focusout", () => hideItemTooltip());

const equipHost = document.getElementById("equip-host");
const leftCol = document.getElementById("equip-col-left");
const rightCol = document.getElementById("equip-col-right");
for (const def of EQUIP_SLOTS) {
  const entry = document.createElement("div");
  entry.className = "sd-game-equip-entry";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-item";
  btn.dataset.equipSlot = def.id;
  btn.dataset.slotLabel = def.label;
  btn.addEventListener("click", () => unequipSlot(def.id));
  wireTip(btn, () => equipped[def.id]);
  const lbl = document.createElement("span");
  lbl.className = "sd-game-equip-slot-label";
  lbl.textContent = def.label;
  entry.append(btn, lbl);
  (def.side === "left" ? leftCol : rightCol).append(entry);
}
const figure = mountEquipFigure(document.getElementById("equip-figure"), equipped);

const lootHost = document.getElementById("loot-host");
lootHost.addEventListener("click", (e) => {
  const takeBtn = e.target.closest?.("[data-loot-take]");
  if (takeBtn) {
    const row = takeBtn.closest(".sd-game-loot-row");
    const key = row?.dataset.key;
    const idx = lootDrops.findIndex((it) => it.id === key);
    if (idx >= 0) {
      const [item] = lootDrops.splice(idx, 1);
      addToBag(item);
      renderLoot(lootHost, lootDrops, clock);
    }
    return;
  }
  if (e.target.closest?.("[data-loot-all]")) {
    while (lootDrops.length) {
      const next = lootDrops[0];
      if (addToBag(next) < 0) break;
      lootDrops.shift();
    }
    renderLoot(lootHost, lootDrops, clock);
  }
});

document.getElementById("btn-loot-refill").addEventListener("click", () => {
  lootDrops = [
    cloneItem(byTemplateId("nave-heart"), { isNew: true, upgrade: true }),
    cloneItem(byTemplateId("chime-tread"), { isNew: true }),
    cloneItem(byTemplateId("slag-ingot"), { count: 3 }),
  ];
  renderLoot(lootHost, lootDrops, clock);
});

const rollHost = document.getElementById("roll-host");
function resolveRoll(playerChoice) {
  if (!rollState || rollState.resolved) return;
  rollState.choice = playerChoice;
  rollState.resolved = true;
  rollState.revealStart = clock;
  const entries = [
    { unit: "Corvin (you)", choice: playerChoice, roll: playerChoice === "pass" ? 0 : 1 + Math.floor(((clock * 73 + nextUid * 19) % 99)) },
    ...PARTY_NAMES.map((name, i) => {
      const choice = i === 0 ? "greed" : i === 1 ? "pass" : i === 2 ? "need" : "greed";
      const roll = choice === "pass" ? 0 : 12 + Math.floor(((clock * 31 + i * 47 + rollCursor * 17) % 88));
      return { unit: name, choice, roll };
    }),
  ];
  const prio = { need: 2, greed: 1, pass: 0 };
  let best = null;
  for (const entry of entries) {
    if (entry.choice === "pass") continue;
    if (!best || prio[entry.choice] > prio[best.choice] || (prio[entry.choice] === prio[best.choice] && entry.roll > best.roll)) {
      best = entry;
    }
  }
  if (best) best.winner = true;
  rollState.results = entries;
  renderLootRoll(rollHost, rollState, clock);
}

rollHost.addEventListener("click", (e) => {
  const btn = e.target.closest?.("[data-roll-choice]");
  if (btn) resolveRoll(btn.dataset.rollChoice);
});
document.getElementById("btn-roll-restart").addEventListener("click", () => {
  startNextRoll(clock);
  renderLootRoll(rollHost, rollState, clock);
});

const vendorHost = document.getElementById("vendor-host");
vendorHost.addEventListener("click", (e) => {
  const tab = e.target.closest?.("[data-vendor-tab]");
  if (tab) {
    vendorState.tab = tab.dataset.vendorTab;
    renderVendor(vendorHost, vendorState, clock);
    return;
  }
  const btn = e.target.closest?.("[data-vendor-action]");
  if (!btn) return;
  const row = btn.closest(".sd-game-vendor-row");
  const panel = btn.closest("[data-vendor-panel]");
  const mode = panel?.dataset.vendorPanel;
  const list = mode === "buyback" ? vendorState.buyback : vendorState.goods;
  const rows = [...panel.querySelectorAll(".sd-game-vendor-row")];
  const idx = rows.indexOf(row);
  const item = list[idx];
  if (!item) return;
  const price = mode === "buyback" ? (item.soldPrice ?? item.price) : item.price;
  if (purse < price) return;
  if (addToBag(cloneItem(item, { count: 1, price: item.price })) < 0) return;
  purse = Math.round((purse - price) * 100) / 100;
  vendorState.purse = purse;
  if (mode === "buyback") {
    vendorState.buyback.splice(idx, 1);
  } else if (Number.isFinite(item.stock)) {
    item.stock = Math.max(0, item.stock - 1);
  }
  syncAll();
  renderCurrency(currencyDemoEl, purse, { showZero: true, label: "Purse" });
});

const currencyDemoEl = document.getElementById("currency-demo");
renderCurrency(currencyDemoEl, purse, { showZero: true, animate: false, label: "Purse" });
document.getElementById("btn-coin-gain").addEventListener("click", () => {
  purse = Math.round((purse + 1245) * 100) / 100;
  vendorState.purse = purse;
  renderCurrency(currencyDemoEl, purse, { showZero: true, label: "Purse" });
  renderVendor(vendorHost, vendorState, clock);
});
document.getElementById("btn-coin-spend").addEventListener("click", () => {
  purse = Math.max(0, Math.round((purse - 680) * 100) / 100);
  vendorState.purse = purse;
  renderCurrency(currencyDemoEl, purse, { showZero: true, label: "Purse" });
  renderVendor(vendorHost, vendorState, clock);
});
document.getElementById("btn-coin-sync").addEventListener("click", () => {
  renderCurrency(currencyDemoEl, vendorState.purse, { showZero: true, label: "Purse" });
});

const craftHost = document.getElementById("craft-host");
craftHost.addEventListener("click", (e) => {
  const recipeBtn = e.target.closest?.(".sd-game-craft-recipe");
  if (recipeBtn) {
    craftState.selectedId = recipeBtn.dataset.key;
    craftState.casting = null;
    renderCraft(craftHost, craftState, clock);
    return;
  }
  if (e.target.closest?.("[data-craft-action]")) {
    const active = craftState.recipes.find((r) => r.id === craftState.selectedId);
    if (!active || craftState.casting) return;
    if (active.materials.some((m) => m.have < m.need)) return;
    craftState.casting = { start: clock, end: clock + active.castTime };
    renderCraft(craftHost, craftState, clock);
    return;
  }
  if (e.target.closest?.("[data-craft-cancel]")) {
    craftState.casting = null;
    renderCraft(craftHost, craftState, clock);
  }
});

document.getElementById("btn-craft-restock").addEventListener("click", () => {
  for (const r of craftState.recipes) {
    for (const m of r.materials) {
      m.have = Math.max(m.have, m.need + 2);
    }
  }
  renderCraft(craftHost, craftState, clock);
});

function syncBag() {
  renderBag(
    bagHost,
    { items: bagItems, capacity: BAG_CAPACITY, query: bagQuery, selectedIndex, liftedIndex, dropIndex, dropAction },
    clock,
  );
}

function syncAll() {
  syncBag();
  renderEquip(equipHost, { equipped, activeSlot: activeEquipSlot }, clock);
  figure.update(equipped);
  renderLoot(lootHost, lootDrops, clock);
  renderVendor(vendorHost, vendorState, clock);
  renderCraft(craftHost, craftState, clock);
  drawTipDemo();
}

startNextRoll(0);
syncAll();
renderLootRoll(rollHost, rollState, 0);

const sim = runEncounter({
  seed: 42,
  onFrame(state, time) {
    clock = time;

    if (cooldownItem.cooldown && time >= cooldownItem.cooldown.end) {
      cooldownItem.cooldown = { start: time, end: time + 6 };
    }
    const cdSlot = stateSlots[6];
    renderItem(cdSlot.btn, cdSlot.item, time);

    const bagPhial = bagItems.find((it) => it?.cooldown);
    if (bagPhial?.cooldown && time >= bagPhial.cooldown.end) {
      bagPhial.cooldown = { start: time, end: time + 8 };
    }
    for (const cell of bagGrid.children) {
      const idx = Number(cell.dataset.index);
      if (bagItems[idx]?.cooldown) renderItem(cell, bagItems[idx], time);
    }

    if (rollState && !rollState.resolved && time >= rollState.end) {
      resolveRoll("greed");
    }
    if (rollState) renderLootRoll(rollHost, rollState, time);

    if (craftState.casting) {
      if (time >= craftState.casting.end) {
        const active = craftState.recipes.find((r) => r.id === craftState.selectedId);
        craftState.casting = null;
        if (active) {
          for (const m of active.materials) m.have = Math.max(0, m.have - m.need);
          craftState.lastCraftedId = uid("craft");
          addToBag(cloneItem(active.output, { isNew: true }));
        }
      }
      renderCraft(craftHost, craftState, time);
    }

    if (state.fight.status === "intermission" && lootDrops.length === 0) {
      lootDrops = [cloneItem(byTemplateId("nave-heart"), { isNew: true, upgrade: true })];
      renderLoot(lootHost, lootDrops, time);
    }
  },
});

sim.encounter.on("loot", (event) => {
  if (!event.item) return;
  const enriched = cloneItem(event.item, { isNew: true });
  lootDrops.unshift(enriched);
  if (lootDrops.length > 5) lootDrops.pop();
  renderLoot(lootHost, lootDrops, clock);
});

for (const s of raritySlots) renderItem(s.btn, s.item, 0);

const connectRoot = document.getElementById("game-items-connect");
const connectEquipHost = document.getElementById("connect-equip-host");
const connectEquipSlots = document.getElementById("connect-equip-slots");
const connectBagGrid = document.getElementById("connect-bag-grid");
const connectBagCount = document.getElementById("connect-bag-count");
const CONNECT_SLOTS = EQUIP_SLOTS.filter((s) => ["weapon", "finger", "trinket"].includes(s.id));

const connectState = {
  equipped: {
    weapon: cloneItem(byTemplateId("vesper-maul"), { equipped: true, name: "Hammer of Cold Iron", rarity: "rare", stats: [{ name: "Power", value: 62 }, { name: "Crit", value: 34 }, { name: "Haste", value: 20 }] }),
    finger: cloneItem(byTemplateId("cantor-signet"), { equipped: true, stats: [{ name: "Power", value: 38 }, { name: "Crit", value: 24 }, { name: "Resolve", value: 20 }] }),
    trinket: null,
  },
  bag: [
    cloneItem(byTemplateId("vesper-maul"), { isNew: true, upgrade: true }),
    cloneItem(byTemplateId("nave-heart"), { isNew: true, upgrade: true }),
    cloneItem(byTemplateId("cantor-signet"), { upgrade: true }),
    cloneItem(byTemplateId("soot-vial"), { count: 3 }),
  ],
  previewIdx: -1,
};

for (const def of CONNECT_SLOTS) {
  const wrap = document.createElement("div");
  wrap.className = "flex flex-col items-center gap-1";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-item";
  btn.dataset.equipSlot = def.id;
  btn.dataset.slotLabel = def.label;
  btn.addEventListener("click", () => connectUnequip(def.id));
  const lbl = document.createElement("span");
  lbl.className = "text-3xs text-fg-muted";
  lbl.textContent = def.label;
  wrap.append(btn, lbl);
  connectEquipSlots.append(wrap);
}

function syncConnect() {
  renderEquip(connectEquipHost, { equipped: connectState.equipped, slots: CONNECT_SLOTS }, clock);
  renderBag(connectBagGrid.parentElement, { items: connectState.bag, capacity: 4, selectedIndex: Math.max(0, connectState.previewIdx) }, clock);
  connectBagCount.textContent = `${connectState.bag.filter((i) => !i).length} of 4 free`;
}

function connectClear() {
  connectState.previewIdx = -1;
  clearItemLink(connectRoot);
  renderEquipPreview(connectEquipHost, null, { equipped: connectState.equipped });
}

function connectPreview(idx) {
  const item = connectState.bag[idx];
  if (!item || !CONNECT_SLOTS.some((s) => s.id === item.slot)) {
    connectClear();
    return;
  }
  connectState.previewIdx = idx;
  renderEquipPreview(connectEquipHost, item, { equipped: connectState.equipped });
  const fromEl = connectBagGrid.querySelector(`[data-index="${idx}"]`);
  const toEl = connectEquipHost.querySelector(`.sd-game-item[data-equip-slot="${item.slot}"]`);
  if (fromEl && toEl) showItemLink(fromEl, toEl, { root: connectRoot });
}

function connectEquip(idx) {
  const item = connectState.bag[idx];
  if (!item || !CONNECT_SLOTS.some((s) => s.id === item.slot)) return;
  const slotId = item.slot;
  const prev = connectState.equipped[slotId];
  const fromEl = connectBagGrid.querySelector(`[data-index="${idx}"]`);
  const toEl = connectEquipHost.querySelector(`.sd-game-item[data-equip-slot="${slotId}"]`);
  const fromRect = fromEl?.getBoundingClientRect();
  const toRect = toEl?.getBoundingClientRect();
  connectState.equipped[slotId] = { ...item, equipped: true, isNew: false, upgrade: false };
  connectState.bag[idx] = prev ? { ...prev, equipped: false, isNew: false } : null;
  connectClear();
  syncConnect();
  if (fromEl && toEl && fromRect && toRect) {
    const nextBagEl = connectBagGrid.querySelector(`[data-index="${idx}"]`);
    flyItem(fromEl, toEl, connectState.equipped[slotId], { root: connectRoot, startRect: fromRect, targetRect: toRect });
    if (prev && nextBagEl) {
      flyItem(toEl, nextBagEl, connectState.bag[idx], { root: connectRoot, startRect: toRect, targetRect: fromRect });
    }
  }
}

function connectUnequip(slotId) {
  const item = connectState.equipped[slotId];
  if (!item) return;
  const emptyIdx = connectState.bag.findIndex((i) => !i);
  if (emptyIdx < 0) return;
  const fromEl = connectEquipHost.querySelector(`.sd-game-item[data-equip-slot="${slotId}"]`);
  const startRect = fromEl?.getBoundingClientRect();
  connectState.bag[emptyIdx] = { ...item, equipped: false, isNew: false };
  connectState.equipped[slotId] = null;
  connectClear();
  syncConnect();
  const toEl = connectBagGrid.querySelector(`[data-index="${emptyIdx}"]`);
  if (fromEl && toEl && startRect) {
    flyItem(fromEl, toEl, connectState.bag[emptyIdx], { root: connectRoot, startRect });
  }
}

connectBagGrid.addEventListener("pointerover", (e) => {
  if (e.pointerType !== "mouse") return;
  const cell = e.target.closest?.(".sd-game-item");
  if (cell) connectPreview(Number(cell.dataset.index));
});
connectBagGrid.addEventListener("pointerout", (e) => {
  if (!e.relatedTarget || !connectBagGrid.contains(e.relatedTarget)) connectClear();
});
connectBagGrid.addEventListener("focusin", (e) => {
  const cell = e.target.closest?.(".sd-game-item");
  if (cell) connectPreview(Number(cell.dataset.index));
});
connectBagGrid.addEventListener("focusout", (e) => {
  if (!e.relatedTarget || !connectBagGrid.contains(e.relatedTarget)) connectClear();
});
connectBagGrid.addEventListener("click", (e) => {
  const cell = e.target.closest?.(".sd-game-item");
  if (cell) connectEquip(Number(cell.dataset.index));
});

document.getElementById("btn-connect-preview-wep").addEventListener("click", () => {
  const idx = connectState.bag.findIndex((i) => i?.slot === "weapon");
  if (idx >= 0) connectPreview(idx);
});
document.getElementById("btn-connect-preview-trk").addEventListener("click", () => {
  const idx = connectState.bag.findIndex((i) => i?.slot === "trinket");
  if (idx >= 0) connectPreview(idx);
});
document.getElementById("btn-connect-equip").addEventListener("click", () => {
  const idx = connectState.previewIdx >= 0 ? connectState.previewIdx : connectState.bag.findIndex((i) => i && CONNECT_SLOTS.some((s) => s.id === i.slot));
  if (idx >= 0) connectEquip(idx);
});
document.getElementById("btn-connect-unequip").addEventListener("click", () => connectUnequip("weapon"));
document.getElementById("btn-connect-clear").addEventListener("click", connectClear);

syncConnect();
