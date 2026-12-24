import { mountLibrary } from "../library.js";
import {
  clearZone,
  facingToBearing,
  generateWorldSpec,
  mountMinimap,
  mountWorldMap,
  renderCompass,
  renderMarkers,
  renderTracker,
  showZone,
} from "../../src/js/game/map.js";
import { initWindows } from "../../src/js/game/window.js";
import { runEncounter } from "../game/run.js";
import { mountWorld } from "../game/world.js";
import { generateArena } from "../game/world-arena.js";

mountLibrary();
initWindows();

function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

const arenaCanvas = document.getElementById("map-arena-canvas");
const markersCanvas = document.getElementById("map-markers-canvas");
const markerStage = document.getElementById("map-markers-stage");
const markerLayer = document.getElementById("map-marker-layer");
const phaseEl = document.getElementById("map-arena-phase");

const arenaMini = mountMinimap(document.getElementById("map-arena-mini-canvas"), {
  seed: 42,
  arenaRadius: 26,
  baseSpan: 64,
  zoom: 1,
  northLock: true,
  zoneEl: document.getElementById("map-arena-mini-zone"),
  coordsEl: document.getElementById("map-arena-mini-coords"),
  clockEl: document.getElementById("map-arena-mini-clock"),
  northEl: document.getElementById("map-arena-mini-north"),
});

const terrainMini = mountMinimap(document.getElementById("map-terrain-mini-canvas"), {
  seed: 118,
  baseSpan: 76,
  zoom: 1,
  northLock: false,
  zoneEl: document.getElementById("map-terrain-mini-zone"),
  coordsEl: document.getElementById("map-terrain-mini-coords"),
  clockEl: document.getElementById("map-terrain-mini-clock"),
  northEl: document.getElementById("map-terrain-mini-north"),
});

const arenaPerfEl = document.getElementById("map-arena-perf");
const terrainPerfEl = document.getElementById("map-terrain-perf");
const compassEl = document.getElementById("map-compass");
const trackerEl = document.getElementById("map-tracker");
const zoneEl = document.getElementById("map-zone-banner");

const worldSpec = generateWorldSpec(73);
let trackedPin = null;
const syncPinTracker = (pin) => {
  trackedPin = pin ? { id: pin.id, name: pin.name, tone: pin.tone ?? "accent", x: pin.x, y: pin.y } : null;
};
const worldMap = mountWorldMap(document.getElementById("map-world-inline"), worldSpec, {
  onTrackPin: (_, pin) => syncPinTracker(pin),
});
const worldMapWin = mountWorldMap(document.getElementById("map-world-win"), worldSpec, {
  onTrackPin: (_, pin) => syncPinTracker(pin),
});

const patrolPath = [
  [-18, -14],
  [0, -8],
  [18, -2],
  [26, 16],
  [10, 28],
  [-12, 22],
  [-24, 6],
  [-18, -14],
];

const terrainObjectives = [
  { id: "obj-gate", x: 56, y: 42, label: "Sunken Gate", kind: "main", tone: "pending", tracked: true },
  { id: "obj-kiln", x: -64, y: 30, label: "Banked Kiln", kind: "side", tone: "accent" },
  { id: "obj-rift", x: 24, y: -58, label: "Eastern Rift", kind: "boss", tone: "danger" },
];

const terrainUnits = [
  { id: "sc-1", x: 6, y: 8, reaction: "friendly", rank: "normal" },
  { id: "sc-2", x: -10, y: 14, reaction: "neutral", rank: "normal" },
  { id: "sc-3", x: 16, y: 12, reaction: "hostile", rank: "elite" },
  { id: "sc-4", x: 20, y: 4, reaction: "hostile", rank: "normal" },
];

let encounterRef = null;
let worldView = null;
let markerWorldView = null;
let arenaSpec = generateArena(42, 26);

let walkTime = 0;
let walkPaused = false;
let compassFollow = true;
let manualHeadingDeg = 42;
let orbitMarker = true;
let urgentMarker = false;
let lastWall = performance.now();
let perfTick = 0;

let questSeedCounter = 1;
let trackedQuests = [
  {
    id: "q-bell",
    name: "Silence the Foundry",
    kind: "raid",
    tone: "danger",
    objectives: [{ id: "o-bell", text: "Defeat Kethar, Iron Cantor", now: 0, max: 1 }],
  },
  {
    id: "q-chorus",
    name: "Broken Choir",
    kind: "main",
    tone: "pending",
    objectives: [
      { id: "o-chorus", text: "Destroy foundry wardens entering the nave", now: 2, max: 6 },
      { id: "o-seal", text: "Shatter ash-sealed resonators", now: 1, max: 3 },
    ],
  },
  {
    id: "q-interrupt",
    name: "Cut the Hymn",
    kind: "side",
    tone: "accent",
    expiresAt: 135,
    objectives: [{ id: "o-int", text: "Interrupt Mourning Hymn", now: 1, max: 3 }],
  },
];

function samplePath(path, frac) {
  const segLens = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    segLens.push(d);
    total += d;
  }
  let dist = (((frac % 1) + 1) % 1) * total;
  for (let i = 0; i < segLens.length; i++) {
    if (dist <= segLens[i] || i === segLens.length - 1) {
      const k = segLens[i] > 0 ? dist / segLens[i] : 0;
      const x = path[i][0] + (path[i + 1][0] - path[i][0]) * k;
      const y = path[i][1] + (path[i + 1][1] - path[i][1]) * k;
      const facing = Math.atan2(path[i + 1][1] - path[i][1], path[i + 1][0] - path[i][0]);
      return { x, y, facing };
    }
    dist -= segLens[i];
  }
  return { x: path[0][0], y: path[0][1], facing: 0 };
}

function bindMinimapControls(mini, ids) {
  const zin = document.getElementById(ids.zin);
  const zout = document.getElementById(ids.zout);
  const lock = document.getElementById(ids.lock);
  zin?.addEventListener("click", () => mini.setZoom(mini.getZoom() * 1.25));
  zout?.addEventListener("click", () => mini.setZoom(mini.getZoom() * 0.8));
  lock?.addEventListener("click", () => {
    const next = !mini.getNorthLock();
    mini.setNorthLock(next);
    lock.setAttribute("aria-pressed", String(next));
    if (ids.sync) {
      ids.sync.setAttribute("aria-pressed", String(next));
      ids.sync.textContent = `North lock: ${next ? "on" : "off"}`;
    }
  });
}

bindMinimapControls(arenaMini, { zin: "btn-arena-zin", zout: "btn-arena-zout", lock: "btn-arena-lock" });
const terrainLockMirror = document.getElementById("btn-terrain-lock2");
bindMinimapControls(terrainMini, { zin: "btn-terrain-zin", zout: "btn-terrain-zout", lock: "btn-terrain-lock", sync: terrainLockMirror });
terrainLockMirror?.addEventListener("click", () => {
  const next = !terrainMini.getNorthLock();
  terrainMini.setNorthLock(next);
  terrainLockMirror.setAttribute("aria-pressed", String(next));
  terrainLockMirror.textContent = `North lock: ${next ? "on" : "off"}`;
  document.getElementById("btn-terrain-lock")?.setAttribute("aria-pressed", String(next));
});

const arenaPauseBtn = document.getElementById("btn-arena-pause");
let arenaPaused = false;
arenaPauseBtn?.addEventListener("click", () => {
  arenaPaused = !arenaPaused;
  arenaPauseBtn.setAttribute("aria-pressed", String(arenaPaused));
  arenaPauseBtn.textContent = arenaPaused ? "Resume" : "Pause";
  if (arenaPaused) runner.pause();
  else runner.resume();
});

document.getElementById("btn-arena-ping")?.addEventListener("click", () => {
  const b = encounterRef?.state?.boss;
  if (b) arenaMini.ping(b.x, b.y, { tone: "danger" });
});

document.getElementById("btn-terrain-ping")?.addEventListener("click", () => {
  const pos = samplePath(patrolPath, walkTime * 0.045);
  terrainMini.ping(pos.x + Math.cos(pos.facing) * 10, pos.y + Math.sin(pos.facing) * 10, { tone: "accent" });
});

const terrainPauseBtn = document.getElementById("btn-terrain-pause");
terrainPauseBtn?.addEventListener("click", () => {
  walkPaused = !walkPaused;
  terrainPauseBtn.setAttribute("aria-pressed", String(walkPaused));
  terrainPauseBtn.textContent = walkPaused ? "Resume walk" : "Pause walk";
});

const headingInput = document.getElementById("compass-heading");
const autoCompassBtn = document.getElementById("btn-compass-auto");
headingInput?.addEventListener("input", () => {
  compassFollow = false;
  manualHeadingDeg = Number(headingInput.value) || 0;
  autoCompassBtn?.setAttribute("aria-pressed", "false");
});
autoCompassBtn?.addEventListener("click", () => {
  compassFollow = !compassFollow;
  autoCompassBtn.setAttribute("aria-pressed", String(compassFollow));
});

function revealNextRegion(wm) {
  const hidden = wm.getSpec().regions.find((r) => !r.discovered);
  if (hidden) {
    wm.setDiscovered(hidden.id, true);
    wm.focusRegion(hidden.id);
  } else {
    for (const r of wm.getSpec().regions) {
      if (r.id === "rimegate" || r.id === "kilns" || r.id === "spire") wm.setDiscovered(r.id, false);
    }
  }
}

let routeIdx = 1;
document.getElementById("btn-wm-zin")?.addEventListener("click", () => {
  worldMap.zoomBy(1.25);
});
document.getElementById("btn-wm-zout")?.addEventListener("click", () => {
  worldMap.zoomBy(0.8);
});
document.getElementById("btn-wm-reset")?.addEventListener("click", () => worldMap.resetView());
document.getElementById("btn-wm-fog")?.addEventListener("click", () => revealNextRegion(worldMap));
document.getElementById("btn-wm-route")?.addEventListener("click", () => {
  const routes = worldSpec.routes;
  routeIdx = (routeIdx + 1) % routes.length;
  worldMap.setActiveRoute(routes[routeIdx].id);
});
document.getElementById("btn-wm-from-mini")?.addEventListener("click", () => {
  worldMap.travelFrom(arenaMini.getView(), { coordScale: 1.6 });
});
document.getElementById("btn-wm-pick-pin")?.addEventListener("click", () => {
  worldMap.selectPin("hymn");
});
document.querySelector("[data-sd-game-open='worldmap-dialog']")?.addEventListener("click", () => {
  requestAnimationFrame(() => {
    worldMapWin.travelFrom(arenaMini.getView(), { coordScale: 1.6 });
  });
});
document.getElementById("btn-wmd-reset")?.addEventListener("click", () => worldMapWin.resetView());
document.getElementById("btn-wmd-fog")?.addEventListener("click", () => revealNextRegion(worldMapWin));

const orbitBtn = document.getElementById("btn-mk-orbit");
orbitBtn?.addEventListener("click", () => {
  orbitMarker = !orbitMarker;
  orbitBtn.setAttribute("aria-pressed", String(orbitMarker));
});
const urgentBtn = document.getElementById("btn-mk-urgent");
urgentBtn?.addEventListener("click", () => {
  urgentMarker = !urgentMarker;
  urgentBtn.setAttribute("aria-pressed", String(urgentMarker));
});

let simClock = 0;
document.getElementById("btn-trk-advance")?.addEventListener("click", () => {
  const q = trackedQuests.find((item) => item.objectives.some((o) => o.now < o.max));
  if (!q) return;
  const o = q.objectives.find((item) => item.now < item.max);
  if (o) o.now = Math.min(o.max, o.now + 1);
  renderTracker(trackerEl, trackedQuests, simClock);
});
document.getElementById("btn-trk-finish")?.addEventListener("click", () => {
  const q = trackedQuests.find((item) => item.objectives.some((o) => o.now < o.max));
  if (!q) return;
  const o = q.objectives.find((item) => item.now < item.max);
  if (o) {
    o.now = o.max;
    o.done = true;
  }
  renderTracker(trackerEl, trackedQuests, simClock);
});
document.getElementById("btn-trk-add")?.addEventListener("click", () => {
  const id = `q-extra-${questSeedCounter++}`;
  const samples = [
    ["Cull the Slag Choir", "Break bronze censers along the outer rim", 4],
    ["Seal the Rift Gate", "Stabilize northern basalt pylons", 3],
    ["Recover Bell Shards", "Gather tempered fragments from fallen adds", 5],
  ];
  const pick = samples[(questSeedCounter - 2) % samples.length];
  trackedQuests.push({
    id,
    name: pick[0],
    kind: "side",
    tone: "accent",
    expiresAt: simClock + 95,
    objectives: [{ id: `${id}-o1`, text: pick[1], now: 0, max: pick[2] }],
  });
  renderTracker(trackerEl, trackedQuests, simClock);
});
document.getElementById("btn-trk-reset")?.addEventListener("click", () => {
  trackedQuests = [
    {
      id: "q-bell",
      name: "Silence the Foundry",
      kind: "raid",
      tone: "danger",
      objectives: [{ id: "o-bell", text: "Defeat Kethar, Iron Cantor", now: 0, max: 1 }],
    },
    {
      id: "q-chorus",
      name: "Broken Choir",
      kind: "main",
      tone: "pending",
      objectives: [
        { id: "o-chorus", text: "Destroy foundry wardens entering the nave", now: 2, max: 6 },
        { id: "o-seal", text: "Shatter ash-sealed resonators", now: 1, max: 3 },
      ],
    },
    {
      id: "q-interrupt",
      name: "Cut the Hymn",
      kind: "side",
      tone: "accent",
      expiresAt: simClock + 120,
      objectives: [{ id: "o-int", text: "Interrupt Mourning Hymn", now: 1, max: 3 }],
    },
  ];
  renderTracker(trackerEl, trackedQuests, simClock);
});

document.getElementById("btn-zone-foundry")?.addEventListener("click", () => {
  showZone(zoneEl, { name: "The Sunken Bellfoundry", subtitle: "Raid wing · Phase ready", discovered: false, duration: 4.5 });
});
document.getElementById("btn-zone-rime")?.addEventListener("click", () => {
  showZone(zoneEl, { name: "Rimegate Basin", subtitle: "Area discovered", discovered: true, duration: 4.5 });
});
document.getElementById("btn-zone-spire")?.addEventListener("click", () => {
  showZone(zoneEl, { name: "Hollow Spire", subtitle: "Sanctuary contested", discovered: false, duration: 4.5 });
});
document.getElementById("btn-zone-hide")?.addEventListener("click", () => clearZone(zoneEl));

const runner = runEncounter({
  seed: 42,
  onFrame(state, now) {
    simClock = now;
    if (phaseEl) phaseEl.textContent = `Phase ${state.phase.index + 1} · ${state.phase.name}`;

    const units = [];
    for (const u of state.units.values()) {
      units.push({
        id: u.id,
        x: u.x,
        y: u.y,
        facing: u.facing,
        reaction: u.reaction,
        rank: u.rank,
        dead: u.dead,
        isPlayer: u.id === "player",
        target: state.player?.target === u.id,
      });
    }

    const objectives = state.boss
      ? [{ id: "boss-obj", x: state.boss.x, y: state.boss.y, kind: "boss", tone: "danger", tracked: true }]
      : [];

    if (state.player) {
      arenaMini.render(
        {
          player: { x: state.player.x, y: state.player.y, facing: state.player.facing },
          units,
          telegraphs: state.telegraphs,
          objectives,
          arena: { radius: state.worldRadius ?? 26, pillars: arenaSpec.pillars },
          zone: "The Sunken Bellfoundry",
          clock: formatClock(now),
        },
        now,
      );
    }

    if (markerStage && markerLayer && markerWorldView) {
      const vw = markerStage.clientWidth || 640;
      const vh = markerStage.clientHeight || 280;
      const bossScr = markerWorldView.screenOf("boss");
      const distBoss = state.boss && state.player ? Math.hypot(state.boss.x - state.player.x, state.boss.y - state.player.y) : 13;
      const orbitA = orbitMarker ? now * 0.65 : 0.4;
      const exitX = vw * 0.5 + Math.cos(orbitA) * vw * 0.64;
      const exitY = vh * 0.5 + Math.sin(orbitA) * vh * 0.58;
      renderMarkers(
        markerLayer,
        [
          {
            id: "mk-boss",
            label: "Kethar",
            x: bossScr.visible ? bossScr.x : vw * 0.5,
            y: bossScr.visible ? Math.max(46, bossScr.y - 12) : 64,
            distance: distBoss,
            visible: bossScr.visible,
            kind: "boss",
            tone: "danger",
            urgent: urgentMarker,
          },
          {
            id: "mk-rally",
            label: "North Gate",
            x: vw * 0.24,
            y: vh * 0.34,
            distance: 28,
            visible: true,
            kind: "main",
            tone: "pending",
          },
          {
            id: "mk-exit",
            label: "Exit Beacon",
            x: exitX,
            y: exitY,
            distance: 64,
            visible: true,
            kind: "exit",
            tone: "accent",
            urgent: urgentMarker,
          },
        ],
        { width: vw, height: vh, pad: 34 },
      );
    }

    const pinRows = trackedPin
      ? [{
          id: `pin-${trackedPin.id}`,
          name: trackedPin.name,
          kind: "pin",
          tone: trackedPin.tone,
          distance: state.player ? Math.hypot(trackedPin.x - state.player.x * 1.6, trackedPin.y - state.player.y * 1.6) : 0,
          removable: true,
          objectives: [],
        }]
      : [];
    renderTracker(trackerEl, [...pinRows, ...trackedQuests], now, {
      onUntrack(id) {
        if (trackedPin && id === `pin-${trackedPin.id}`) {
          trackedPin = null;
          worldMap.setTrackedPin(null);
          worldMapWin.setTrackedPin(null);
        }
      },
    });
  },
});

encounterRef = runner.encounter;
arenaSpec = generateArena(encounterRef.state.fight?.seed ?? 42, encounterRef.state.worldRadius ?? 26);
worldView = mountWorld(arenaCanvas, encounterRef);
markerWorldView = mountWorld(markersCanvas, encounterRef);

encounterRef.on("quest", (ev) => {
  const existing = trackedQuests.find((q) => q.name === ev.quest);
  if (existing && existing.objectives[0]) {
    existing.objectives[0].now = ev.now;
    existing.objectives[0].max = ev.max;
    existing.objectives[0].done = ev.now >= ev.max;
  } else {
    trackedQuests.push({
      id: `q-ev-${ev.quest.toLowerCase().replace(/\W+/g, "-")}`,
      name: ev.quest,
      kind: "raid",
      tone: "pending",
      objectives: [{ id: "o-0", text: ev.objective, now: ev.now, max: ev.max, done: ev.now >= ev.max }],
    });
  }
  renderTracker(trackerEl, trackedQuests, simClock);
});

encounterRef.on("phase", (ev) => {
  if (ev.phase > 0 && ev.phase < 3) {
    showZone(zoneEl, { name: ev.name, subtitle: `Phase ${ev.phase + 1} begun`, discovered: false, duration: 3.6 });
  }
});

let auxRaf = 0;
function tickAux(wallNow) {
  auxRaf = 0;
  if (document.hidden) return;
  const dt = Math.min(0.08, Math.max(0.001, (wallNow - lastWall) / 1000));
  lastWall = wallNow;
  if (!walkPaused) walkTime += dt;

  const pos = samplePath(patrolPath, walkTime * 0.045);
  terrainMini.render(
    {
      player: pos,
      path: patrolPath,
      units: terrainUnits,
      objectives: terrainObjectives,
      zone: "Ashfall Ridge",
      clock: formatClock(14 * 60 + 20 + walkTime),
    },
    walkTime,
  );

  const facingRad = compassFollow ? pos.facing : ((90 - manualHeadingDeg) * Math.PI) / 180;
  if (compassFollow && headingInput) {
    const b = Math.round(facingToBearing(facingRad)) % 360;
    if (document.activeElement !== headingInput) headingInput.value = String(b);
  }
  const compassObjs = terrainObjectives.map((o) => ({
    id: o.id,
    label: o.label,
    kind: o.kind,
    tone: o.tone,
    tracked: o.tracked,
    bearing: facingToBearing(Math.atan2(o.y - pos.y, o.x - pos.x)),
    distance: Math.hypot(o.x - pos.x, o.y - pos.y),
  }));
  renderCompass(compassEl, { facing: facingRad, fov: 160, objectives: compassObjs, trackedId: "obj-gate" }, walkTime);

  const wmState = {
    player: { x: pos.x * 0.85, y: pos.y * 0.85 + 8, facing: pos.facing },
    objectives: [{ id: "wm-o1", x: 48, y: 28, tone: "pending" }],
  };
  worldMap.render(wmState, wallNow / 1000);
  if (document.getElementById("worldmap-dialog")?.open) {
    worldMapWin.render(wmState, wallNow / 1000);
  }

  perfTick += dt;
  if (perfTick >= 0.4) {
    perfTick = 0;
    const as = arenaMini.stats();
    const ts = terrainMini.stats();
    if (arenaPerfEl) arenaPerfEl.textContent = `frame: ${as.avgFrameMs.toFixed(2)} ms (last ${as.lastFrameMs.toFixed(2)}) · builds: ${as.terrainBuilds}`;
    if (terrainPerfEl) terrainPerfEl.textContent = `frame: ${ts.avgFrameMs.toFixed(2)} ms (last ${ts.lastFrameMs.toFixed(2)}) · builds: ${ts.terrainBuilds}`;
  }

  auxRaf = requestAnimationFrame(tickAux);
}

function scheduleAux() {
  if (!auxRaf && !document.hidden) auxRaf = requestAnimationFrame(tickAux);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (auxRaf) { cancelAnimationFrame(auxRaf); auxRaf = 0; }
  } else {
    lastWall = performance.now();
    scheduleAux();
  }
});

renderTracker(trackerEl, trackedQuests, 0);
scheduleAux();

window.addEventListener("beforeunload", () => {
  if (auxRaf) cancelAnimationFrame(auxRaf);
  runner.destroy();
  worldView?.destroy();
  markerWorldView?.destroy();
  arenaMini.destroy();
  terrainMini.destroy();
  worldMap.destroy();
  worldMapWin.destroy();
});
