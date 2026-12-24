export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createUnit(def, reaction) {
  return {
    id: def.id,
    name: def.name,
    level: def.level,
    reaction,
    role: def.role ?? null,
    who: def.who ?? null,
    rank: def.rank ?? "normal",
    health: { now: def.maxHealth, max: def.maxHealth, absorb: 0, incoming: 0 },
    resource: def.resource
      ? { kind: def.resource.kind, now: def.resource.max, max: def.resource.max }
      : def.resourceKind
        ? { kind: def.resourceKind, now: def.resourceKind === "rage" ? 25 : def.maxResource, max: def.maxResource }
        : null,
    cast: null,
    auras: [],
    target: null,
    threat: 0,
    dead: false,
    x: def.x ?? def.spawnX ?? 0,
    y: def.y ?? def.spawnY ?? 0,
    facing: def.facing ?? Math.PI / 2,
  };
}

export function addAura(ctx, unit, auraDef, duration) {
  const { state, bus } = ctx;
  const end = Number.isFinite(duration) ? state.time + duration : Infinity;
  for (let i = 0; i < unit.auras.length; i++) {
    const existing = unit.auras[i];
    if (existing.id === auraDef.id) {
      const maxStacks = auraDef.maxStacks ?? 1;
      if (existing.stacks < maxStacks) existing.stacks++;
      existing.start = state.time;
      existing.end = end;
      bus.emit({ type: "aura", time: state.time, unit: unit.id, aura: { ...existing }, change: "refresh" });
      return existing;
    }
  }
  const aura = {
    id: auraDef.id,
    name: auraDef.name,
    icon: auraDef.icon ?? 400,
    school: auraDef.school ?? "physical",
    harmful: !!auraDef.harmful,
    dispel: auraDef.dispel ?? null,
    stacks: auraDef.stacks ?? 1,
    start: state.time,
    end,
  };
  unit.auras.push(aura);
  bus.emit({ type: "aura", time: state.time, unit: unit.id, aura: { ...aura }, change: "apply" });
  return aura;
}

export function removeAuraAt(ctx, unit, idx) {
  const [removed] = unit.auras.splice(idx, 1);
  ctx.bus.emit({ type: "aura", time: ctx.state.time, unit: unit.id, aura: { ...removed }, change: "fade" });
  return removed;
}

export function addDot(ctx, target, sourceId, def, tickAmount) {
  const { state, dots } = ctx;
  for (let i = 0; i < dots.length; i++) {
    if (dots[i].targetId === target.id && dots[i].auraId === def.id) {
      dots[i].end = state.time + def.duration;
      dots[i].tickAmount = tickAmount;
      return;
    }
  }
  dots.push({
    targetId: target.id,
    sourceId,
    auraId: def.id,
    school: def.school,
    nextTick: state.time + 2,
    end: state.time + def.duration,
    tickAmount,
  });
}

export function stepAurasAndDots(ctx, applyDamageFn) {
  const { state, dots } = ctx;
  for (const unit of state.units.values()) {
    for (let i = unit.auras.length - 1; i >= 0; i--) {
      if (state.time >= unit.auras[i].end) {
        removeAuraAt(ctx, unit, i);
      }
    }
  }
  for (let i = dots.length - 1; i >= 0; i--) {
    const d = dots[i];
    if (state.time >= d.end) {
      dots.splice(i, 1);
      continue;
    }
    if (state.time >= d.nextTick) {
      d.nextTick += 2;
      const target = state.units.get(d.targetId);
      const source = state.units.get(d.sourceId) ?? state.boss;
      if (!target || target.dead) {
        dots.splice(i, 1);
        continue;
      }
      applyDamageFn(ctx, source, target, d.auraId, d.school, d.tickAmount, { isDot: true, guaranteed: true });
    }
  }
}

export function standingInHazard(state, unit) {
  for (let i = 0; i < state.telegraphs.length; i++) {
    const t = state.telegraphs[i];
    const dx = unit.x - t.x;
    const dy = unit.y - t.y;
    const dist = Math.hypot(dx, dy);
    if (dist > t.radius) continue;
    if (t.kind === "cone") {
      const ang = Math.abs(wrapAngle(Math.atan2(dy, dx) - t.angle));
      if (ang <= t.arc * 0.5) return true;
    } else {
      return true;
    }
  }
  return false;
}

export function moveToward(state, unit, tx, ty, stepDist) {
  const dx = tx - unit.x;
  const dy = ty - unit.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.05) return;
  const m = Math.min(dist, stepDist);
  unit.x += (dx / dist) * m;
  unit.y += (dy / dist) * m;
  const r = Math.hypot(unit.x, unit.y);
  const maxR = state.worldRadius - 3.2;
  if (r > maxR) {
    unit.x = (unit.x / r) * maxR;
    unit.y = (unit.y / r) * maxR;
  }
  unit.facing = Math.atan2(dy, dx);
}

export function stepResources(state, dt) {
  for (let i = 0; i < state.raid.length; i++) {
    const u = state.raid[i];
    if (u.dead || !u.resource) continue;
    const rate = u.resource.kind === "mana" ? 280 : u.resource.kind === "energy" ? 13 : u.resource.kind === "rage" ? 9 : 11;
    u.resource.now = Math.min(u.resource.max, u.resource.now + rate * dt);
    u.health.incoming = Math.max(0, u.health.incoming - u.health.max * 0.16 * dt);
  }
}
