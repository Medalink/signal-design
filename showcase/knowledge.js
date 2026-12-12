/**
 * Knowledge map example app: short stories about blood, DNA and RNA spread
 * over a world you drag and zoom. Pictures and cards sit at three sizes;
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
const canvas = $("kg-links");
const pen = canvas.getContext("2d");
const story = $("kg-story");

const SIZE_AT = [1, 0.9, 0.8];
const DRAG_MS = 0;
const WHEEL_MS = 80;
const FLY_MS = 190;
const GLIDE_MS = 325;
const TRAIL_MS = [0, 90, 180];
const LAG_CAP_PX = 40;
const TRAIL_CAP_PX = 120;
const LINK_ALPHA = 0.12;
const LINK_NEAR_ALPHA = 0.48;
const LINK_FADED = 0.35;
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
const COMPACT = matchMedia("(max-width: 47.99rem), (pointer: coarse) and (max-height: 32rem)");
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
  query: "",
  cam: { x: home.x, y: home.y, k: 1 },
  density: savedDensity(),
  frame: FRAME_OPENING,
};

const motion = {
  tau: DRAG_MS,
  cam: { ...state.cam },
  density: state.density,
  glide: null,
  panned: { x: 0, y: 0 },
  trail: SIZE_AT.map(() => ({ x: 0, y: 0 })),
  lag: SIZE_AT.map(() => ({ x: 0, y: 0 })),
  placedDensity: 0,
  frame: 0,
  last: 0,
  sliding: false,
};

const words = (item) => [item.title, ...item.story, item.aside ?? "", item.debated ?? ""].join(" ").split(/\s+/).length;
const readTime = (item) => `${Math.max(10, Math.round(words(item) / WORDS_PER_SECOND / 5) * 5)} sec read`;

function more(item) {
  const count = linksOf(item.id).length;
  const lede = item.kind === "card" ? "" : `<span class="kg-more-lede">${esc(item.story[0])}</span>`;
  return `<span class="kg-more" aria-hidden="true"><span>${lede}<span class="kg-more-links">${count} linked ${count === 1 ? "story" : "stories"}</span></span></span>`;
}

function face(item) {
  const label = `<span class="kg-topic">${esc(item.topic)}</span><span class="kg-caption">${esc(item.title)}</span>`;
  const picture = item.img ? `<img src="${imgUrl(item.img)}" alt="" width="${item.w}" decoding="async" draggable="false">` : "";
  if (item.kind === "object") return `<span class="kg-face">${picture}<span class="kg-label">${label}${more(item)}</span></span>`;
  if (item.kind === "photo") return `<span class="kg-face"${item.tilt ? ` style="--tilt:${item.tilt}deg"` : ""}>${picture}<span class="kg-label">${label}${more(item)}</span></span>`;
  if (item.kind === "number") return `<span class="kg-face"><span class="kg-topic">${esc(item.topic)}</span><span class="kg-figure">${esc(item.figure)}</span><span class="kg-caption">${esc(item.title)}</span>${more(item)}</span>`;
  if (item.kind === "question") return `<span class="kg-face">${label}${more(item)}</span>`;
  return `<span class="kg-face">${picture}<span class="kg-label">${label}<span class="kg-lede" aria-hidden="true">${esc(item.story[0])}</span>${more(item)}</span></span>`;
}

function drift(index) {
  const a = (index * 0.618034) % 1;
  const b = (index * 0.381966 + 0.27) % 1;
  const seconds = 6 + b * 4;
  return `--drift:${(9 + a * 7).toFixed(1)}px;--sway:${(0.4 + b * 0.6).toFixed(2)}deg;--drift-s:${seconds.toFixed(1)}s;--drift-at:${(-a * seconds).toFixed(1)}s`;
}

function itemMarkup(item, index) {
  return `<button class="kg-item kg-${item.kind}" type="button" data-id="${item.id}" data-sd-predict style="width:${item.w}px;${drift(index)}">${face(item)}</button>`;
}

function clusterMarkup(c) {
  return `<div class="kg-cluster" data-cluster="${c.id}"><h2>${esc(c.title)}</h2></div>`;
}

const placed = [];
const layers = [];
const nearLinks = new Set();
let ink = "";
let zoomShown = "";
const view = { w: 0, h: 0, ratio: 1 };

function renderWorld() {
  const depths = SIZE_AT.map((_, z) => z).reverse();
  world.innerHTML = depths.map((z) => `<div class="kg-layer" data-z="${z}">${z === depths[0] ? CLUSTERS.map(clusterMarkup).join("") : ""}${ITEMS.filter((n) => n.z === z).map((n) => itemMarkup(n, ITEMS.indexOf(n))).join("")}</div>`).join("");
  for (const z of SIZE_AT.keys()) layers[z] = world.querySelector(`.kg-layer[data-z="${z}"]`);
  for (const c of CLUSTERS) world.querySelector(`[data-cluster="${c.id}"]`).style.transform = `translate(${c.x}px, ${c.y}px) scale(${SIZE_AT[depths[0]]}) translate(-50%, -50%)`;
  for (const n of ITEMS) placed.push({ el: world.querySelector(`[data-id="${n.id}"]`), x: n.x, y: n.y, z: n.z, id: n.id, sx: 0, sy: 0 });
}

const itemEl = (id) => world.querySelector(`.kg-item[data-id="${id}"]`);

function placeItems() {
  motion.placedDensity = motion.density;
  for (const p of placed) p.el.style.transform = `translate(${p.x}px, ${p.y}px) scale(${SIZE_AT[p.z] * motion.density}) translate(-50%, -50%)`;
}

function sizeCanvas() {
  Object.assign(view, { w: viewport.clientWidth, h: viewport.clientHeight, ratio: devicePixelRatio || 1 });
  canvas.width = Math.round(view.w * view.ratio);
  canvas.height = Math.round(view.h * view.ratio);
  pen.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);
}

function readInk() {
  ink = getComputedStyle(canvas).color;
  drawLinks();
}

function trace(list) {
  pen.beginPath();
  for (const l of list) {
    const a = placed[l.a];
    const b = placed[l.b];
    const dx = b.sx - a.sx;
    const dy = b.sy - a.sy;
    pen.moveTo(a.sx, a.sy);
    pen.quadraticCurveTo((a.sx + b.sx) / 2 - dy * 0.1, (a.sy + b.sy) / 2 + dx * 0.1, b.sx, b.sy);
  }
  pen.stroke();
}

function drawLinks() {
  if (view.ratio !== (devicePixelRatio || 1)) sizeCanvas();
  pen.clearRect(0, 0, view.w, view.h);
  pen.strokeStyle = ink;
  const focused = nearLinks.size > 0;
  pen.lineWidth = 1;
  pen.globalAlpha = LINK_ALPHA * (focused ? LINK_FADED : 1);
  trace(links.filter((l) => !nearLinks.has(l)));
  if (!focused) return;
  pen.lineWidth = 1.5;
  pen.globalAlpha = LINK_NEAR_ALPHA;
  trace([...nearLinks]);
}

function draw() {
  const { w, h } = view;
  const { x, y, k } = motion.cam;
  layers.forEach((el, z) => {
    const off = motion.lag[z];
    el.style.transform = `translate(${w / 2 + off.x}px, ${h / 2 + off.y}px) scale(${k}) translate(${-x}px, ${-y}px)`;
  });
  if (motion.density !== motion.placedDensity) placeItems();
  for (const p of placed) {
    const off = motion.lag[p.z];
    p.sx = w / 2 + (p.x - x) * k + off.x;
    p.sy = h / 2 + (p.y - y) * k + off.y;
  }
  drawLinks();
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
    && near(motion.cam, state.cam)
    && Math.abs(Math.log(motion.density / state.density)) < 0.0005
    && motion.lag.every((off) => Math.hypot(off.x, off.y) < 0.3);
}

function glideStep(dt) {
  const g = motion.glide;
  const { k } = state.cam;
  const dx = (g.vx * dt) / 1000;
  const dy = (g.vy * dt) / 1000;
  state.cam.x -= dx / k;
  state.cam.y -= dy / k;
  motion.panned.x += dx;
  motion.panned.y += dy;
  const decay = Math.exp(-dt / GLIDE_MS);
  g.vx *= decay;
  g.vy *= decay;
  if (Math.hypot(g.vx, g.vy) < STOP_PX_S) motion.glide = null;
}

function pace(dt) {
  const { panned } = motion;
  motion.trail.forEach((t, z) => {
    const follow = TRAIL_MS[z] > 0 ? 1 - Math.exp(-dt / TRAIL_MS[z]) : 1;
    t.x += (panned.x - t.x) * follow;
    t.y += (panned.y - t.y) * follow;
    const behind = Math.hypot(t.x - panned.x, t.y - panned.y);
    if (behind > TRAIL_CAP_PX) {
      t.x = panned.x + ((t.x - panned.x) * TRAIL_CAP_PX) / behind;
      t.y = panned.y + ((t.y - panned.y) * TRAIL_CAP_PX) / behind;
    }
    const gap = Math.min(behind, TRAIL_CAP_PX);
    const soft = gap > 1e-6 ? (LAG_CAP_PX * Math.tanh(gap / LAG_CAP_PX)) / gap : 1;
    motion.lag[z].x = (t.x - panned.x) * soft;
    motion.lag[z].y = (t.y - panned.y) * soft;
  });
}

function tick(now) {
  const dt = Math.min(64, Math.max(0, now - motion.last));
  motion.last = now;
  motion.frame = 0;
  if (motion.glide) glideStep(dt);
  approach(motion.cam, state.cam, motion.tau, dt);
  pace(dt);
  motion.density = Math.exp(Math.log(motion.density) + Math.log(state.density / motion.density) * (1 - Math.exp(-dt / WHEEL_MS)));
  if (settled()) return jump();
  slide(Boolean(motion.glide) || (motion.tau !== DRAG_MS && !near(motion.cam, state.cam)));
  draw();
  motion.frame = requestAnimationFrame(tick);
}

function showZoom() {
  const text = `${Math.round(state.cam.k * 100)}%`;
  if (text === zoomShown) return;
  zoomShown = text;
  $("kg-zoom-level").value = text;
}

function slide(sliding) {
  if (sliding === motion.sliding) return;
  motion.sliding = sliding;
  viewport.toggleAttribute("data-sliding", sliding);
}

function jump() {
  cancelAnimationFrame(motion.frame);
  motion.frame = 0;
  motion.glide = null;
  slide(false);
  Object.assign(motion.cam, state.cam);
  motion.density = state.density;
  for (const off of motion.lag) Object.assign(off, { x: 0, y: 0 });
  for (const t of motion.trail) Object.assign(t, motion.panned);
  showZoom();
  draw();
}

function wake() {
  if (REDUCED.matches) return jump();
  if (motion.frame) return;
  motion.last = document.timeline.currentTime ?? performance.now();
  motion.frame = requestAnimationFrame(tick);
}

function moveTo(cam, tau) {
  state.cam = cam;
  motion.tau = tau;
  if (tau !== DRAG_MS) motion.glide = null;
  showZoom();
  wake();
}

function catchMotion() {
  const gliding = motion.glide && Math.hypot(motion.glide.vx, motion.glide.vy) > CATCH_PX_S;
  const flying = motion.tau === FLY_MS && Math.hypot(motion.cam.x - state.cam.x, motion.cam.y - state.cam.y) * state.cam.k > CATCH_PX;
  motion.glide = null;
  if (!gliding && !flying) return false;
  state.frame = FRAME_MOVED;
  moveTo({ ...motion.cam }, DRAG_MS);
  return true;
}

const clamp = (k) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

const FIT_MARGIN = 220;

function fitCam() {
  const margin = FIT_MARGIN * Math.max(1, state.density);
  const xs = [...placed, ...CLUSTERS].map((p) => p.x);
  const ys = [...placed, ...CLUSTERS].map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  state.frame = FRAME_ALL;
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: clamp(Math.min(viewport.clientWidth / (x1 - x0 + margin * 2), (viewport.clientHeight - 96) / (y1 - y0 + margin * 2))) };
}

function centerOn(id, zoom = Math.max(state.cam.k, 0.75)) {
  const n = byId.get(id);
  state.frame = FRAME_MOVED;
  moveTo({ k: clamp(zoom), x: n.x, y: n.y }, FLY_MS);
}

function openingZoom() {
  if (COMPACT.matches) return 0.55;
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
  motion.glide = null;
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
  wake();
}

function applyFocus() {
  const id = state.selected;
  for (const el of viewport.querySelectorAll("[data-near]")) delete el.dataset.near;
  nearLinks.clear();
  if (id) {
    viewport.dataset.focus = id;
    itemEl(id).dataset.near = "";
    for (const l of linksOf(id)) {
      itemEl(l.from === id ? l.to : l.from).dataset.near = "";
      nearLinks.add(l);
    }
  }
  if (!id) delete viewport.dataset.focus;
  drawLinks();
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
  motion.panned.x += dx;
  motion.panned.y += dy;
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
world.addEventListener("focusin", (e) => {
  const item = e.target.closest(".kg-item");
  if (!item || story.open || !item.matches(":focus-visible")) return;
  const r = item.getBoundingClientRect();
  const v = viewport.getBoundingClientRect();
  const inside = r.left >= v.left + 120 && r.right <= v.right - 120 && r.top >= v.top + 120 && r.bottom <= v.bottom - 80;
  if (!inside || !settled()) centerOn(item.dataset.id);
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
  if (!id) return;
  clearSelection();
  state.frame = FRAME_MOVED;
  itemEl(id)?.focus({ preventScroll: true });
});

new ResizeObserver(() => {
  sizeCanvas();
  if (placed.length) reframe();
}).observe(viewport);

function watchDensity() {
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change", () => {
    sizeCanvas();
    drawLinks();
    watchDensity();
  }, { once: true });
}
watchDensity();
document.addEventListener("sd:theme", readInk);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", readInk);

function start() {
  opening();
  const asked = new URL(location.href).searchParams.get("story");
  if (byId.has(asked)) select(asked);
}

renderWorld();
for (const l of links) Object.assign(l, { a: placed.findIndex((p) => p.id === l.from), b: placed.findIndex((p) => p.id === l.to) });
renderRail();
sizeCanvas();
readInk();
document.fonts.ready.then(start);
