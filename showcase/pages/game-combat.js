import { mountLibrary } from "../library.js";
import { runEncounter } from "../game/run.js";
import { mountWorld } from "../game/world.js";
import {
  getAlertStats,
  getCombatTextStats,
  renderComboPips,
  renderControlLoss,
  renderDeathRecap,
  renderLevelUp,
  renderReticle,
  renderVignette,
  showGameError,
  spawnAlert,
  spawnCombatText,
  spawnDamageDirection,
  triggerHitMarker,
  triggerLevelUp,
  triggerVignetteHeal,
  triggerVignetteHit,
} from "../../src/js/game/combat.js";

mountLibrary();

const SAMPLE_WARNINGS = {
  physical: { text: "Iron Knell cleaves the front line", school: "physical", duration: 3.4, icon: 301 },
  fire: { text: "Searing Arc turning toward the tank", school: "fire", duration: 3.2, icon: 301 },
  frost: { text: "Resonant Shock swells across the nave", school: "frost", duration: 3.2, icon: 302 },
  nature: { text: "Verdegrease Mist blankets the floor", school: "nature", duration: 3.4, icon: 307 },
  shadow: { text: "Interrupt Mourning Hymn", school: "shadow", duration: 3.2, icon: 303 },
  holy: { text: "Sanctum Flare gathers overhead", school: "holy", duration: 3.0, icon: 106 },
  blood: { text: "Shatter Bell tolls for the reckless", school: "blood", duration: 3.4, icon: 309 },
};

const CONTROL_PRESETS = {
  stun: { name: "Stunned", school: "holy", icon: 106, duration: 3.6 },
  silence: { name: "Silenced", school: "shadow", icon: 303, duration: 4.0 },
  root: { name: "Rooted", school: "nature", icon: 104, duration: 4.5 },
  freeze: { name: "Frozen", school: "frost", icon: 103, duration: 3.2 },
};

const SAMPLE_RECAP = [
  { id: "r1", ability: "Slag Pool", source: "Kethar, Iron Cantor", school: "fire", icon: 305, amount: 3900, time: 94.2, absorbed: 620, crit: false },
  { id: "r2", ability: "Riven Seam", source: "Kethar, Iron Cantor", school: "blood", icon: 308, amount: 2450, time: 95.8, absorbed: 0, crit: false },
  { id: "r3", ability: "Echo of Ash", source: "Bellows Acolyte", school: "shadow", icon: 304, amount: 4820, time: 96.6, absorbed: 950, crit: false },
  { id: "r4", ability: "Searing Arc", source: "Kethar, Iron Cantor", school: "fire", icon: 301, amount: 9450, time: 97.4, absorbed: 0, crit: true },
  { id: "r5", ability: "Shatter Bell", source: "Kethar, Iron Cantor", school: "blood", icon: 309, amount: 18600, time: 98.0, absorbed: 0, crit: true },
];

const arenaCanvas = document.getElementById("combat-arena-canvas");
const arenaFloats = document.getElementById("combat-arena-floats");
const arenaAlerts = document.getElementById("combat-arena-alerts");
const arenaVignette = document.getElementById("combat-arena-vignette");
const arenaDirs = document.getElementById("combat-arena-dirs");
const arenaControl = document.getElementById("combat-arena-control");
const arenaStatsEl = document.getElementById("combat-arena-stats");

const labStage = document.getElementById("combat-lab-stage");
const labFloats = document.getElementById("combat-lab-floats");
const labStatsEl = document.getElementById("combat-lab-stats");

const alertLayer = document.getElementById("combat-alert-layer");
const alertStatsEl = document.getElementById("combat-alert-stats");

const vigPreview1 = document.querySelector("#vig-preview-1 .sd-game-vignette");
const vigPreview2 = document.querySelector("#vig-preview-2 .sd-game-vignette");
const vigPreview3 = document.querySelector("#vig-preview-3 .sd-game-vignette");
const vigPreview4 = document.querySelector("#vig-preview-4 .sd-game-vignette");
const vigInteractive = document.getElementById("vig-interactive");
const vigReadout = document.getElementById("vig-readout");

const pipsRow = document.getElementById("combat-pips-row");
const pipsReadout = document.getElementById("combat-pips-readout");

const reticleEl = document.getElementById("combat-reticle");
const spreadInput = document.getElementById("reticle-spread");
const spreadVal = document.getElementById("reticle-spread-val");

const dirLayer = document.getElementById("combat-dir-layer");
const controlBox = document.getElementById("combat-control-box");
const errorLine = document.getElementById("combat-error-line");
const recapBox = document.getElementById("combat-recap-box");
const recapStatus = document.getElementById("combat-recap-status");
const levelUpBox = document.getElementById("combat-levelup-box");

let paused = false;
let livePips = true;
let manualCombo = 3;
let vigCritical = false;
let demoLevel = 42;
let activeControl = null;
let arenaControlEffect = null;
let recentPlayerHits = [];
let hitSeq = 0;

let benchScriptMs = [];
let runner = runEncounter({
  seed: 42,
  onFrame(state, now) {
    const t0 = performance.now();
    renderVignette(arenaVignette, state.player.health, now);
    if (livePips) {
      renderComboPips(pipsRow, state.combo, now);
      pipsReadout.textContent = `${state.combo.now} / ${state.combo.max}`;
    }
    if (arenaControlEffect && now >= arenaControlEffect.end) arenaControlEffect = null;
    renderControlLoss(arenaControl, arenaControlEffect, now);

    const floatStats = getCombatTextStats(arenaFloats);
    const phaseLabel = `Phase ${state.phase.index + 1}`;
    const statsText = `${phaseLabel} · ${floatStats.active} active · ${floatStats.peak} peak · ${floatStats.merged} merged`;
    if (arenaStatsEl.textContent !== statsText) arenaStatsEl.textContent = statsText;
    const elapsed = performance.now() - t0;
    benchScriptMs.push(elapsed);
    if (benchScriptMs.length > 180) benchScriptMs.shift();
  },
});

const world = mountWorld(arenaCanvas, runner.encounter);

window.__combatBench = {
  getStats: () => getCombatTextStats(arenaFloats),
  getState: () => runner.encounter.state,
  getScriptSamples: () => [...benchScriptMs],
  clearScriptSamples: () => { benchScriptMs.length = 0; },
};

runner.encounter.on("*", (event) => {
  if (paused || document.hidden) return;
  const state = runner.encounter.state;
  const now = state.time;

  if (event.type === "damage" || event.type === "heal" || event.type === "miss") {
    const isPlayerActor = event.source === "player" || event.target === "player";
    const isTank = event.target === "p-tank";
    const isBoss = event.target === "boss";
    const allowFloat =
      isPlayerActor ||
      (event.type === "miss" && (isBoss || isTank)) ||
      (event.type === "damage" && (isBoss || isTank)) ||
      (event.type === "heal" && isTank && event.crit);

    if (allowFloat) {
      const scr = world.screenOf(event.target);
      if (scr.visible) {
        const isRaidOnBoss = isBoss && event.source !== "player" && event.type === "damage";
        spawnCombatText(
          arenaFloats,
          event,
          { x: scr.x, y: isBoss ? Math.max(scr.y, arenaCanvas.clientHeight * 0.24) : scr.y, visible: scr.visible },
          {
            playerId: "player",
            unitKey: isRaidOnBoss ? "raid-boss" : event.target,
            maxPool: arenaCanvas.clientWidth < 520 ? 8 : 16,
            mergeWindow: isRaidOnBoss ? 0.72 : 0.55,
            small: isRaidOnBoss || (event.type === "damage" && !isPlayerActor),
          },
        );
      }
    }
    if (event.type === "damage" && event.target === "player") {
      const ratio = event.amount / Math.max(1, state.player.health.max);
      triggerVignetteHit(arenaVignette, Math.min(1, 0.25 + ratio * 2.2));
      const src = state.units.get(event.source);
      if (src) {
        const ang = (Math.atan2(src.x - state.player.x, src.y - state.player.y) * 180) / Math.PI;
        spawnDamageDirection(arenaDirs, ang, Math.min(1, 0.4 + ratio * 2));
      }
      recentPlayerHits.push({
        id: `sim-${++hitSeq}`,
        ability: event.ability,
        source: src?.name ?? event.source,
        school: event.school,
        icon: 301,
        amount: event.amount,
        time: now,
        absorbed: event.absorbed,
        crit: event.crit,
      });
      if (recentPlayerHits.length > 5) recentPlayerHits.shift();
    } else if (event.type === "heal" && event.target === "player" && event.amount >= state.player.health.max * 0.16) {
      triggerVignetteHeal(arenaVignette, 0.65);
    }
  } else if (event.type === "warning") {
    spawnAlert(arenaAlerts, event);
  } else if (event.type === "phase" && event.phase > 0 && event.phase < 3) {
    spawnAlert(arenaAlerts, {
      text: `Phase ${event.phase + 1}: ${event.name}`,
      school: event.phase === 2 ? "blood" : "shadow",
      duration: 3.4,
      icon: 309,
    });
  } else if (event.type === "level") {
    demoLevel = event.level;
    triggerLevelUp(levelUpBox, demoLevel, { xpMax: state.xp.max, remainder: state.xp.now });
  }
});

const arenaPauseBtn = document.getElementById("btn-arena-pause");
arenaPauseBtn.addEventListener("click", () => {
  paused = !paused;
  arenaPauseBtn.setAttribute("aria-pressed", String(paused));
  arenaPauseBtn.textContent = paused ? "Resume" : "Pause";
  if (paused) runner.pause();
  else runner.resume();
});

document.getElementById("btn-arena-burst").addEventListener("click", () => {
  const boss = runner.encounter.state.boss;
  if (!boss) return;
  const scr = world.screenOf(boss.id);
  const now = runner.encounter.state.time;
  const schools = ["fire", "frost", "shadow", "blood", "physical"];
  for (let i = 0; i < 6; i++) {
    setTimeout(() => {
      spawnCombatText(
        arenaFloats,
        {
          type: "damage",
          time: now + i * 0.09,
          source: "player",
          target: boss.id,
          ability: "Kiln Surge",
          school: schools[i % schools.length],
          amount: 14200 + i * 2400,
          crit: i === 2 || i === 5,
          absorbed: i === 1 ? 1200 : 0,
        },
        scr.visible ? scr : { x: arenaCanvas.clientWidth * 0.5, y: arenaCanvas.clientHeight * 0.42 },
        { now: now + i * 0.09 },
      );
    }, i * 85);
  }
});

document.getElementById("btn-arena-warn").addEventListener("click", () => {
  spawnAlert(arenaAlerts, SAMPLE_WARNINGS.fire);
});

document.getElementById("btn-arena-reset").addEventListener("click", () => {
  runner.encounter.reset(42);
  recentPlayerHits = [];
});

function labAnchor(offsetX = 0, offsetY = 0) {
  return {
    x: (labStage.clientWidth || 640) * 0.5 + offsetX,
    y: (labStage.clientHeight || 220) * 0.72 + offsetY,
  };
}

function updateLabStats() {
  const s = getCombatTextStats(labFloats);
  labStatsEl.textContent = `${s.active} active · ${s.merged} merged`;
}

document.getElementById("btn-lab-hit").addEventListener("click", () => {
  spawnCombatText(labFloats, { type: "damage", time: performance.now() / 1000, source: "player", target: "dummy", ability: "Iron Cleave", school: "fire", amount: 8420, crit: false, absorbed: 0 }, labAnchor(-80, 0));
  updateLabStats();
});

document.getElementById("btn-lab-crit").addEventListener("click", () => {
  spawnCombatText(labFloats, { type: "damage", time: performance.now() / 1000, source: "player", target: "dummy", ability: "Kiln Surge", school: "blood", amount: 24800, crit: true, absorbed: 0 }, labAnchor(40, -10));
  updateLabStats();
});

document.getElementById("btn-lab-heal").addEventListener("click", () => {
  spawnCombatText(labFloats, { type: "heal", time: performance.now() / 1000, source: "p-heal", target: "ally", ability: "Bell Mend", school: "holy", amount: 11250, crit: false, absorbed: 0 }, labAnchor(110, 0));
  updateLabStats();
});

document.getElementById("btn-lab-miss").addEventListener("click", () => {
  const reasons = ["miss", "dodge", "parry", "immune"];
  const reason = reasons[Math.floor(Math.random() * reasons.length)];
  spawnCombatText(labFloats, { type: "miss", time: performance.now() / 1000, source: "player", target: "dummy", ability: "Iron Cleave", reason }, labAnchor(-10, -24));
  updateLabStats();
});

document.getElementById("btn-lab-absorb").addEventListener("click", () => {
  spawnCombatText(labFloats, { type: "damage", time: performance.now() / 1000, source: "boss", target: "tank", ability: "Searing Arc", school: "frost", amount: 12400, crit: false, absorbed: 4200 }, labAnchor(-130, -8));
  updateLabStats();
});

document.getElementById("btn-lab-taken").addEventListener("click", () => {
  spawnCombatText(labFloats, { type: "damage", time: performance.now() / 1000, source: "boss", target: "player", ability: "Iron Knell", school: "blood", amount: 5640, crit: false, absorbed: 0 }, labAnchor(0, -16));
  updateLabStats();
});

document.getElementById("btn-lab-burst").addEventListener("click", () => {
  const baseTime = performance.now() / 1000;
  for (let i = 0; i < 5; i++) {
    setTimeout(() => {
      spawnCombatText(labFloats, { type: "damage", time: baseTime + i * 0.08, source: "player", target: "burst-target", ability: "Dusk Bolt", school: "shadow", amount: 4200, crit: false, absorbed: 0 }, labAnchor(0, -8));
      updateLabStats();
    }, i * 80);
  }
});

function updateAlertStats() {
  const s = getAlertStats(alertLayer);
  alertStatsEl.textContent = `${s.active} active · ${s.queued} queued`;
}

for (const btn of document.querySelectorAll("[data-alert-school]")) {
  btn.addEventListener("click", () => {
    const school = btn.dataset.alertSchool;
    spawnAlert(alertLayer, SAMPLE_WARNINGS[school]);
    updateAlertStats();
  });
}

document.getElementById("btn-alert-queue").addEventListener("click", () => {
  spawnAlert(alertLayer, SAMPLE_WARNINGS.fire);
  spawnAlert(alertLayer, SAMPLE_WARNINGS.frost);
  spawnAlert(alertLayer, SAMPLE_WARNINGS.shadow);
  updateAlertStats();
});

spawnAlert(alertLayer, { text: SAMPLE_WARNINGS.shadow.text, school: "shadow", duration: 6, icon: 303 });
updateAlertStats();

renderVignette(vigPreview1, { now: 100, max: 100 });
renderVignette(vigPreview2, { now: 100, max: 100 });
renderVignette(vigPreview3, { now: 100, max: 100 });
renderVignette(vigPreview4, { now: 12, max: 100 });

vigPreview1.querySelector(".sd-game-vignette-damage").style.setProperty("--_vig-base", "0.28");
vigPreview2.querySelector(".sd-game-vignette-damage").style.setProperty("--_vig-base", "0.56");
vigPreview3.querySelector(".sd-game-vignette-damage").style.setProperty("--_vig-base", "0.84");

renderVignette(vigInteractive, { now: 72, max: 100 });

document.getElementById("btn-vig-light").addEventListener("click", () => {
  triggerVignetteHit(vigInteractive, 0.35);
  vigReadout.textContent = "Light hit · 35%";
});

document.getElementById("btn-vig-heavy").addEventListener("click", () => {
  triggerVignetteHit(vigInteractive, 0.95);
  vigReadout.textContent = "Heavy hit · 95%";
});

document.getElementById("btn-vig-heal").addEventListener("click", () => {
  triggerVignetteHeal(vigInteractive, 0.85);
  vigReadout.textContent = "Large heal · restored";
});

const vigCritBtn = document.getElementById("btn-vig-critical");
vigCritBtn.addEventListener("click", () => {
  vigCritical = !vigCritical;
  vigCritBtn.setAttribute("aria-pressed", String(vigCritical));
  renderVignette(vigInteractive, { now: vigCritical ? 14 : 72, max: 100 });
  vigReadout.textContent = vigCritical ? "Health 14% · Critical" : "Health 72% · Steady";
});

const syncBtn = document.getElementById("btn-pips-sync");
syncBtn.addEventListener("click", () => {
  livePips = !livePips;
  syncBtn.setAttribute("aria-pressed", String(livePips));
  if (!livePips) {
    renderComboPips(pipsRow, { now: manualCombo, max: 5 });
    pipsReadout.textContent = `${manualCombo} / 5`;
  }
});

document.getElementById("btn-pips-build").addEventListener("click", () => {
  livePips = false;
  syncBtn.setAttribute("aria-pressed", "false");
  manualCombo = Math.min(5, manualCombo + 1);
  renderComboPips(pipsRow, { now: manualCombo, max: 5 });
  pipsReadout.textContent = `${manualCombo} / 5`;
});

document.getElementById("btn-pips-spend").addEventListener("click", () => {
  livePips = false;
  syncBtn.setAttribute("aria-pressed", "false");
  manualCombo = 0;
  renderComboPips(pipsRow, { now: manualCombo, max: 5 });
  pipsReadout.textContent = `${manualCombo} / 5`;
});

document.getElementById("btn-pips-fill").addEventListener("click", () => {
  livePips = false;
  syncBtn.setAttribute("aria-pressed", "false");
  manualCombo = 5;
  renderComboPips(pipsRow, { now: manualCombo, max: 5 });
  pipsReadout.textContent = `${manualCombo} / 5`;
});

renderReticle(reticleEl, { spread: 0.25 });
spreadInput.addEventListener("input", () => {
  const v = Number(spreadInput.value);
  spreadVal.textContent = v.toFixed(2);
  renderReticle(reticleEl, { spread: v });
});

document.getElementById("btn-reticle-hit").addEventListener("click", () => triggerHitMarker(reticleEl, false));
document.getElementById("btn-reticle-crit").addEventListener("click", () => triggerHitMarker(reticleEl, true));

for (const btn of document.querySelectorAll("[data-dir-angle]")) {
  btn.addEventListener("click", () => {
    spawnDamageDirection(dirLayer, Number(btn.dataset.dirAngle), 0.9, { radius: 84 });
  });
}

document.getElementById("btn-dir-sweep").addEventListener("click", () => {
  [0, 60, 120, 180, 240, 300].forEach((deg, idx) => {
    setTimeout(() => spawnDamageDirection(dirLayer, deg, 0.85, { radius: 84 }), idx * 140);
  });
});

function startControl(key) {
  const preset = CONTROL_PRESETS[key];
  const now = performance.now() / 1000;
  activeControl = { name: preset.name, school: preset.school, icon: preset.icon, start: now, end: now + preset.duration };
  renderControlLoss(controlBox, activeControl, now);
}

for (const btn of document.querySelectorAll("[data-control]")) {
  btn.addEventListener("click", () => startControl(btn.dataset.control));
}

document.getElementById("btn-control-clear").addEventListener("click", () => {
  activeControl = null;
  renderControlLoss(controlBox, null);
});

startControl("silence");

for (const btn of document.querySelectorAll("[data-error]")) {
  btn.addEventListener("click", () => {
    showGameError(errorLine, btn.dataset.error, { resourceName: "energy" });
  });
}

showGameError(errorLine, "resource", { resourceName: "energy", durationMs: 60000 });

renderDeathRecap(recapBox, SAMPLE_RECAP, {
  deathTime: 98.0,
  onRelease() {
    recapStatus.textContent = "Released to foundry entry";
    setTimeout(() => {
      recapStatus.textContent = "Defeated in The Sunken Bellfoundry";
    }, 2400);
  },
});

document.getElementById("btn-recap-live").addEventListener("click", () => {
  if (recentPlayerHits.length > 0) {
    renderDeathRecap(recapBox, recentPlayerHits, { deathTime: recentPlayerHits[recentPlayerHits.length - 1].time });
    recapStatus.textContent = `Showing ${recentPlayerHits.length} recent encounter hits`;
  } else {
    renderDeathRecap(recapBox, SAMPLE_RECAP, { deathTime: 98.0 });
    recapStatus.textContent = "No player hits yet; showing sample kill";
  }
});

document.getElementById("btn-recap-sample").addEventListener("click", () => {
  renderDeathRecap(recapBox, SAMPLE_RECAP, { deathTime: 98.0 });
  recapStatus.textContent = "Defeated in The Sunken Bellfoundry";
});

renderLevelUp(levelUpBox, demoLevel, { now: 0, max: 12000 });
document.getElementById("btn-levelup-trigger").addEventListener("click", () => {
  demoLevel += 1;
  triggerLevelUp(levelUpBox, demoLevel, { xpMax: 12000, remainder: 0 });
});

let labDemoTimer = 0;
let alertDemoTimer = 0;
let dirDemoTimer = 0;
let reticleDemoTimer = 0;
let lastDemoNow = performance.now();
const demoCycleSchools = ["fire", "frost", "shadow", "nature", "holy", "blood", "physical"];
let labStep = 0;
let dirAngle = 45;

function tickDemos(wallNow) {
  if (!document.hidden && !paused) {
    const dt = Math.min(0.1, (wallNow - lastDemoNow) / 1000);
    lastDemoNow = wallNow;
    const nowSec = wallNow / 1000;

    if (!activeControl || nowSec >= activeControl.end) {
      const keys = Object.keys(CONTROL_PRESETS);
      startControl(keys[labStep % keys.length]);
    }
    renderControlLoss(controlBox, activeControl, nowSec);

    labDemoTimer += dt;
    if (labDemoTimer >= 1.15) {
      labDemoTimer = 0;
      const school = demoCycleSchools[labStep % demoCycleSchools.length];
      const crit = labStep % 4 === 0;
      spawnCombatText(
        labFloats,
        {
          type: labStep % 5 === 2 ? "heal" : "damage",
          time: nowSec,
          source: "player",
          target: "auto-dummy",
          ability: "Preview",
          school,
          amount: crit ? 22400 + (labStep % 3) * 1800 : 6200 + (labStep % 5) * 940,
          crit,
          absorbed: labStep % 6 === 1 ? 1400 : 0,
        },
        labAnchor(((labStep % 5) - 2) * 58, -10),
      );
      labStep += 1;
      updateLabStats();
    }

    alertDemoTimer += dt;
    if (alertDemoTimer >= 0.5) {
      alertDemoTimer = 0;
      updateAlertStats();
    }

    dirDemoTimer += dt;
    if (dirDemoTimer >= 1.45) {
      dirDemoTimer = 0;
      spawnDamageDirection(dirLayer, dirAngle, 0.78, { radius: 84 });
      dirAngle = (dirAngle + 75) % 360;
    }

    reticleDemoTimer += dt;
    if (reticleDemoTimer >= 1.7) {
      reticleDemoTimer = 0;
      triggerHitMarker(reticleEl, labStep % 3 === 0);
    }
  } else {
    lastDemoNow = wallNow;
  }
  requestAnimationFrame(tickDemos);
}

requestAnimationFrame(tickDemos);

window.addEventListener("beforeunload", () => {
  world.destroy();
  runner.destroy();
});
