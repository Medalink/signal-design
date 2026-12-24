import { mountLibrary } from "../library.js";
import { renderBar } from "../../src/js/game/bar.js";
import { initAuras, renderAuras } from "../../src/js/game/aura.js";
import { renderCast } from "../../src/js/game/cast.js";
import { runEncounter } from "../game/run.js";

mountLibrary();
initAuras();

const AURA_TEXT = {
  "cantor-mantle": "Hardens iron plating against sustained strikes.",
  "foundry-banner": "Steady resolve across the sunken nave.",
  "sundered-resonance": "Each stack amplifies boss damage by 5%.",
  "tarnished-tone": "Cursed resonance slowly drains vitality.",
  "verdegrease-mist": "Acidic foundry vapor ticks for nature damage.",
  "riven-seam": "Open bleed wound dripping every 2 seconds.",
  "echo-of-ash": "Shadow echo lingers after Mourning Hymn.",
  "ember-cadence": "Next Kiln Surge fires instantly with raised crit.",
  "brass-ward": "Absorbs incoming damage in tempered light.",
  "cold-step": "Chilled draft speeds footing across slag.",
};

function withText(aura) {
  return aura.text ? aura : { ...aura, text: AURA_TEXT[aura.id] };
}

const liveBossHp = document.getElementById("live-boss-hp");
const liveBossPhase = document.getElementById("live-boss-phase");
const liveBossCast = document.getElementById("live-boss-cast");
const liveBossAuras = document.getElementById("live-boss-auras");
const livePlayerHp = document.getElementById("live-player-hp");
const livePlayerRes = document.getElementById("live-player-res");
const livePlayerCast = document.getElementById("live-player-cast");
const livePlayerBuffs = document.getElementById("live-player-buffs");
const livePlayerDebuffs = document.getElementById("live-player-debuffs");
const liveClock = document.getElementById("live-clock");
const liveStatus = document.getElementById("live-status");
const livePauseBtn = document.getElementById("btn-live-pause");

let lastBossInterruptBy = "";
let lastBossInterruptAt = -Infinity;
let lastPlayerInterruptBy = "";
let lastPlayerInterruptAt = -Infinity;
let lastBossCastSnap = null;
let lastPlayerCastSnap = null;
let paused = false;

const runner = runEncounter({
  seed: 42,
  onFrame(state, time) {
    if (paused) return;
    const boss = state.boss;
    const player = state.player;
    const pct = boss.health.max > 0 ? (boss.health.now / boss.health.max) * 100 : 0;
    liveBossPhase.textContent = `Phase ${state.phase.index + 1} · ${state.phase.name}`;
    renderBar(liveBossHp, boss.health, { segments: 3, label: `${pct.toFixed(1)}%` });
    renderBar(livePlayerHp, player.health, { label: player.name });
    if (player.resource) {
      livePlayerRes.dataset.resource = player.resource.kind;
      renderBar(livePlayerRes, player.resource);
    }
    liveClock.textContent = `${time.toFixed(1)} s`;

    if (boss.cast) {
      lastBossCastSnap = { ...boss.cast };
      renderCast(liveBossCast, boss.cast, time, { interruptedBy: "" });
    } else if (lastBossInterruptAt >= 0 && time - lastBossInterruptAt < 0.08 && lastBossCastSnap) {
      renderCast(liveBossCast, { ...lastBossCastSnap, state: "interrupted", interruptedBy: lastBossInterruptBy }, time);
    } else {
      renderCast(liveBossCast, null, time);
    }

    if (player.cast) {
      lastPlayerCastSnap = { ...player.cast };
      renderCast(livePlayerCast, player.cast, time, { interruptedBy: "" });
    } else if (lastPlayerInterruptAt >= 0 && time - lastPlayerInterruptAt < 0.08 && lastPlayerCastSnap) {
      renderCast(livePlayerCast, { ...lastPlayerCastSnap, state: "interrupted", interruptedBy: lastPlayerInterruptBy }, time);
    } else {
      renderCast(livePlayerCast, null, time);
    }

    renderAuras(liveBossAuras, boss.auras.map(withText), time);
    renderAuras(livePlayerBuffs, player.auras.filter((a) => !a.harmful).map(withText), time);
    renderAuras(livePlayerDebuffs, player.auras.filter((a) => a.harmful).map(withText), time);
  },
});

runner.encounter.on("interrupt", (ev) => {
  const src = runner.encounter.state.units.get(ev.source)?.name ?? ev.source;
  if (ev.target === "boss") {
    lastBossInterruptBy = src;
    lastBossInterruptAt = ev.time;
    liveStatus.textContent = `${src} interrupted ${ev.ability}`;
    liveStatus.dataset.tone = "warning";
  } else if (ev.target === "player") {
    lastPlayerInterruptBy = src;
    lastPlayerInterruptAt = ev.time;
  }
});

runner.encounter.on("phase", (ev) => {
  liveStatus.textContent = `Phase ${ev.phase + 1}: ${ev.name}`;
  liveStatus.dataset.tone = ev.phase >= 2 ? "danger" : "accent";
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

let demoClock = 0;

const sizeHosts = [
  document.getElementById("sizes-sm"),
  document.getElementById("sizes-md"),
  document.getElementById("sizes-lg"),
];

const sizeSeeds = [
  { id: "sz-ward", name: "Brass Ward", icon: 106, school: "holy", harmful: false, dispel: null, stacks: 1, dur: 22, text: "Flat shield that absorbs incoming hits." },
  { id: "sz-ember", name: "Ember Cadence", icon: 109, school: "fire", harmful: false, dispel: null, stacks: 3, dur: 8.5, text: "Stacks fuel Kiln Surge." },
  { id: "sz-perm", name: "Foundry Resolve", icon: 120, school: "physical", harmful: false, dispel: null, stacks: 1, dur: Infinity, text: "Permanent encounter aura." },
  { id: "sz-curse", name: "Tarnished Tone", icon: 306, school: "shadow", harmful: true, dispel: "curse", stacks: 2, dur: 14, text: "Curse draining resolve over time." },
  { id: "sz-bleed", name: "Riven Seam", icon: 308, school: "blood", harmful: true, dispel: "bleed", stacks: 4, dur: 6.2, text: "Deep bleed tearing open each tick." },
];

let sizeItems = sizeSeeds.map((s) => ({
  ...s,
  start: demoClock,
  end: Number.isFinite(s.dur) ? demoClock + s.dur : Infinity,
}));

const lifecycleHost = document.getElementById("lifecycle-row");
const lifecycleStatus = document.getElementById("lifecycle-status");
const POOL = [
  { id: "lc-a", name: "Kiln Ward", icon: 112, school: "fire", harmful: false, dispel: null, dur: 14, text: "Reduces fire damage taken by 15%." },
  { id: "lc-b", name: "Soot Hex", icon: 505, school: "shadow", harmful: true, dispel: "magic", dur: 11, text: "Removable magic hex slowing haste." },
  { id: "lc-c", name: "Sap Mend", icon: 411, school: "nature", harmful: false, dispel: null, dur: 9, text: "Restores health every second." },
  { id: "lc-d", name: "Iron Curse", icon: 306, school: "shadow", harmful: true, dispel: "curse", dur: 16, text: "Removable curse weighing down armor." },
  { id: "lc-e", name: "Frost Anchor", icon: 202, school: "frost", harmful: false, dispel: null, dur: 12, text: "Hardens footing against knockback." },
];
let lcSeq = 0;
let lifecycleAuras = [
  { ...POOL[0], stacks: 1, start: 0, end: 14 },
  { ...POOL[1], stacks: 2, start: 0, end: 7.5 },
  { ...POOL[2], stacks: 1, start: 0, end: 4.5 },
];

function syncLifecycle() {
  renderAuras(lifecycleHost, lifecycleAuras, demoClock);
}

document.getElementById("btn-aura-apply").addEventListener("click", () => {
  const tpl = POOL[lcSeq % POOL.length];
  lcSeq += 1;
  const id = lifecycleAuras.some((a) => a.id === tpl.id) ? `${tpl.id}-${lcSeq}` : tpl.id;
  lifecycleAuras.push({ ...tpl, id, stacks: 1, start: demoClock, end: demoClock + tpl.dur });
  lifecycleStatus.textContent = `Applied ${tpl.name}`;
  lifecycleStatus.dataset.tone = "success";
  syncLifecycle();
});

document.getElementById("btn-aura-refresh").addEventListener("click", () => {
  if (!lifecycleAuras.length) return;
  const target = lifecycleAuras[0];
  const dur = 12;
  target.start = demoClock;
  target.end = demoClock + dur;
  lifecycleStatus.textContent = `Refreshed ${target.name}`;
  lifecycleStatus.dataset.tone = "accent";
  syncLifecycle();
});

document.getElementById("btn-aura-stack").addEventListener("click", () => {
  if (!lifecycleAuras.length) return;
  const target = lifecycleAuras[0];
  target.stacks = (target.stacks % 9) + 1;
  target.start = demoClock;
  target.end = demoClock + Math.max(6, target.end - demoClock);
  lifecycleStatus.textContent = `${target.name} stacked to ${target.stacks}`;
  lifecycleStatus.dataset.tone = "pending";
  syncLifecycle();
});

document.getElementById("btn-aura-remove").addEventListener("click", () => {
  if (!lifecycleAuras.length) return;
  const sorted = [...lifecycleAuras].sort((a, b) => a.end - b.end);
  const removed = sorted[0];
  lifecycleAuras = lifecycleAuras.filter((a) => a.id !== removed.id);
  lifecycleStatus.textContent = `Removed ${removed.name}`;
  lifecycleStatus.dataset.tone = "danger";
  syncLifecycle();
});

const dispelSpecs = [
  { label: "Magic", id: "dp-magic", name: "Soot Hex", icon: 505, school: "shadow", harmful: true, dispel: "magic", text: "Magic debuff mapped to accent." },
  { label: "Curse", id: "dp-curse", name: "Tarnished Tone", icon: 306, school: "shadow", harmful: true, dispel: "curse", text: "Curse debuff mapped to extra." },
  { label: "Poison", id: "dp-poison", name: "Verdigris Fume", icon: 506, school: "nature", harmful: true, dispel: "poison", text: "Poison debuff mapped to success." },
  { label: "Bleed", id: "dp-bleed", name: "Riven Seam", icon: 308, school: "blood", harmful: true, dispel: "bleed", text: "Bleed debuff mapped to danger." },
  { label: "No dispel", id: "dp-none", name: "Slag Burn", icon: 301, school: "fire", harmful: true, dispel: null, text: "Harmful aura with no dispel type." },
  { label: "Helpful buff", id: "dp-buff", name: "Gilt Aegis", icon: 514, school: "holy", harmful: false, dispel: null, text: "Helpful aura with top bar edge." },
];

const dispelGrid = document.getElementById("dispel-grid");
const dispelItems = dispelSpecs.map((spec) => {
  const cell = document.createElement("div");
  cell.className = "grid gap-2 content-start";
  const label = document.createElement("span");
  label.className = "text-2xs font-medium text-fg";
  label.textContent = spec.label;

  const row = document.createElement("div");
  row.className = "flex items-center gap-2";

  const makeBox = (removable) => {
    const host = document.createElement("div");
    host.className = "sd-game-auras";
    host.dataset.size = "lg";
    if (removable) host.dataset.canDispel = "magic curse poison bleed";
    host.setAttribute("role", "list");
    host.setAttribute("aria-label", `${spec.label}${removable ? " removable" : ""}`);
    const tpl = document.createElement("template");
    tpl.innerHTML = `<div class="sd-game-aura" role="listitem" tabindex="0"><span class="sd-game-aura-time sd-count"></span><span class="sd-game-aura-stacks sd-count"></span></div>`;
    host.append(tpl);
    return host;
  };

  const baseHost = makeBox(false);
  row.append(baseHost);
  let remHost = null;
  if (spec.dispel) {
    remHost = makeBox(true);
    row.append(remHost);
  }

  const cap = document.createElement("span");
  cap.className = "text-3xs font-data text-fg-subtle";
  cap.textContent = spec.dispel ? "Standard · Removable" : spec.harmful ? "Harmful" : "Helpful";

  cell.append(label, row, cap);
  dispelGrid.append(cell);
  return {
    spec,
    baseHost,
    remHost,
    aura: { ...spec, stacks: 1, start: 0, end: 18 },
  };
});

const anchorHosts = [
  document.getElementById("anchor-top-start"),
  document.getElementById("anchor-top-end"),
  document.getElementById("anchor-bottom-start"),
  document.getElementById("anchor-bottom-end"),
];

let anchorSeq = 6;
let anchorAuras = [
  { id: "an-1", name: "Kiln Glow", icon: 101, school: "fire", harmful: false, dispel: null, stacks: 2, start: 0, end: 7, dur: 11 },
  { id: "an-2", name: "Cold Vein", icon: 202, school: "frost", harmful: false, dispel: null, stacks: 1, start: 0, end: 12, dur: 15 },
  { id: "an-3", name: "Ash Veil", icon: 309, school: "shadow", harmful: true, dispel: "curse", stacks: 1, start: 0, end: 16, dur: 19 },
  { id: "an-4", name: "Briar Coat", icon: 403, school: "nature", harmful: false, dispel: null, stacks: 3, start: 0, end: 21, dur: 24 },
  { id: "an-5", name: "Dawn Mark", icon: 505, school: "holy", harmful: false, dispel: null, stacks: 1, start: 0, end: 27, dur: 29 },
  { id: "an-6", name: "Foundry Oath", icon: 602, school: "physical", harmful: false, dispel: null, stacks: 1, start: 0, end: Infinity, dur: Infinity },
];

document.getElementById("btn-anchor-add").addEventListener("click", () => {
  anchorSeq += 1;
  const schools = ["fire", "frost", "shadow", "nature", "holy", "blood"];
  const school = schools[anchorSeq % schools.length];
  const dur = 8 + (anchorSeq % 5) * 4;
  anchorAuras.push({
    id: `an-${anchorSeq}`,
    name: `Sigil ${anchorSeq}`,
    icon: 100 + anchorSeq * 7,
    school,
    harmful: anchorSeq % 3 === 0,
    dispel: anchorSeq % 3 === 0 ? "magic" : null,
    stacks: 1 + (anchorSeq % 3),
    start: demoClock,
    end: demoClock + dur,
    dur,
  });
  for (const h of anchorHosts) renderAuras(h, anchorAuras, demoClock);
});

document.getElementById("btn-anchor-drop").addEventListener("click", () => {
  const finite = anchorAuras.filter((a) => Number.isFinite(a.end)).sort((a, b) => a.end - b.end);
  if (!finite.length) return;
  const drop = finite[0];
  anchorAuras = anchorAuras.filter((a) => a.id !== drop.id);
  for (const h of anchorHosts) renderAuras(h, anchorAuras, demoClock);
});

const castNormalEl = document.getElementById("cast-state-normal");
const castLockedEl = document.getElementById("cast-state-locked");
const castChannelEl = document.getElementById("cast-state-channel");
const castDoneEl = document.getElementById("cast-state-done");
const castIntEl = document.getElementById("cast-state-interrupted");
const castNpEl = document.getElementById("cast-state-np");
const castNpLockedEl = document.getElementById("cast-state-np-locked");

renderCast(castDoneEl, { name: "Cinder Brand", icon: 102, school: "fire", start: 0, end: 1.4, channel: false, interruptible: true, state: "done" }, 1.4, { hold: true });
renderCast(castIntEl, { name: "Mourning Hymn", icon: 303, school: "shadow", start: 0, end: 3.2, channel: false, interruptible: true, state: "interrupted", interruptedBy: "Braska" }, 1.5, { hold: true });

const manualEl = document.getElementById("manual-cast");
const manualStatus = document.getElementById("manual-cast-status");
let manualCast = {
  name: "Cinder Brand",
  icon: 102,
  school: "fire",
  start: 0,
  end: 3.8,
  channel: false,
  interruptible: true,
  state: "casting",
};

function startManual(spec) {
  manualCast = {
    ...spec,
    start: demoClock,
    end: demoClock + spec.duration,
    state: "casting",
  };
  manualStatus.textContent = spec.channel ? `Channeling ${spec.name}` : spec.interruptible ? `Casting ${spec.name}` : `Uninterruptible ${spec.name}`;
  manualStatus.dataset.tone = spec.interruptible ? "accent" : "warning";
  renderCast(manualEl, manualCast, demoClock, { interruptedBy: "" });
}

document.getElementById("btn-cast-start").addEventListener("click", () => {
  startManual({ name: "Cinder Brand", icon: 102, school: "fire", duration: 3.2, channel: false, interruptible: true });
});

document.getElementById("btn-cast-locked").addEventListener("click", () => {
  startManual({ name: "Searing Arc", icon: 301, school: "blood", duration: 3.5, channel: false, interruptible: false });
});

document.getElementById("btn-cast-channel").addEventListener("click", () => {
  startManual({ name: "Dusk Bolt", icon: 105, school: "shadow", duration: 4.0, channel: true, interruptible: true, ticks: 4 });
});

document.getElementById("btn-cast-interrupt").addEventListener("click", () => {
  if (!manualCast || manualCast.state !== "casting") {
    manualStatus.textContent = "Start a cast first";
    manualStatus.dataset.tone = "neutral";
    return;
  }
  if (!manualCast.interruptible) {
    manualStatus.textContent = "Cannot interrupt this cast";
    manualStatus.dataset.tone = "warning";
    return;
  }
  manualCast.state = "interrupted";
  manualCast.interruptedBy = "Braska";
  manualStatus.textContent = `Interrupted ${manualCast.name} (holding 600ms)`;
  manualStatus.dataset.tone = "danger";
  renderCast(manualEl, manualCast, demoClock);
  manualCast = null;
});

document.getElementById("btn-cast-pushback").addEventListener("click", () => {
  if (!manualCast || manualCast.state !== "casting") {
    manualStatus.textContent = "Start a cast first";
    manualStatus.dataset.tone = "neutral";
    return;
  }
  if (manualCast.channel) {
    manualCast.end = Math.max(demoClock + 0.15, manualCast.end - 0.8);
  } else {
    manualCast.end += 0.8;
  }
  manualStatus.textContent = "Pushback applied";
  manualStatus.dataset.tone = "warning";
  renderCast(manualEl, manualCast, demoClock);
});

let lastWall = performance.now();

function tick(wallNow) {
  const dt = Math.min(0.1, (wallNow - lastWall) / 1000);
  lastWall = wallNow;
  if (!document.hidden) {
    demoClock += dt;

    for (const s of sizeItems) {
      if (Number.isFinite(s.end) && demoClock >= s.end) {
        s.start = demoClock;
        s.end = demoClock + s.dur;
      }
    }
    for (const h of sizeHosts) renderAuras(h, sizeItems, demoClock);

    for (let i = lifecycleAuras.length - 1; i >= 0; i--) {
      if (demoClock >= lifecycleAuras[i].end) {
        lifecycleAuras.splice(i, 1);
      }
    }
    if (lifecycleAuras.length === 0) {
      lifecycleAuras.push({ ...POOL[0], stacks: 1, start: demoClock, end: demoClock + 12 });
    }
    renderAuras(lifecycleHost, lifecycleAuras, demoClock);

    for (const d of dispelItems) {
      if (demoClock >= d.aura.end) {
        d.aura.start = demoClock;
        d.aura.end = demoClock + 18;
      }
      renderAuras(d.baseHost, [d.aura], demoClock);
      if (d.remHost) renderAuras(d.remHost, [d.aura], demoClock);
    }

    for (const a of anchorAuras) {
      if (Number.isFinite(a.end) && demoClock >= a.end) {
        a.start = demoClock;
        a.end = demoClock + a.dur;
      }
    }
    for (const h of anchorHosts) renderAuras(h, anchorAuras, demoClock);

    const nDur = 3.2;
    const nStart = Math.floor(demoClock / nDur) * nDur;
    renderCast(castNormalEl, { name: "Cinder Brand", icon: 102, school: "fire", start: nStart, end: nStart + nDur, channel: false, interruptible: true, state: "casting" }, demoClock);

    const lDur = 3.8;
    const lStart = Math.floor(demoClock / lDur) * lDur;
    renderCast(castLockedEl, { name: "Searing Arc", icon: 301, school: "blood", start: lStart, end: lStart + lDur, channel: false, interruptible: false, state: "casting" }, demoClock);

    const cDur = 4.0;
    const cStart = Math.floor(demoClock / cDur) * cDur;
    renderCast(castChannelEl, { name: "Dusk Bolt", icon: 105, school: "shadow", start: cStart, end: cStart + cDur, channel: true, interruptible: true, ticks: 4, state: "casting" }, demoClock);

    renderCast(castNpEl, { name: "Dampened Choir", icon: 504, school: "shadow", start: nStart, end: nStart + nDur, channel: false, interruptible: true, state: "casting" }, demoClock);
    renderCast(castNpLockedEl, { name: "Resonant Shock", icon: 302, school: "frost", start: lStart, end: lStart + lDur, channel: false, interruptible: false, state: "casting" }, demoClock);

    if (manualCast) {
      if (demoClock >= manualCast.end) {
        manualCast.state = "done";
        renderCast(manualEl, manualCast, demoClock);
        manualCast = null;
        manualStatus.textContent = "Complete";
        manualStatus.dataset.tone = "success";
      } else {
        renderCast(manualEl, manualCast, demoClock);
      }
    } else {
      renderCast(manualEl, null, demoClock);
    }
  }
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
