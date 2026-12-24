export function choosePlayerAbility(ctx) {
  const { state, spec, canUse, interruptTarget, lowHealth, dangerPulse, hasProc } = ctx;
  const order = [];

  if (interruptTarget) order.push("bellbreaker");
  if (hasProc) order.push("kiln-surge");
  if (dangerPulse || state.player.health.now / state.player.health.max < 0.56) {
    order.push("warden-veil");
  }
  if (lowHealth) order.push("gilded-mend");
  if (state.phase.index === 2 || state.boss.health.now / state.boss.health.max < 0.4) {
    order.push("foundry-dirge");
  }
  if (ctx.standingInHazard) order.push("vault-step");

  order.push(
    "rime-shard",
    "cinder-brand",
    "vein-rend",
    "briar-lash",
    "dusk-bolt",
    "iron-cleave",
  );

  for (let i = 0; i < order.length; i++) {
    const id = order[i];
    if (canUse(id)) return id;
  }
  void spec;
  return null;
}

export function stepPartyUnit(unit, ctx) {
  if (unit.dead || unit.id === "player") return;
  const { state, rng, dt, tryHeal, tryDispel, tryRes, tryAttack, tryInterrupt, findTarget, moveToward } = ctx;

  if (unit.role === "healer") {
    const deadAlly = findDeadAlly(state.raid);
    if (deadAlly && ctx.canRes(deadAlly.id)) {
      tryRes(unit, deadAlly);
      return;
    }
    const dispelled = tryDispel(unit);
    if (dispelled) return;

    const lowest = findLowestAlly(state.raid);
    if (lowest && lowest.health.now / lowest.health.max < 0.94) {
      tryHeal(unit, lowest);
      return;
    }
  }

  const target = findTarget(unit);
  if (!target) return;
  unit.target = target.id;

  if (unit.role === "tank") {
    const dist = Math.hypot(target.x - unit.x, target.y - unit.y);
    if (dist > 4.6) moveToward(unit, target.x, target.y - 4.2, 6.2 * dt);
    tryAttack(unit, target, 1.0);
    return;
  }

  if (unit.role === "damage") {
    if (
      target.cast &&
      target.cast.interruptible &&
      target.cast.state === "casting" &&
      ctx.canUnitInterrupt(unit)
    ) {
      const progress = (state.time - target.cast.start) / Math.max(0.1, target.cast.end - target.cast.start);
      if (progress > 0.32 && rng.chance(0.42 * dt * 3)) {
        tryInterrupt(unit, target);
      }
    }
    const idealDist = unit.resource?.kind === "energy" || unit.resource?.kind === "rage" ? 5.8 : 11.5;
    const dx = target.x - unit.x;
    const dy = target.y - unit.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > idealDist + 2.5) {
      moveToward(unit, target.x - (dx / dist) * idealDist, target.y - (dy / dist) * idealDist, 6.8 * dt);
    }
    tryAttack(unit, target, unit.resource?.kind === "mana" ? 1.05 : 1.0);
  }
}

function findLowestAlly(raid) {
  let best = null;
  let bestFrac = 1;
  for (let i = 0; i < raid.length; i++) {
    const u = raid[i];
    if (u.dead) continue;
    const frac = u.health.now / u.health.max;
    if (frac < bestFrac) {
      bestFrac = frac;
      best = u;
    }
  }
  return best;
}

function findDeadAlly(raid) {
  for (let i = 0; i < raid.length; i++) {
    if (raid[i].dead) return raid[i];
  }
  return null;
}
