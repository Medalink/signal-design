import { pushEffect } from "./sim-events.js";
import { addAura, addDot, removeAuraAt } from "./sim-units.js";
import { findInterruptTarget, interruptCast, startCast } from "./sim-casts.js";
import { applyDamage, applyHeal } from "./sim-combat.js";

export const GCD_SECONDS = 1.25;
export const MANUAL_OVERRIDE_SECONDS = 10;

export function getPlayerTarget(state) {
  const wanted = state.player.target ? state.units.get(state.player.target) : null;
  if (wanted && wanted.reaction === "hostile" && !wanted.dead) return wanted;
  if (state.enemies.length) {
    for (let i = 0; i < state.enemies.length; i++) {
      if (!state.enemies[i].dead && state.enemies[i].rank !== "boss") {
        state.player.target = state.enemies[i].id;
        return state.enemies[i];
      }
    }
  }
  if (state.boss && !state.boss.dead) {
    state.player.target = state.boss.id;
    return state.boss;
  }
  return null;
}

export function updateSlotStates(ctx) {
  const { state, slotMeta } = ctx;
  const p = state.player;
  const target = getPlayerTarget(state);
  for (let i = 0; i < state.slots.length; i++) {
    const slot = state.slots[i];
    const meta = slotMeta.get(slot.ability.id);
    if (meta.charges < slot.ability.charges) {
      if (state.time >= meta.chargeReadyAt) {
        meta.charges++;
        if (meta.charges < slot.ability.charges) {
          meta.chargeReadyAt = state.time + slot.ability.cooldown;
        } else {
          meta.chargeReadyAt = 0;
          meta.cdStart = 0;
          meta.cdEnd = 0;
        }
      }
    }
    slot.charges = meta.charges;
    slot.cooldown = meta.cdEnd > state.time ? { start: meta.cdStart, end: meta.cdEnd } : null;
    slot.gcd = slot.ability.gcd && ctx.gcdEnd > state.time ? { start: ctx.gcdEnd - GCD_SECONDS, end: ctx.gcdEnd } : null;
    slot.proc = !!slot.ability.procAbility && ctx.procActiveUntil > state.time;
    slot.active = !!(p.cast && p.cast.name === slot.ability.name && p.cast.state === "casting");

    if (p.dead) {
      slot.usable = "dead";
    } else if (slot.ability.cost && p.resource && p.resource.now < slot.ability.cost.amount) {
      slot.usable = "resource";
    } else if (slot.ability.range > 0 && target && Math.hypot(target.x - p.x, target.y - p.y) > slot.ability.range) {
      slot.usable = "range";
    } else {
      slot.usable = "yes";
    }
  }
}

export function isPlayerStunned(state) {
  const auras = state.player?.auras;
  if (!Array.isArray(auras)) return false;
  for (let i = 0; i < auras.length; i++) {
    if (auras[i].id === "echo-of-ash-cc" && auras[i].end > state.time) return true;
  }
  return false;
}

export function canUseAbility(ctx, id, target) {
  const { state, slotMeta } = ctx;
  const slot = state.slots.find((s) => s.ability.id === id);
  if (!slot) return false;
  const meta = slotMeta.get(id);
  if (isPlayerStunned(state)) return false;
  if (slot.ability.gcd && ctx.gcdEnd > state.time) return false;
  if (slot.ability.procAbility && ctx.procActiveUntil <= state.time) return false;
  if (slot.ability.charges > 1 ? meta.charges <= 0 : meta.cdEnd > state.time) return false;
  if (slot.ability.cost && state.player.resource && state.player.resource.now < slot.ability.cost.amount) return false;
  if (slot.ability.range > 0 && Math.hypot(target.x - state.player.x, target.y - state.player.y) > slot.ability.range) return false;
  return true;
}

export function executePlayerAbility(ctx, abilityId, isManual) {
  const { state, slotMeta, rng, unitMeta } = ctx;
  const slot = state.slots.find((s) => s.ability.id === abilityId);
  if (!slot) return { ok: false, reason: "cooldown" };
  if (isManual) ctx.manualUntil = state.time + MANUAL_OVERRIDE_SECONDS;

  const p = state.player;
  const ability = slot.ability;
  const meta = slotMeta.get(ability.id);
  if (p.dead) return { ok: false, reason: "dead" };
  if (isPlayerStunned(state)) return { ok: false, reason: "Stunned" };
  if (p.cast && p.cast.state === "casting") return { ok: false, reason: "casting" };
  if (ability.gcd && ctx.gcdEnd > state.time) return { ok: false, reason: "cooldown" };
  if (ability.procAbility && ctx.procActiveUntil <= state.time) return { ok: false, reason: "cooldown" };
  if (ability.charges > 1 ? meta.charges <= 0 : meta.cdEnd > state.time) {
    return { ok: false, reason: "cooldown" };
  }
  if (ability.cost && p.resource && p.resource.now < ability.cost.amount) {
    return { ok: false, reason: "resource" };
  }
  const target = ability.range > 0 ? getPlayerTarget(state) : p;
  if (ability.range > 0 && (!target || Math.hypot(target.x - p.x, target.y - p.y) > ability.range)) {
    return { ok: false, reason: "range" };
  }

  if (ability.cost && p.resource) p.resource.now = Math.max(0, p.resource.now - ability.cost.amount);
  if (ability.gcd) ctx.gcdEnd = state.time + GCD_SECONDS;
  if (ability.cooldown > 0) {
    if (ability.charges > 1) {
      if (meta.charges === ability.charges) {
        meta.chargeReadyAt = state.time + ability.cooldown;
      }
      meta.charges--;
      meta.cdStart = state.time;
      meta.cdEnd = meta.chargeReadyAt;
    } else {
      meta.cdStart = state.time;
      meta.cdEnd = state.time + ability.cooldown;
    }
  }
  if (ability.effect.consumeProc) ctx.procActiveUntil = -Infinity;

  const resolve = () => {
    const fx = ability.effect;
    if (fx.kind === "damage") {
      const hitTarget = target && !target.dead ? target : getPlayerTarget(state);
      if (!hitTarget) return;
      const dmg = fx.base * rng.range(1 - (fx.variance ?? 0.1), 1 + (fx.variance ?? 0.1));
      if (fx.beam) pushEffect(ctx, "beam", ability.school, p, hitTarget, 0.42);
      else if (fx.projectile) pushEffect(ctx, "projectile", ability.school, p, hitTarget, 0.36);
      else pushEffect(ctx, "slash", ability.school, p, hitTarget, 0.22);
      p.facing = Math.atan2(hitTarget.y - p.y, hitTarget.x - p.x);
      applyDamage(ctx, p, hitTarget, ability.name, ability.school, dmg, { critChance: fx.critChance });
      if (fx.procChance && rng.chance(fx.procChance)) {
        ctx.procActiveUntil = state.time + 7;
        addAura(ctx, p, { id: "ember-cadence", name: "Ember Cadence", icon: 109, school: "fire", harmful: false, dispel: null, stacks: 1, maxStacks: 1 }, 7);
      }
      if (fx.dot && !hitTarget.dead) {
        addAura(ctx, hitTarget, { ...fx.dot, harmful: true }, fx.dot.duration);
        addDot(ctx, hitTarget, p.id, fx.dot, fx.dot.tick);
      }
      if (fx.buff) addAura(ctx, p, { ...fx.buff, harmful: false }, fx.buff.duration);
    } else if (fx.kind === "heal") {
      applyHeal(ctx, p, p, ability.name, ability.school, fx.base, fx.absorb ?? 0);
      if (fx.buff) addAura(ctx, p, { ...fx.buff, harmful: false }, fx.buff.duration);
    } else if (fx.kind === "ward") {
      applyHeal(ctx, p, p, ability.name, ability.school, 1200, fx.absorb ?? 0);
      if (fx.dispelSelf) {
        const idx = p.auras.findIndex((a) => a.harmful && a.dispel);
        if (idx >= 0) removeAuraAt(ctx, p, idx);
      }
      if (fx.buff) addAura(ctx, p, { ...fx.buff, harmful: false }, fx.buff.duration);
    } else if (fx.kind === "interrupt") {
      const caster = findInterruptTarget(state);
      if (caster) {
        p.facing = Math.atan2(caster.y - p.y, caster.x - p.x);
        pushEffect(ctx, "slash", ability.school, p, caster, 0.2);
        interruptCast(ctx, p, caster, ability.name);
        applyDamage(ctx, p, caster, ability.name, ability.school, fx.base, { critChance: 0.2 });
      }
    } else if (fx.kind === "dash") {
      const angle = Math.atan2(p.y - state.boss.y, p.x - state.boss.x) + (rng.chance(0.5) ? 0.55 : -0.55);
      p.x = Math.cos(angle) * 11;
      p.y = Math.sin(angle) * 11;
      if (fx.buff) addAura(ctx, p, { ...fx.buff, harmful: false }, fx.buff.duration);
    }
  };

  if (ability.castTime > 0) {
    startCast(ctx, p, { ...ability, ticks: ability.effect.ticks }, ability.channel ? null : resolve);
    if (ability.channel) {
      const metaUnit = unitMeta.get(p.id);
      metaUnit.channelFn = resolve;
    }
  } else {
    resolve();
  }

  updateSlotStates(ctx);
  return { ok: true };
}
