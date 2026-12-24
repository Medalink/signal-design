import { choosePlayerAbility, stepPartyUnit } from "./autopilot.js";
import { pushEffect, recordChatBatch } from "./sim-events.js";
import { moveToward, removeAuraAt, standingInHazard } from "./sim-units.js";
import { findInterruptTarget, interruptCast } from "./sim-casts.js";
import { applyDamage, applyHeal } from "./sim-combat.js";
import { canUseAbility, executePlayerAbility, getPlayerTarget, isPlayerStunned } from "./sim-abilities.js";

const RES_DELAY = 3.2;
const HEAL_SCHOOLS = ["holy", "nature", "frost"];
export const DPS_SCHOOLS = ["physical", "fire", "frost", "nature", "shadow", "holy", "blood"];

export function stepRaidAI(ctx, dt) {
  const { state, spec, rng, unitMeta, deadAt } = ctx;
  const canRes = (id) => {
    const died = deadAt.get(id);
    return died !== undefined && state.time - died >= RES_DELAY;
  };
  const aiCtx = {
    state,
    rng,
    dt,
    canRes,
    canUnitInterrupt(unit) {
      const meta = unitMeta.get(unit.id);
      return !meta || state.time >= meta.interruptReadyAt;
    },
    tryRes(healer, ally) {
      const meta = unitMeta.get(healer.id);
      if (meta && state.time < meta.nextActionAt) return;
      if (meta) meta.nextActionAt = state.time + 1.6;
      ally.dead = false;
      ally.health.now = Math.round(ally.health.max * 0.55);
      ally.health.absorb = Math.round(ally.health.max * 0.15);
      deadAt.delete(ally.id);
      pushEffect(ctx, "beam", "holy", healer, ally, 0.7);
      applyHeal(ctx, healer, ally, "Call Back", "holy", ally.health.max * 0.25, ally.health.max * 0.1);
      recordChatBatch(ctx, "res", { unit: ally.name });
    },
    tryDispel(healer) {
      const meta = unitMeta.get(healer.id);
      if (meta && state.time < meta.dispelReadyAt) return false;
      for (let i = 0; i < state.raid.length; i++) {
        const ally = state.raid[i];
        if (ally.dead) continue;
        const idx = ally.auras.findIndex((a) => a.harmful && a.dispel);
        if (idx >= 0) {
          removeAuraAt(ctx, ally, idx);
          if (meta) meta.dispelReadyAt = state.time + 5.5;
          pushEffect(ctx, "projectile", "holy", healer, ally, 0.35);
          return true;
        }
      }
      return false;
    },
    tryHeal(healer, ally) {
      const meta = unitMeta.get(healer.id);
      if (meta && state.time < meta.nextActionAt) return;
      if (meta) meta.nextActionAt = state.time + rng.range(0.75, 1.25);
      const school = HEAL_SCHOOLS[Math.floor(rng.next() * HEAL_SCHOOLS.length)];
      const absorb = school === "holy" ? rng.range(1200, 2400) : 0;
      const amount = rng.range(5200, 8400);
      ally.health.incoming = Math.min(ally.health.max, ally.health.incoming + amount);
      pushEffect(ctx, "projectile", school, healer, ally, 0.38);
      applyHeal(ctx, healer, ally, school === "holy" ? "Bell Mend" : school === "nature" ? "Moss Balm" : "Rime Salve", school, amount, absorb);
    },
    tryInterrupt(unit, target) {
      const meta = unitMeta.get(unit.id);
      if (meta) meta.interruptReadyAt = state.time + 15;
      pushEffect(ctx, "slash", "physical", unit, target, 0.22);
      interruptCast(ctx, unit, target, "Knuckle Strike");
    },
    tryAttack(unit, target, mult) {
      const meta = unitMeta.get(unit.id);
      if (meta && state.time < meta.nextActionAt) return;
      if (meta) meta.nextActionAt = state.time + rng.range(1.5, 2.3);
      const school = DPS_SCHOOLS[(unitMeta.get(unit.id)?.schoolIdx ?? 0) % DPS_SCHOOLS.length];
      unit.facing = Math.atan2(target.y - unit.y, target.x - unit.x);
      const base = unit.role === "tank" ? 2100 : 3550;
      const amount = base * mult * rng.range(0.84, 1.2);
      pushEffect(ctx, school === "physical" ? "slash" : "projectile", school, unit, target, 0.34);
      applyDamage(ctx, unit, target, unit.role === "tank" ? "Plate Bash" : "Foundry Strike", school, amount, { critChance: 0.24 });
    },
    findTarget() {
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (!e.dead && e.rank !== "boss") return e;
      }
      return state.boss && !state.boss.dead ? state.boss : null;
    },
    moveToward: (unit, tx, ty, stepDist) => moveToward(state, unit, tx, ty, stepDist),
  };

  for (let i = 0; i < state.raid.length; i++) {
    stepPartyUnit(state.raid[i], aiCtx);
  }

  if (!state.player.dead && !isPlayerStunned(state) && state.time >= ctx.manualUntil && !state.player.cast) {
    const target = getPlayerTarget(state);
    if (target) {
      const abId = choosePlayerAbility({
        state,
        spec,
        interruptTarget: findInterruptTarget(state),
        lowHealth: state.player.health.now / state.player.health.max < 0.68,
        dangerPulse: state.telegraphs.length > 0,
        hasProc: ctx.procActiveUntil > state.time,
        standingInHazard: standingInHazard(state, state.player),
        canUse: (id) => canUseAbility(ctx, id, target),
      });
      if (abId) executePlayerAbility(ctx, abId, false);
    }
    if (standingInHazard(state, state.player)) {
      const ang = Math.atan2(state.player.y - state.boss.y, state.player.x - state.boss.x) + 0.25;
      moveToward(state, state.player, Math.cos(ang) * 11, Math.sin(ang) * 11, 7.2 * dt);
    }
  }
}
