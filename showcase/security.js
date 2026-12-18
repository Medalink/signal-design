/**
 * horsem4n security operations example app: one day of threats on an
 * sd-globe, with one threat that waits for a person to isolate it. One state
 * object holds everything that changes; render() derives the panels, the
 * status bar and the globe scene from it, and syncOverlays() keeps the dial,
 * the shield and the callouts on the sphere on every sd:globe-view.
 */
import { mountBar, savedScrollbars } from "./viewport.js";
import { init, mountGlobe, setDrawer } from "../src/js/index.js";
import { icon } from "../src/js/icons.js";
import { mountSpace } from "../src/js/space/index.js";
import {
  BUSIEST, EVENTS, MESH, METRICS, NODES, NOW_LABEL, REGIONS, STAGES, STOPPED_BEFORE, STREAMS,
  THREAT_ID, TICKS, TICKS_PER_DAY, TOTAL_THREATS, VECTORS, VERDICTS,
} from "./security-data.js";

mountBar();
init({ scrollbars: savedScrollbars() });

const paint = (root) => {
  for (const el of root.querySelectorAll("[data-icon]")) {
    if (!el.querySelector(":scope > svg")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
  }
};

const esc = (value) => String(value).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const fmt = (n) => n.toLocaleString("en-US");

const nodeById = new Map(NODES.map((n) => [n.id, n]));
const regionById = new Map(REGIONS.map((r) => [r.id, r]));
const vectorById = new Map(VECTORS.map((v) => [v.id, v]));
const eventByNode = new Map(EVENTS.map((e) => [e.nodeId, e]));
const streamSources = new Set(STREAMS.map((s) => s.from));
const threat = nodeById.get(THREAT_ID);
const LINKS = STREAMS.length;
const HOME_VIEW = { lat: 12, lon: -78, zoom: 1 };
const THREAT_VIEW = { lat: threat.lat, lon: threat.lon, zoom: 1.12 };
const SWEEP_MS = 1800;
const DIAL_SPAN = 0.7;

/** @type {{ phase: "waiting" | "isolating" | "isolated", exposedNodes: number, closedLinks: number, containMs: number | null, secureMs: number | null, inspectedNodeId: string | null, activeRegionId: string | null, activeVectorId: string | null, spin: boolean, intro: "idle" | "playing" }} */
const state = {
  phase: "waiting",
  exposedNodes: LINKS + 1,
  closedLinks: 0,
  containMs: null,
  secureMs: null,
  inspectedNodeId: null,
  activeRegionId: null,
  activeVectorId: null,
  spin: true,
  intro: "idle",
};

let isolationFrame = 0;
const introTimers = new Set();
let introFrame = 0;
let introOpener = null;

const stage = $("sec-stage");
const canvas = $("sec-globe");
const globeStage = $("sec-globe-stage");
const live = $("sec-live");
const announce = (text) => { live.textContent = text; };

$("sec-clock").textContent = NOW_LABEL;

const space = mountSpace($("sec-space"), {
  ra: 18, dec: 46, width: 78, stars: 90, faint: 75, dust: 24, galaxies: 14, glow: 65, rays: 55, twinkle: 60, drift: 28,
  playing: !reduced.matches,
});
reduced.addEventListener("change", () => space.update({ playing: !reduced.matches }));

$("sec-wave").innerHTML = Array.from({ length: LINKS }, (_, k) => {
  const y = 3 + (k * 34) / (LINKS - 1);
  return `<path d="M0 20 C 46 20 58 ${y.toFixed(1)} 120 ${y.toFixed(1)}" opacity="${(0.35 + 0.65 * (1 - Math.abs(k - 6.5) / 6.5)).toFixed(2)}"/>`;
}).join("");

$("sec-regions").innerHTML = REGIONS.map((r) => `
  <button class="sec-row" type="button" data-region="${r.id}" aria-pressed="false">
    <span class="sec-code">${r.code}</span>
    <span class="sec-row-label">${esc(r.label)}</span>
    <span class="sec-row-count">${fmt(r.count)}</span>
    <span class="sec-row-share">${r.share}%</span>
    <span class="sec-share" style="--share: ${r.share}" aria-hidden="true"></span>
  </button>`).join("");

const METER_TICKS = 16;
const topVector = Math.max(...VECTORS.map((v) => v.count));
$("sec-vectors").innerHTML = VECTORS.map((v) => {
  const on = Math.max(1, Math.round((METER_TICKS * v.count) / topVector));
  const ticks = Array.from({ length: METER_TICKS }, (_, i) => `<rect x="${i * 3}" y="0" width="1.6" height="16"${i < on ? " data-on" : ""}/>`).join("");
  return `
  <button class="sec-row sec-vector" type="button" data-vector="${v.id}" aria-pressed="false">
    <svg class="sec-meter" viewBox="0 0 47 16" aria-hidden="true">${ticks}</svg>
    <span class="sec-row-label">${esc(v.label)}</span>
    <span class="sec-row-count">${fmt(v.count)}</span>
    <span class="sec-row-share">${v.share}%</span>
  </button>`;
}).join("");
$("sec-vectors-meta").textContent = `${fmt(TOTAL_THREATS)} threats`;

const statusbar = $("sec-statusbar");
statusbar.querySelector(".sd-statusbar-icons").insertAdjacentHTML("beforebegin", EVENTS.filter((e) => e.notable).map((e, i) => `
  <button class="sd-statusbar-cell" type="button" data-node="${e.nodeId}" aria-pressed="false"${i === 0 ? "" : i === 1 ? ' data-hide="44"' : ' data-hide="60"'}>
    <span class="sec-event-time">${e.time}</span>
    <span class="sec-event-node">${esc(nodeById.get(e.nodeId).code)}</span>
    <span class="sec-event-what">${esc(vectorById.get(e.vector).label)}</span>
    <span data-status></span>
  </button>`).join(""));

paint(document);

const THREAT_STATUS = {
  waiting: { text: "waiting", tone: "danger" },
  isolating: { text: "isolating", tone: "pending" },
  isolated: { text: "isolated", tone: "success" },
};

function statusOf(nodeId) {
  if (nodeId === THREAT_ID) return THREAT_STATUS[state.phase];
  const event = eventByNode.get(nodeId);
  if (event) return { text: event.status, tone: "success" };
  return null;
}

function describeNode(nodeId) {
  const node = nodeById.get(nodeId);
  const event = eventByNode.get(nodeId);
  const status = statusOf(nodeId);
  if (event) return { title: node.code, time: event.time, what: vectorById.get(event.vector).label, status };
  const region = regionById.get(node.region).label;
  if (streamSources.has(nodeId)) {
    const closed = STREAMS.find((s) => s.from === nodeId).order < state.closedLinks;
    return { title: node.code, time: node.city, what: `Link to ${threat.code}`, status: closed ? { text: "closed", tone: "success" } : { text: "open", tone: "danger" } };
  }
  return { title: node.code, time: node.city, what: region, status: { text: "protected", tone: "success" } };
}

function focusNodes() {
  if (state.activeRegionId) return new Set(NODES.filter((n) => n.region === state.activeRegionId).map((n) => n.id));
  if (state.activeVectorId) return new Set(vectorById.get(state.activeVectorId).nodes);
  return new Set();
}

const spinning = () => state.spin && !state.inspectedNodeId && state.phase !== "isolating";

function arcsOf(focus) {
  return [
    ...MESH.map((a) => (focus.has(a.from) || focus.has(a.to) ? { ...a, state: "active", tone: "accent" } : a)),
    ...STREAMS.map((s) => ({
      id: s.id,
      from: s.from,
      to: s.to,
      style: "stream",
      tone: "danger",
      particles: 5,
      speed: 0.7,
      state: s.order < state.closedLinks ? "cut" : "idle",
    })),
  ];
}

function scene() {
  const focus = focusNodes();
  const isolated = state.phase === "isolated";
  const threatTone = isolated ? "success" : "danger";
  const points = NODES.map((n) => {
    if (n.id === THREAT_ID) return { id: n.id, lat: n.lat, lon: n.lon, label: n.code, tone: threatTone, size: 7, halo: true };
    const notable = eventByNode.has(n.id);
    return {
      id: n.id,
      lat: n.lat,
      lon: n.lon,
      label: n.code,
      size: (n.hub || notable ? 5 : 3.5) + (focus.has(n.id) ? 1.5 : 0),
      halo: n.hub || notable || focus.has(n.id),
      ...(focus.has(n.id) ? { tone: "accent" } : {}),
    };
  });
  const rings = [{
    id: "threat-ring",
    lat: threat.lat,
    lon: threat.lon,
    radiusDeg: 6.5,
    tone: state.phase === "waiting" ? "danger" : "success",
    pulse: !isolated,
    halo: !isolated,
    dashed: isolated,
  }];
  const inspected = state.inspectedNodeId && state.inspectedNodeId !== THREAT_ID ? nodeById.get(state.inspectedNodeId) : null;
  if (inspected) rings.push({ id: "inspect-ring", lat: inspected.lat, lon: inspected.lon, radiusDeg: 3.5, tone: "accent" });
  return {
    points,
    arcs: arcsOf(focus),
    rings,
    selected: state.inspectedNodeId,
    rimTone: state.phase === "isolating" ? "success" : "accent",
    spin: spinning(),
  };
}

const globe = mountGlobe(canvas, {
  ...scene(),
  view: HOME_VIEW,
  spinRate: 3,
  atmosphere: true,
  backside: true,
  coast: true,
  borders: true,
  cities: true,
  graticule: true,
  autoLabels: false,
  label: canvas.getAttribute("aria-label"),
});

function factRows() {
  const isolating = state.phase === "isolating";
  if (state.phase === "waiting") {
    return [
      ["What it tried", "Data theft"],
      ["Where", "South America"],
      ["Isolating it closes", `${LINKS} links`],
    ];
  }
  const was = (from, to) => `<span class="sec-was">${from} →</span> ${to}`;
  return [
    ["Open threats", isolating ? "1" : was(1, 0)],
    [`Exposed nodes<small>1 + ${LINKS} linked</small>`, was(LINKS + 1, state.exposedNodes)],
    ["Stopped today", isolating ? fmt(STOPPED_BEFORE) : was(fmt(STOPPED_BEFORE), fmt(TOTAL_THREATS))],
  ];
}

function renderThreat() {
  const verdict = VERDICTS[state.phase];
  const [first, second] = verdict.title;
  $("sec-verdict-h").innerHTML = `<span>${esc(first)}</span><span${verdict.tone ? ` data-tone="${verdict.tone}"` : ""}>${esc(second)}</span>`;
  $("sec-lede").textContent = verdict.lede;

  const tone = state.phase === "isolated" ? "success" : state.phase === "isolating" ? "pending" : "danger";
  $("sec-threat-dot").dataset.tone = tone;
  const badge = $("sec-threat-badge");
  badge.dataset.tone = verdict.badge.tone;
  badge.textContent = verdict.badge.text;
  $("sec-threat-glow").dataset.tone = state.phase === "waiting" ? "danger" : "success";
  const busy = (el) => (state.phase === "isolating" ? el.setAttribute("aria-busy", "true") : el.removeAttribute("aria-busy"));
  busy($("sec-threat"));

  renderLinks();

  const act = $("sec-act");
  const label = { waiting: `Isolate${icon("arrow-right")}`, isolating: "Isolating", isolated: "Undo" }[state.phase];
  if (act.dataset.phase !== state.phase) {
    act.dataset.phase = state.phase;
    act.innerHTML = label;
    act.classList.toggle("sd-btn-primary", state.phase === "waiting");
  }
  busy(act);
  act.setAttribute("aria-label", { waiting: "Isolate NODE-0842", isolating: "Isolating NODE-0842", isolated: "Undo the isolation of NODE-0842" }[state.phase]);
}

function renderLinks() {
  $("sec-facts").innerHTML = factRows().map(([term, value]) => `<div class="sec-fact"><dt>${term}</dt><dd class="font-data">${value}</dd></div>`).join("");
  [...$("sec-wave").children].forEach((path, k) => path.toggleAttribute("data-closed", k < state.closedLinks));
}

function renderMetrics() {
  const stopped = state.phase === "isolated" ? TOTAL_THREATS : STOPPED_BEFORE;
  $("sec-metrics").innerHTML = METRICS.map((m) => {
    const value = m.id === "stopped" ? fmt(stopped) : m.value;
    return `<div class="sec-metric"><dt>${esc(m.label)}</dt><dd><span class="sec-metric-value">${value}</span>${m.unit ? `<span class="sec-metric-unit">${m.unit}</span>` : ""}<span class="sec-metric-delta">${esc(m.delta)}</span></dd></div>`;
  }).join("");
}

function stageStates() {
  const known = { detect: 18, analyse: 64, contain: state.containMs, secure: state.secureMs };
  return STAGES.map((s) => {
    const ms = known[s.id];
    if (ms != null) return { ...s, state: "done", text: `${ms} ms` };
    if (s.id === "contain" && state.phase === "waiting") return { ...s, state: "needs", tone: "danger", text: "Needs you" };
    if (state.phase === "isolating" && (s.id === "contain" || state.containMs != null)) return { ...s, state: "running", tone: "success", text: "Running" };
    return { ...s, state: "idle", text: "" };
  });
}

function renderSequence() {
  const stages = stageStates();
  const total = stages.reduce((sum, s) => sum + (s.state === "done" ? s.ms : 0), 0);
  $("sec-seq-meta").textContent = state.phase === "isolated" ? `${total} ms in all` : `${total} ms so far`;
  $("sec-steps").innerHTML = stages.map((s) => `
    <li class="sec-step" data-state="${s.state}"${s.tone ? ` data-tone="${s.tone}"` : ""}>
      <span class="sec-step-mark" aria-hidden="true"></span>
      <span class="sec-step-label">${s.label}</span>
      <span class="sec-step-ms">${s.text}</span>
    </li>`).join("");

  const rowY = (i) => 15 + i * 30;
  const pending = stages.findIndex((s) => s.state !== "done");
  const focus = pending === -1 ? stages.length - 1 : pending;
  const target = rowY(focus);
  $("sec-fan").innerHTML = stages.flatMap((s, i) => Array.from({ length: 5 }, (_, j) => {
    const y0 = rowY(i) - 4 + j * 2;
    const y1 = target - 3 + j * 1.5 + (i - focus) * 0.4;
    const tone = s.tone ? ` data-tone="${s.tone}"` : "";
    return `<path d="M0 ${y0.toFixed(1)} C 45 ${y0.toFixed(1)} 55 ${y1.toFixed(1)} 100 ${y1.toFixed(1)}" data-state="${s.state}"${tone}/>`;
  })).join("");
}

function renderSelection() {
  for (const button of $("sec-regions").children) button.setAttribute("aria-pressed", String(button.dataset.region === state.activeRegionId));
  for (const button of $("sec-vectors").children) button.setAttribute("aria-pressed", String(button.dataset.vector === state.activeVectorId));
  for (const cell of statusbar.querySelectorAll("[data-node]")) {
    cell.setAttribute("aria-pressed", String(cell.dataset.node === state.inspectedNodeId));
    const status = statusOf(cell.dataset.node);
    const word = cell.querySelector("[data-status]");
    word.textContent = status.text;
    word.dataset.tone = status.tone;
  }
}

function renderChrome() {
  stage.dataset.phase = state.phase;
  const spin = $("sec-spin");
  spin.setAttribute("aria-pressed", String(state.spin));
  spin.innerHTML = icon(state.spin ? "pause" : "play");
  const nowTone = state.phase === "waiting" ? "danger" : "success";
  $("sec-now-label").dataset.tone = nowTone;
  const tag = $("sec-tag");
  tag.dataset.tone = state.phase === "isolated" ? "success" : "danger";
  $("sec-tag-line").dataset.tone = tag.dataset.tone;
  const shield = $("sec-shield");
  shield.dataset.lock = state.phase === "waiting" ? "open" : "shut";
  shield.toggleAttribute("data-scan", state.phase === "isolating");
  if (state.phase === "waiting") delete shield.dataset.tone;
  else shield.dataset.tone = "success";
}

function render() {
  renderThreat();
  renderMetrics();
  renderSequence();
  renderSelection();
  renderChrome();
  renderCallout();
  globe.update(scene());
  syncOverlays();
}

let dialKey = "";
let shieldKey = "";

function fitGlobe() {
  const w = globeStage.clientWidth;
  const h = globeStage.clientHeight;
  if (!w || !h) return;
  const narrow = w < 480;
  globeStage.toggleAttribute("data-narrow", narrow);
  const side = narrow ? 18 : 82;
  const dialR = Math.max(60, Math.min(w / 2 - side, h / 2 - 40));
  const radiusScale = Math.max(0.3, Math.min(1, (dialR * DIAL_SPAN) / (Math.min(w, h) / 2)));
  globe.update({ radiusScale });
}

const polar = (cx, cy, r, ccwDeg) => {
  const a = (ccwDeg * Math.PI) / 180;
  return [cx - Math.sin(a) * r, cy - Math.cos(a) * r];
};

const maxTicks = Math.max(...TICKS.map((t) => t.threats));

function drawDial(cx, cy, R) {
  const dial = $("sec-dial");
  dial.setAttribute("viewBox", `0 0 ${globeStage.clientWidth} ${globeStage.clientHeight}`);
  const inner = R * 0.8;
  $("sec-dial-rings").innerHTML = [
    [R * 0.755, "faint"],
    [inner - 6, "now"],
    [R + 6, "faint"],
  ].map(([r, weight]) => `<circle class="sec-dial-ring" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" data-weight="${weight}"/>`).join("");
  const step = 360 / TICKS_PER_DAY;
  $("sec-dial-ticks").innerHTML = TICKS.map((t) => {
    const len = (R - inner) * (0.18 + 0.82 * (t.threats / maxTicks));
    const [x1, y1] = polar(cx, cy, inner, t.index * step);
    const [x2, y2] = polar(cx, cy, inner + len, t.index * step);
    const alpha = 0.28 + 0.62 * (t.threats / maxTicks);
    const marks = `${t.index < 4 ? " data-recent" : ""}${t === BUSIEST ? " data-peak" : ""}`;
    return `<line class="sec-dial-tick" data-index="${t.index}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke-opacity="${alpha.toFixed(2)}"${marks}/>`;
  }).join("");
  const now = $("sec-dial-now");
  now.setAttribute("x1", cx.toFixed(1));
  now.setAttribute("x2", cx.toFixed(1));
  now.setAttribute("y1", (cy - R * 0.74).toFixed(1));
  now.setAttribute("y2", (cy - R - 14).toFixed(1));
  const hit = $("sec-dial-hit");
  hit.setAttribute("cx", cx.toFixed(1));
  hit.setAttribute("cy", cy.toFixed(1));
  hit.setAttribute("r", ((inner + R) / 2).toFixed(1));
  hit.setAttribute("stroke-width", (R - inner + 12).toFixed(1));

  for (const label of $("sec-dial-layer").querySelectorAll(".sec-dial-label")) {
    const at = Number(label.dataset.at);
    const w = label.offsetWidth, h = label.offsetHeight;
    let x, y;
    if (at === 0) [x, y] = [cx - w / 2, cy - R - 18 - h];
    else if (at === 24) [x, y] = [cx - R - 14 - w, cy - h / 2];
    else if (at === 48) [x, y] = [cx - w / 2, cy + R + 10];
    else [x, y] = [cx + R + 14, cy - h / 2];
    label.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  }
  dialAt = { cx, cy, R };
  placeReadout();
}

let dialAt = null;
function placeReadout() {
  if (!dialAt) return;
  const { cx, cy, R } = dialAt;
  const readout = $("sec-readout");
  const rw = readout.offsetWidth, rh = readout.offsetHeight;
  if (!globeStage.hasAttribute("data-narrow")) {
    const rx = Math.max(4, Math.min(cx - R * 0.62 - rw, cx - R - 24));
    readout.style.translate = `${rx.toFixed(1)}px ${(cy + R * 0.8).toFixed(1)}px`;
    return;
  }
  const rx = 4;
  const clear = R + 10;
  const reach = cx - (rx + rw);
  const below = reach < clear ? cy + Math.sqrt(clear * clear - reach * reach) : cy;
  const ry = Math.min(globeStage.clientHeight - rh - 4, Math.max(below, cy + R * 0.8));
  readout.style.translate = `${rx}px ${ry.toFixed(1)}px`;
}

const spanOf = (tick) => `${tick.start} to ${tick.index === 0 ? "now" : TICKS[tick.index - 1].start}`;

let hoverTick = null;
let pickedTick = null;

function showTick() {
  const probe = hoverTick ?? pickedTick;
  const tick = probe ?? BUSIEST;
  const ticks = $("sec-dial-ticks");
  ticks.querySelector("[data-hover]")?.removeAttribute("data-hover");
  if (probe) ticks.querySelector(`[data-index="${tick.index}"]`)?.setAttribute("data-hover", "");
  $("sec-readout-label").textContent = probe ? spanOf(tick) : `Busiest at ${tick.start}`;
  $("sec-readout-value").textContent = `${tick.threats} threats`;
  const slider = pickedTick ?? BUSIEST;
  dialHit.setAttribute("aria-valuenow", String(slider.index));
  dialHit.setAttribute("aria-valuetext", `${spanOf(slider)}, ${slider.threats} threats`);
  placeReadout();
}

function setHoverTick(tick) {
  if (hoverTick === tick) return;
  hoverTick = tick;
  showTick();
}

function pickTick(tick) {
  hoverTick = null;
  pickedTick = tick;
  showTick();
}

function tickAt(event) {
  const box = globeStage.getBoundingClientRect();
  const { cx, cy } = globe.geometry();
  const clockwise = Math.atan2(event.clientX - box.left - cx, -(event.clientY - box.top - cy));
  const ccw = (((-clockwise * 180) / Math.PI) % 360 + 360) % 360;
  return TICKS[Math.round(ccw / (360 / TICKS_PER_DAY)) % TICKS_PER_DAY];
}

const DIAL_KEYS = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 4, PageDown: -4 };
const dialHit = $("sec-dial-hit");
dialHit.addEventListener("pointermove", (event) => setHoverTick(tickAt(event)));
dialHit.addEventListener("pointerleave", () => setHoverTick(null));
dialHit.addEventListener("pointerdown", (event) => pickTick(tickAt(event)));
dialHit.addEventListener("blur", () => pickTick(null));
dialHit.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const from = (pickedTick ?? BUSIEST).index;
  const last = TICKS_PER_DAY - 1;
  const to = event.key === "Home" ? 0 : event.key === "End" ? last : event.key in DIAL_KEYS ? clamp(from + DIAL_KEYS[event.key], 0, last) : null;
  if (to === null) return;
  event.preventDefault();
  pickTick(TICKS[to]);
});
$("sec-dial-desc").textContent = `Threats per 15 minutes over the last 24 hours, newest at the top. Busiest at ${BUSIEST.start} with ${BUSIEST.threats} threats.`;

function placeShield(cx, cy, r) {
  const shield = $("sec-shield");
  const width = Math.max(44, Math.min(104, r * 0.4));
  const height = width * 1.16;
  shield.style.width = `${width.toFixed(1)}px`;
  shield.style.height = `${height.toFixed(1)}px`;
  shield.style.translate = `${(cx + r * 0.9 - width / 2).toFixed(1)}px ${(cy + r * 0.06 - height / 2).toFixed(1)}px`;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const sizes = { tag: null, card: null };
const sizeOf = (key, el) => (sizes[key] ??= { w: el.offsetWidth, h: el.offsetHeight });
const onCanvas = (at, w, h) => !!(at && at.visible && at.x >= 0 && at.x <= w && at.y >= 0 && at.y <= h);

function placeTag(r, w, h) {
  const tag = $("sec-tag");
  const line = $("sec-tag-line");
  const at = globe.project(THREAT_ID);
  const show = onCanvas(at, w, h);
  tag.toggleAttribute("data-off", !show);
  line.toggleAttribute("data-off", !show);
  if (!show) return;
  const { w: tw, h: th } = sizeOf("tag", tag);
  const x = clamp(at.x - r * 0.42 - tw, 4, w - tw - 4);
  const y = clamp(at.y + r * 0.24, 4, h - th - 4);
  tag.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  const ex = x + tw, ey = y + th / 2;
  line.setAttribute("d", `M${at.x.toFixed(1)} ${at.y.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)}`);
}

function placeCallout(r, w, h) {
  const card = $("sec-callout");
  const line = $("sec-card-line");
  const mark = $("sec-card-mark");
  const id = state.inspectedNodeId;
  const at = id && id !== THREAT_ID ? globe.project(id) : null;
  const show = onCanvas(at, w, h);
  for (const el of [card, line, mark]) el.toggleAttribute("data-off", !show);
  if (!show) return;
  const { w: cw, h: ch } = sizeOf("card", card);
  const gap = Math.max(28, r * 0.3);
  const p = (n) => n.toFixed(1);
  if (at.x - gap - cw >= 8) {
    const x = at.x - gap - cw;
    const y = clamp(at.y - ch - r * 0.12, 8, h - ch - 8);
    card.style.translate = `${p(x)}px ${p(y)}px`;
    const ey = y + ch / 2;
    line.setAttribute("d", `M${p(x + cw)} ${p(ey)} L${p(x + cw + 14)} ${p(ey)} L${p(at.x)} ${p(at.y)}`);
  } else {
    const x = clamp(at.x - cw * 0.7, 8, w - cw - 8);
    const above = at.y - gap - ch >= 8;
    const y = above ? at.y - gap - ch : clamp(at.y + gap, 8, h - ch - 8);
    card.style.translate = `${p(x)}px ${p(y)}px`;
    const ex = clamp(at.x, x + 16, x + cw - 16);
    const ey = above ? y + ch : y;
    const elbow = above ? ey + 12 : ey - 12;
    line.setAttribute("d", `M${p(ex)} ${p(ey)} L${p(ex)} ${p(elbow)} L${p(at.x)} ${p(at.y)}`);
  }
  mark.setAttribute("x", (at.x - 2.5).toFixed(1));
  mark.setAttribute("y", (at.y - 2.5).toFixed(1));
}

function syncOverlays() {
  const { cx, cy, radius, width, height } = globe.geometry();
  if (!width || !height) return;
  const base = radius / globe.view.zoom;
  const R = base / DIAL_SPAN;
  const key = `${width}|${height}|${cx.toFixed(1)}|${cy.toFixed(1)}|${R.toFixed(1)}`;
  if (key !== dialKey) {
    dialKey = key;
    $("sec-callouts").querySelector("svg").setAttribute("viewBox", `0 0 ${width} ${height}`);
    drawDial(cx, cy, R);
  }
  const dialOff = globe.view.zoom > 1.12;
  dialHit.toggleAttribute("data-off", dialOff);
  dialHit.tabIndex = dialOff ? -1 : 0;
  const shieldAt = `${key}|${radius.toFixed(1)}`;
  if (shieldAt !== shieldKey) {
    shieldKey = shieldAt;
    placeShield(cx, cy, radius);
  }
  placeTag(radius, width, height);
  placeCallout(radius, width, height);
}

function renderCallout() {
  const id = state.inspectedNodeId;
  if (!id || id === THREAT_ID) return;
  const info = describeNode(id);
  $("sec-callout-title").innerHTML = `<span>${esc(info.title)}</span><span class="sec-callout-time">${esc(info.time)}</span>`;
  $("sec-callout-body").innerHTML = `<span>${esc(info.what)}</span><span data-tone="${info.status.tone}">${esc(info.status.text)}</span>`;
  sizes.card = null;
}

canvas.addEventListener("sd:globe-view", syncOverlays);
const remeasure = () => {
  sizes.tag = sizes.card = null;
  dialKey = "";
  syncOverlays();
};
new ResizeObserver(() => {
  fitGlobe();
  remeasure();
}).observe(globeStage);
document.fonts.ready.then(remeasure);

function stepIsolation(t) {
  const closed = Math.min(LINKS, Math.floor(t * (LINKS + 1)));
  const containMs = t >= 0.55 ? 47 : null;
  const secureMs = t >= 0.92 ? 21 : null;
  const linksMoved = closed !== state.closedLinks;
  const stagesMoved = containMs !== state.containMs || secureMs !== state.secureMs;
  Object.assign(state, { closedLinks: closed, exposedNodes: LINKS + 1 - closed, containMs, secureMs });
  if (linksMoved) {
    renderLinks();
    globe.update({ arcs: arcsOf(focusNodes()) });
  }
  if (stagesMoved) renderSequence();
}

function startIsolation() {
  if (state.phase !== "waiting") return;
  stopIntro();
  Object.assign(state, {
    phase: "isolating",
    closedLinks: 0,
    exposedNodes: LINKS + 1,
    containMs: null,
    secureMs: null,
    inspectedNodeId: null,
    activeRegionId: null,
    activeVectorId: null,
  });
  render();
  announce(`Isolating ${threat.code}. Closing its ${LINKS} links.`);
  globe.flyTo(THREAT_VIEW, { duration: 400 });
  if (!reduced.matches) {
    const start = performance.now();
    const frame = (now) => {
      const t = clamp((now - start) / SWEEP_MS, 0, 1);
      stepIsolation(t);
      isolationFrame = t < 1 && state.phase === "isolating" ? requestAnimationFrame(frame) : 0;
    };
    isolationFrame = requestAnimationFrame(frame);
  }
  globe.sweep({ lat: threat.lat, lon: threat.lon, tone: "success", duration: SWEEP_MS, onComplete: finishIsolation });
}

function finishIsolation() {
  if (state.phase !== "isolating") return;
  cancelAnimationFrame(isolationFrame);
  isolationFrame = 0;
  Object.assign(state, { phase: "isolated", closedLinks: LINKS, exposedNodes: 0, containMs: 47, secureMs: 21 });
  render();
  announce(`${threat.code} isolated. All ${LINKS} links are closed and every threat is stopped.`);
}

function undoIsolation() {
  if (state.phase !== "isolated") return;
  stopIntro();
  Object.assign(state, { phase: "waiting", closedLinks: 0, exposedNodes: LINKS + 1, containMs: null, secureMs: null });
  render();
  announce(`${threat.code} restored. It waits for you again.`);
}

function inspectNode(nodeId, view) {
  state.inspectedNodeId = nodeId;
  render();
  const node = nodeById.get(nodeId);
  if (node) globe.flyTo(view ?? { lat: node.lat, lon: node.lon }, { duration: 600 });
  if (node) {
    const info = describeNode(nodeId);
    announce(`${info.title}, ${info.time}: ${info.what}, ${info.status.text}.`);
  }
}

function clearFocus() {
  Object.assign(state, { inspectedNodeId: null, activeRegionId: null, activeVectorId: null });
  render();
}

function mayInspect() {
  if (state.phase === "isolating") {
    globe.update({ selected: state.inspectedNodeId });
    return false;
  }
  stopIntro();
  return true;
}

function focusRegion(regionId) {
  if (!mayInspect()) return;
  if (state.activeRegionId === regionId) return clearFocus();
  const region = regionById.get(regionId);
  Object.assign(state, { activeRegionId: regionId, activeVectorId: null });
  inspectNode(region.nodeId, region.view);
}

function focusVector(vectorId) {
  if (!mayInspect()) return;
  if (state.activeVectorId === vectorId) return clearFocus();
  Object.assign(state, { activeVectorId: vectorId, activeRegionId: null });
  inspectNode(vectorById.get(vectorId).nodeId);
}

function focusEvent(nodeId) {
  if (!mayInspect()) return;
  if (state.inspectedNodeId === nodeId && !state.activeRegionId && !state.activeVectorId) return clearFocus();
  Object.assign(state, { activeRegionId: null, activeVectorId: null });
  inspectNode(nodeId);
}

function later(ms, run) {
  const timer = setTimeout(() => {
    introTimers.delete(timer);
    run();
  }, ms);
  introTimers.add(timer);
}

function setWingsInert(inert) {
  for (const wing of [$("sec-left"), $("sec-right")]) wing.inert = inert;
}

function playIntro(opener) {
  if (reduced.matches || state.phase === "isolating") return;
  stopIntro();
  introOpener = opener ?? null;
  state.intro = "playing";
  Object.assign(state, { inspectedNodeId: null, activeRegionId: null, activeVectorId: null });
  render();
  stage.dataset.intro = "dark";
  setWingsInert(true);
  const hud = $("sec-intro");
  const count = $("sec-intro-count");
  const stopped = state.phase === "isolated" ? TOTAL_THREATS : STOPPED_BEFORE;
  count.textContent = "0";
  hud.hidden = false;
  globe.update({ view: { ...HOME_VIEW, lon: HOME_VIEW.lon + 40 } });
  later(350, () => { stage.dataset.intro = "globe"; });
  later(600, () => {
    const start = performance.now();
    const frame = (now) => {
      const t = clamp((now - start) / 2800, 0, 1);
      count.textContent = fmt(Math.round(stopped * (1 - (1 - t) ** 3)));
      introFrame = t < 1 ? requestAnimationFrame(frame) : 0;
    };
    introFrame = requestAnimationFrame(frame);
  });
  later(3500, () => {
    stage.dataset.intro = "lock";
    globe.flyTo(THREAT_VIEW, { duration: 900 });
  });
  later(4500, () => { stage.dataset.intro = "wings"; });
  later(5500, () => stopIntro());
  announce(`${fmt(stopped)} threats stopped in 24 hours.`);
}

function stopIntro({ settle = false } = {}) {
  if (state.intro !== "playing") return;
  if (settle) globe.flyTo(HOME_VIEW, { duration: 400 });
  for (const timer of introTimers) clearTimeout(timer);
  introTimers.clear();
  cancelAnimationFrame(introFrame);
  introFrame = 0;
  state.intro = "idle";
  delete stage.dataset.intro;
  setWingsInert(false);
  const hud = $("sec-intro");
  const hadFocus = hud.contains(document.activeElement);
  hud.hidden = true;
  if (hadFocus) (introOpener?.isConnected ? introOpener : $("main")).focus();
  introOpener = null;
  render();
}

$("sec-act").addEventListener("click", () => {
  if (state.phase === "waiting") startIsolation();
  else if (state.phase === "isolated") undoIsolation();
});
$("sec-regions").addEventListener("click", (e) => {
  const button = e.target.closest("[data-region]");
  if (button) focusRegion(button.dataset.region);
});
$("sec-vectors").addEventListener("click", (e) => {
  const button = e.target.closest("[data-vector]");
  if (button) focusVector(button.dataset.vector);
});
statusbar.addEventListener("click", (e) => {
  const cell = e.target.closest("[data-node]");
  if (cell) focusEvent(cell.dataset.node);
});
$("sec-callout-close").addEventListener("click", clearFocus);
$("sec-spin").addEventListener("click", () => {
  state.spin = !state.spin;
  render();
});
$("sec-reset").addEventListener("click", () => {
  if (state.inspectedNodeId) clearFocus();
  globe.flyTo(HOME_VIEW, { duration: 500 });
});
const shell = $("shell");
for (const button of document.querySelectorAll("[data-intro-play]")) {
  button.addEventListener("click", () => {
    const fromDrawer = "drawer" in shell.dataset && shell.querySelector(".sd-rail").contains(button);
    if (fromDrawer) setDrawer(shell, false);
    playIntro(fromDrawer ? shell.querySelector('[data-sd-shell="drawer"]') : button);
    if (state.intro === "playing") $("sec-intro-skip").focus();
  });
}
$("sec-intro-skip").addEventListener("click", () => stopIntro({ settle: true }));
canvas.addEventListener("sd:globe-select", (e) => {
  const { id } = e.detail;
  if (!id) {
    if (state.inspectedNodeId) clearFocus();
    return;
  }
  if (id === state.inspectedNodeId || !mayInspect()) return;
  Object.assign(state, { activeRegionId: null, activeVectorId: null });
  inspectNode(id);
});
reduced.addEventListener("change", () => {
  if (!reduced.matches) return;
  stopIntro({ settle: true });
  finishIsolation();
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (state.intro === "playing" && (!e.defaultPrevented || e.target === canvas)) {
    e.preventDefault();
    stopIntro({ settle: true });
    return;
  }
  if (e.defaultPrevented) return;
  if (state.inspectedNodeId && (document.activeElement === document.body || document.activeElement?.closest("#main, #sec-statusbar"))) clearFocus();
});

fitGlobe();
render();
showTick();
if (new URLSearchParams(location.search).get("intro") === "1") playIntro();
