import { compareStats, renderItem } from "./item-slot.js";

import { EQUIP_SLOTS, FORMAT, SLOT_LABEL, reducedMotion } from "./item-shared.js";

const EQUIP_STATE = new WeakMap();
const EQUIP_COUNT_ANIMS = new WeakMap();
const EQUIP_COUNT_VALS = new WeakMap();
const PREVIEW_STATE = new WeakMap();
const LINK_STATE = new WeakMap();
const ACTIVE_LANDINGS = new WeakMap();

function readCssMs(el, prop, fallback) {
  if (typeof getComputedStyle !== "function") return fallback;
  const raw = getComputedStyle(el || document.documentElement).getPropertyValue(prop).trim();
  if (!raw) return fallback;
  const n = parseFloat(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return raw.endsWith("s") && !raw.endsWith("ms") ? n * 1000 : n;
}

function readTravelMs(el) {
  return readCssMs(el, "--sd-game-motion-travel", 360);
}

function readEaseMove(el) {
  if (typeof getComputedStyle !== "function") return "cubic-bezier(0.22, 1, 0.36, 1)";
  return getComputedStyle(el || document.documentElement).getPropertyValue("--sd-ease-move").trim() || "cubic-bezier(0.22, 1, 0.36, 1)";
}

function findGameRoot(el) {
  return el?.closest?.(".sd-game") || document.body;
}

function ensureLinkLayer(root) {
  let svg = root.querySelector(":scope > .sd-game-link-layer");
  if (!svg) {
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "sd-game-link-layer");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", "sd-game-link-path");
    path.setAttribute("pathLength", "1");
    svg.append(path);
    root.append(svg);
  }
  return { svg, path: svg.querySelector(".sd-game-link-path") };
}

function ensureTravelLayer(root) {
  let layer = root.querySelector(":scope > .sd-game-travel-layer");
  if (!layer) {
    layer = document.createElement("div");
    layer.className = "sd-game-travel-layer";
    layer.setAttribute("aria-hidden", "true");
    root.append(layer);
  }
  return layer;
}

function isLinkEndVisible(el) {
  if (!el || !el.isConnected) return false;
  if (el.closest?.("dialog:not([open])")) return false;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  const cs = getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return false;
  return true;
}

function computeCurvePath(layerRect, a, b) {
  const ax = a.left - layerRect.left;
  const ay = a.top - layerRect.top;
  const bx = b.left - layerRect.left;
  const by = b.top - layerRect.top;
  let x1;
  let y1;
  let x2;
  let y2;
  let c1x;
  let c1y;
  let c2x;
  let c2y;
  const horizontal = a.left >= b.right - 8 || b.left >= a.right - 8;
  if (horizontal) {
    const fromRight = a.left >= b.right - 8;
    x1 = fromRight ? ax : ax + a.width;
    y1 = ay + a.height * 0.5;
    x2 = fromRight ? bx + b.width : bx;
    y2 = by + b.height * 0.5;
    const mx = (x1 + x2) * 0.5;
    c1x = mx;
    c1y = y1;
    c2x = mx;
    c2y = y2;
  } else if (a.top >= b.bottom - 8 || b.top >= a.bottom - 8) {
    const fromBelow = a.top >= b.bottom - 8;
    x1 = ax + a.width * 0.5;
    y1 = fromBelow ? ay : ay + a.height;
    x2 = bx + b.width * 0.5;
    y2 = fromBelow ? by + b.height : by;
    const my = (y1 + y2) * 0.5;
    c1x = x1;
    c1y = my;
    c2x = x2;
    c2y = my;
  } else {
    x1 = ax + a.width * 0.5;
    y1 = ay + a.height * 0.5;
    x2 = bx + b.width * 0.5;
    y2 = by + b.height * 0.5;
    const mx = (x1 + x2) * 0.5;
    c1x = mx;
    c1y = y1;
    c2x = mx;
    c2y = y2;
  }
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function clearItemLink(targetRoot) {
  const root = targetRoot || document.querySelector(".sd-game-link-layer")?.parentElement;
  if (!root) return;
  const state = LINK_STATE.get(root);
  if (state) {
    state.active = false;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.ro?.disconnect();
    window.removeEventListener("resize", state.onMove);
    window.removeEventListener("scroll", state.onMove, true);
    LINK_STATE.delete(root);
  }
  const path = root.querySelector(":scope > .sd-game-link-layer > .sd-game-link-path");
  if (path) {
    path.removeAttribute("d");
    path.removeAttribute("data-drawing");
  }
}

export function showItemLink(fromEl, toEl, options = {}) {
  const root = options.root || findGameRoot(fromEl || toEl);
  const noop = { update() {}, clear() { clearItemLink(root); } };
  if (!root || !fromEl || !toEl || !isLinkEndVisible(fromEl) || !isLinkEndVisible(toEl)) {
    if (root) clearItemLink(root);
    return noop;
  }

  const prev = LINK_STATE.get(root);
  if (prev && prev.active && prev.from === fromEl && prev.to === toEl) {
    prev.update();
    return { update: prev.update, clear: () => clearItemLink(root) };
  }

  if (prev) clearItemLink(root);

  const { svg, path } = ensureLinkLayer(root);
  if (!path) return noop;

  const state = {
    active: true,
    from: fromEl,
    to: toEl,
    lastSig: "",
    raf: 0,
    ro: null,
    onMove: null,
    update: null,
  };

  const measure = () => {
    if (!state.active) return;
    if (!isLinkEndVisible(fromEl) || !isLinkEndVisible(toEl)) {
      clearItemLink(root);
      return;
    }
    const lr = svg.getBoundingClientRect();
    const a = fromEl.getBoundingClientRect();
    const b = toEl.getBoundingClientRect();
    const sig = `${Math.round(lr.left)},${Math.round(lr.top)},${Math.round(a.left)},${Math.round(a.top)},${Math.round(a.width)},${Math.round(a.height)},${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.width)},${Math.round(b.height)}`;
    if (sig === state.lastSig) return;
    state.lastSig = sig;
    path.setAttribute("d", computeCurvePath(lr, a, b));
  };

  const watch = () => {
    if (!state.active) return;
    measure();
    if (state.active) state.raf = requestAnimationFrame(watch);
  };

  state.update = measure;
  state.onMove = () => measure();

  measure();
  if (!state.active) return noop;

  if (!reducedMotion()) {
    path.removeAttribute("data-drawing");
    path.getBoundingClientRect();
    path.setAttribute("data-drawing", "");
  } else {
    path.removeAttribute("data-drawing");
  }

  if (typeof ResizeObserver === "function") {
    state.ro = new ResizeObserver(state.onMove);
    state.ro.observe(root);
    state.ro.observe(fromEl);
    state.ro.observe(toEl);
  }
  window.addEventListener("resize", state.onMove, { passive: true });
  window.addEventListener("scroll", state.onMove, { passive: true, capture: true });
  state.raf = requestAnimationFrame(watch);

  LINK_STATE.set(root, state);
  return { update: measure, clear: () => clearItemLink(root) };
}

export function pulseSlot(el) {
  if (!el || reducedMotion() || typeof el.animate !== "function") return;
  const fg = getComputedStyle(el).getPropertyValue("--sd-fg").trim() || "currentColor";
  el.animate(
    [
      { outline: `2px solid ${fg}`, outlineOffset: "0px" },
      { outline: "2px solid transparent", outlineOffset: "10px" },
    ],
    { duration: 420, easing: "ease-out" },
  );
}

function releaseLanding(el, pulse) {
  if (!el) return;
  const rem = (ACTIVE_LANDINGS.get(el) || 1) - 1;
  if (rem <= 0) {
    ACTIVE_LANDINGS.delete(el);
    el.style.visibility = "";
    if (pulse) pulseSlot(el);
  } else {
    ACTIVE_LANDINGS.set(el, rem);
  }
}

export function flyItem(fromEl, toEl, item, options = {}) {
  if (!item || !toEl) return Promise.resolve();
  const root = options.root || findGameRoot(toEl || fromEl);
  const hideTarget = options.hideTarget !== false;
  const pulse = options.pulse !== false;
  const startRect = options.startRect || fromEl?.getBoundingClientRect?.();
  const targetRect = options.targetRect || toEl?.getBoundingClientRect?.();

  if (
    !root ||
    reducedMotion() ||
    !startRect ||
    !targetRect ||
    startRect.width <= 0 ||
    targetRect.width <= 0 ||
    typeof HTMLElement.prototype.animate !== "function"
  ) {
    if (hideTarget && !ACTIVE_LANDINGS.get(toEl)) toEl.style.visibility = "";
    return Promise.resolve();
  }

  const layer = ensureTravelLayer(root);
  const layerRect = layer.getBoundingClientRect();
  const traveller = document.createElement("span");
  traveller.className = "sd-game-item sd-game-item-fly";
  traveller.setAttribute("aria-hidden", "true");
  if (toEl.dataset?.size) traveller.dataset.size = toEl.dataset.size;
  renderItem(traveller, item, 0);
  traveller.removeAttribute("aria-label");

  const startW = startRect.width;
  const startH = startRect.height;
  traveller.style.width = `${startW}px`;
  traveller.style.height = `${startH}px`;
  traveller.style.left = `${(startRect.left - layerRect.left).toFixed(1)}px`;
  traveller.style.top = `${(startRect.top - layerRect.top).toFixed(1)}px`;
  layer.append(traveller);

  if (hideTarget) {
    ACTIVE_LANDINGS.set(toEl, (ACTIVE_LANDINGS.get(toEl) || 0) + 1);
    toEl.style.visibility = "hidden";
  }

  const dx = targetRect.left + targetRect.width * 0.5 - (startRect.left + startRect.width * 0.5);
  const dy = targetRect.top + targetRect.height * 0.5 - (startRect.top + startRect.height * 0.5);
  const endScale = targetRect.width / startW;
  const arc = options.arcHeight ?? 28;
  const duration = options.duration ?? readTravelMs(root);
  const easing = readEaseMove(root);

  const anim = traveller.animate(
    [
      { transform: "translate3d(0, 0, 0) scale(1)" },
      { transform: `translate3d(${(dx * 0.5).toFixed(1)}px, ${(dy * 0.5 - arc).toFixed(1)}px, 0) scale(${(Math.max(1, endScale) * 1.22).toFixed(3)})`, offset: 0.5 },
      { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${endScale.toFixed(3)})` },
    ],
    { duration, easing },
  );

  const cleanup = () => {
    traveller.remove();
    if (hideTarget) releaseLanding(toEl, pulse);
  };

  return anim.finished.then(cleanup, cleanup);
}

function animateEquipNumber(el, target, format = (v) => FORMAT.format(Math.round(v)), duration) {
  if (!el) return;
  const prior = EQUIP_COUNT_ANIMS.get(el);
  if (prior) cancelAnimationFrame(prior);
  const hasPrev = EQUIP_COUNT_VALS.has(el);
  const from = hasPrev ? EQUIP_COUNT_VALS.get(el) : target;
  if (!hasPrev || reducedMotion() || Math.abs(target - from) < 0.01) {
    el.textContent = format(target);
    el.removeAttribute("data-tick");
    EQUIP_COUNT_VALS.set(el, target);
    EQUIP_COUNT_ANIMS.delete(el);
    return;
  }
  const ms = duration ?? readTravelMs(el);
  const t0 = performance.now();
  el.setAttribute("data-tick", "");
  const step = (nowMs) => {
    const u = Math.min(1, (nowMs - t0) / ms);
    const e = 1 - Math.pow(1 - u, 3);
    const val = from + (target - from) * e;
    EQUIP_COUNT_VALS.set(el, val);
    el.textContent = format(val);
    if (u < 1) {
      EQUIP_COUNT_ANIMS.set(el, requestAnimationFrame(step));
    } else {
      el.removeAttribute("data-tick");
      EQUIP_COUNT_VALS.set(el, target);
      EQUIP_COUNT_ANIMS.delete(el);
    }
  };
  EQUIP_COUNT_ANIMS.set(el, requestAnimationFrame(step));
}

function formatPreviewDelta(d) {
  const abs = Math.abs(d);
  const num = Number.isInteger(abs) ? FORMAT.format(abs) : abs.toFixed(1);
  return d > 0 ? `+${num}` : `\u2212${num}`;
}

function ensurePreviewLabel(host) {
  let label = host.querySelector("[data-equip-preview-label]");
  if (!label) {
    const equip = host.querySelector(".sd-game-equip");
    const target = equip || host.querySelector(".sd-game-equip-stage") || host.querySelector(".sd-game-sheet-hero");
    if (!target) return null;
    label = document.createElement("p");
    label.className = "sd-game-equip-preview";
    label.setAttribute("data-equip-preview-label", "");
    label.setAttribute("aria-live", "polite");
    const stats = equip?.querySelector(":scope > .sd-game-equip-stats");
    if (stats) equip.insertBefore(label, stats);
    else target.append(label);
  }
  return label;
}

function syncStatPreviewDelta(container, delta) {
  if (!container) return;
  let el = container.querySelector(":scope > .sd-game-stat-preview");
  if (!delta) {
    el?.remove();
    return;
  }
  for (const stale of container.querySelectorAll(":scope > .sd-game-stat-delta")) {
    stale.remove();
  }
  if (!el) {
    el = document.createElement("span");
    el.className = "sd-game-stat-preview";
    container.append(el);
  }
  const text = formatPreviewDelta(delta);
  const dir = delta > 0 ? "up" : "down";
  if (el.textContent !== text) el.textContent = text;
  if (el.dataset.dir !== dir) el.dataset.dir = dir;
}

export function renderEquipPreview(host, item, options = {}) {
  if (!host) return;
  const equipHost = options.equipHost || host;
  const sheetHost = options.sheetHost || host;
  const state = EQUIP_STATE.get(equipHost) || EQUIP_STATE.get(host.querySelector?.(".sd-game-equip"));
  const equipped = options.equipped ?? state?.equipped ?? {};
  const validSlot = item && EQUIP_SLOTS.some((s) => s.id === item.slot) ? item.slot : null;
  const worn = validSlot ? equipped[validSlot] ?? null : null;

  const deltaMap = {};
  if (validSlot) {
    if (options.deltas) {
      for (const [k, v] of Object.entries(options.deltas)) {
        if (v) deltaMap[k.toLowerCase()] = v;
      }
    } else {
      for (const entry of compareStats(item, worn)) {
        if (entry.delta) deltaMap[entry.name.toLowerCase()] = entry.delta;
      }
    }
  }

  const slotLabel = validSlot ? SLOT_LABEL[validSlot] || validSlot : "";
  const replaceText = validSlot
    ? options.replaceText ?? (worn ? `${item.name} replaces ${worn.name}` : `${item.name} fills ${slotLabel}`)
    : "";

  const sig = validSlot
    ? `${item.id || item.name}|${validSlot}|${worn?.id || ""}|${replaceText}|${Object.entries(deltaMap).sort().map(([k, v]) => `${k}:${v}`).join(",")}`
    : "";

  if (PREVIEW_STATE.get(host) === sig) return;
  PREVIEW_STATE.set(host, sig);

  for (const el of host.querySelectorAll(".sd-game-item[data-equip-slot][data-preview]")) {
    el.removeAttribute("data-preview");
  }
  if (validSlot) {
    const slotBtn = host.querySelector(`.sd-game-item[data-equip-slot="${validSlot}"]`);
    if (slotBtn) slotBtn.setAttribute("data-preview", "");
  }

  const figureHandle = options.figure || state?.figure;
  figureHandle?.setPreviewSlot?.(validSlot);

  const label = host.querySelector("[data-equip-preview-label]") || (validSlot ? ensurePreviewLabel(host) : null);
  if (label && label.textContent !== replaceText) {
    label.textContent = replaceText;
  }

  for (const valEl of equipHost.querySelectorAll("[data-equip-stat]")) {
    const key = valEl.dataset.equipStat.toLowerCase();
    const row = valEl.closest(".sd-game-equip-stat");
    if (!row) continue;
    let wrap = row.querySelector(":scope > .sd-game-equip-stat-row");
    if (!wrap) {
      wrap = document.createElement("span");
      wrap.className = "sd-game-equip-stat-row";
      valEl.replaceWith(wrap);
      wrap.append(valEl);
    }
    syncStatPreviewDelta(wrap, deltaMap[key] || 0);
  }

  for (const card of sheetHost.querySelectorAll(".sd-game-stat-primary[data-key]")) {
    const key = card.dataset.key.toLowerCase();
    const row = card.querySelector(".sd-game-stat-primary-row");
    syncStatPreviewDelta(row, deltaMap[key] || 0);
  }

  for (const row of sheetHost.querySelectorAll(".sd-game-stat-row[data-key]")) {
    const key = row.dataset.key.toLowerCase();
    const rating = row.querySelector(".sd-game-stat-row-rating");
    syncStatPreviewDelta(rating, deltaMap[key] || 0);
  }
}

let probeCtx = null;

function readColorToken(css, token, fallback) {
  if (!probeCtx) {
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    probeCtx = probe.getContext("2d", { willReadFrequently: true });
  }
  const raw = css.getPropertyValue(token).trim();
  if (!raw || !probeCtx) return fallback;
  probeCtx.clearRect(0, 0, 1, 1);
  probeCtx.fillStyle = raw;
  probeCtx.fillRect(0, 0, 1, 1);
  const d = probeCtx.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}

const BOX_FACES = [
  [0, 1, 2, 3, 0, -1, 0],
  [4, 7, 6, 5, 0, 1, 0],
  [0, 4, 5, 1, 0, 0, -1],
  [2, 6, 7, 3, 0, 0, 1],
  [0, 3, 7, 4, -1, 0, 0],
  [1, 5, 6, 2, 1, 0, 0],
];
const FIG_WX = new Float32Array(8);
const FIG_WY = new Float32Array(8);
const FIG_WZ = new Float32Array(8);
const FIG_SX = new Float32Array(8);
const FIG_SY = new Float32Array(8);
const FIG_LX = [-1, 1, 1, -1, -1, 1, 1, -1];
const FIG_LY = [-1, -1, -1, -1, 1, 1, 1, 1];
const FIG_LZ = [-1, -1, 1, 1, -1, -1, 1, 1];

function mixRgbStr(a, b, t) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`;
}

function drawFigureBox(ctx, cam, cx, cy, cz, w, h, d, yaw, fillRgb, shadeRgb, rimRgb) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);

  for (let i = 0; i < 8; i++) {
    const lx = FIG_LX[i] * hw;
    const ly = FIG_LY[i] * hh;
    const lz = FIG_LZ[i] * hd;
    const x = cx + lx * cos - lz * sin;
    const y = cy + ly;
    const z = cz + lx * sin + lz * cos;
    FIG_WX[i] = x;
    FIG_WY[i] = y;
    FIG_WZ[i] = z;
    const dx = x - cam.x;
    const dy = y - cam.y;
    const dz = z - cam.z;
    const fz = dx * cam.fx + dy * cam.fy + dz * cam.fz;
    if (fz <= 0.5) return;
    const s = cam.focal / fz;
    const rx = dx * cam.rx + dy * cam.ry + dz * cam.rz;
    const uy = dx * cam.ux + dy * cam.uy + dz * cam.uz;
    FIG_SX[i] = cam.cx + rx * s;
    FIG_SY[i] = cam.cy - uy * s;
  }

  for (let f = 0; f < 6; f++) {
    const face = BOX_FACES[f];
    const i0 = face[0];
    const i1 = face[1];
    const i2 = face[2];
    const i3 = face[3];
    const nx = face[4] * cos - face[6] * sin;
    const ny = face[5];
    const nz = face[4] * sin + face[6] * cos;
    const vx = (FIG_WX[i0] + FIG_WX[i2]) * 0.5 - cam.x;
    const vy = (FIG_WY[i0] + FIG_WY[i2]) * 0.5 - cam.y;
    const vz = (FIG_WZ[i0] + FIG_WZ[i2]) * 0.5 - cam.z;
    if (nx * vx + ny * vy + nz * vz >= 0) continue;
    const lit = Math.max(0, Math.min(1, 0.5 + 0.5 * (nx * -0.4 + ny * 0.8 + nz * -0.45)));
    ctx.fillStyle = lit > 0.5 ? mixRgbStr(fillRgb, rimRgb, (lit - 0.5) * 0.55) : mixRgbStr(shadeRgb, fillRgb, lit / 0.5);
    ctx.beginPath();
    ctx.moveTo(FIG_SX[i0], FIG_SY[i0]);
    ctx.lineTo(FIG_SX[i1], FIG_SY[i1]);
    ctx.lineTo(FIG_SX[i2], FIG_SY[i2]);
    ctx.lineTo(FIG_SX[i3], FIG_SY[i3]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(${rimRgb[0]},${rimRgb[1]},${rimRgb[2]},0.28)`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

export function mountEquipFigure(canvas, initialEquipped = {}) {
  if (!canvas) {
    return { update() {}, setAngle() {}, destroy() {} };
  }
  const ctx = canvas.getContext("2d");
  let equipped = { ...initialEquipped };
  let previewSlot = null;
  let angle = 0.48;
  let raf = 0;
  let last = performance.now();
  let destroyed = false;
  let paletteDirty = true;
  let palette = null;

  const refreshPalette = () => {
    if (palette && !paletteDirty) return;
    paletteDirty = false;
    const css = getComputedStyle(canvas);
    const fg = readColorToken(css, "--sd-fg", [240, 240, 240]);
    palette = {
      fg,
      accent: readColorToken(css, "--sd-accent", fg),
      tone0: readColorToken(css, "--sd-tone-0", [10, 10, 12]),
      tone2: readColorToken(css, "--sd-tone-2", [24, 26, 30]),
      tone3: readColorToken(css, "--sd-tone-3", [46, 48, 54]),
      rarity: {
        common: fg,
        uncommon: readColorToken(css, "--sd-game-uncommon", fg),
        rare: readColorToken(css, "--sd-game-rare", fg),
        epic: readColorToken(css, "--sd-game-epic", fg),
        legendary: readColorToken(css, "--sd-game-legendary", fg),
        mythic: readColorToken(css, "--sd-game-mythic", fg),
      },
    };
  };

  const markPaletteDirty = () => {
    paletteDirty = true;
    if (reducedMotion()) draw(performance.now());
  };

  const themeObserver = typeof MutationObserver === "function"
    ? new MutationObserver(markPaletteDirty)
    : null;
  if (themeObserver) {
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const scopedTheme = canvas.closest?.("[data-theme]");
    if (scopedTheme && scopedTheme !== document.documentElement) {
      themeObserver.observe(scopedTheme, { attributes: true, attributeFilter: ["data-theme"] });
    }
  }
  document.addEventListener("sd:theme", markPaletteDirty);

  const draw = (now) => {
    const dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    if (!reducedMotion() && !document.hidden) angle += dt * 0.52;

    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(120, canvas.clientWidth || 220);
    const h = Math.max(180, canvas.clientHeight || 280);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    refreshPalette();
    const { fg, accent, tone0, tone2, tone3, rarity } = palette;
    const rarityColor = (slotId) => (previewSlot === slotId ? accent : rarity[equipped[slotId]?.rarity] || fg);

    const cam = {
      x: 0,
      y: 2.05,
      z: -6.9,
      cx: w * 0.5,
      cy: h * 0.53,
      focal: Math.min(w, h) * 1.18,
      rx: 1,
      ry: 0,
      rz: 0,
      ux: 0,
      uy: 1,
      uz: 0,
      fx: 0,
      fy: 0,
      fz: 1,
    };

    const ringY = 0.08;
    const breath = reducedMotion() ? 0 : Math.sin(now / 700) * 0.05;
    ctx.strokeStyle = `rgba(${fg[0]},${fg[1]},${fg[2]},0.2)`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const dx = Math.cos(a) * 1.35;
      const dz = Math.sin(a) * 1.35;
      const fz = dz - cam.z;
      const s = cam.focal / fz;
      const px = cam.cx + dx * s;
      const py = cam.cy - (ringY - cam.y) * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const off = (lx, lz) => [lx * cos - lz * sin, lx * sin + lz * cos];

    const legL = off(-0.32, 0);
    const legR = off(0.32, 0);
    const legsRim = rarityColor("legs");
    drawFigureBox(ctx, cam, legL[0], 0.9, legL[1], 0.42, 1.35, 0.44, angle, tone3, tone0, legsRim);
    drawFigureBox(ctx, cam, legR[0], 0.9, legR[1], 0.42, 1.35, 0.44, angle, tone3, tone0, legsRim);

    const feetRim = rarityColor("feet");
    drawFigureBox(ctx, cam, legL[0], 0.18, legL[1], 0.48, 0.28, 0.56, angle, tone2, tone0, feetRim);
    drawFigureBox(ctx, cam, legR[0], 0.18, legR[1], 0.48, 0.28, 0.56, angle, tone2, tone0, feetRim);

    drawFigureBox(ctx, cam, 0, 1.72, 0, 0.96, 0.28, 0.56, angle, tone2, tone0, rarityColor("waist"));
    drawFigureBox(ctx, cam, 0, 2.52 + breath, 0, 1.12, 1.24, 0.62, angle, tone3, tone0, rarityColor("chest"));

    const pL = off(-0.84, 0);
    const pR = off(0.84, 0);
    const shRim = rarityColor("shoulders");
    drawFigureBox(ctx, cam, pL[0], 2.95 + breath, pL[1], 0.54, 0.46, 0.66, angle, tone3, tone0, shRim);
    drawFigureBox(ctx, cam, pR[0], 2.95 + breath, pR[1], 0.54, 0.46, 0.66, angle, tone3, tone0, shRim);

    const armL = off(-0.86, 0);
    const armR = off(0.86, 0);
    drawFigureBox(ctx, cam, armL[0], 2.15 + breath, armL[1], 0.34, 1.05, 0.36, angle, tone2, tone0, rarityColor("wrist"));
    drawFigureBox(ctx, cam, armR[0], 2.15 + breath, armR[1], 0.34, 1.05, 0.36, angle, tone2, tone0, rarityColor("wrist"));

    drawFigureBox(ctx, cam, 0, 3.62 + breath, 0, 0.58, 0.62, 0.58, angle, tone3, tone0, rarityColor("head"));

    if (equipped.weapon) {
      const wp = off(1.18, 0.28);
      const wRim = rarityColor("weapon");
      drawFigureBox(ctx, cam, wp[0], 2.4 + breath, wp[1], 0.16, 2.4, 0.16, angle, tone2, tone0, wRim);
      drawFigureBox(ctx, cam, wp[0], 3.45 + breath, wp[1], 0.54, 0.52, 0.46, angle, tone3, tone0, wRim);
    }

    if (!destroyed && !reducedMotion()) raf = requestAnimationFrame(draw);
  };

  draw(performance.now());
  return {
    update(next) {
      equipped = { ...next };
      if (reducedMotion()) draw(performance.now());
    },
    setPreviewSlot(slotId) {
      const next = slotId || null;
      if (previewSlot === next) return;
      previewSlot = next;
      if (reducedMotion()) draw(performance.now());
    },
    setAngle(rad) {
      angle = rad;
      draw(performance.now());
    },
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      themeObserver?.disconnect();
      document.removeEventListener("sd:theme", markPaletteDirty);
    },
  };
}

export function renderEquip(host, input, now = 0) {
  if (!host) return;
  const state = input && "equipped" in input ? input : { equipped: input || {} };
  const equipped = state.equipped || {};
  const slots = state.slots || EQUIP_SLOTS;

  let prev = EQUIP_STATE.get(host);
  if (!prev) {
    prev = { stats: {}, avg: null, equipped: {}, figure: null };
    EQUIP_STATE.set(host, prev);
  }
  prev.equipped = { ...equipped };
  if (state.figure) prev.figure = state.figure;

  for (const def of slots) {
    const btn = host.querySelector(`.sd-game-item[data-equip-slot="${def.id}"]`);
    if (!btn) continue;
    btn.dataset.slotLabel = def.label;
    renderItem(btn, equipped[def.id] ?? null, now);
    if (state.activeSlot === def.id) btn.setAttribute("data-selected", "");
    else btn.removeAttribute("data-selected");
  }

  let ilvlSum = 0;
  let ilvlCount = 0;
  const totals = { Power: 0, Crit: 0, Haste: 0, Grit: 0, Resolve: 0 };
  for (const def of slots) {
    const it = equipped[def.id];
    if (!it) continue;
    ilvlCount += 1;
    ilvlSum += it.level || 0;
    for (const s of it.stats || []) {
      totals[s.name] = (totals[s.name] || 0) + s.value;
    }
  }
  const avg = ilvlCount > 0 ? ilvlSum / ilvlCount : 0;
  const avgEl = host.querySelector("[data-equip-ilvl]");
  if (avgEl) {
    animateEquipNumber(avgEl, avg, (v) => v.toFixed(1));
  }

  for (const statEl of host.querySelectorAll("[data-equip-stat]")) {
    const name = statEl.dataset.equipStat;
    const val = totals[name] ?? 0;
    const before = prev.stats[name];
    if (before === undefined || before !== val) {
      animateEquipNumber(statEl, val, (v) => FORMAT.format(Math.round(v)));
    }
    prev.stats[name] = val;
  }
}
