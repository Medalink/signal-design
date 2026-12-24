import { createRng } from "./rng.js";
import { createEventBus, recordChatBatch } from "./sim-events.js";
import { addAura, createUnit, stepAurasAndDots, stepResources } from "./sim-units.js";
import { createProgression, resetProgression, stepIntermission } from "./sim-progression.js";
import { stepCasts } from "./sim-casts.js";
import { applyDamage, stepTelegraphsAndEffects } from "./sim-combat.js";
import { executePlayerAbility, updateSlotStates } from "./sim-abilities.js";
import { createBossState, enterPhase, resetBossState, stepAdds, triggerBossAbility } from "./sim-boss.js";
import { DPS_SCHOOLS, stepRaidAI } from "./sim-ai.js";

const FIXED_DT = 1 / 30;

export function createEncounter(spec, options = {}) {
  const initialSeed = options.seed ?? 1;
  const bus = createEventBus();
  const prog = createProgression(spec);
  const boss = createBossState();
  let accumulator = 0;

  const state = {
    time: 0,
    inCombat: true,
    phase: { index: 0, name: spec.phases[0].name },
    player: null,
    party: [],
    raid: [],
    enemies: [],
    boss: null,
    units: new Map(),
    slots: [],
    combo: { now: 0, max: 5 },
    xp: { now: prog.xpNow, max: prog.xpMax, level: prog.xpLevel },
    quests: prog.quests,
    bags: prog.bags,
    gold: prog.gold,
    meters: { damage: new Map(), healing: new Map(), threat: new Map() },
    enrage: null,
    telegraphs: [],
    effects: [],
    fight: { index: 0, seed: initialSeed, kills: 0, status: "active" },
    worldRadius: spec.worldRadius ?? 26,
  };

  const ctx = {
    spec,
    state,
    rng: createRng(initialSeed),
    bus,
    prog,
    boss,
    unitMeta: new Map(),
    deadAt: new Map(),
    dots: [],
    slotMeta: new Map(),
    baseSeed: initialSeed,
    fightIndex: 0,
    totalKills: 0,
    nextId: 1,
    manualUntil: -Infinity,
    gcdEnd: 0,
    procActiveUntil: -Infinity,
  };

  function buildFight(seed, keepProgression) {
    ctx.rng = createRng(seed);
    ctx.baseSeed = seed;
    state.inCombat = true;
    state.fight = { index: ctx.fightIndex, seed, kills: ctx.totalKills, status: "active" };
    state.phase = { index: 0, name: spec.phases[0].name };
    state.enrage = null;
    state.telegraphs.length = 0;
    state.effects.length = 0;
    state.combo.now = 0;
    state.units.clear();
    state.party.length = 0;
    state.raid.length = 0;
    state.enemies.length = 0;
    state.meters.damage.clear();
    state.meters.healing.clear();
    state.meters.threat.clear();
    ctx.unitMeta.clear();
    ctx.deadAt.clear();
    ctx.dots.length = 0;
    ctx.slotMeta.clear();
    ctx.gcdEnd = 0;
    ctx.procActiveUntil = -Infinity;
    ctx.manualUntil = -Infinity;
    resetBossState(boss, spec.phases[0].timers);

    if (!keepProgression) {
      resetProgression(ctx);
    }

    const bossUnit = createUnit(spec.boss, "hostile");
    bossUnit.target = "p-tank";
    state.boss = bossUnit;
    state.enemies.push(bossUnit);
    state.units.set(bossUnit.id, bossUnit);
    ctx.unitMeta.set(bossUnit.id, { castFinish: null, channelFn: null, nextActionAt: 0, dispelReadyAt: 0, interruptReadyAt: 0, schoolIdx: 4 });
    if (spec.boss.initialAuras) {
      for (let i = 0; i < spec.boss.initialAuras.length; i++) {
        addAura(ctx, bossUnit, spec.boss.initialAuras[i], spec.boss.initialAuras[i].duration);
      }
    }

    const allFriends = [...spec.party, ...spec.raidExtra];
    for (let i = 0; i < allFriends.length; i++) {
      const def = allFriends[i];
      const u = createUnit(def, "friendly");
      u.target = bossUnit.id;
      u.facing = Math.atan2(bossUnit.y - u.y, bossUnit.x - u.x);
      state.raid.push(u);
      if (i < 5) state.party.push(u);
      state.units.set(u.id, u);
      ctx.unitMeta.set(u.id, {
        castFinish: null,
        channelFn: null,
        nextActionAt: state.time + ctx.rng.range(0.15, 0.9),
        dispelReadyAt: state.time + ctx.rng.range(1, 3),
        interruptReadyAt: 0,
        schoolIdx: i % DPS_SCHOOLS.length,
      });
    }
    state.player = state.party[0];
    const openingTank = state.units.get("p-tank");
    const openingThreat = spec.threat?.openingTankThreat ?? 0;
    if (openingTank && openingThreat > 0) {
      openingTank.threat = openingThreat;
      state.meters.threat.set(openingTank.id, openingThreat);
    }

    state.slots = spec.playerAbilities.map((ab) => {
      ctx.slotMeta.set(ab.id, { cdStart: 0, cdEnd: 0, charges: ab.charges, chargeReadyAt: 0 });
      return {
        ability: ab,
        cooldown: null,
        gcd: null,
        charges: ab.charges,
        usable: "yes",
        proc: false,
        active: false,
      };
    });

    addAura(ctx, state.player, { id: "foundry-banner", name: "Foundry Resolve", icon: 120, school: "holy", harmful: false, dispel: null, stacks: 1, maxStacks: 1 }, Infinity);
    recordChatBatch(ctx, "pull");
    bus.emit({ type: "phase", time: state.time, phase: 0, name: state.phase.name });
  }

  function stepFixed(dt) {
    state.time += dt;

    if (state.fight.status === "intermission") {
      const nextFightReady = stepIntermission(ctx, dt);
      stepTelegraphsAndEffects(ctx);
      if (nextFightReady) {
        ctx.fightIndex++;
        const nextSeed = typeof ctx.baseSeed === "number" ? ctx.baseSeed + 1 : ctx.baseSeed + "-" + ctx.fightIndex;
        buildFight(nextSeed, true);
      }
      updateSlotStates(ctx);
      return;
    }

    const hpFrac = state.boss.health.now / state.boss.health.max;
    const currentPhase = spec.phases[state.phase.index];
    const nextPhase = spec.phases[state.phase.index + 1];
    if (nextPhase && hpFrac <= nextPhase.enterAtHealthFraction) {
      enterPhase(ctx, nextPhase);
    }

    triggerBossAbility(ctx, spec.phases[state.phase.index] ?? currentPhase, dt);
    stepAdds(ctx, dt);
    stepRaidAI(ctx, dt);
    stepCasts(ctx);
    stepAurasAndDots(ctx, applyDamage);
    stepTelegraphsAndEffects(ctx);
    stepResources(state, dt);
    const threatDecay = spec.threat?.decayPerSec ?? 0;
    if (threatDecay > 0) {
      const keep = Math.max(0, 1 - threatDecay * dt);
      for (let i = 0; i < state.raid.length; i++) {
        const u = state.raid[i];
        if (u.threat > 0) {
          u.threat *= keep;
          state.meters.threat.set(u.id, u.threat);
        }
      }
    }
    updateSlotStates(ctx);
  }

  function step(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    accumulator += Math.min(dt, 0.25);
    while (accumulator >= FIXED_DT) {
      accumulator -= FIXED_DT;
      stepFixed(FIXED_DT);
    }
  }

  function reset(seed = options.seed ?? 1) {
    state.time = 0;
    accumulator = 0;
    ctx.fightIndex = 0;
    ctx.totalKills = 0;
    ctx.nextId = 1;
    buildFight(seed, false);
  }

  function setTarget(unitId) {
    const u = state.units.get(unitId);
    if (u && !u.dead) {
      state.player.target = u.id;
      return true;
    }
    return false;
  }

  buildFight(ctx.baseSeed, false);

  return {
    state,
    step,
    on: bus.on,
    press: (abilityId) => executePlayerAbility(ctx, abilityId, true),
    setTarget,
    reset,
  };
}
