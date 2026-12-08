/**
 * Bible study graph example app: Publighter's seeded Bible studies as a
 * canvas of linked cards. Drag and zoom the canvas, point at or tab to a card
 * to light what it links to, pick one to read its evidence and walk to the
 * next. The trail keeps the walk; Find and Show narrow the canvas and the
 * list alike.
 */
import { mountBar, savedScrollbars } from "./viewport.js";
import { init } from "../src/js/index.js";
import { icon } from "../src/js/icons.js";
import { ARGUMENT, BASIS, CHECK, CLUSTERS, CONFLICT, KINDS, LINKS, NODES, STANCE, VERDICT } from "./knowledge-data.js";

mountBar();
init({ scrollbars: savedScrollbars() });

for (const el of document.querySelectorAll("[data-icon]")) {
  if (!el.querySelector(":scope > svg")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
}

const esc = (value) => String(value).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = (id) => document.getElementById(id);

const stage = $("kg-stage");
const viewport = $("kg-viewport");
const world = $("kg-world");
const svg = $("kg-links");
const sheet = $("kg-sheet");

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 1.6;
const DRAG_PX = 4;
const TRAIL_MAX = 8;
const LINE_PX = 16;
const WIDE = matchMedia("(min-width: 48rem)");

const byId = new Map(NODES.map((n) => [n.id, n]));
const kindOf = new Map(KINDS.map((k) => [k.id, k]));
const links = LINKS.map(([from, to, label, tone], index) => ({ index, from, to, label, tone }));
const linksOf = (id) => links.filter((l) => l.from === id || l.to === id);
const labelOf = (node) => node.as ?? kindOf.get(node.kind).one;

const FRAME_OPENING = "opening";
const FRAME_ALL = "all";
const FRAME_MOVED = "moved";

const state = {
  selected: null,
  hover: null,
  hidden: new Set(),
  query: "",
  trail: [],
  cam: { x: 0, y: 0, k: 1 },
  frame: FRAME_OPENING,
};

const badge = (label, tone, title) =>
  `<span class="sd-badge"${tone ? ` data-tone="${tone}"` : ""}${title ? ` title="${esc(title)}"` : ""}>${esc(label)}</span>`;
const langAttr = (lang) => (lang ? ` lang="${lang}"` : "");

function standing(node) {
  if (node.verdict) {
    const v = VERDICT[node.verdict];
    return badge(v.label, v.tone, v.gloss);
  }
  if (node.argument) {
    const a = ARGUMENT[node.argument];
    return badge(a.label, a.tone, a.gloss);
  }
  if (node.status === "open") return badge("Open", "warning", "Left undecided until more is known");
  return "";
}

const checked = (node) => (node.evidence ?? []).filter((e) => e.check);

function checkBadge(node) {
  const all = checked(node);
  if (!all.length) return "";
  const failing = all.filter((e) => e.check !== "exact");
  const worst = failing.find((e) => e.check === "notFound") ?? failing[0];
  if (worst) return badge(CHECK[worst.check].label, CHECK[worst.check].tone);
  return badge(all.length === 1 ? "Quote matches" : `${all.length} quotes match`, "success");
}

function cardFoot(node) {
  if (node.kind === "passage") return badge(`${node.readings.length} ${node.readings.length === 1 ? "edition" : "editions"}`);
  if (node.kind === "question") {
    const answers = links.filter((l) => l.to === node.id && l.label === "answers").length;
    return badge(`${answers} positions`);
  }
  return checkBadge(node);
}

const cardText = (node) => node.readings?.at(-1)?.[1] ?? node.text ?? "";

function searchText(node) {
  return [
    node.title,
    node.text,
    node.source,
    labelOf(node),
    ...(node.readings ?? []).flat(),
    ...(node.evidence ?? []).flatMap((e) => [e.quote, e.source, e.holder]),
    ...(node.meta ?? []).flat(),
  ].filter(Boolean).join(" ").toLowerCase();
}
const haystack = new Map(NODES.map((n) => [n.id, searchText(n)]));

function renderWorld() {
  const clusters = CLUSTERS.map((c) => `
    <div class="kg-cluster" style="left:${c.x}px;top:${c.y}px">
      <h2>${esc(c.title)}</h2>
      <p>${esc(c.meta)}</p>
    </div>`).join("");
  const cards = NODES.map((n) => {
    const text = cardText(n);
    const foot = cardFoot(n);
    return `
    <button class="kg-card" type="button" data-id="${n.id}" data-kind="${n.kind}" style="left:${n.x}px;top:${n.y}px">
      <span class="kg-card-top">${icon(kindOf.get(n.kind).icon)}<span>${esc(labelOf(n))}</span>${standing(n)}</span>
      <span class="kg-card-title">${esc(n.title)}</span>
      ${text ? `<span class="kg-card-text">${esc(text)}</span>` : ""}
      ${foot ? `<span class="kg-card-foot">${foot}</span>` : ""}
    </button>`;
  }).join("");
  const labels = links.map((l) => `<span class="kg-edge-label" data-link="${l.index}"${l.tone ? ` style="--tone: var(--sd-${l.tone})"` : ""}>${esc(l.label)}</span>`).join("");
  world.insertAdjacentHTML("beforeend", clusters + labels + cards);
}

const cardEl = (id) => world.querySelector(`.kg-card[data-id="${id}"]`);
const box = new Map();

function layoutLinks() {
  let right = 0;
  let bottom = 0;
  for (const n of NODES) {
    const el = cardEl(n.id);
    const b = { x: n.x, y: n.y, w: el.offsetWidth, h: el.offsetHeight };
    box.set(n.id, b);
    right = Math.max(right, b.x + b.w);
    bottom = Math.max(bottom, b.y + b.h);
  }
  svg.style.width = `${right}px`;
  svg.style.height = `${bottom}px`;
  svg.innerHTML = links.map((l) => {
    const a = box.get(l.from);
    const b = box.get(l.to);
    const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
    const dx = bx - ax, dy = by - ay;
    const bend = 0.12;
    const cx = (ax + bx) / 2 - dy * bend, cy = (ay + by) / 2 + dx * bend;
    const label = world.querySelector(`.kg-edge-label[data-link="${l.index}"]`);
    label.style.left = `${0.25 * ax + 0.5 * cx + 0.25 * bx}px`;
    label.style.top = `${0.25 * ay + 0.5 * cy + 0.25 * by}px`;
    const tone = l.tone ? ` data-tone="${l.tone}" style="--tone: var(--sd-${l.tone})"` : "";
    return `<path data-link="${l.index}"${tone} d="M${ax.toFixed(1)} ${ay.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}"/>`;
  }).join("");
}

function endGlide(e) {
  if (e && e.target !== world) return;
  delete world.dataset.gliding;
  delete viewport.dataset.gliding;
}
world.addEventListener("transitionend", endGlide);
world.addEventListener("transitioncancel", endGlide);

function applyCam(glide = false) {
  const { x, y, k } = state.cam;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  endGlide();
  if (glide && !reduce) {
    world.dataset.gliding = "";
    viewport.dataset.gliding = "";
  }
  world.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
  viewport.style.setProperty("--kg-k", k);
  viewport.style.setProperty("--kg-x", `${x}px`);
  viewport.style.setProperty("--kg-y", `${y}px`);
}

function uncoveredArea() {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  const panel = document.querySelector(".kg-float");
  const left = WIDE.matches ? panel.offsetWidth + 32 : 0;
  const right = WIDE.matches && sheet.open ? sheet.getBoundingClientRect().width : 0;
  return { left, top: 0, width: Math.max(w - left - right, 120), height: Math.max(h - 72, 120) };
}

const clamp = (k) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

function fit(glide = false) {
  const shown = NODES.filter((n) => !state.hidden.has(n.kind));
  const pool = shown.length ? shown : NODES;
  const minX = Math.min(...pool.map((n) => n.x), ...CLUSTERS.map((c) => c.x));
  const minY = Math.min(...pool.map((n) => n.y), ...CLUSTERS.map((c) => c.y));
  const maxX = Math.max(...pool.map((n) => box.get(n.id).x + box.get(n.id).w));
  const maxY = Math.max(...pool.map((n) => box.get(n.id).y + box.get(n.id).h));
  const area = uncoveredArea();
  const pad = 32;
  const k = clamp(Math.min((area.width - pad * 2) / (maxX - minX), (area.height - pad * 2) / (maxY - minY), 1));
  state.frame = FRAME_ALL;
  state.cam = {
    k,
    x: area.left + (area.width - (maxX - minX) * k) / 2 - minX * k,
    y: area.top + (area.height - (maxY - minY) * k) / 2 - minY * k,
  };
  applyCam(glide);
}

function centerOn(id, glide = true, zoom = Math.max(state.cam.k, 0.8)) {
  const b = box.get(id);
  const area = uncoveredArea();
  const k = clamp(zoom);
  state.cam = {
    k,
    x: area.left + area.width / 2 - (b.x + b.w / 2) * k,
    y: area.top + area.height / 2 - (b.y + b.h / 2) * k,
  };
  applyCam(glide);
}

function opening() {
  state.frame = FRAME_OPENING;
  centerOn("barnabas", false, 0.85);
}

function reframe() {
  if (state.selected) return centerOn(state.selected, false);
  if (state.frame === FRAME_ALL) return fit();
  if (state.frame === FRAME_OPENING) return opening();
  applyCam();
}

function zoomAt(px, py, factor, glide = false) {
  const { x, y, k } = state.cam;
  const next = clamp(k * factor);
  const ratio = next / k;
  state.cam = { k: next, x: px - (px - x) * ratio, y: py - (py - y) * ratio };
  state.frame = FRAME_MOVED;
  applyCam(glide);
}

function zoomCenter(factor) {
  const area = uncoveredArea();
  zoomAt(area.left + area.width / 2, area.top + area.height / 2, factor, true);
}

function applyFocus() {
  const id = state.hover ?? state.selected;
  for (const el of world.querySelectorAll("[data-near]")) delete el.dataset.near;
  if (!id) {
    delete world.dataset.focus;
    return;
  }
  world.dataset.focus = id;
  cardEl(id).dataset.near = "";
  for (const l of linksOf(id)) {
    const other = l.from === id ? l.to : l.from;
    if (state.hidden.has(byId.get(other).kind)) continue;
    cardEl(other).dataset.near = "";
    world.querySelector(`path[data-link="${l.index}"]`).dataset.near = "";
    world.querySelector(`.kg-edge-label[data-link="${l.index}"]`).dataset.near = "";
  }
}

const matches = (node) => !state.query || haystack.get(node.id).includes(state.query);

function applyFilters() {
  let shown = 0;
  let found = 0;
  for (const n of NODES) {
    const hidden = state.hidden.has(n.kind);
    const hit = matches(n);
    const card = cardEl(n.id);
    card.hidden = hidden;
    card.toggleAttribute("data-dim", !hit);
    for (const row of document.querySelectorAll(`.kg-list [data-go="${n.id}"]`)) row.hidden = hidden || !hit;
    if (!hidden) shown += 1;
    if (!hidden && hit) found += 1;
  }
  for (const l of links) {
    const off = state.hidden.has(byId.get(l.from).kind) || state.hidden.has(byId.get(l.to).kind);
    world.querySelector(`path[data-link="${l.index}"]`).toggleAttribute("hidden", off);
    world.querySelector(`.kg-edge-label[data-link="${l.index}"]`).toggleAttribute("hidden", off);
  }
  for (const region of document.querySelectorAll(".kg-list .sd-region")) {
    const rows = [...region.querySelectorAll("[data-go]")];
    const visible = rows.filter((r) => !r.hidden).length;
    region.hidden = visible === 0;
    region.querySelector(".sd-region-meta").textContent = `${visible} of ${rows.length}`;
  }
  $("kg-live").textContent = state.query ? `${found} of ${shown} cards match` : `${shown} cards shown`;
  for (const chip of $("kg-filters").querySelectorAll("[data-kind]")) chip.setAttribute("aria-pressed", String(!state.hidden.has(chip.dataset.kind)));
  applyFocus();
}

function renderFilters() {
  $("kg-filters").innerHTML = KINDS.map((k) => {
    const count = NODES.filter((n) => n.kind === k.id).length;
    return `<button class="sd-chip" type="button" data-kind="${k.id}" aria-pressed="true">${esc(k.label)} <span class="sd-subtle">${count}</span></button>`;
  }).join("");
}

function renderList() {
  $("kg-list").innerHTML = `<div class="sd-regions">${CLUSTERS.map((c) => {
    const rows = NODES.filter((n) => n.cluster === c.id).map((n) =>
      `<button class="sd-item" type="button" data-go="${n.id}">${icon(kindOf.get(n.kind).icon)}<span class="sd-item-body"><span class="sd-item-title">${esc(n.title)}</span><span class="sd-item-sub">${esc(labelOf(n))}</span></span>${standing(n)}</button>`,
    ).join("");
    return `
      <section class="sd-region" aria-labelledby="kg-list-${c.id}">
        <header class="sd-region-head">
          <h2 class="sd-region-title" id="kg-list-${c.id}">${esc(c.title)}</h2>
          <span class="sd-region-meta"></span>
        </header>
        <div class="kg-list-items">${rows}</div>
      </section>`;
  }).join("")}</div>`;
}

function setView(view) {
  stage.dataset.view = view;
  for (const b of $("kg-view").querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.view === view));
  for (const id of ["kg-zoom-out", "kg-zoom-in", "kg-fit"]) $(id).hidden = view !== "canvas";
}

$("kg-view").addEventListener("click", (e) => {
  const b = e.target.closest("[data-view]");
  if (!b || b.dataset.view === stage.dataset.view) return;
  setView(b.dataset.view);
  if (b.dataset.view === "canvas") requestAnimationFrame(reframe);
});

function renderTrail() {
  $("kg-trail-section").hidden = state.trail.length === 0;
  $("kg-trail").innerHTML = state.trail.map((id, i) => {
    const node = byId.get(id);
    if (i === state.trail.length - 1) return `<li><span aria-current="location" title="${esc(node.title)}">${esc(node.title)}</span></li>`;
    return `<li><button class="sd-btn sd-btn-link" type="button" data-go="${id}" title="${esc(node.title)}">${esc(node.title)}</button></li>`;
  }).join("");
}

function walk(id) {
  const at = state.trail.indexOf(id);
  if (at >= 0) state.trail = state.trail.slice(0, at + 1);
  if (at < 0) state.trail = [...state.trail, id].slice(-TRAIL_MAX);
  renderTrail();
}

function evidenceItem(e) {
  const head = [];
  if (e.kind === "holder") head.push(badge(`Held by ${e.holder}`));
  if (e.kind === "attestation") head.push(badge("Attestation", null, "The author's own assertion, shown as such"));
  if (e.stance) head.push(badge(STANCE[e.stance].label, STANCE[e.stance].tone));
  if (e.check) head.push(badge(CHECK[e.check].label, CHECK[e.check].tone));
  return `
    <li class="kg-evidence"${e.check === "notFound" ? " data-failed" : ""}>
      <div class="kg-badges">${head.join("")}</div>
      <blockquote${langAttr(e.lang)}>${esc(e.quote)}</blockquote>
      <p>${esc(e.source)}</p>
      ${e.detail ? `<p>${esc(e.detail)}</p>` : ""}
    </li>`;
}

function linkedList(items, id) {
  return items.map((l) => {
    const other = byId.get(l.from === id ? l.to : l.from);
    return `<li><button class="sd-item" type="button" data-go="${other.id}">${icon(kindOf.get(other.kind).icon)}<span class="sd-item-body"><span class="sd-item-title">${esc(other.title)}</span><span class="sd-item-sub">${esc(l.label)} · ${esc(labelOf(other))}</span></span>${standing(other)}</button></li>`;
  }).join("");
}

function section(title, body) {
  return body ? `<section class="kg-section"><h3>${esc(title)}</h3>${body}</section>` : "";
}

function renderSheet(node) {
  $("kg-sheet-h").textContent = node.title;
  const badges = [badge(labelOf(node)), standing(node)];
  if (node.basis) badges.push(badge(BASIS[node.basis].label, null, BASIS[node.basis].gloss));
  const readings = (node.readings ?? []).map(([edition, text, lang]) => `
    <figure class="kg-reading"><figcaption>${esc(edition)}</figcaption><blockquote${langAttr(lang)}>${esc(text)}</blockquote></figure>`).join("");
  const fact = node.fact ? `<dl class="sd-kv"><dt>${esc(node.fact[0])}</dt><dd>${esc(node.fact[1])}</dd></dl>` : "";
  const meta = node.meta ? `<dl class="sd-kv">${node.meta.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : "";
  const conflicts = node.conflicts?.length
    ? `<ul class="sd-checks">${node.conflicts.map((c) => `<li data-tone="${CONFLICT[c].tone}">${esc(CONFLICT[c].label)}</li>`).join("")}</ul>`
    : "";
  const missing = node.missing?.length ? `<ul class="sd-checks">${node.missing.map((m) => `<li data-tone="pending">${esc(m)}</li>`).join("")}</ul>` : "";
  const out = links.filter((l) => l.from === node.id);
  const into = links.filter((l) => l.to === node.id);
  $("kg-sheet-body").innerHTML = [
    `<div class="kg-badges">${badges.join("")}</div>`,
    node.text ? `<p>${esc(node.text)}</p>` : "",
    section("Readings", readings ? `<div class="kg-readings">${readings}</div>` : ""),
    section("Fact", fact),
    section("Conflicts", conflicts),
    section("Evidence", node.evidence?.length ? `<ul class="kg-evidence-list">${node.evidence.map(evidenceItem).join("")}</ul>` : ""),
    section("Still missing", missing),
    section("Details", meta),
    node.source ? `<p class="sd-subtle text-sm">${esc(node.source)}</p>` : "",
    section("Links from here", out.length ? `<ul class="kg-linked">${linkedList(out, node.id)}</ul>` : ""),
    section("Links to here", into.length ? `<ul class="kg-linked">${linkedList(into, node.id)}</ul>` : ""),
  ].join("");
  $("kg-sheet-body").scrollTop = 0;
}

function setUrlCard(id) {
  const url = new URL(location.href);
  if (id) url.searchParams.set("card", id);
  if (!id) url.searchParams.delete("card");
  history.replaceState(null, "", url);
}

function select(id, { glide = true } = {}) {
  const node = byId.get(id);
  if (!node) return;
  if (state.hidden.has(node.kind)) {
    state.hidden.delete(node.kind);
    applyFilters();
  }
  for (const el of world.querySelectorAll('.kg-card[aria-current="true"]')) el.removeAttribute("aria-current");
  state.selected = id;
  cardEl(id).setAttribute("aria-current", "true");
  walk(id);
  applyFocus();
  renderSheet(node);
  if (sheet.open) $("kg-sheet-h").focus();
  if (!sheet.open) sheet.showModal();
  if (stage.dataset.view === "canvas") centerOn(id, glide);
  setUrlCard(id);
}

function clearSelection() {
  for (const el of world.querySelectorAll('.kg-card[aria-current="true"]')) el.removeAttribute("aria-current");
  state.selected = null;
  applyFocus();
  setUrlCard(null);
}

const pointers = new Map();
let pinch = null;
let dragged = false;
let downOnCard = false;

viewport.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, start: { x: e.clientX, y: e.clientY } });
  if (pointers.size === 1) {
    dragged = false;
    downOnCard = Boolean(e.target.closest(".kg-card"));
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
  state.frame = FRAME_MOVED;
  state.cam.x += now.x - last.x;
  state.cam.y += now.y - last.y;
  applyCam();
});

function release(e) {
  if (!pointers.delete(e.pointerId)) return;
  if (pointers.size < 2) pinch = null;
  if (pointers.size) return;
  delete viewport.dataset.panning;
  if (!dragged && !downOnCard && e.type === "pointerup" && state.selected) clearSelection();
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
  const card = e.target.closest(".kg-card");
  const panned = dragged && e.detail > 0;
  dragged = false;
  if (!card || panned) return;
  select(card.dataset.id);
});
world.addEventListener("pointerover", (e) => {
  const id = e.target.closest(".kg-card")?.dataset.id ?? null;
  if (id === state.hover || pointers.size) return;
  state.hover = id;
  applyFocus();
});
world.addEventListener("pointerleave", () => {
  state.hover = null;
  applyFocus();
});
world.addEventListener("focusin", (e) => {
  const card = e.target.closest(".kg-card");
  if (!card || sheet.open) return;
  state.hover = card.dataset.id;
  applyFocus();
  if (!e.relatedTarget || sheet.contains(e.relatedTarget)) return;
  const r = card.getBoundingClientRect();
  const v = viewport.getBoundingClientRect();
  const area = uncoveredArea();
  const inside = r.left >= v.left + area.left && r.right <= v.left + area.left + area.width && r.top >= v.top && r.bottom <= v.top + area.height;
  if (!inside) centerOn(card.dataset.id, false);
});
world.addEventListener("focusout", (e) => {
  if (world.contains(e.relatedTarget)) return;
  state.hover = null;
  applyFocus();
});

document.addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]");
  if (go) select(go.dataset.go);
});

$("kg-filters").addEventListener("click", (e) => {
  const chip = e.target.closest("[data-kind]");
  if (!chip) return;
  const kind = chip.dataset.kind;
  if (state.hidden.has(kind)) state.hidden.delete(kind);
  else state.hidden.add(kind);
  if (state.selected && state.hidden.has(byId.get(state.selected).kind)) clearSelection();
  applyFilters();
});

function bestMatch() {
  const hits = NODES.filter((n) => !state.hidden.has(n.kind) && matches(n));
  return hits.find((n) => n.title.toLowerCase() === state.query)
    ?? hits.find((n) => n.title.toLowerCase().startsWith(state.query))
    ?? hits.find((n) => n.title.toLowerCase().includes(state.query))
    ?? hits[0];
}

$("kg-search").addEventListener("input", (e) => {
  state.query = e.target.value.trim().toLowerCase();
  applyFilters();
});
$("kg-search").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || !state.query) return;
  const best = bestMatch();
  if (best) select(best.id);
});

$("kg-zoom-in").addEventListener("click", () => zoomCenter(1.25));
$("kg-zoom-out").addEventListener("click", () => zoomCenter(0.8));
$("kg-fit").addEventListener("click", () => fit(true));

sheet.addEventListener("close", () => {
  const id = state.selected;
  state.hover = null;
  if (!id) return applyFocus();
  const home = stage.dataset.view === "canvas" ? cardEl(id) : document.querySelector(`.kg-list [data-go="${id}"]`);
  clearSelection();
  state.frame = FRAME_MOVED;
  home?.focus({ preventScroll: true });
});

new ResizeObserver(() => {
  if (stage.dataset.view !== "canvas" || !box.size) return;
  reframe();
}).observe(viewport);

function start() {
  layoutLinks();
  applyFilters();
  setView(WIDE.matches ? "canvas" : "list");
  opening();
  const asked = new URL(location.href).searchParams.get("card");
  if (byId.has(asked)) select(asked, { glide: false });
}

renderWorld();
renderFilters();
renderList();
document.fonts.ready.then(start);
