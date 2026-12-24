import { recordChatBatch } from "./sim-events.js";

export const INTERMISSION_FALLBACK = 8;
const RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];

export function createProgression(spec) {
  return {
    xpLevel: 1,
    xpNow: 0,
    xpMax: spec.xpBaseMax ?? 3000,
    gold: 420,
    bags: [],
    quests: spec.quests.map((q) => ({ ...q })),
    rarityCursor: 0,
    vendorTick: 0,
    regenChatSent: false,
    intermissionEnd: 0,
  };
}

export function resetProgression(ctx) {
  const { prog, spec, state } = ctx;
  prog.xpLevel = 1;
  prog.xpNow = 0;
  prog.xpMax = spec.xpBaseMax ?? 3000;
  prog.gold = 420;
  prog.bags.length = 0;
  state.gold = prog.gold;
  state.xp.now = prog.xpNow;
  state.xp.max = prog.xpMax;
  state.xp.level = prog.xpLevel;
  for (let i = 0; i < prog.quests.length; i++) prog.quests[i].now = 0;
}

export function advanceQuest(ctx, id, delta = 1) {
  const { prog, state, bus } = ctx;
  for (let i = 0; i < prog.quests.length; i++) {
    const q = prog.quests[i];
    if (q.id === id) {
      q.now = Math.min(q.max, q.now + delta);
      bus.emit({ type: "quest", time: state.time, quest: q.name, objective: q.objective, now: q.now, max: q.max });
      if (q.now >= q.max) q.now = 0;
      return;
    }
  }
}

export function grantXp(ctx, amount) {
  const { prog, state, bus } = ctx;
  prog.xpNow += amount;
  bus.emit({ type: "xp", time: state.time, amount });
  while (prog.xpNow >= prog.xpMax) {
    prog.xpNow -= prog.xpMax;
    prog.xpLevel++;
    prog.xpMax = Math.round(prog.xpMax * 1.18);
    bus.emit({ type: "level", time: state.time, level: prog.xpLevel });
  }
  state.xp.now = prog.xpNow;
  state.xp.max = prog.xpMax;
  state.xp.level = prog.xpLevel;
}

export function addBagItem(ctx, item) {
  const { prog, state } = ctx;
  prog.bags.push({ ...item });
  if (prog.bags.length > 24) {
    const sold = prog.bags.shift();
    prog.gold += sold.price;
    state.gold = prog.gold;
  }
}

export function pickLootItem(ctx) {
  const { prog, spec, rng } = ctx;
  const desiredRarity = RARITIES[prog.rarityCursor % RARITIES.length];
  prog.rarityCursor++;
  const matches = spec.lootTable.filter((i) => i.rarity === desiredRarity);
  if (matches.length) return rng.pick(matches);
  return rng.pick(spec.lootTable);
}

export function stepIntermission(ctx, dt) {
  const { state, spec, prog, bus } = ctx;
  for (let i = 0; i < state.raid.length; i++) {
    const u = state.raid[i];
    u.dead = false;
    u.health.now = Math.min(u.health.max, u.health.now + u.health.max * 0.14 * dt);
    if (u.resource) u.resource.now = Math.min(u.resource.max, u.resource.now + u.resource.max * 0.2 * dt);
  }
  if (!prog.regenChatSent && state.time >= prog.intermissionEnd - 4.5) {
    prog.regenChatSent = true;
    const junk = spec.vendorItems[prog.vendorTick % spec.vendorItems.length];
    prog.vendorTick++;
    addBagItem(ctx, junk);
    bus.emit({ type: "loot", time: state.time, unit: state.player.id, item: { ...junk } });
    recordChatBatch(ctx, "intermission");
  }
  return state.time >= prog.intermissionEnd;
}
