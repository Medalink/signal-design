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
const PARALLAX = [1, 0.55, 0.25];
const DEPTH_REACH = 600;
const TRAIL_MS = [0, 70, 140];
const SMOOTH_MS = 60;
const DRAG_MS = 0;
const WHEEL_MS = 80;
const FLY_MS = 190;
const GLIDE_MS = 325;
const FLICK_PX_S = 150;
const STOP_PX_S = 12;
const CATCH_PX_S = 60;
const CATCH_PX = 24;
const MAX_FLICK_PX_S = 6000;
const SAMPLE_MS = 90;
const HELD_MS = 60;
const MIN_ZOOM = 0.08;
const MAX_ZOOM = 1.6;
const MIN_DENSITY = 0.6;
const MAX_DENSITY = 1.8;
const DENSITY_KEY = "sd-knowledge-density";
const DRAG_PX = 4;
const LINE_PX = 16;
const WHEEL_SPEED = 0.0018;
const PINCH_WHEEL_SPEED = 0.01;
const WORDS_PER_SECOND = 3.5;
const NARROW = matchMedia("(max-width: 47.99rem)");
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");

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

function savedDensity() {
  try {
    const value = Number(localStorage.getItem(DENSITY_KEY));
    return value >= MIN_DENSITY && value <= MAX_DENSITY ? value : 1;
  } catch {
    return 1;
  }
}

const state = {
  selected: null,
  hover: null,
  query: "",
  cam: { x: home.x, y: home.y, k: 1 },
  density: savedDensity(),
  frame: FRAME_OPENING,
};

const motion = {
  tau: DRAG_MS,
  lead: { ...state.cam },
  shown: SIZE_AT.map(() => ({ ...state.cam })),
  density: state.density,
  glide: null,
  frame: 0,
  last: 0,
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

function drift(index) {
  const a = (index * 0.618034) % 1;
  const b = (index * 0.381966 + 0.27) % 1;
  const seconds = 6 + b * 4;
  return `--drift:${(9 + a * 7).toFixed(1)}px;--sway:${(0.4 + b * 0.6).toFixed(2)}deg;--drift-s:${seconds.toFixed(1)}s;--drift-at:${(-a * seconds).toFixed(1)}s`;
}

function itemMarkup(item, index) {
  return `<button class="kg-item kg-${item.kind}" type="button" data-id="${item.id}" style="width:${item.w}px;${drift(index)}">${face(item)}</button>`;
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
  svg.innerHTML = links.map((l) => `<path data-link="${l.index}"/>`).join("");
  for (const l of links) l.path = svg.querySelector(`path[data-link="${l.index}"]`);
}

const itemEl = (id) => world.querySelector(`.kg-item[data-id="${id}"]`);

function project(p) {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const { x, y, k } = motion.shown[p.z];
  const { pivot } = p;
  return {
    sx: w / 2 + (p.x - pivot.x + depthShift(pivot.x - x, p.z)) * k,
    sy: h / 2 + (p.y - pivot.y + depthShift(pivot.y - y, p.z)) * k,
    s: k * SIZE_AT[p.z] * (p.id ? motion.density : 1),
  };
}

function depthShift(distance, z) {
  return distance - (1 - PARALLAX[z]) * DEPTH_REACH * Math.tanh(distance / DEPTH_REACH);
}

function curve(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const cx = (ax + bx) / 2 - dy * 0.1;
  const cy = (ay + by) / 2 + dx * 0.1;
  return `M${ax.toFixed(1)} ${ay.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
}

function draw() {
  const points = new Map();
  for (const p of placed) {
    const { sx, sy, s } = project(p);
    p.el.style.transform = `translate(${sx}px, ${sy}px) scale(${s}) translate(-50%, -50%)`;
    if (p.id) points.set(p.id, { sx, sy });
  }
  for (const l of links) {
    const a = points.get(l.from);
    const b = points.get(l.to);
    l.path.setAttribute("d", curve(a.sx, a.sy, b.sx, b.sy));
  }
}

function approach(from, to, tau, dt) {
  const t = tau > 0 ? 1 - Math.exp(-dt / tau) : 1;
  from.x += (to.x - from.x) * t;
  from.y += (to.y - from.y) * t;
  from.k = Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * t);
}

const near = (a, b) => Math.abs(a.x - b.x) * b.k < 0.2 && Math.abs(a.y - b.y) * b.k < 0.2 && Math.abs(Math.log(a.k / b.k)) < 0.0005;

function settled() {
  return !motion.glide
    && near(motion.lead, state.cam)
    && motion.shown.every((cam) => near(cam, state.cam))
    && Math.abs(Math.log(motion.density / state.density)) < 0.0005;
}

function glideStep(dt) {
  const g = motion.glide;
  const { k } = state.cam;
  state.cam.x -= (g.vx * dt) / 1000 / k;
  state.cam.y -= (g.vy * dt) / 1000 / k;
  const decay = Math.exp(-dt / GLIDE_MS);
  g.vx *= decay;
  g.vy *= decay;
  if (Math.hypot(g.vx, g.vy) < STOP_PX_S) motion.glide = null;
}

function tick(now) {
  const dt = Math.min(64, Math.max(0, now - motion.last));
  motion.last = now;
  motion.frame = 0;
  if (motion.glide) glideStep(dt);
  approach(motion.lead, state.cam, motion.tau, dt);
  const smooth = motion.tau === DRAG_MS ? 0 : SMOOTH_MS;
  motion.shown.forEach((cam, z) => approach(cam, motion.lead, TRAIL_MS[z] + smooth, dt));
  motion.density = Math.exp(Math.log(motion.density) + Math.log(state.density / motion.density) * (1 - Math.exp(-dt / WHEEL_MS)));
  if (settled()) return jump();
  draw();
  motion.frame = requestAnimationFrame(tick);
}

function showZoom() {
  $("kg-zoom-level").value = `${Math.round(state.cam.k * 100)}%`;
}

function jump() {
  cancelAnimationFrame(motion.frame);
  motion.frame = 0;
  motion.glide = null;
  Object.assign(motion.lead, state.cam);
  for (const cam of motion.shown) Object.assign(cam, state.cam);
  motion.density = state.density;
  showZoom();
  draw();
}

function moveTo(cam, tau) {
  state.cam = cam;
  motion.tau = tau;
  showZoom();
  if (REDUCED.matches) return jump();
  if (motion.frame) return;
  motion.last = performance.now();
  motion.frame = requestAnimationFrame(tick);
}

function catchMotion() {
  const [front] = motion.shown;
  const gliding = motion.glide && Math.hypot(motion.glide.vx, motion.glide.vy) > CATCH_PX_S;
  const flying = motion.tau === FLY_MS && Math.hypot(front.x - state.cam.x, front.y - state.cam.y) * state.cam.k > CATCH_PX;
  motion.glide = null;
  if (!gliding && !flying) return false;
  state.frame = FRAME_MOVED;
  moveTo({ ...front }, DRAG_MS);
  return true;
}

const clamp = (k) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

const FIT_MARGIN = 220;

function root(falling) {
  let lo = -1e5;
  let hi = 1e5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (falling(mid) > 0) lo = mid;
    if (falling(mid) <= 0) hi = mid;
  }
  return (lo + hi) / 2;
}

function fitAxis(points, margin) {
  const spread = (cam) => {
    const at = points.map(({ v, from, z }) => v - from + depthShift(from - cam, z));
    return [Math.min(...at), Math.max(...at)];
  };
  const cam = root((c) => spread(c)[0] + spread(c)[1]);
  const [min, max] = spread(cam);
  return { cam, span: max - min + margin * 2 };
}

function fitCam() {
  const margin = FIT_MARGIN * Math.max(1, state.density);
  const fx = fitAxis(placed.map((p) => ({ v: p.x, from: p.pivot.x, z: p.z })), margin);
  const fy = fitAxis(placed.map((p) => ({ v: p.y, from: p.pivot.y, z: p.z })), margin);
  state.frame = FRAME_ALL;
  return { x: fx.cam, y: fy.cam, k: clamp(Math.min(viewport.clientWidth / fx.span, (viewport.clientHeight - 96) / fy.span)) };
}

function centerOn(id, zoom = Math.max(state.cam.k, 0.75)) {
  const n = byId.get(id);
  const k = clamp(zoom);
  const pivot = pivotOf.get(n.cluster);
  const axis = (v, from) => root((c) => v - from + depthShift(from - c, n.z));
  state.frame = FRAME_MOVED;
  moveTo({ k, x: axis(n.x, pivot.x), y: axis(n.y, pivot.y) }, FLY_MS);
}

function openingZoom() {
  if (NARROW.matches) return 0.55;
  return clamp(Math.min(viewport.clientWidth / 1600, viewport.clientHeight / 1000));
}

function opening() {
  state.frame = FRAME_OPENING;
  state.cam = { x: home.x, y: home.y, k: openingZoom() };
  jump();
}

function goToCluster(id) {
  const pivot = pivotOf.get(id);
  state.frame = FRAME_MOVED;
  moveTo({ k: openingZoom(), x: pivot.x, y: pivot.y }, FLY_MS);
}

function reframe() {
  if (state.frame === FRAME_ALL) {
    state.cam = fitCam();
    return jump();
  }
  if (state.frame === FRAME_OPENING) return opening();
  draw();
}

function zoomAt(px, py, factor, tau) {
  const { x, y, k } = state.cam;
  const next = clamp(k * factor);
  const dx = px - viewport.clientWidth / 2;
  const dy = py - viewport.clientHeight / 2;
  state.frame = FRAME_MOVED;
  moveTo({ k: next, x: x + dx / k - dx / next, y: y + dy / k - dy / next }, tau);
}

function zoomCenter(factor) {
  zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, factor, FLY_MS);
}

function setDensity(value) {
  state.density = Math.min(MAX_DENSITY, Math.max(MIN_DENSITY, value));
  try {
    localStorage.setItem(DENSITY_KEY, String(state.density));
  } catch {}
  moveTo(state.cam, motion.tau);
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
  applyFocus();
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
const samples = [];
let pinch = null;
let dragged = false;
let caught = false;

function panBy(dx, dy) {
  const { k } = state.cam;
  state.cam.x -= dx / k;
  state.cam.y -= dy / k;
  state.frame = FRAME_MOVED;
  moveTo(state.cam, DRAG_MS);
}

function sample(e) {
  samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
  while (samples.length > 2 && samples[0].t < e.timeStamp - SAMPLE_MS) samples.shift();
}

function flick(e) {
  const first = samples[0];
  const last = samples.at(-1);
  samples.length = 0;
  if (!first || last === first || e.timeStamp - last.t > HELD_MS || REDUCED.matches) return;
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0) return;
  const vx = (last.x - first.x) / dt;
  const vy = (last.y - first.y) / dt;
  const speed = Math.hypot(vx, vy);
  if (speed < FLICK_PX_S) return;
  const cap = Math.min(1, MAX_FLICK_PX_S / speed);
  motion.glide = { vx: vx * cap, vy: vy * cap };
  moveTo(state.cam, DRAG_MS);
}

viewport.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, start: { x: e.clientX, y: e.clientY } });
  samples.length = 0;
  if (pointers.size === 1) {
    dragged = false;
    caught = catchMotion();
  }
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
    zoomAt((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, d / pinch.d, DRAG_MS);
    pinch.d = d;
    dragged = true;
    samples.length = 0;
    return;
  }
  if (!dragged && Math.hypot(now.x - last.start.x, now.y - last.start.y) < DRAG_PX) return;
  if (!dragged) {
    dragged = true;
    viewport.setPointerCapture(e.pointerId);
    viewport.dataset.panning = "";
  }
  sample(e);
  panBy(now.x - last.x, now.y - last.y);
});

function release(e) {
  if (!pointers.delete(e.pointerId)) return;
  if (pointers.size < 2) pinch = null;
  if (pointers.size) return;
  delete viewport.dataset.panning;
  if (dragged && e.type === "pointerup") flick(e);
}
viewport.addEventListener("pointerup", release);
viewport.addEventListener("pointercancel", release);

viewport.addEventListener("wheel", (e) => {
  e.preventDefault();
  const rect = viewport.getBoundingClientRect();
  const unit = [1, LINE_PX, rect.height][e.deltaMode] ?? 1;
  const delta = (e.deltaY || e.deltaX) * unit;
  if (e.altKey) return setDensity(state.density * Math.exp(-delta * WHEEL_SPEED));
  const speed = e.ctrlKey ? PINCH_WHEEL_SPEED : WHEEL_SPEED;
  zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * unit * speed), WHEEL_MS);
}, { passive: false });

world.addEventListener("click", (e) => {
  const item = e.target.closest(".kg-item");
  const panned = (dragged || caught) && e.detail > 0;
  dragged = false;
  caught = false;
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
  if (!inside || !settled()) centerOn(item.dataset.id);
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
$("kg-fit").addEventListener("click", () => moveTo(fitCam(), FLY_MS));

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
