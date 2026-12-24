import { pushEffect, recordChatBatch, uid } from "./sim-events.js";
import { addAura, addDot, createUnit, moveToward, wrapAngle } from "./sim-units.js";
import { startCast } from "./sim-casts.js";
import { applyDamage } from "./sim-combat.js";

export function createBossState() {
  return {
    swingTimer: 1.4,
    phaseTimers: {},
    stackTimer: 0,
    addsSpawned: false,
    partyDeathTriggered: false,
    playerDeathTriggered: false,
    addMeta: new Map(),
  };
}

export function resetBossState(bossState, initialTimers) {
  bossState.swingTimer = 1.4;
  bossState.phaseTimers = { ...initialTimers };
  bossState.stackTimer = 0;
  bossState.addsSpawned = false;
  bossState.partyDeathTriggered = false;
  bossState.playerDeathTriggered = false;
  bossState.addMeta.clear();
}

export function spawnAdds(ctx) {
  const { state, spec, boss, bus } = ctx;
  if (boss.addsSpawned) return;
  boss.addsSpawned = true;
  for (let i = 0; i < spec.adds.length; i++) {
    const def = spec.adds[i];
    const add = createUnit(def, "hostile");
    add.x = def.spawnX;
    add.y = def.spawnY;
    add.target = "p-tank";
    state.enemies.push(add);
    state.units.set(add.id, add);
    boss.addMeta.set(add.id, {
      def,
      swingTimer: 1.5 + i * 0.6,
      castTimer: def.castSpell ? 3.5 : Infinity,
      debuffTimer: 4 + i * 1.4,
    });
  }
  bus.emit({
    type: "warning",
    time: state.time,
    text: "Three foundry wardens enter the nave",
    school: "shadow",
    duration: 3.5,
  });
}

export function enterPhase(ctx, phaseDef) {
  const { state, boss, bus } = ctx;
  state.phase = { index: phaseDef.index, name: phaseDef.name };
  boss.phaseTimers = { ...phaseDef.timers };
  bus.emit({ type: "phase", time: state.time, phase: phaseDef.index, name: phaseDef.name });
  if (phaseDef.spawnAdds) spawnAdds(ctx);
  if (phaseDef.enrageSeconds) {
    state.enrage = { start: state.time, end: state.time + phaseDef.enrageSeconds };
    bus.emit({ type: "warning", time: state.time, text: "Enrage timer started", school: "blood", duration: 3.2 });
  }
  if (phaseDef.stackAura) {
    boss.stackTimer = phaseDef.stackAura.interval;
    addAura(ctx, state.boss, {
      id: phaseDef.stackAura.id,
      name: phaseDef.stackAura.name,
      icon: phaseDef.stackAura.icon,
      school: phaseDef.stackAura.school,
      harmful: false,
      dispel: null,
      stacks: 1,
      maxStacks: phaseDef.stackAura.maxStacks,
    }, Infinity);
  }
  if (phaseDef.index === 1) recordChatBatch(ctx, "phase2");
  if (phaseDef.index === 2) recordChatBatch(ctx, "phase3");
}

export function triggerBossAbility(ctx, phaseDef, dt) {
  const { state, spec, boss: bossState, rng, bus } = ctx;
  const boss = state.boss;
  if (!boss || boss.dead) return;
  const cdMult = phaseDef.cooldownMult ?? 1;
  const castMult = phaseDef.castSpeedMult ?? 1;
  const dmgMult = phaseDef.damageMult ?? 1;
  const stacksAura = boss.auras.find((a) => a.id === "sundered-resonance");
  const stackMult = stacksAura ? 1 + stacksAura.stacks * 0.05 : 1;
  const totalMult = dmgMult * stackMult;

  for (const key of Object.keys(bossState.phaseTimers)) {
    bossState.phaseTimers[key] -= dt;
    if (bossState.phaseTimers[key] > 0) continue;
    const ab = spec.bossAbilities[key];
    if (!ab) continue;

    if (key === "cone") {
      bossState.phaseTimers[key] = ab.cooldown * cdMult;
      const tank = state.units.get("p-tank");
      const target = tank && !tank.dead ? tank : state.player;
      const angle = Math.atan2(target.y - boss.y, target.x - boss.x);
      boss.facing = angle;
      const telegraph = {
        id: uid(ctx, "tg"),
        kind: "cone",
        school: ab.school,
        x: boss.x,
        y: boss.y,
        angle,
        arc: ab.arc,
        radius: ab.radius,
        start: state.time,
        end: state.time + ab.castTime * castMult,
        state: "warning",
        burstEnd: state.time + ab.castTime * castMult + 0.65,
        damage: ab.damage * totalMult,
        ability: ab.name,
      };
      state.telegraphs.push(telegraph);
      bus.emit({ type: "warning", time: state.time, text: ab.warning, school: ab.school, duration: ab.castTime * castMult });
      startCast(ctx, boss, { name: ab.name, icon: ab.icon, school: ab.school, castTime: ab.castTime * castMult, interruptible: false }, () => {
        telegraph.state = "burst";
        for (let i = 0; i < state.raid.length; i++) {
          const u = state.raid[i];
          if (u.dead) continue;
          const dx = u.x - telegraph.x;
          const dy = u.y - telegraph.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= telegraph.radius && Math.abs(wrapAngle(Math.atan2(dy, dx) - telegraph.angle)) <= telegraph.arc * 0.5) {
            applyDamage(ctx, boss, u, ab.name, ab.school, telegraph.damage);
          }
        }
      });
    } else if (key === "pulse") {
      bossState.phaseTimers[key] = ab.cooldown * cdMult;
      const telegraph = {
        id: uid(ctx, "tg"),
        kind: "ring",
        school: ab.school,
        x: boss.x,
        y: boss.y,
        angle: 0,
        arc: Math.PI * 2,
        radius: 19,
        start: state.time,
        end: state.time + ab.castTime * castMult,
        state: "warning",
        burstEnd: state.time + ab.castTime * castMult + 0.6,
      };
      state.telegraphs.push(telegraph);
      bus.emit({ type: "warning", time: state.time, text: ab.warning, school: ab.school, duration: ab.castTime * castMult });
      startCast(ctx, boss, { name: ab.name, icon: ab.icon, school: ab.school, castTime: ab.castTime * castMult, interruptible: false }, () => {
        telegraph.state = "burst";
        for (let i = 0; i < state.raid.length; i++) {
          const u = state.raid[i];
          if (!u.dead) applyDamage(ctx, boss, u, ab.name, ab.school, ab.damage * totalMult * rng.range(0.85, 1.15));
        }
      });
    } else if (key === "hymn") {
      bossState.phaseTimers[key] = ab.cooldown * cdMult;
      bus.emit({ type: "warning", time: state.time, text: ab.warning, school: ab.school, duration: ab.castTime * castMult });
      startCast(ctx, boss, { name: ab.name, icon: ab.icon, school: ab.school, castTime: ab.castTime * castMult, interruptible: true }, () => {
        for (let i = 0; i < state.raid.length; i++) {
          const u = state.raid[i];
          if (u.dead) continue;
          applyDamage(ctx, boss, u, ab.name, ab.school, ab.damage * totalMult);
          if (rng.chance(0.42)) {
            addAura(ctx, u, ab.debuff, ab.debuff.duration);
            addDot(ctx, u, boss.id, ab.debuff, ab.debuff.tick);
          }
        }
      });
    } else if (key === "stun") {
      if (boss.cast && boss.cast.state === "casting") {
        bossState.phaseTimers[key] = 0.8;
        continue;
      }
      bossState.phaseTimers[key] = ab.cooldown * cdMult;
      const victim = state.player;
      if (victim && !victim.dead) {
        bus.emit({ type: "warning", time: state.time, text: ab.warning, school: ab.school, duration: ab.castTime * castMult });
        startCast(ctx, boss, { name: ab.name, icon: ab.icon, school: ab.school, castTime: ab.castTime * castMult, interruptible: false }, () => {
          if (victim.dead) return;
          pushEffect(ctx, "beam", ab.school, boss, victim, 0.45);
          applyDamage(ctx, boss, victim, ab.name, ab.school, ab.damage * totalMult);
          addAura(ctx, victim, { ...ab.debuff, harmful: true }, ab.debuff.duration);
          if (victim.cast && victim.cast.state === "casting") {
            victim.cast.state = "interrupted";
            const meta = ctx.unitMeta.get(victim.id);
            if (meta) {
              meta.castFinish = null;
              meta.channelFn = null;
            }
            bus.emit({ type: "cast", time: state.time, unit: victim.id, cast: { ...victim.cast } });
            victim.cast = null;
          }
        });
      }
    } else if (key === "pool") {
      bossState.phaseTimers[key] = ab.cooldown * cdMult;
      const victim = rng.pick(state.raid.filter((u) => !u.dead));
      if (victim) {
        state.telegraphs.push({
          id: uid(ctx, "tg"),
          kind: "pool",
          school: ab.school,
          x: victim.x,
          y: victim.y,
          angle: 0,
          arc: Math.PI * 2,
          radius: ab.radius,
          start: state.time,
          end: state.time + ab.duration,
          state: "active",
          burstEnd: state.time + ab.duration + 0.3,
          tickNext: state.time + 1.2,
          tickDamage: ab.tickDamage * totalMult,
          ability: ab.name,
        });
      }
    } else if (key === "curse" || key === "poison" || key === "bleed") {
      bossState.phaseTimers[key] = ab.cooldown * cdMult;
      const candidates = state.raid.filter((u) => !u.dead);
      if (candidates.length) {
        const target = rng.pick(candidates);
        addAura(ctx, target, { ...ab, harmful: true }, ab.duration);
        addDot(ctx, target, boss.id, ab, ab.tick * totalMult);
      }
    }
  }

  if (phaseDef.stackAura) {
    bossState.stackTimer -= dt;
    if (bossState.stackTimer <= 0) {
      bossState.stackTimer = phaseDef.stackAura.interval;
      addAura(ctx, boss, {
        id: phaseDef.stackAura.id,
        name: phaseDef.stackAura.name,
        icon: phaseDef.stackAura.icon,
        school: phaseDef.stackAura.school,
        harmful: false,
        dispel: null,
        stacks: 1,
        maxStacks: phaseDef.stackAura.maxStacks,
      }, Infinity);
    }
  }

  if (!bossState.partyDeathTriggered && state.phase.index >= 1) {
    const target = state.party.find((u) => u.id !== "player" && u.id !== "p-heal" && !u.dead);
    if (target && state.boss.health.now / state.boss.health.max < 0.62) {
      bossState.partyDeathTriggered = true;
      pushEffect(ctx, "beam", "blood", boss, target, 0.55);
      applyDamage(ctx, boss, target, spec.bossAbilities.execute.name, "blood", target.health.max * 1.4, {
        guaranteed: true,
        ignoreAbsorb: true,
        crit: true,
      });
    }
  }

  if (!bossState.playerDeathTriggered && ctx.fightIndex % 3 === 2 && state.phase.index >= 2 && !state.player.dead) {
    if (state.boss.health.now / state.boss.health.max < 0.24) {
      bossState.playerDeathTriggered = true;
      bus.emit({ type: "warning", time: state.time, text: spec.bossAbilities.execute.warning, school: "blood", duration: 2.2 });
      pushEffect(ctx, "beam", "blood", boss, state.player, 0.6);
      applyDamage(ctx, boss, state.player, spec.bossAbilities.execute.name, "blood", state.player.health.max * 1.6, {
        guaranteed: true,
        ignoreAbsorb: true,
        crit: true,
      });
    }
  }

  bossState.swingTimer -= dt;
  if (bossState.swingTimer <= 0) {
    bossState.swingTimer = spec.boss.swingInterval * cdMult;
    const tank = state.units.get("p-tank");
    const target = tank && !tank.dead ? tank : state.raid.find((u) => !u.dead);
    if (target) {
      boss.facing = Math.atan2(target.y - boss.y, target.x - boss.x);
      boss.target = target.id;
      pushEffect(ctx, "slash", spec.boss.swingSchool, boss, target, 0.24);
      applyDamage(ctx, boss, target, spec.boss.swingAbility, spec.boss.swingSchool, spec.boss.swingDamage * totalMult * rng.range(0.86, 1.16));
    }
  }
}

export function stepAdds(ctx, dt) {
  const { state, boss, rng } = ctx;
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const add = state.enemies[i];
    if (add.rank === "boss" || add.dead) continue;
    const meta = boss.addMeta.get(add.id);
    if (!meta) continue;
    const distGoal = Math.hypot(meta.def.targetX - add.x, meta.def.targetY - add.y);
    if (distGoal > 0.4) {
      moveToward(state, add, meta.def.targetX, meta.def.targetY, 5.2 * dt);
      continue;
    }
    meta.swingTimer -= dt;
    if (meta.swingTimer <= 0) {
      meta.swingTimer = meta.def.swingInterval;
      const tank = state.units.get("p-tank");
      const target = tank && !tank.dead ? tank : state.raid.find((u) => !u.dead);
      if (target) {
        add.facing = Math.atan2(target.y - add.y, target.x - add.x);
        pushEffect(ctx, "projectile", meta.def.school, add, target, 0.34);
        applyDamage(ctx, add, target, meta.def.abilityName, meta.def.school, meta.def.swingDamage * rng.range(0.85, 1.15));
      }
    }
    if (meta.def.castSpell) {
      meta.castTimer -= dt;
      if (meta.castTimer <= 0 && !add.cast) {
        meta.castTimer = meta.def.castSpell.interval;
        startCast(ctx, add, meta.def.castSpell, () => {
          const target = rng.pick(state.raid.filter((u) => !u.dead));
          if (target) applyDamage(ctx, add, target, meta.def.castSpell.name, meta.def.castSpell.school, meta.def.castSpell.damage);
        });
      }
    }
    if (meta.def.dispelDebuff) {
      meta.debuffTimer -= dt;
      if (meta.debuffTimer <= 0) {
        meta.debuffTimer = 11;
        const victim = rng.pick(state.raid.filter((u) => !u.dead));
        if (victim) {
          addAura(ctx, victim, { ...meta.def.dispelDebuff, harmful: true }, meta.def.dispelDebuff.duration);
          addDot(ctx, victim, add.id, meta.def.dispelDebuff, meta.def.dispelDebuff.tick);
        }
      }
    }
  }
}
