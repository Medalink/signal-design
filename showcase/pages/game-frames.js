import { mountLibrary } from "../library.js";
import { initAuras } from "../../src/js/game/aura.js";
import { initActionBars } from "../../src/js/game/slot.js";
import { renderCluster, renderUnit, triggerUnitHit } from "../../src/js/game/unit.js";
import { runEncounter } from "../game/run.js";
import { mountWorld } from "../game/world.js";

mountLibrary();
initAuras();
initActionBars();

const livePlayerEl = document.getElementById("live-player");
const liveTargetEl = document.getElementById("live-target");
const liveStatus = document.getElementById("live-status");
const livePauseBtn = document.getElementById("btn-live-pause");
const liveRetargetBtn = document.getElementById("btn-live-retarget");
const liveHitBtn = document.getElementById("btn-live-hit");

const secTotEl = document.getElementById("sec-tot");
const secFocusEl = document.getElementById("sec-focus");
const secPetEl = document.getElementById("sec-pet");
const petRangeBtn = document.getElementById("btn-pet-range");
const petDeadBtn = document.getElementById("btn-pet-dead");
const focusSwapBtn = document.getElementById("btn-focus-swap");

const stageEl = document.getElementById("cluster-stage");
const canvasEl = document.getElementById("cluster-canvas");
const stageClusterEl = document.getElementById("stage-cluster");
const clusterCombatBtn = document.getElementById("btn-cluster-combat");
const clusterComboBtn = document.getElementById("btn-cluster-combo");
const clusterSpendBtn = document.getElementById("btn-cluster-spend");
const clusterHitBtn = document.getElementById("btn-cluster-hit");
const clusterStatus = document.getElementById("cluster-status");

let paused = false;
let forceOutOfCombat = false;
let petOutOfRange = false;
let petDead = false;
let focusMode = 0;
let manualCombo = null;
let targetCycleIdx = 0;

const petUnit = {
  id: "pet-hound",
  name: "Ash Hound",
  level: 60,
  reaction: "friendly",
  role: null,
  who: "var(--sd-extra)",
  rank: "normal",
  health: { now: 16200, max: 18000, absorb: 1200, incoming: 0 },
  resource: { kind: "focus", now: 74, max: 100 },
  cast: null,
  auras: [
    { id: "pet-leash", name: "Tempered Collar", icon: 601, school: "physical", harmful: false, dispel: null, stacks: 1, start: 0, end: Infinity },
  ],
  target: "boss",
  threat: 22,
  dead: false,
  x: 0,
  y: 0,
  facing: 0,
};

let world = null;

function positionCluster() {
  if (!world || !stageEl || !stageClusterEl) return;
  const scr = world.screenOf("player");
  const w = stageEl.clientWidth;
  const h = stageEl.clientHeight;
  const ch = stageClusterEl.offsetHeight || 100;
  const cw = stageClusterEl.offsetWidth || 320;
  if (scr.visible && h > 0) {
    const offsetY = Math.round(108 * Math.max(0.75, Math.min(1.2, scr.scale || 1)));
    const top = Math.max(12, Math.min(h - ch - 12, Math.round(scr.y + offsetY)));
    const left = Math.max(Math.round(cw / 2 + 12), Math.min(Math.round(w - cw / 2 - 12), Math.round(scr.x)));
    stageClusterEl.style.top = `${top}px`;
    stageClusterEl.style.left = `${left}px`;
  } else {
    stageClusterEl.style.top = `${Math.max(12, h - ch - 18)}px`;
    stageClusterEl.style.left = "50%";
  }
}

const runner = runEncounter({
  seed: 42,
  onFrame(state, time) {
    if (paused) return;
    const player = state.player;
    const target = (player.target && state.units.get(player.target)) || state.boss;
    const tot = target?.target ? state.units.get(target.target) : null;
    const focusCandidates = [state.boss, state.party[1], state.party[2]].filter(Boolean);
    const focusUnit = focusCandidates[focusMode % focusCandidates.length] ?? state.boss;

    const bossTargetId = state.boss?.target;
    const maxThreat = Math.max(0, ...state.meters.threat.values());
    const playerThreat = bossTargetId === player.id
      ? "high"
      : maxThreat > 0 && player.threat / maxThreat >= 0.75
        ? "warning"
        : null;

    renderUnit(livePlayerEl, player, time, {
      variant: "player",
      inCombat: !forceOutOfCombat && state.inCombat,
      leader: true,
      threat: playerThreat,
      canDispel: ["magic", "poison"],
    });

    if (target) {
      renderUnit(liveTargetEl, target, time, {
        variant: "target",
        targeted: true,
        threat: target.reaction === "hostile" ? null : bossTargetId === target.id ? "high" : null,
        raidMark: target.rank === "boss" ? "diamond" : "cross",
      });
    }

    if (tot) {
      renderUnit(secTotEl, tot, time, {
        variant: "target-of-target",
        threat: target?.reaction === "hostile" && bossTargetId === tot.id ? "high" : null,
      });
    }

    if (focusUnit) {
      renderUnit(secFocusEl, focusUnit, time, {
        variant: "focus",
        raidMark: focusUnit.rank === "boss" ? "prism" : "square",
      });
    }

    const pHp = petDead ? 0 : Math.max(2000, Math.round(18000 * (0.76 + 0.18 * Math.sin(time * 0.7))));
    petUnit.health.now = pHp;
    petUnit.health.incoming = !petDead && pHp < 14000 ? 1800 : 0;
    petUnit.resource.now = petDead ? 0 : Math.round(45 + 45 * Math.abs(Math.sin(time * 0.9)));
    petUnit.dead = petDead;
    renderUnit(secPetEl, petUnit, time, {
      variant: "pet",
      outOfRange: petOutOfRange && !petDead,
    });

    const clusterCombo = manualCombo ?? state.combo;
    renderCluster(stageClusterEl, {
      player,
      slots: state.slots,
      combo: clusterCombo,
      inCombat: !forceOutOfCombat && state.inCombat,
    }, time);
    positionCluster();
  },
});

world = mountWorld(canvasEl, runner.encounter);

runner.encounter.on("phase", (ev) => {
  liveStatus.textContent = `Phase ${ev.phase + 1}: ${ev.name}`;
  liveStatus.dataset.tone = ev.phase >= 2 ? "danger" : "accent";
});

liveRetargetBtn.addEventListener("click", () => {
  const st = runner.encounter.state;
  const pool = [...st.enemies.filter((u) => !u.dead), st.party[1], st.party[2]].filter(Boolean);
  if (!pool.length) return;
  targetCycleIdx = (targetCycleIdx + 1) % pool.length;
  st.player.target = pool[targetCycleIdx].id;
  liveStatus.textContent = `Targeting ${pool[targetCycleIdx].name}`;
  liveStatus.dataset.tone = pool[targetCycleIdx].reaction === "hostile" ? "warning" : "success";
  renderUnit(liveTargetEl, pool[targetCycleIdx], st.time, { variant: "target", targeted: true });
});

liveHitBtn.addEventListener("click", () => {
  triggerUnitHit(livePlayerEl);
  triggerUnitHit(liveTargetEl);
});

livePauseBtn.addEventListener("click", () => {
  paused = !paused;
  livePauseBtn.setAttribute("aria-pressed", String(paused));
  livePauseBtn.textContent = paused ? "Resume" : "Pause";
  if (paused) {
    runner.pause();
    liveStatus.textContent = "Paused";
    liveStatus.dataset.tone = "neutral";
  } else {
    runner.resume();
    liveStatus.textContent = "Running seed 42";
    liveStatus.dataset.tone = "success";
  }
});

petRangeBtn.addEventListener("click", () => {
  petOutOfRange = !petOutOfRange;
  petRangeBtn.setAttribute("aria-pressed", String(petOutOfRange));
});

petDeadBtn.addEventListener("click", () => {
  petDead = !petDead;
  petDeadBtn.setAttribute("aria-pressed", String(petDead));
  petDeadBtn.textContent = petDead ? "Revive pet" : "Kill pet";
});

focusSwapBtn.addEventListener("click", () => {
  focusMode += 1;
});

clusterCombatBtn.addEventListener("click", () => {
  forceOutOfCombat = !forceOutOfCombat;
  const inCombat = !forceOutOfCombat;
  clusterCombatBtn.setAttribute("aria-pressed", String(inCombat));
  clusterCombatBtn.textContent = inCombat ? "In combat" : "Out of combat";
  clusterStatus.textContent = inCombat ? "Combat opacity 100%" : "Receded opacity 36%";
  clusterStatus.dataset.tone = inCombat ? "success" : "neutral";
});

clusterComboBtn.addEventListener("click", () => {
  const cur = manualCombo ? manualCombo.now : runner.encounter.state.combo.now;
  manualCombo = { now: Math.min(5, cur + 1), max: 5 };
});

clusterSpendBtn.addEventListener("click", () => {
  manualCombo = { now: 0, max: 5 };
});

clusterHitBtn.addEventListener("click", () => {
  triggerUnitHit(stageClusterEl);
});

const baseAura = (id, name, icon, school, harmful, dispel, dur, stacks = 1) => ({
  id, name, icon, school, harmful, dispel, stacks, start: 0, end: Number.isFinite(dur) ? dur : Infinity,
});

function makeUnitHost(variant = "player") {
  const el = document.createElement("div");
  el.className = "sd-game-unit";
  el.dataset.variant = variant;
  el.setAttribute("role", "group");
  el.tabIndex = 0;
  return el;
}

const baseUnit = (overrides = {}) => ({
  id: "st-" + Math.random().toString(36).slice(2, 7),
  name: "Oswin",
  level: 60,
  reaction: "friendly",
  role: "damage",
  who: "var(--sd-accent)",
  rank: "normal",
  health: { now: 22400, max: 28000, absorb: 0, incoming: 0 },
  resource: { kind: "focus", now: 64, max: 100 },
  cast: null,
  auras: [],
  target: null,
  threat: 0,
  dead: false,
  x: 0,
  y: 0,
  facing: 0,
  ...overrides,
});

const stateSpecs = [
  { label: "Normal", unit: baseUnit({ name: "Maren", role: "healer", who: "var(--sd-success)", resource: { kind: "mana", now: 7400, max: 10000 } }), opts: {} },
  { label: "Elite", unit: baseUnit({ name: "Vesper Sentinel", level: 61, reaction: "hostile", role: null, who: null, rank: "elite", health: { now: 112000, max: 155000, absorb: 0, incoming: 0 }, resource: { kind: "rage", now: 48, max: 100 } }), opts: {} },
  { label: "Boss", unit: baseUnit({ name: "Kethar, Iron Cantor", level: 63, reaction: "hostile", role: null, who: null, rank: "boss", health: { now: 3120000, max: 4650000, absorb: 0, incoming: 0 }, resource: { kind: "aether", now: 82, max: 100 } }), opts: {} },
  { label: "Leader · In combat", unit: baseUnit({ name: "Braska", role: "tank", who: "var(--sd-warning)", resource: { kind: "rage", now: 72, max: 100 } }), opts: { leader: true, inCombat: true } },
  { label: "Targeted", unit: baseUnit({ name: "Slag Thurifer", level: 61, reaction: "hostile", role: null, who: null, rank: "elite", health: { now: 94000, max: 145000, absorb: 0, incoming: 0 } }), opts: { targeted: true } },
  { label: "Has threat", unit: baseUnit({ name: "Braska", role: "tank", who: "var(--sd-warning)", threat: 100, resource: { kind: "rage", now: 88, max: 100 } }), opts: { threat: "high" } },
  { label: "Removable debuff", unit: baseUnit({ name: "Tamsin", who: "var(--sd-pending)", auras: [baseAura("hex", "Soot Hex", 505, "shadow", true, "magic", 12)] }), opts: { canDispel: ["magic", "poison"] } },
  { label: "Absorb & incoming heal", unit: baseUnit({ name: "Corvin", who: "var(--sd-extra)", health: { now: 15600, max: 28000, absorb: 6200, incoming: 5400 }, resource: { kind: "energy", now: 52, max: 100 } }), opts: {} },
  { label: "Low health", unit: baseUnit({ name: "Dahlia", role: "healer", who: "var(--sd-success)", health: { now: 8100, max: 25500, absorb: 0, incoming: 0 }, resource: { kind: "mana", now: 3100, max: 10000 } }), opts: {} },
  { label: "Critical health", unit: baseUnit({ name: "Nolan", who: "var(--sd-extra)", health: { now: 3200, max: 26500, absorb: 0, incoming: 0 }, resource: { kind: "energy", now: 20, max: 100 } }), opts: {} },
  { label: "Out of range", unit: baseUnit({ name: "Petra", role: "healer", who: "var(--sd-success)", health: { now: 21000, max: 25000, absorb: 0, incoming: 0 } }), opts: { outOfRange: true } },
  { label: "Dead", unit: baseUnit({ name: "Lorn", who: "var(--sd-danger)", dead: true, health: { now: 0, max: 24900, absorb: 0, incoming: 0 } }), opts: {} },
  { label: "Offline", unit: baseUnit({ name: "Soren", who: "var(--sd-pending)", health: { now: 25800, max: 25800, absorb: 0, incoming: 0 } }), opts: { disconnected: true } },
  { label: "Neutral", unit: baseUnit({ name: "Kiln Warder", level: 60, reaction: "neutral", role: null, who: null, resource: { kind: "focus", now: 50, max: 100 } }), opts: {} },
];

const statesGrid = document.getElementById("states-grid");
for (const spec of stateSpecs) {
  const cell = document.createElement("div");
  cell.className = "grid gap-2 content-start";
  const label = document.createElement("span");
  label.className = "text-3xs font-data text-fg-subtle";
  label.textContent = spec.label;
  const host = makeUnitHost("player");
  cell.append(label, host);
  statesGrid.append(cell);
  renderUnit(host, spec.unit, 0, spec.opts);
}

const markNames = ["prism", "diamond", "cross", "square", "crescent", "ring", "chevron", "beacon"];
const marksGrid = document.getElementById("marks-grid");
for (const mark of markNames) {
  const cell = document.createElement("div");
  cell.className = "grid gap-2 content-start";
  const label = document.createElement("span");
  label.className = "text-3xs font-data text-fg-subtle";
  label.textContent = mark[0].toUpperCase() + mark.slice(1);
  const host = makeUnitHost("target-of-target");
  cell.append(label, host);
  marksGrid.append(cell);
  renderUnit(host, baseUnit({ name: "Target", level: 61, reaction: "hostile", role: null, who: null, rank: "elite", health: { now: 120000, max: 145000, absorb: 0, incoming: 0 } }), 0, { variant: "target-of-target", raidMark: mark });
}

const manualClusterEl = document.getElementById("manual-cluster");
const sampleAbilities = {
  fire: { id: "cinder-brand", name: "Cinder Brand", icon: 102, school: "fire", key: "2", cost: { kind: "energy", amount: 20 }, castTime: 1.4, cooldown: 5, charges: 1, gcd: true, range: 34, text: "Scorches the target with a slow furnace sigil." },
  frost: { id: "rime-shard", name: "Rime Shard", icon: 103, school: "frost", key: "3", cost: { kind: "energy", amount: 18 }, castTime: 0, cooldown: 6, charges: 2, gcd: true, range: 34, text: "Launches a brittle shard of kiln-frost." },
  nature: { id: "briar-lash", name: "Briar Lash", icon: 104, school: "nature", key: "4", cost: { kind: "energy", amount: 15 }, castTime: 0, cooldown: 7, charges: 1, gcd: true, range: 28, text: "Binds the enemy in caustic sap." },
  shadow: { id: "dusk-edge", name: "Dusk Edge", icon: 105, school: "shadow", key: "5", cost: { kind: "energy", amount: 0 }, castTime: 0, cooldown: 0, charges: 1, gcd: true, range: 18, text: "Instant proc strike." },
};

let demoClock = 0;
let manualCd = {
  fire: { start: 0, end: 5 },
  frost: { start: 0, end: 0 },
  nature: { start: 0, end: 3.4 },
};
let manualProc = false;
let manualCast = { name: "Cinder Brand", icon: 102, school: "fire", start: 0, end: 3.2, channel: false, interruptible: true, state: "casting" };

const fireCd = (key, dur) => {
  manualCd[key] = { start: demoClock, end: demoClock + dur };
};

document.getElementById("btn-cd-fire").addEventListener("click", () => fireCd("fire", 5));
document.getElementById("btn-cd-frost").addEventListener("click", () => fireCd("frost", 6));
document.getElementById("btn-cd-nature").addEventListener("click", () => fireCd("nature", 7));
const procBtn = document.getElementById("btn-cd-proc");
procBtn.addEventListener("click", () => {
  manualProc = !manualProc;
  procBtn.setAttribute("aria-pressed", String(manualProc));
});
document.getElementById("btn-cd-clear").addEventListener("click", () => {
  manualCd.fire.end = 0;
  manualCd.frost.end = 0;
  manualCd.nature.end = 0;
  manualProc = false;
  procBtn.setAttribute("aria-pressed", "false");
});

const scaleGrid = document.getElementById("scale-grid");
const scaleEntries = [];
for (const scale of [0.8, 1, 1.3]) {
  const wrap = document.createElement("div");
  wrap.className = "grid gap-3";
  wrap.style.setProperty("--sd-game-scale", String(scale));
  const heading = document.createElement("span");
  heading.className = "text-3xs font-data text-fg-subtle";
  heading.textContent = `Scale ${scale}`;
  const row = document.createElement("div");
  row.className = "flex flex-wrap items-start justify-between gap-6 pt-8";
  const pHost = makeUnitHost("player");
  const tHost = makeUnitHost("target");
  row.append(pHost, tHost);
  wrap.append(heading, row);
  scaleGrid.append(wrap);
  scaleEntries.push({ pHost, tHost, scale });
}

const calmFullEl = document.getElementById("calm-full");
const calmQuietEl = document.getElementById("calm-quiet");
const calmOpts = {
  showLevel: false,
  showMarks: false,
  showValue: false,
  showPercent: true,
  auras: "below",
};

const bindCalmToggle = (id, key, labelOn, labelOff) => {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener("click", () => {
    if (key === "auras") {
      calmOpts.auras = calmOpts.auras === "below" ? "above" : "below";
      const below = calmOpts.auras === "below";
      btn.setAttribute("aria-pressed", String(below));
      btn.textContent = below ? labelOn : labelOff;
    } else {
      calmOpts[key] = !calmOpts[key];
      btn.setAttribute("aria-pressed", String(calmOpts[key]));
      btn.textContent = calmOpts[key] ? labelOn : labelOff;
    }
  });
};

bindCalmToggle("btn-calm-level", "showLevel", "Show level", "Show level");
bindCalmToggle("btn-calm-marks", "showMarks", "Show marks", "Show marks");
bindCalmToggle("btn-calm-value", "showValue", "Show value", "Show value");
bindCalmToggle("btn-calm-pct", "showPercent", "Show percent", "Show percent");
bindCalmToggle("btn-calm-auras", "auras", "Auras below", "Auras below");

let lastWall = performance.now();
function demoTick(wallNow) {
  const dt = Math.min(0.1, (wallNow - lastWall) / 1000);
  lastWall = wallNow;
  if (!document.hidden) {
    demoClock += dt;

    const slots = [
      { ability: sampleAbilities.fire, cooldown: manualCd.fire.end > demoClock ? manualCd.fire : null, gcd: null, charges: 1, usable: "yes", proc: false, active: false },
      { ability: sampleAbilities.frost, cooldown: manualCd.frost.end > demoClock ? manualCd.frost : null, gcd: null, charges: 1, usable: "yes", proc: false, active: false },
      { ability: sampleAbilities.nature, cooldown: manualCd.nature.end > demoClock ? manualCd.nature : null, gcd: null, charges: 1, usable: "yes", proc: false, active: false },
      { ability: sampleAbilities.shadow, cooldown: null, gcd: null, charges: 1, usable: "yes", proc: manualProc, active: false },
    ];

    const cDur = 3.2;
    const cStart = Math.floor(demoClock / cDur) * cDur;
    manualCast = { ...manualCast, start: cStart, end: cStart + cDur, state: "casting" };

    renderCluster(manualClusterEl, {
      player: baseUnit({
        name: "Corvin",
        who: "var(--sd-extra)",
        health: { now: Math.round(28000 * (0.68 + 0.24 * Math.sin(demoClock * 0.9))), max: 28000, absorb: 2400, incoming: 1800 },
        resource: { kind: "energy", now: Math.round(50 + 45 * Math.sin(demoClock * 1.1)), max: 100 },
        cast: manualCast,
      }),
      slots,
      combo: { now: Math.floor(demoClock * 0.8) % 6, max: 5 },
      inCombat: true,
    }, demoClock);

    const scHp = Math.round(28000 * (0.62 + 0.28 * Math.sin(demoClock * 0.6)));
    const stHp = Math.round(4650000 * (0.55 + 0.25 * Math.cos(demoClock * 0.45)));
    if (calmFullEl && calmQuietEl) {
      const calmUnit = baseUnit({
        name: "Corvin",
        level: 60,
        role: "tank",
        rank: "elite",
        who: "var(--sd-extra)",
        health: { now: scHp, max: 28000, absorb: 2400, incoming: 1800 },
        resource: { kind: "energy", now: Math.round(52 + 42 * Math.sin(demoClock * 0.9)), max: 100 },
        auras: [
          baseAura("calm-ward", "Brass Ward", 106, "holy", false, null, 10),
          baseAura("calm-hex", "Soot Hex", 505, "shadow", true, "magic", 12),
        ],
      });
      renderUnit(calmFullEl, calmUnit, demoClock, { variant: "player", leader: true, inCombat: true, canDispel: ["magic", "poison"] });
      renderUnit(calmQuietEl, calmUnit, demoClock, { variant: "player", leader: true, inCombat: true, canDispel: ["magic", "poison"], ...calmOpts });
    }
    for (const entry of scaleEntries) {
      renderUnit(entry.pHost, baseUnit({
        name: "Corvin",
        who: "var(--sd-extra)",
        health: { now: scHp, max: 28000, absorb: 3200, incoming: 0 },
        resource: { kind: "energy", now: 76, max: 100 },
      }), demoClock, { variant: "player", leader: true });
      renderUnit(entry.tHost, baseUnit({
        name: "Iron Cantor",
        level: 63,
        reaction: "hostile",
        role: null,
        who: null,
        rank: "boss",
        health: { now: stHp, max: 4650000, absorb: 0, incoming: 0 },
        resource: { kind: "aether", now: 60, max: 100 },
      }), demoClock, { variant: "target", targeted: true });
    }
  }
  requestAnimationFrame(demoTick);
}
requestAnimationFrame(demoTick);