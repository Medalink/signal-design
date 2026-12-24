import { mountLibrary } from "../library.js";
import { renderParty, renderRaid } from "../../src/js/game/group.js";
import { renderBoss, triggerBossPhaseSweep } from "../../src/js/game/boss.js";
import { renderNameplates } from "../../src/js/game/nameplate.js";
import { initAuras } from "../../src/js/game/aura.js";
import { runEncounter } from "../game/run.js";
import { encounterSpec } from "../game/encounter.js";
import { createEncounter } from "../game/sim.js";
import { spawnAdds } from "../game/sim-boss.js";
import { mountWorld } from "../game/world.js";

mountLibrary();
initAuras();

const EXTRA_NAMES = [
  "Alric", "Sable", "Kestrel", "Orin", "Wren",
  "Calen", "Jora", "Thane", "Lina", "Harrow",
  "Marek", "Edda", "Perrin", "Sorrel", "Vey",
  "Dax", "Isla", "Baird", "Nessa", "Cairn",
];
const EXTRA_WHO = [
  "var(--sd-accent)", "var(--sd-warning)", "var(--sd-success)",
  "var(--sd-extra)", "var(--sd-pending)", "var(--sd-danger)",
];
const EXTRA_ROLES = ["damage", "damage", "damage", "healer", "tank"];

function createExtraRoster() {
  return EXTRA_NAMES.map((name, i) => ({
    id: `x-${i}`,
    name,
    level: 60,
    reaction: "friendly",
    role: EXTRA_ROLES[i % EXTRA_ROLES.length],
    who: EXTRA_WHO[i % EXTRA_WHO.length],
    rank: "normal",
    health: { now: 26000, max: 26000, absorb: 0, incoming: 0 },
    resource: { kind: "mana", now: 8000, max: 10000 },
    cast: null,
    auras: [],
    target: "boss",
    threat: 0,
    dead: false,
    x: 0,
    y: 0,
    facing: 0,
  }));
}

const partyHost = document.getElementById("live-party");
const partyTargetStatus = document.getElementById("party-target-status");
const partyClock = document.getElementById("party-clock");
const partyPauseBtn = document.getElementById("btn-party-pause");
const partyRangeBtn = document.getElementById("btn-party-range");
const partyOfflineBtn = document.getElementById("btn-party-offline");
const partyDeadBtn = document.getElementById("btn-party-dead");

const raidHost = document.getElementById("live-raid");
const raidFrame = document.getElementById("raid-frame");
const raid20Btn = document.getElementById("btn-raid-20");
const raid40Btn = document.getElementById("btn-raid-40");
const raidWidthRange = document.getElementById("raid-width-range");
const raidWidthValue = document.getElementById("raid-width-value");
const raidTargetStatus = document.getElementById("raid-target-status");
const raidPerfEl = document.getElementById("raid-perf");

const bossHost = document.getElementById("live-boss");
const bossPhaseReadout = document.getElementById("boss-phase-readout");
const bossPauseBtn = document.getElementById("btn-boss-pause");

let selectedPartyTarget = "p-tank";
let selectedRaidTarget = "p-tank";
let raidSize = 20;
let partyPaused = false;
let bossPaused = false;
let forceOutOfRange = false;
let forceOffline = false;
let forceDead = false;
let extraRoster = createExtraRoster();
let raidPerfAvg = 0;
let raidFrames = 0;
let partyDispelIdx = 0;
const DISPEL_SAMPLE = [
  { id: "sample-magic", name: "Soot Hex", icon: 505, school: "shadow", harmful: true, dispel: "magic", stacks: 1 },
  { id: "sample-curse", name: "Tarnished Tone", icon: 306, school: "shadow", harmful: true, dispel: "curse", stacks: 2 },
  { id: "sample-poison", name: "Verdigris Fume", icon: 506, school: "nature", harmful: true, dispel: "poison", stacks: 1 },
  { id: "sample-bleed", name: "Riven Seam", icon: 308, school: "blood", harmful: true, dispel: "bleed", stacks: 3 },
];

const bossRunner = createEncounter(encounterSpec, { seed: 42 });
const bossSpec = encounterSpec.boss;
let bossDemoTime = 0;
let bossDemoEnrage = null;
let bossDemoPhaseIdx = 0;
let bossDemoLastHit = 0;

function applyBossJump(phaseIdx) {
  const def = encounterSpec.phases[phaseIdx] ?? encounterSpec.phases[0];
  bossDemoPhaseIdx = phaseIdx;
  const targetFrac = phaseIdx === 0 ? 0.96 : phaseIdx === 1 ? 0.68 : 0.33;
  bossRunner.state.boss.health.now = Math.round(bossSpec.maxHealth * targetFrac);
  bossRunner.state.phase = { index: def.index, name: def.name };
  if (phaseIdx === 2) {
    bossDemoEnrage = { start: bossDemoTime, end: bossDemoTime + 42 };
    bossRunner.state.boss.auras = [
      { id: "cantor-mantle", name: "Cantor Mantle", icon: 401, school: "shadow", harmful: false, dispel: null, stacks: 1, start: 0, end: Infinity },
      { id: "sundered-resonance", name: "Sundered Resonance", icon: 409, school: "blood", harmful: false, dispel: null, stacks: 4, start: bossDemoTime, end: Infinity },
    ];
  } else {
    bossDemoEnrage = null;
    bossRunner.state.boss.auras = [
      { id: "cantor-mantle", name: "Cantor Mantle", icon: 401, school: "shadow", harmful: false, dispel: null, stacks: 1, start: 0, end: Infinity },
    ];
  }
  bossRunner.state.enrage = bossDemoEnrage;
  bossRunner.state.boss.cast = null;
  triggerBossPhaseSweep(bossHost);
}

const mainRunner = runEncounter({
  seed: 42,
  onFrame(state, time, dt) {
    if (!partyPaused) {
      const partyUnits = state.party.map((u, idx) => {
        const clone = { ...u };
        if (idx === 3 && forceOutOfRange) clone.outOfRange = true;
        if (idx === 4 && forceOffline) clone.offline = true;
        if (idx === 2 && forceDead) {
          clone.dead = true;
          clone.health = { now: 0, max: u.health.max, absorb: 0, incoming: 0 };
        }
        return clone;
      });
      renderParty(partyHost, partyUnits, time, {
        targetId: selectedPartyTarget,
        onTarget(unitId) {
          selectedPartyTarget = unitId;
          const unit = state.units.get(unitId);
          partyTargetStatus.textContent = `Target: ${unit?.name ?? unitId}`;
          partyTargetStatus.dataset.tone = "accent";
        },
      });
      partyClock.textContent = `${time.toFixed(1)} s`;

      for (let i = 0; i < extraRoster.length; i++) {
        const ex = extraRoster[i];
        const wave = Math.sin(time * (0.7 + (i % 5) * 0.14) + i * 1.1);
        if (wave < -0.78 && Math.random() < 0.08) {
          ex.health.now = Math.max(ex.health.max * 0.16, ex.health.now - ex.health.max * 0.18);
        } else {
          ex.health.now = Math.min(ex.health.max, ex.health.now + ex.health.max * dt * 0.18);
        }
        ex.health.incoming = ex.health.now < ex.health.max * 0.72 ? ex.health.max * 0.18 : 0;
        ex.health.absorb = i % 6 === 0 ? ex.health.max * 0.12 : 0;
        ex.outOfRange = i === 13;
        ex.offline = i === 18;
        if (i === 4 && ex.auras.length === 0) {
          ex.auras = [{ id: "ex-poison", name: "Verdigris Fume", icon: 506, school: "nature", harmful: true, dispel: "poison", stacks: 1, start: time, end: time + 12 }];
        }
      }

      const raidList = raidSize === 40 ? state.raid.concat(extraRoster) : state.raid;
      const t0 = performance.now();
      renderRaid(raidHost, raidList, time, {
        targetId: selectedRaidTarget,
        onTarget(unitId) {
          selectedRaidTarget = unitId;
          const found = raidList.find((r) => r.id === unitId);
          raidTargetStatus.textContent = `Target: ${found?.name ?? unitId}`;
          raidTargetStatus.dataset.tone = "accent";
        },
      });
      const elapsed = performance.now() - t0;
      raidPerfAvg = raidFrames === 0 ? elapsed : raidPerfAvg * 0.92 + elapsed * 0.08;
      raidFrames++;
      if (raidFrames % 12 === 0) {
        raidPerfEl.textContent = `${raidSize} units · ${raidPerfAvg.toFixed(2)} ms/frame`;
      }
    }

    if (!bossPaused) {
      bossDemoTime += dt;
      const b = bossRunner.state.boss;
      if (bossDemoTime - bossDemoLastHit >= 0.45) {
        bossDemoLastHit = bossDemoTime;
        const drop = Math.round(b.health.max * 0.0085);
        b.health.now = Math.max(Math.round(b.health.max * 0.04), b.health.now - drop);
        const frac = b.health.now / b.health.max;
        if (bossDemoPhaseIdx === 0 && frac <= 0.7) applyBossJump(1);
        else if (bossDemoPhaseIdx === 1 && frac <= 0.35) applyBossJump(2);
      }
      if (b.cast && bossDemoTime >= b.cast.end) {
        b.cast = null;
      }
      if (!b.cast && Math.floor(bossDemoTime) % 7 === 2) {
        b.cast = {
          name: bossDemoPhaseIdx === 0 ? "Searing Arc" : bossDemoPhaseIdx === 1 ? "Mourning Hymn" : "Resonant Shock",
          icon: bossDemoPhaseIdx === 0 ? 301 : bossDemoPhaseIdx === 1 ? 303 : 302,
          school: bossDemoPhaseIdx === 0 ? "fire" : bossDemoPhaseIdx === 1 ? "shadow" : "frost",
          start: bossDemoTime,
          end: bossDemoTime + 3.0,
          channel: false,
          interruptible: bossDemoPhaseIdx === 1,
          state: "casting",
        };
      }
      renderBoss(bossHost, b, { phase: bossRunner.state.phase, enrage: bossDemoEnrage }, bossDemoTime, {
        phaseMarks: [0.7, 0.35],
      });
      bossPhaseReadout.textContent = `Phase ${bossRunner.state.phase.index + 1} · ${bossRunner.state.phase.name}`;
    }
  },
});

partyPauseBtn.addEventListener("click", () => {
  partyPaused = !partyPaused;
  partyPauseBtn.setAttribute("aria-pressed", String(partyPaused));
  partyPauseBtn.textContent = partyPaused ? "Resume" : "Pause";
});

document.getElementById("btn-party-hit").addEventListener("click", () => {
  const target = mainRunner.encounter.state.party[1];
  target.health.now = Math.max(target.health.max * 0.14, target.health.now - target.health.max * 0.28);
  target.health.incoming = Math.round(target.health.max * 0.22);
});

document.getElementById("btn-party-dispel").addEventListener("click", () => {
  const sample = DISPEL_SAMPLE[partyDispelIdx % DISPEL_SAMPLE.length];
  partyDispelIdx++;
  const unit = mainRunner.encounter.state.party[partyDispelIdx % mainRunner.encounter.state.party.length];
  const now = mainRunner.encounter.state.time;
  unit.auras = [
    ...unit.auras.filter((a) => !a.harmful),
    { ...sample, id: `${sample.id}-${partyDispelIdx}`, start: now, end: now + 12 },
  ];
});

partyRangeBtn.addEventListener("click", () => {
  forceOutOfRange = !forceOutOfRange;
  partyRangeBtn.setAttribute("aria-pressed", String(forceOutOfRange));
});

partyOfflineBtn.addEventListener("click", () => {
  forceOffline = !forceOffline;
  partyOfflineBtn.setAttribute("aria-pressed", String(forceOffline));
});

partyDeadBtn.addEventListener("click", () => {
  forceDead = !forceDead;
  partyDeadBtn.setAttribute("aria-pressed", String(forceDead));
});

raid20Btn.addEventListener("click", () => {
  raidSize = 20;
  raid20Btn.setAttribute("aria-pressed", "true");
  raid40Btn.setAttribute("aria-pressed", "false");
});

raid40Btn.addEventListener("click", () => {
  raidSize = 40;
  raid20Btn.setAttribute("aria-pressed", "false");
  raid40Btn.setAttribute("aria-pressed", "true");
});

raidWidthRange.addEventListener("input", () => {
  const w = `${raidWidthRange.value}px`;
  raidFrame.style.maxWidth = w;
  raidWidthValue.textContent = w;
});

document.getElementById("btn-raid-spike").addEventListener("click", () => {
  const list = mainRunner.encounter.state.raid;
  for (let i = 0; i < list.length; i += 2) {
    const u = list[i];
    if (!u.dead) u.health.now = Math.max(u.health.max * 0.12, u.health.now - u.health.max * 0.34);
  }
  for (let i = 0; i < extraRoster.length; i += 2) {
    const u = extraRoster[i];
    u.health.now = Math.max(u.health.max * 0.12, u.health.now - u.health.max * 0.34);
  }
});

document.getElementById("btn-raid-dispel").addEventListener("click", () => {
  const now = mainRunner.encounter.state.time;
  const list = raidSize === 40 ? mainRunner.encounter.state.raid.concat(extraRoster) : mainRunner.encounter.state.raid;
  for (let i = 0; i < 4; i++) {
    const u = list[(partyDispelIdx + i * 3) % list.length];
    const sample = DISPEL_SAMPLE[(partyDispelIdx + i) % DISPEL_SAMPLE.length];
    u.auras = [{ ...sample, id: `rd-${partyDispelIdx}-${i}`, start: now, end: now + 10 }];
  }
  partyDispelIdx++;
});

document.getElementById("btn-boss-p1").addEventListener("click", () => applyBossJump(0));
document.getElementById("btn-boss-p2").addEventListener("click", () => applyBossJump(1));
document.getElementById("btn-boss-p3").addEventListener("click", () => applyBossJump(2));
document.getElementById("btn-boss-enrage").addEventListener("click", () => {
  if (bossDemoPhaseIdx < 2) applyBossJump(2);
  bossDemoEnrage = { start: bossDemoTime - 33, end: bossDemoTime + 9 };
  bossRunner.state.enrage = bossDemoEnrage;
  renderBoss(bossHost, bossRunner.state.boss, { phase: bossRunner.state.phase, enrage: bossDemoEnrage }, bossDemoTime);
});
document.getElementById("btn-boss-cast").addEventListener("click", () => {
  bossRunner.state.boss.cast = {
    name: "Mourning Hymn",
    icon: 303,
    school: "shadow",
    start: bossDemoTime,
    end: bossDemoTime + 3.2,
    channel: false,
    interruptible: true,
    state: "casting",
  };
  renderBoss(bossHost, bossRunner.state.boss, { phase: bossRunner.state.phase, enrage: bossDemoEnrage }, bossDemoTime);
});
bossPauseBtn.addEventListener("click", () => {
  bossPaused = !bossPaused;
  bossPauseBtn.setAttribute("aria-pressed", String(bossPaused));
  bossPauseBtn.textContent = bossPaused ? "Resume" : "Pause";
});

const npCanvas = document.getElementById("np-arena-canvas");
const npLayer = document.getElementById("live-nameplates");
const npPerfEl = document.getElementById("np-perf");
const npOverlapBtn = document.getElementById("btn-np-overlap");
const npAggroBtn = document.getElementById("btn-np-aggro");

const npEnc = createEncounter(encounterSpec, { seed: 7 });
npEnc.state.phase = { index: 1, name: encounterSpec.phases[1].name };
spawnAdds({
  state: npEnc.state,
  spec: encounterSpec,
  boss: { addsSpawned: false, addMeta: new Map() },
  bus: { emit() {} },
});
for (const e of npEnc.state.enemies) {
  if (e.rank !== "boss") {
    e.x = e.id === "add-sentinel" ? -5.2 : e.id === "add-acolyte" ? 0 : 5.2;
    e.y = e.id === "add-acolyte" ? 8.2 : 5.6;
    e.auras = [
      { id: `${e.id}-burn`, name: "Cinder Brand", icon: 102, school: "fire", harmful: true, dispel: null, stacks: 2, start: 0, end: 18 },
      { id: `${e.id}-poison`, name: "Briar Venom", icon: 104, school: "nature", harmful: true, dispel: "poison", stacks: 1, start: 0, end: 14 },
    ];
  }
}

const npWorld = mountWorld(npCanvas, npEnc);
let npTargetId = "add-acolyte";
let npTight = false;
let npAggro = false;
let npPerfAvg = 0;
let npFrames = 0;
let npLastWall = performance.now();
let npClock = 0;
let npRaf = 0;

function npTick(wallNow) {
  npRaf = requestAnimationFrame(npTick);
  if (document.hidden) return;
  const dt = Math.min(0.06, Math.max(0, (wallNow - npLastWall) / 1000));
  npLastWall = wallNow;
  npClock += dt;
  npEnc.step(dt);

  const enemies = npEnc.state.enemies;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    e.dead = false;
    e.health.now = Math.max(Math.round(e.health.max * (e.id === "add-thurifer" ? 0.16 : 0.42)), e.health.now);
    if (e.rank === "boss") continue;
    const spread = npTight ? 0.6 : 5.2;
    const baseX = e.id === "add-sentinel" ? -spread : e.id === "add-acolyte" ? 0 : spread;
    const baseY = npTight ? 5.8 + i * 0.25 : e.id === "add-acolyte" ? 8.2 : 5.6;
    e.x = baseX + Math.sin(npClock * 0.9 + i * 1.9) * (npTight ? 0.45 : 1.1);
    e.y = baseY + Math.cos(npClock * 0.7 + i * 1.3) * 0.35;
    if (npAggro && e.id === "add-sentinel") {
      e.threatState = "aggro";
    } else if (e.id === "add-thurifer") {
      e.threatState = "high";
    } else {
      e.threatState = "none";
    }
    if (e.id === "add-acolyte" && !e.cast && Math.floor(npClock) % 6 === 1) {
      e.cast = {
        name: "Dampened Choir",
        icon: 504,
        school: "shadow",
        start: npClock,
        end: npClock + 3.0,
        channel: false,
        interruptible: true,
        state: "casting",
      };
    }
    if (e.cast && npClock >= e.cast.end) e.cast = null;
  }

  const w = npLayer.clientWidth || 960;
  const h = npLayer.clientHeight || 540;
  const t0 = performance.now();
  renderNameplates(npLayer, enemies, (id) => npWorld.screenOf(id), npClock, {
    targetId: npTargetId,
    width: w,
    height: h,
    onTarget(id) {
      npTargetId = id;
    },
  });
  const elapsed = performance.now() - t0;
  npPerfAvg = npFrames === 0 ? elapsed : npPerfAvg * 0.92 + elapsed * 0.08;
  npFrames++;
  if (npFrames % 12 === 0) {
    npPerfEl.textContent = `${enemies.length} plates · ${npPerfAvg.toFixed(2)} ms/frame`;
  }
}

npRaf = requestAnimationFrame(npTick);

document.getElementById("btn-np-cycle").addEventListener("click", () => {
  const ids = npEnc.state.enemies.map((e) => e.id);
  const idx = ids.indexOf(npTargetId);
  npTargetId = ids[(idx + 1) % ids.length];
});

npOverlapBtn.addEventListener("click", () => {
  npTight = !npTight;
  npOverlapBtn.setAttribute("aria-pressed", String(npTight));
  npOverlapBtn.textContent = npTight ? "Spread adds" : "Tight cluster";
});

document.getElementById("btn-np-execute").addEventListener("click", () => {
  const u = npEnc.state.enemies.find((e) => e.id === npTargetId);
  if (u) u.health.now = Math.round(u.health.max * 0.14);
});

document.getElementById("btn-np-cast").addEventListener("click", () => {
  const u = npEnc.state.enemies.find((e) => e.id === npTargetId) ?? npEnc.state.enemies[1];
  if (!u) return;
  u.cast = {
    name: "Dampened Choir",
    icon: 504,
    school: "shadow",
    start: npClock,
    end: npClock + 3.2,
    channel: false,
    interruptible: true,
    state: "casting",
  };
});

npAggroBtn.addEventListener("click", () => {
  npAggro = !npAggro;
  npAggroBtn.setAttribute("aria-pressed", String(npAggro));
});

const stateRaidGrid = document.getElementById("state-raid-grid");
const RAID_STATES = [
  { label: "Healthy", unit: { id: "sr-1", name: "Braska", role: "tank", who: "var(--sd-warning)", health: { now: 52000, max: 52000, absorb: 0, incoming: 0 } } },
  { label: "Low (30%)", unit: { id: "sr-2", name: "Oswin", role: "damage", who: "var(--sd-accent)", health: { now: 8100, max: 27000, absorb: 0, incoming: 0 } } },
  { label: "Critical (14%)", unit: { id: "sr-3", name: "Tamsin", role: "damage", who: "var(--sd-pending)", health: { now: 3700, max: 26500, absorb: 0, incoming: 0 } } },
  { label: "Absorb shield", unit: { id: "sr-4", name: "Maren", role: "healer", who: "var(--sd-success)", health: { now: 21000, max: 26000, absorb: 6500, incoming: 0 } } },
  { label: "Incoming heal", unit: { id: "sr-5", name: "Varek", role: "tank", who: "var(--sd-warning)", health: { now: 26000, max: 49000, absorb: 0, incoming: 13000 } } },
  { label: "Removable dispel", unit: { id: "sr-6", name: "Klara", role: "damage", who: "var(--sd-accent)", health: { now: 17400, max: 24800, absorb: 0, incoming: 0 }, auras: [{ id: "sr-hex", name: "Soot Hex", icon: 505, school: "shadow", harmful: true, dispel: "magic", stacks: 1, start: 0, end: 11 }] } },
  { label: "Aggro threat", unit: { id: "sr-7", name: "Bram", role: "damage", who: "var(--sd-danger)", threatState: "aggro", health: { now: 19200, max: 28500, absorb: 0, incoming: 0 } } },
  { label: "High threat", unit: { id: "sr-8", name: "Runa", role: "damage", who: "var(--sd-extra)", threatState: "high", health: { now: 22400, max: 26200, absorb: 0, incoming: 0 } } },
  { label: "Out of range", unit: { id: "sr-9", name: "Fenn", role: "damage", who: "var(--sd-pending)", outOfRange: true, health: { now: 19000, max: 25600, absorb: 0, incoming: 0 } } },
  { label: "Dead", unit: { id: "sr-10", name: "Idra", role: "damage", who: "var(--sd-accent)", dead: true, health: { now: 0, max: 25400, absorb: 0, incoming: 0 } } },
  { label: "Offline", unit: { id: "sr-11", name: "Lorn", role: "damage", who: "var(--sd-danger)", offline: true, health: { now: 0, max: 24900, absorb: 0, incoming: 0 } } },
  { label: "Targeted", unit: { id: "sr-12", name: "Dahlia", role: "healer", who: "var(--sd-success)", health: { now: 22100, max: 25500, absorb: 0, incoming: 3400 } }, target: true },
];

for (const item of RAID_STATES) {
  const card = document.createElement("div");
  card.className = "grid gap-1.5 content-start";
  const cap = document.createElement("span");
  cap.className = "text-3xs font-data text-fg-subtle";
  cap.textContent = item.label;
  const host = document.createElement("div");
  host.className = "sd-game-raid";
  host.style.gridTemplateColumns = "1fr";
  renderRaid(host, [{
    level: 60, reaction: "friendly", rank: "normal", resource: null, cast: null,
    auras: [], target: null, threat: 0, dead: false, x: 0, y: 0, facing: 0,
    ...item.unit,
  }], 4, { targetId: item.target ? item.unit.id : null });
  card.append(cap, host);
  stateRaidGrid.append(card);
}

const stateNpGrid = document.getElementById("state-np-grid");
const NP_STATES = [
  { label: "Normal hostile", target: false, unit: { id: "sn-1", name: "Vesper Sentinel", reaction: "hostile", health: { now: 120000, max: 155000, absorb: 0, incoming: 0 }, threatState: "none" } },
  { label: "Target + cast + debuffs", target: true, unit: { id: "sn-2", name: "Bellows Acolyte", reaction: "hostile", health: { now: 84000, max: 135000, absorb: 0, incoming: 0 }, threatState: "none", cast: { name: "Dampened Choir", icon: 504, school: "shadow", start: 0, end: 3.2, channel: false, interruptible: true, state: "casting" }, auras: [{ id: "sn-dot1", name: "Cinder Brand", icon: 102, school: "fire", harmful: true, dispel: null, stacks: 2, start: 0, end: 12 }, { id: "sn-dot2", name: "Briar Venom", icon: 104, school: "nature", harmful: true, dispel: "poison", stacks: 1, start: 0, end: 9 }] } },
  { label: "Aggro threat", target: false, unit: { id: "sn-3", name: "Slag Thurifer", reaction: "hostile", health: { now: 92000, max: 145000, absorb: 0, incoming: 0 }, threatState: "aggro" } },
  { label: "Execute (<20%)", target: false, unit: { id: "sn-4", name: "Slag Thurifer", reaction: "hostile", health: { now: 21000, max: 145000, absorb: 0, incoming: 0 }, threatState: "high" } },
  { label: "Locked cast", target: true, unit: { id: "sn-5", name: "Iron Cantor", reaction: "hostile", health: { now: 90000, max: 155000, absorb: 0, incoming: 0 }, threatState: "none", cast: { name: "Searing Arc", icon: 301, school: "fire", start: 0, end: 3.2, channel: false, interruptible: false, state: "casting" } } },
  { label: "Neutral / friendly", target: false, unit: { id: "sn-6", name: "Foundry Watcher", reaction: "friendly", health: { now: 40000, max: 40000, absorb: 0, incoming: 0 }, threatState: "none" } },
];

for (const item of NP_STATES) {
  const card = document.createElement("div");
  card.className = "grid gap-1.5 content-start";
  const cap = document.createElement("span");
  cap.className = "text-3xs font-data text-fg-subtle";
  cap.textContent = item.label;
  const stage = document.createElement("div");
  stage.className = "relative w-full h-24 bg-tone-0 overflow-hidden";
  card.append(cap, stage);
  stateNpGrid.append(card);

  const renderStatePlate = () => {
    const w = stage.clientWidth || 220;
    const h = stage.clientHeight || 96;
    renderNameplates(stage, [{
      level: 61, role: null, who: null, rank: "elite", resource: null, cast: null,
      auras: [], target: null, threat: 0, dead: false, x: 0, y: 0, facing: 0,
      ...item.unit,
    }], () => ({ x: w * 0.5, y: h - 14, scale: Math.min(1, (w - 20) / (item.target ? 192 : 128)), visible: true }), 1.2, {
      targetId: item.target ? item.unit.id : null,
      width: w,
      height: h,
      showFriendly: true,
      poolSize: 1,
    });
  };
  renderStatePlate();
  new ResizeObserver(renderStatePlate).observe(stage);
}
