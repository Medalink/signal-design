import { recordChatBatch } from "./sim-events.js";
import { addBagItem, advanceQuest, grantXp, INTERMISSION_FALLBACK, pickLootItem } from "./sim-progression.js";

export function applyDamage(ctx, source, target, abilityName, school, rawAmount, opts = {}) {
  const { state, rng, bus } = ctx;
  if (target.dead || state.fight.status !== "active") return 0;

  if (!opts.guaranteed && !opts.isDot) {
    const roll = rng.next();
    if (target.role === "tank" && roll < 0.08) {
      bus.emit({ type: "miss", time: state.time, source: source.id, target: target.id, ability: abilityName, reason: "parry" });
      return 0;
    }
    if (target.reaction === "friendly" && roll < 0.06) {
      bus.emit({ type: "miss", time: state.time, source: source.id, target: target.id, ability: abilityName, reason: "dodge" });
      return 0;
    }
    if (target.rank === "boss" && roll < 0.03) {
      bus.emit({ type: "miss", time: state.time, source: source.id, target: target.id, ability: abilityName, reason: "miss" });
      return 0;
    }
    if (target.rank === "boss" && roll < 0.042 && source.id !== "player") {
      bus.emit({ type: "miss", time: state.time, source: source.id, target: target.id, ability: abilityName, reason: "immune" });
      return 0;
    }
  }

  const crit = !!opts.crit || rng.chance(opts.critChance ?? 0.16);
  const amount = Math.max(1, Math.round(rawAmount * (crit ? 1.75 : 1)));
  let absorbed = 0;
  let remaining = amount;
  if (!opts.ignoreAbsorb && target.health.absorb > 0) {
    absorbed = Math.min(target.health.absorb, remaining);
    target.health.absorb -= absorbed;
    remaining -= absorbed;
  }

  target.health.now = Math.max(0, target.health.now - remaining);
  state.meters.damage.set(source.id, (state.meters.damage.get(source.id) ?? 0) + amount);
  const tankMult = ctx.spec.threat?.tankMult ?? 3.4;
  const threatGain = (source.role === "tank" ? amount * tankMult : amount) * (opts.threatMult ?? 1);
  source.threat += threatGain;
  state.meters.threat.set(source.id, source.threat);

  bus.emit({
    type: "damage",
    time: state.time,
    source: source.id,
    target: target.id,
    ability: abilityName,
    school,
    amount,
    crit,
    absorbed,
  });

  if (source.id === "player" && !opts.isDot) {
    state.combo.now = Math.min(state.combo.max, state.combo.now + 1);
    if (crit) {
      ctx.procActiveUntil = Math.max(ctx.procActiveUntil, state.time + 6);
    }
  }

  if (target.health.now <= 0 && !target.dead) {
    killUnit(ctx, target);
  }
  return amount;
}

export function applyHeal(ctx, source, target, abilityName, school, rawAmount, absorbAmount = 0) {
  const { state, rng, bus } = ctx;
  if (target.dead) return 0;
  const crit = rng.chance(0.22);
  const amount = Math.max(1, Math.round(rawAmount * (crit ? 1.5 : 1)));
  const before = target.health.now;
  target.health.now = Math.min(target.health.max, target.health.now + amount);
  if (absorbAmount > 0) {
    target.health.absorb = Math.min(target.health.max * 0.65, target.health.absorb + absorbAmount);
  }
  const effective = Math.max(amount, target.health.now - before + absorbAmount);
  state.meters.healing.set(source.id, (state.meters.healing.get(source.id) ?? 0) + effective);
  const healMult = ctx.spec.threat?.healMult ?? 0.45;
  const threatGain = effective * healMult;
  source.threat += threatGain;
  state.meters.threat.set(source.id, source.threat);

  bus.emit({
    type: "heal",
    time: state.time,
    source: source.id,
    target: target.id,
    ability: abilityName,
    school,
    amount,
    crit,
    absorbed: absorbAmount,
  });
  return effective;
}

export function killUnit(ctx, unit) {
  const { state, spec, deadAt, bus } = ctx;
  unit.dead = true;
  unit.health.now = 0;
  unit.health.incoming = 0;
  unit.cast = null;
  deadAt.set(unit.id, state.time);
  bus.emit({ type: "death", time: state.time, unit: unit.id });

  if (unit.reaction === "friendly") {
    recordChatBatch(ctx, "death", { unit: unit.name });
    return;
  }

  if (unit.rank === "boss") {
    handleBossKill(ctx);
    return;
  }

  grantXp(ctx, spec.xpPerAdd ?? 240);
  advanceQuest(ctx, "q-chorus", 1);
  const idx = state.enemies.indexOf(unit);
  if (idx >= 0) state.enemies.splice(idx, 1);
  const drop = pickLootItem(ctx);
  addBagItem(ctx, drop);
  bus.emit({ type: "loot", time: state.time, unit: unit.id, item: { ...drop } });
}

export function handleBossKill(ctx) {
  const { state, spec, prog, rng, bus } = ctx;
  ctx.totalKills++;
  state.fight.kills = ctx.totalKills;
  state.fight.status = "intermission";
  state.inCombat = false;
  state.enrage = null;
  state.enemies.length = 0;
  state.telegraphs.length = 0;
  prog.intermissionEnd = state.time + (spec.intermissionSeconds ?? INTERMISSION_FALLBACK);
  prog.regenChatSent = false;
  state.phase = { index: spec.phases.length, name: "Aftermath" };
  bus.emit({ type: "phase", time: state.time, phase: state.phase.index, name: state.phase.name });

  grantXp(ctx, spec.xpPerKill ?? 1650);
  advanceQuest(ctx, "q-bell", 1);
  prog.gold += rng.int(120, 260);
  state.gold = prog.gold;

  for (let i = 0; i < 6; i++) {
    const item = pickLootItem(ctx);
    addBagItem(ctx, item);
    bus.emit({ type: "loot", time: state.time, unit: state.boss.id, item: { ...item } });
  }
  recordChatBatch(ctx, "kill");
}

export function stepTelegraphsAndEffects(ctx) {
  const { state } = ctx;
  for (let i = state.telegraphs.length - 1; i >= 0; i--) {
    const t = state.telegraphs[i];
    if (t.kind === "pool" && t.state === "active" && state.time >= t.tickNext) {
      t.tickNext += 1.5;
      for (let j = 0; j < state.raid.length; j++) {
        const u = state.raid[j];
        if (!u.dead && Math.hypot(u.x - t.x, u.y - t.y) <= t.radius) {
          applyDamage(ctx, state.boss, u, t.ability, t.school, t.tickDamage, { isDot: true, guaranteed: true });
        }
      }
    }
    if (t.state === "warning" && state.time >= t.end) {
      t.state = "burst";
    }
    if (state.time >= t.burstEnd) {
      state.telegraphs.splice(i, 1);
    }
  }
  for (let i = state.effects.length - 1; i >= 0; i--) {
    if (state.time >= state.effects[i].end) {
      state.effects.splice(i, 1);
    }
  }
}
