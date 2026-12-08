/**
 * Knowledge map example app: short stories about blood, DNA and RNA spread
 * over a world you drag and zoom. Pictures and cards sit at three depths;
 * pointing at one lights the stories it links to, picking one opens it.
 */
import { mountBar, savedScrollbars } from "./viewport.js";
import { init } from "../src/js/index.js";
import { icon } from "../src/js/icons.js";
import { CLUSTERS, ITEMS, LICENSES, LINKS } from "./knowledge-data.js";

mountBar();
init({ scrollbars: savedScrollbars() });

for (const el of document.querySelectorAll("[data-icon]")) {
  if (!el.querySelector(":scope > svg")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
}

const esc = (value) => String(value).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = (id) => document.getElementById(id);
const imgUrl = (name) => new URL(`./knowledge-img/${name}.webp`, import.meta.url).href;

const viewport = $("kg-viewport");
const world = $("kg-world");
const svg = $("kg-links");
const story = $("kg-story");

const SIZE_AT = [1, 0.9, 0.8];
const PARALLAX = [1, 0.72, 0.48];
const MIN_ZOOM = 0.08;
const MAX_ZOOM = 1.6;
const DRAG_PX = 4;
const LINE_PX = 16;
const WORDS_PER_SECOND = 3.5;
const NARROW = matchMedia("(max-width: 47.99rem)");

const byId = new Map(ITEMS.map((n) => [n.id, n]));
const clusterOf = new Map(CLUSTERS.map((c) => [c.id, c]));
const links = LINKS.map(([from, to], index) => ({ index, from, to }));
const linksOf = (id) => links.filter((l) => l.from === id || l.to === id);
const neighbours = (id) => linksOf(id).map((l) => byId.get(l.from === id ? l.to : l.from));

const FRAME_OPENING = "opening";
const FRAME_ALL = "all";
const FRAME_MOVED = "moved";

const pivotOf = new Map(CLUSTERS.map((c) => [c.id, { x: c.x, y: c.y + 40 }]));
const home = pivotOf.get(CLUSTERS[0].id);
const state = {
  selected: null,
  hover: null,
  query: "",
  cam: { x: home.x, y: home.y, k: 1 },
  frame: FRAME_OPENING,
};

const words = (item) => [item.title, ...item.story, item.aside ?? "", item.debated ?? ""].join(" ").split(/\s+/).length;
const readTime = (item) => `${Math.max(10, Math.round(words(item) / WORDS_PER_SECOND / 5) * 5)} sec read`;

function face(item) {
  const label = `<span class="kg-topic">${esc(item.topic)}</span><span class="kg-caption">${esc(item.title)}</span>`;
  const picture = item.img ? `<img src="${imgUrl(item.img)}" alt="" width="${item.w}" loading="lazy" decoding="async" draggable="false">` : "";
  if (item.kind === "object") return `<span class="kg-face">${picture}<span class="kg-label">${label}</span></span>`;
  if (item.kind === "photo") return `<span class="kg-face"${item.tilt ? ` style="--tilt:${item.tilt}deg"` : ""}>${picture}<span class="kg-label">${label}</span></span>`;
  if (item.kind === "number") return `<span class="kg-face"><span class="kg-topic">${esc(item.topic)}</span><span class="kg-figure">${esc(item.figure)}</span><span class="kg-caption">${esc(item.title)}</span></span>`;
  if (item.kind === "question") return `<span class="kg-face">${label}</span>`;
  return `<span class="kg-face">${picture}<span class="kg-label">${label}<span class="kg-lede" aria-hidden="true">${esc(item.story[0])}</span></span></span>`;
}

function itemMarkup(item) {
  return `<button class="kg-item kg-${item.kind}" type="button" data-id="${item.id}" style="width:${item.w}px">${face(item)}</button>`;
}

function clusterMarkup(c) {
  return `<div class="kg-cluster" data-cluster="${c.id}"><h2>${esc(c.title)}</h2></div>`;
}

const placed = [];

function renderWorld() {
  const ordered = [...ITEMS].sort((a, b) => b.z - a.z);
  world.innerHTML = CLUSTERS.map(clusterMarkup).join("") + ordered.map(itemMarkup).join("");
  for (const c of CLUSTERS) placed.push({ el: world.querySelector(`[data-cluster="${c.id}"]`), x: c.x, y: c.y, z: 2, pivot: pivotOf.get(c.id) });
  for (const n of ordered) placed.push({ el: world.querySelector(`[data-id="${n.id}"]`), x: n.x, y: n.y, z: n.z, id: n.id, pivot: pivotOf.get(n.cluster) });
}

const itemEl = (id) => world.querySelector(`.kg-item[data-id="${id}"]`);

function project(p) {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const { x, y, k } = state.cam;
  const f = PARALLAX[p.z];
  const { pivot } = p;
  return {
    sx: w / 2 + (p.x - pivot.x) * k + (pivot.x - x) * k * f,
    sy: h / 2 + (p.y - pivot.y) * k + (pivot.y - y) * k * f,
    s: k * SIZE_AT[p.z],
  };
}

function curve(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const cx = (ax + bx) / 2 - dy * 0.1;
  const cy = (ay + by) / 2 + dx * 0.1;
  return `M${ax.toFixed(1)} ${ay.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
}

function drawLinks(points) {
  svg.innerHTML = links.map((l) => {
    const a = points.get(l.from);
    const b = points.get(l.to);
    return `<path data-link="${l.index}" d="${curve(a.sx, a.sy, b.sx, b.sy)}"/>`;
  }).join("");
}

function applyCam() {
  const { k } = state.cam;
  $("kg-zoom-level").value = `${Math.round(k * 100)}%`;
  const points = new Map();
  for (const p of placed) {
    const { sx, sy, s } = project(p);
    p.el.style.transform = `translate(${sx}px, ${sy}px) scale(${s}) translate(-50%, -50%)`;
    if (p.id) points.set(p.id, { sx, sy });
  }
  drawLinks(points);
  applyFocus();
}

const clamp = (k) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

const FIT_MARGIN = 220;

function fitAxis(points) {
  const spread = (cam) => {
    const at = points.map(({ v, from, z }) => v - from + (from - cam) * PARALLAX[z]);
    return [Math.min(...at), Math.max(...at)];
  };
  let lo = -1e5;
  let hi = 1e5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const [min, max] = spread(mid);
    if (min + max > 0) lo = mid;
    if (min + max <= 0) hi = mid;
  }
  const cam = (lo + hi) / 2;
  const [min, max] = spread(cam);
  return { cam, span: max - min + FIT_MARGIN * 2 };
}

function fit() {
  const fx = fitAxis(placed.map((p) => ({ v: p.x, from: p.pivot.x, z: p.z })));
  const fy = fitAxis(placed.map((p) => ({ v: p.y, from: p.pivot.y, z: p.z })));
  state.frame = FRAME_ALL;
  state.cam = { x: fx.cam, y: fy.cam, k: clamp(Math.min(viewport.clientWidth / fx.span, (viewport.clientHeight - 96) / fy.span)) };
  applyCam();
}

function centerOn(id, zoom = Math.max(state.cam.k, 0.75)) {
  const n = byId.get(id);
  const k = clamp(zoom);
  const f = PARALLAX[n.z];
  const pivot = pivotOf.get(n.cluster);
  state.frame = FRAME_MOVED;
  state.cam = { k, x: pivot.x + (n.x - pivot.x) / f, y: pivot.y + (n.y - pivot.y) / f };
  applyCam();
}

function openingZoom() {
  if (NARROW.matches) return 0.55;
  return clamp(Math.min(viewport.clientWidth / 1600, viewport.clientHeight / 1000));
}

function opening() {
  state.frame = FRAME_OPENING;
  state.cam = { x: home.x, y: home.y, k: openingZoom() };
  applyCam();
}

function goToCluster(id) {
  const pivot = pivotOf.get(id);
  state.frame = FRAME_MOVED;
  state.cam = { k: openingZoom(), x: pivot.x, y: pivot.y };
  applyCam();
}

function reframe() {
  if (state.frame === FRAME_ALL) return fit();
  if (state.frame === FRAME_OPENING) return opening();
  applyCam();
}

function zoomAt(px, py, factor) {
  const { x, y, k } = state.cam;
  const next = clamp(k * factor);
  const dx = px - viewport.clientWidth / 2;
  const dy = py - viewport.clientHeight / 2;
  state.cam = { k: next, x: x + dx / k - dx / next, y: y + dy / k - dy / next };
  state.frame = FRAME_MOVED;
  applyCam();
}

function zoomCenter(factor) {
  zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, factor);
}

function applyFocus() {
  const id = state.hover ?? state.selected;
  for (const el of viewport.querySelectorAll("[data-near]")) delete el.dataset.near;
  if (!id) {
    delete viewport.dataset.focus;
    return;
  }
  viewport.dataset.focus = id;
  itemEl(id).dataset.near = "";
  for (const l of linksOf(id)) {
    itemEl(l.from === id ? l.to : l.from).dataset.near = "";
    svg.querySelector(`path[data-link="${l.index}"]`).dataset.near = "";
  }
}

function searchText(item) {
  return [item.title, item.topic, item.figure, clusterOf.get(item.cluster).title, ...item.story].filter(Boolean).join(" ").toLowerCase();
}
const haystack = new Map(ITEMS.map((n) => [n.id, searchText(n)]));

function rank(query) {
  const hits = ITEMS.filter((n) => haystack.get(n.id).includes(query));
  const score = (n) => {
    const title = n.title.toLowerCase();
    if (title.startsWith(query)) return 0;
    if (title.includes(query)) return 1;
    if (n.topic.toLowerCase().includes(query)) return 2;
    return 3;
  };
  return hits.sort((a, b) => score(a) - score(b));
}

function thumb(item) {
  if (item.img) return `<span class="kg-thumb" data-kind="${item.kind === "object" ? "object" : "photo"}"><img src="${imgUrl(item.img)}" alt="" loading="lazy"></span>`;
  if (item.kind === "number") return `<span class="kg-thumb"><b>${esc(item.figure.split(" ")[0])}</b></span>`;
  return `<span class="kg-thumb">${icon(item.kind === "question" ? "help" : "book")}</span>`;
}

function renderResults() {
  const list = $("kg-results");
  const query = state.query;
  for (const n of ITEMS) itemEl(n.id).toggleAttribute("data-dim", Boolean(query) && !haystack.get(n.id).includes(query));
  if (!query) {
    list.hidden = true;
    $("kg-live").textContent = "";
    return;
  }
  const hits = rank(query);
  list.hidden = false;
  list.innerHTML = hits.length
    ? hits.slice(0, 6).map((n) => `<li><button class="sd-item" type="button" data-go="${n.id}">${thumb(n)}<span class="sd-item-body"><span class="sd-item-title">${esc(n.title)}</span><span class="sd-item-sub">${esc(clusterOf.get(n.cluster).title)} · ${esc(n.topic)}</span></span></button></li>`).join("")
    : `<li class="sd-item-sub kg-empty">No story mentions that</li>`;
  $("kg-live").textContent = `${hits.length} ${hits.length === 1 ? "story matches" : "stories match"}`;
}

function renderRail() {
  $("kg-rail").innerHTML = CLUSTERS.map((c) => {
    const count = ITEMS.filter((n) => n.cluster === c.id).length;
    return `<button class="sd-btn sd-btn-ghost" type="button" data-cluster-go="${c.id}"><span>${esc(c.title)}</span><span>${count}</span></button>`;
  }).join("");
  $("kg-count").textContent = `${ITEMS.length} stories`;
}

function credit(item) {
  if (item.credit) {
    const { by, href, license } = item.credit;
    const terms = LICENSES[license] ? `<a href="${LICENSES[license]}" target="_blank" rel="noopener">${esc(license)}</a>` : esc(license);
    return `<p class="kg-credit">Image: <a href="${href}" target="_blank" rel="noopener">${esc(by)}</a>, ${terms}, via Wikimedia Commons</p>`;
  }
  if (item.kind === "object") return `<p class="kg-credit">3D render made for this page</p>`;
  return "";
}

function hero(item) {
  if (item.kind === "object") return `<figure class="kg-story-hero" data-kind="object"><img src="${imgUrl(item.img)}" alt=""></figure>`;
  if (item.img) return `<figure class="kg-story-hero" data-kind="photo"><img src="${imgUrl(item.img)}" alt=""></figure>`;
  return `<div class="kg-story-hero" data-kind="none"></div>`;
}

function nextInCluster(item) {
  const same = ITEMS.filter((n) => n.cluster === item.cluster);
  return same[(same.indexOf(item) + 1) % same.length];
}

function renderStory(item) {
  const c = clusterOf.get(item.cluster);
  story.dataset.kind = item.kind;
  const heading = item.kind === "number" ? `${item.figure} ${item.title}` : item.title;
  const linked = neighbours(item.id).map((n) =>
    `<li><button class="sd-item" type="button" data-go="${n.id}">${thumb(n)}<span class="sd-item-body"><span class="sd-item-title">${esc(n.kind === "number" ? `${n.figure} ${n.title}` : n.title)}</span><span class="sd-item-sub">${esc(clusterOf.get(n.cluster).title)} · ${esc(n.topic)}</span></span></button></li>`,
  ).join("");
  $("kg-story-content").innerHTML = `
    ${hero(item)}
    <div class="kg-story-body">
      <p class="kg-story-meta"><span>${esc(c.title)}</span><span>${esc(item.topic)}</span><span>${readTime(item)}</span></p>
      <h2 id="kg-story-title" tabindex="-1">${esc(heading)}</h2>
      <div class="kg-story-text">${item.story.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
      ${item.debated ? `<div class="sd-callout" data-tone="warning"><span class="sd-callout-title">Still debated</span><span>${esc(item.debated)}</span></div>` : ""}
      ${item.aside ? `<section class="kg-story-part"><h3>The interesting part</h3><p>${esc(item.aside)}</p></section>` : ""}
      ${linked ? `<section class="kg-story-part"><h3>Linked stories</h3><ul class="kg-linked">${linked}</ul></section>` : ""}
      ${credit(item)}
    </div>`;
  const next = nextInCluster(item);
  $("kg-next").dataset.go = next.id;
  $("kg-next").innerHTML = `<span>Next in ${esc(c.title)}</span>${icon("arrow-right")}`;
  $("kg-story-scroll").scrollTop = 0;
}

function setUrlStory(id) {
  const url = new URL(location.href);
  if (id) url.searchParams.set("story", id);
  if (!id) url.searchParams.delete("story");
  history.replaceState(null, "", url);
}

function select(id) {
  const item = byId.get(id);
  if (!item) return;
  for (const el of world.querySelectorAll('.kg-item[aria-current="true"]')) el.removeAttribute("aria-current");
  state.selected = id;
  itemEl(id).setAttribute("aria-current", "true");
  renderStory(item);
  if (!story.open) story.showModal();
  $("kg-story-title").focus();
  centerOn(id);
  setUrlStory(id);
}

function clearSelection() {
  for (const el of world.querySelectorAll('.kg-item[aria-current="true"]')) el.removeAttribute("aria-current");
  state.selected = null;
  applyFocus();
  setUrlStory(null);
}

const pointers = new Map();
let pinch = null;
let dragged = false;

function panBy(dx, dy) {
  const { k } = state.cam;
  state.cam.x -= dx / k;
  state.cam.y -= dy / k;
  state.frame = FRAME_MOVED;
  applyCam();
}

viewport.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, start: { x: e.clientX, y: e.clientY } });
  if (pointers.size === 1) dragged = false;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
    for (const id of pointers.keys()) viewport.setPointerCapture(id);
  }
});

viewport.addEventListener("pointermove", (e) => {
  const last = pointers.get(e.pointerId);
  if (!last) return;
  const now = { x: e.clientX, y: e.clientY, start: last.start };
  pointers.set(e.pointerId, now);
  if (pointers.size === 2 && pinch) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch.d < 1) {
      pinch.d = d;
      return;
    }
    const rect = viewport.getBoundingClientRect();
    zoomAt((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, d / pinch.d);
    pinch.d = d;
    dragged = true;
    return;
  }
  if (!dragged && Math.hypot(now.x - last.start.x, now.y - last.start.y) < DRAG_PX) return;
  if (!dragged) {
    dragged = true;
    viewport.setPointerCapture(e.pointerId);
    viewport.dataset.panning = "";
  }
  panBy(now.x - last.x, now.y - last.y);
});

function release(e) {
  if (!pointers.delete(e.pointerId)) return;
  if (pointers.size < 2) pinch = null;
  if (pointers.size) return;
  delete viewport.dataset.panning;
}
viewport.addEventListener("pointerup", release);
viewport.addEventListener("pointercancel", release);

viewport.addEventListener("wheel", (e) => {
  e.preventDefault();
  const rect = viewport.getBoundingClientRect();
  const unit = [1, LINE_PX, rect.height][e.deltaMode] ?? 1;
  const speed = e.ctrlKey ? 0.01 : 0.0015;
  zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * unit * speed));
}, { passive: false });

world.addEventListener("click", (e) => {
  const item = e.target.closest(".kg-item");
  const panned = dragged && e.detail > 0;
  dragged = false;
  if (!item || panned) return;
  select(item.dataset.id);
});
world.addEventListener("pointerover", (e) => {
  const id = e.target.closest(".kg-item")?.dataset.id ?? null;
  if (id === state.hover || pointers.size) return;
  state.hover = id;
  applyFocus();
});
world.addEventListener("pointerleave", () => {
  state.hover = null;
  applyFocus();
});
world.addEventListener("focusin", (e) => {
  const item = e.target.closest(".kg-item");
  if (!item || story.open) return;
  state.hover = item.dataset.id;
  applyFocus();
  if (!item.matches(":focus-visible")) return;
  const r = item.getBoundingClientRect();
  const v = viewport.getBoundingClientRect();
  const inside = r.left >= v.left + 120 && r.right <= v.right - 120 && r.top >= v.top + 120 && r.bottom <= v.bottom - 80;
  if (!inside) centerOn(item.dataset.id);
});
world.addEventListener("focusout", (e) => {
  if (world.contains(e.relatedTarget)) return;
  state.hover = null;
  applyFocus();
});

function pick(id) {
  state.query = "";
  $("kg-search").value = "";
  renderResults();
  select(id);
}

document.addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]");
  if (go) {
    pick(go.dataset.go);
    return;
  }
  const cluster = e.target.closest("[data-cluster-go]");
  if (cluster) goToCluster(cluster.dataset.clusterGo);
});

$("kg-search").addEventListener("input", (e) => {
  state.query = e.target.value.trim().toLowerCase();
  renderResults();
});
$("kg-search").addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.query) {
    e.preventDefault();
    e.target.value = "";
    state.query = "";
    renderResults();
    return;
  }
  if (e.key !== "Enter" || !state.query) return;
  const best = rank(state.query)[0];
  if (best) pick(best.id);
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, textarea, [contenteditable]") || story.open) return;
  e.preventDefault();
  $("kg-search").focus();
});

$("kg-zoom-in").addEventListener("click", () => zoomCenter(1.25));
$("kg-zoom-out").addEventListener("click", () => zoomCenter(0.8));
$("kg-fit").addEventListener("click", fit);

$("kg-copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $("kg-live").textContent = "Link copied";
  } catch {
    $("kg-live").textContent = "Copying is blocked here";
  }
});

story.addEventListener("close", () => {
  const id = state.selected;
  state.hover = null;
  if (!id) return applyFocus();
  clearSelection();
  state.frame = FRAME_MOVED;
  itemEl(id)?.focus({ preventScroll: true });
});

new ResizeObserver(() => {
  if (placed.length) reframe();
}).observe(viewport);

function start() {
  opening();
  const asked = new URL(location.href).searchParams.get("story");
  if (byId.has(asked)) select(asked);
}

renderWorld();
renderRail();
document.fonts.ready.then(start);
