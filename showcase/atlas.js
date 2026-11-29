/**
 * Network atlas example app: a sample fibre network on an sd-globe. Pick two
 * cities, read the route's latency, cut links to watch traffic reroute. The
 * state is one object ({ from, to, cut }), and one render() derives the
 * globe, the panel lists and the live line from it.
 */
import { mountBar, savedScrollbars } from "./viewport.js";
import { init, mountGlobe } from "../src/js/index.js";
import { icon } from "../src/js/icons.js";
import { CITIES, LINKS, SCENARIOS } from "./atlas-data.js";

mountBar();
init({ scrollbars: savedScrollbars() });

const paint = (root) => {
  for (const el of root.querySelectorAll("[data-icon]")) {
    if (!el.querySelector(":scope > svg")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
  }
};
paint(document);

const html = (strings, ...values) =>
  strings.reduce((out, s, i) => out + s + (i < values.length ? String(values[i]).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`) : ""), "");

const $ = (id) => document.getElementById(id);
const EARTH_RADIUS = 6371;
const KM_PER_MS = 204;
const RAD = Math.PI / 180;

const cityById = new Map(CITIES.map((c) => [c.id, c]));
const linkById = new Map(LINKS.map((l) => [l.id, l]));
const state = { from: "london", to: "tokyo", cut: new Set() };


function toVec(lat, lon) {
  const la = lat * RAD, lo = lon * RAD, c = Math.cos(la);
  return [c * Math.cos(lo), Math.sin(la), c * Math.sin(lo)];
}

function angleBetween(a, b) {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  return Math.acos(dot);
}

const linkKmMemo = new Map(
  LINKS.map((link) => {
    const stops = [cityById.get(link.from), ...(link.via ?? []).map(([lat, lon]) => ({ lat, lon })), cityById.get(link.to)];
    let km = 0;
    for (let i = 0; i < stops.length - 1; i++) km += angleBetween(toVec(stops[i].lat, stops[i].lon), toVec(stops[i + 1].lat, stops[i + 1].lon)) * EARTH_RADIUS;
    return [link.id, km];
  }),
);
const linkKm = (link) => linkKmMemo.get(link.id);
const ms = (km) => km / KM_PER_MS;

function shortestPath(fromId, toId, cut) {
  const dist = new Map(CITIES.map((c) => [c.id, Infinity]));
  const prev = new Map();
  const queue = new Set(cityById.keys());
  dist.set(fromId, 0);
  while (queue.size) {
    let best = null;
    for (const id of queue) if (best === null || dist.get(id) < dist.get(best)) best = id;
    if (dist.get(best) === Infinity) break;
    if (best === toId) break;
    queue.delete(best);
    for (const link of LINKS) {
      if (cut.has(link.id)) continue;
      const other = link.from === best ? link.to : link.to === best ? link.from : null;
      if (!other || !queue.has(other)) continue;
      const next = dist.get(best) + linkKm(link);
      if (next < dist.get(other)) {
        dist.set(other, next);
        prev.set(other, { at: best, link });
      }
    }
  }
  if (fromId !== toId && !prev.has(toId)) return null;
  const path = [];
  for (let at = toId; at !== fromId; at = prev.get(at).at) path.unshift(prev.get(at).link);
  return path;
}


const canvas = $("atlas-canvas");
const globe = mountGlobe(canvas, {
  points: CITIES.map(({ id, lat, lon, label }) => ({ id, lat, lon, label })),
  arcs: [],
  label: "Network globe",
});

function midpointView(fromId, toId) {
  const a = toVec(cityById.get(fromId).lat, cityById.get(fromId).lon);
  const b = toVec(cityById.get(toId).lat, cityById.get(toId).lon);
  const omega = angleBetween(a, b);
  const mid = omega < 1e-6 ? a : [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) / 2);
  const norm = Math.hypot(...mid);
  const lat = Math.max(-50, Math.min(50, Math.asin(mid[1] / norm) / RAD));
  const lon = Math.atan2(mid[2], mid[0]) / RAD;
  const zoom = omega < 60 * RAD ? Math.max(1, Math.min(2, 0.45 / Math.sin(omega / 2))) : 1;
  return { lat, lon, zoom };
}


for (const select of [$("atlas-from"), $("atlas-to")]) {
  select.innerHTML = CITIES.map((c) => html`<option value="${c.id}">${c.label}</option>`).join("");
}

$("atlas-network").innerHTML = [
  ["Cities", CITIES.length],
  ["Links", LINKS.length],
  ["Subsea", LINKS.filter((l) => l.kind === "subsea").length],
  ["Terrestrial", LINKS.filter((l) => l.kind === "terrestrial").length],
]
  .map(([label, value]) => html`<div class="sd-stat-box sd-stat-box-sm"><span class="sd-stat-label">${label}</span><span class="sd-stat-value">${value}</span></div>`)
  .join("");

$("atlas-scenarios").innerHTML = SCENARIOS.map(
  (s) => html`<button class="sd-btn sd-btn-sm" type="button" data-scenario="${s.id}" aria-pressed="false">${s.title}</button>`,
).join("");

const sameSet = (a, b) => a.size === b.size && [...a].every((id) => b.has(id));

const esc = (value) => String(value).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function row(link, cumMs, action) {
  return `<article class="sd-row">
    <span class="sd-dot"></span>
    <div class="sd-row-body">
      <p class="sd-row-title">${esc(link.name)}</p>
      <p class="sd-meta"><span>${esc(link.kind)}</span><span class="font-mono">${cumMs.toFixed(1)} ms</span></p>
    </div>
    <div class="sd-row-end">${action}</div>
  </article>`;
}

function render() {
  const focusedList = document.activeElement?.closest("#atlas-hops, #atlas-cut");
  const from = cityById.get(state.from);
  const to = cityById.get(state.to);
  const path = shortestPath(state.from, state.to, state.cut);
  const onRoute = new Set(path?.map((l) => l.id) ?? []);

  globe.update({
    arcs: LINKS.map((link) => ({
      id: link.id,
      from: link.from,
      to: link.to,
      via: link.via,
      state: state.cut.has(link.id) ? "cut" : onRoute.has(link.id) ? "active" : "idle",
    })),
    selected: state.to,
  });
  globe.flyTo(midpointView(state.from, state.to));

  for (const [select, id] of [[$("atlas-from"), state.from], [$("atlas-to"), state.to]]) {
    if (select.value !== id) select.value = id;
  }

  if (path) {
    const km = path.reduce((sum, link) => sum + linkKm(link), 0);
    const oneWay = ms(km);
    $("atlas-latency-box").hidden = false;
    $("atlas-noroute").hidden = true;
    $("atlas-latency").innerHTML = html`${oneWay.toFixed(1)}<small>ms</small>`;
    $("atlas-latency-sub").textContent = `Round trip ${(oneWay * 2).toFixed(1)} ms · ${Math.round(km).toLocaleString("en-US")} km`;
    let cum = 0;
    $("atlas-hops").innerHTML = path
      .map((link) => {
        cum += linkKm(link);
        const action = html`<button class="sd-btn sd-btn-sm" type="button" data-cut="${link.id}" aria-label="Cut ${link.name}">Cut</button>`;
        return "<li>" + row(link, ms(cum), action) + "</li>";
      })
      .join("");
    $("atlas-live").textContent = `${from.label} to ${to.label}: ${oneWay.toFixed(1)} ms over ${path.length} links`;
  } else {
    $("atlas-latency-box").hidden = true;
    $("atlas-noroute").hidden = false;
    $("atlas-hops").innerHTML = "";
    $("atlas-live").textContent = `${from.label} to ${to.label}: no route.`;
  }

  const cutLinks = LINKS.filter((link) => state.cut.has(link.id));
  $("atlas-cut-section").hidden = cutLinks.length === 0;
  $("atlas-cut").innerHTML = cutLinks
    .map((link) => {
      const action = html`<button class="sd-btn sd-btn-sm" type="button" data-restore="${link.id}" aria-label="Restore ${link.name}">Restore</button>`;
      return row(link, ms(linkKm(link)), action);
    })
    .join("");
  if (focusedList) (focusedList.querySelector("button") ?? $("atlas-hops").querySelector("button") ?? $("atlas-from")).focus();
  for (const button of $("atlas-scenarios").children) {
    const scenario = SCENARIOS.find((s) => s.id === button.dataset.scenario);
    button.setAttribute("aria-pressed", String(sameSet(state.cut, new Set(scenario.cut))));
  }
}


$("atlas-from").addEventListener("change", (e) => {
  if (e.target.value === state.to) state.to = state.from;
  state.from = e.target.value;
  render();
});
$("atlas-to").addEventListener("change", (e) => {
  if (e.target.value === state.from) state.from = state.to;
  state.to = e.target.value;
  render();
});
$("atlas-swap").addEventListener("click", () => {
  [state.from, state.to] = [state.to, state.from];
  render();
});
$("atlas-hops").addEventListener("click", (e) => {
  const button = e.target.closest("[data-cut]");
  if (!button) return;
  state.cut.add(button.dataset.cut);
  render();
});
$("atlas-cut").addEventListener("click", (e) => {
  const button = e.target.closest("[data-restore]");
  if (!button) return;
  state.cut.delete(button.dataset.restore);
  render();
});
$("atlas-restore-all").addEventListener("click", () => {
  state.cut.clear();
  render();
});
$("atlas-scenarios").addEventListener("click", (e) => {
  const button = e.target.closest("[data-scenario]");
  if (!button) return;
  state.cut = button.getAttribute("aria-pressed") === "true" ? new Set() : new Set(SCENARIOS.find((s) => s.id === button.dataset.scenario).cut);
  render();
});
$("atlas-reset").addEventListener("click", () => globe.flyTo(midpointView(state.from, state.to)));
canvas.addEventListener("sd:globe-select", (e) => {
  const { id } = e.detail;
  if (!id || id === state.from) {
    globe.update({ selected: state.to });
    return;
  }
  state.to = id;
  render();
});

render();
