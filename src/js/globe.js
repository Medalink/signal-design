/**
 * sd-globe: a flat, square-styled globe of points and routes, drawn on a
 * canvas with Canvas 2D in a perspective projection: the camera sits 4.5
 * sphere radii out on the view axis, so the silhouette keeps exactly the
 * radius the orthographic disc had. Land comes from a precomputed lattice
 * (src/js/globe/land.js, Natural Earth 1:110m at 0.75 degrees), the sphere is
 * shaded with three flat light bands from a fixed view-space light, arcs are
 * great-circle lines lifted above the surface, points are squares, and every
 * color is a theme token.
 *
 *   <canvas class="sd-globe" data-sd-globe></canvas>              still, interactive
 *   <canvas class="sd-globe" data-sd-globe="spin"></canvas>       slow eastward spin
 *   <canvas … data-sd-globe-view="lat,lon,zoom"></canvas>         start view
 *   <canvas … data-sd-globe-static></canvas>                      no interaction (role=img)
 *   <button data-sd-globe-zoom="in" aria-controls="globe-id">     zoom buttons
 *
 *   import { mountGlobe } from "signal-design/js";
 *   const globe = mountGlobe(canvas, { points, arcs });
 *
 * Still by default. The spin and the active-arc pulses stop while dragged,
 * while the tab is hidden, while the canvas is off screen, and under
 * prefers-reduced-motion.
 */
import { LAND, LAND_COLS, LAND_ROWS } from "./globe/land.js";

const RAD = Math.PI / 180;
const TONES = { accent: "--sd-accent", success: "--sd-success", danger: "--sd-danger", warning: "--sd-warning", pending: "--sd-pending", extra: "--sd-extra" };
const SPIN_RATE = 6;
const PULSE_PERIOD = 2.4;
const ARC_STEP = 2 * RAD;
const VIEW_DIST = 4.5;
const VIEW_F = Math.sqrt(VIEW_DIST * VIEW_DIST - 1);
const LIGHT = [0.55, 0.6];

function decodeMask() {
  const raw = atob(LAND);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

let landLattice = null;
let landBatches = null;
const bandCounts = [0, 0, 0];
function buildLattice() {
  const bytes = decodeMask();
  const step = 360 / LAND_COLS;
  const vecs = [];
  for (let row = 0; row < LAND_ROWS; row++) {
    const lat = 90 - (row + 0.5) * step;
    const count = Math.max(1, Math.round(LAND_COLS * Math.cos(lat * RAD)));
    for (let i = 0; i < count; i++) {
      const lon = -180 + ((i + 0.5) * 360) / count;
      const bit = row * LAND_COLS + Math.floor((lon + 180) / step);
      if (!(bytes[bit >> 3] & (0x80 >> (bit & 7)))) continue;
      const la = lat * RAD, lo = lon * RAD, c = Math.cos(la);
      vecs.push(c * Math.cos(lo), Math.sin(la), c * Math.sin(lo));
    }
  }
  return new Float32Array(vecs);
}

function toVec(lat, lon) {
  const la = lat * RAD, lo = lon * RAD, c = Math.cos(la);
  return [c * Math.cos(lo), Math.sin(la), c * Math.sin(lo)];
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function slerp(a, b, t) {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const omega = Math.acos(dot);
  if (omega < 1e-6) return a;
  const s = Math.sin(omega);
  const ka = Math.sin((1 - t) * omega) / s;
  const kb = Math.sin(t * omega) / s;
  return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
}

function clampView(view) {
  const finite = (value, fallback) => (Number.isFinite(value) ? value : fallback);
  return {
    lat: Math.max(-85, Math.min(85, finite(view.lat, 0))),
    lon: wrapLon(finite(view.lon, 0)),
    zoom: Math.max(1, Math.min(6, finite(view.zoom, 1))),
  };
}

function wrapLon(lon) {
  return ((lon + 540) % 360) - 180;
}

function buildArc(spec, points) {
  const from = points.get(spec.from);
  const to = points.get(spec.to);
  if (!from || !to) return null;
  const path = [toVec(from.lat, from.lon)];
  for (const via of spec.via ?? []) path.push(toVec(via[0], via[1]));
  path.push(toVec(to.lat, to.lon));
  const legs = [];
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const dot = Math.max(-1, Math.min(1, path[i][0] * path[i + 1][0] + path[i][1] * path[i + 1][1] + path[i][2] * path[i + 1][2]));
    const angle = Math.acos(dot);
    legs.push(angle);
    total += angle;
  }
  const samples = [];
  for (let i = 0; i < path.length - 1; i++) {
    const steps = Math.max(8, Math.ceil(legs[i] / ARC_STEP));
    let before = 0;
    for (let k = 0; k < i; k++) before += legs[k];
    for (let s = i === 0 ? 0 : 1; s <= steps; s++) {
      const t = s / steps;
      const v = slerp(path[i], path[i + 1], t);
      const alt = total > 0 ? 0.12 * Math.sin(Math.PI * ((before + legs[i] * t) / total)) * (total / Math.PI) : 0;
      samples.push(v[0], v[1], v[2], 1 + alt);
    }
  }
  return { spec, samples };
}

function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

let sampler = null;
function colorParts(color) {
  sampler ??= document.createElement("canvas");
  sampler.width = 1;
  sampler.height = 1;
  const ctx = sampler.getContext("2d", { willReadFrequently: true });
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  return ctx.getImageData(0, 0, 1, 1).data;
}

function luminanceOf(color) {
  const d = colorParts(color);
  if (d[3] === 0) return -1;
  return (0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2]) / 255;
}

function readTokens(canvas) {
  const style = getComputedStyle(canvas);
  const read = (name) => style.getPropertyValue(name).trim();
  const tones = {};
  for (const [tone, varName] of Object.entries(TONES)) tones[tone] = read(varName);
  const byLum = (names) =>
    names
      .map((name) => {
        const color = read(name);
        return { color, lum: luminanceOf(color) };
      })
      .sort((a, b) => a.lum - b.lum)
      .map((c) => c.color);
  const sphere = byLum(["--sd-tone-0", "--sd-tone-1", "--sd-tone-3"]);
  const dots = byLum(["--sd-fg", "--sd-fg-subtle", "--sd-line-control"]);
  const lit = colorParts(sphere[2]);
  let silhouette = false;
  for (let el = canvas.parentElement; el; el = el.parentElement) {
    const d = colorParts(getComputedStyle(el).backgroundColor);
    if (d[3] === 0) continue;
    silhouette = lit[3] === 255 && d[3] === 255 && d[0] === lit[0] && d[1] === lit[1] && d[2] === lit[2];
    break;
  }
  return {
    line: read("--sd-line"),
    subtle: read("--sd-fg-subtle"),
    fg: read("--sd-fg"),
    tone3: read("--sd-tone-3"),
    sphere,
    dots,
    silhouette,
    mono: read("--sd-font-data") || read("--sd-font-sans") || "sans-serif",
    tones,
  };
}

const mounts = new WeakMap();

/**
 * Mount a globe on a canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {{ points?: {id: string, lat: number, lon: number, label?: string, tone?: string}[],
 *           arcs?: {id: string, from: string, to: string, via?: number[][], tone?: string, state?: string}[],
 *           view?: {lat?: number, lon?: number, zoom?: number},
 *           spin?: boolean, graticule?: boolean, interactive?: boolean,
 *           selected?: string | null, label?: string }} [options]
 */
export function mountGlobe(canvas, options = {}) {
  mounts.get(canvas)?.destroy();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const state = {
    view: clampView({ lat: 20, lon: 0, zoom: 1, ...options.view }),
    points: new Map(),
    arcSpecs: options.arcs ?? [],
    arcs: [],
    selected: options.selected ?? null,
    hover: null,
    spin: !!options.spin,
    graticule: options.graticule !== false,
    interactive: options.interactive !== false,
    label: options.label ?? canvas.getAttribute("aria-label") ?? "Globe",
    motion: "still",
  };
  const home = { ...state.view };
  const tokens = readTokens(canvas);
  let tokensDirty = true;
  const scheme = matchMedia("(prefers-color-scheme: light)");
  let width = 0, height = 0, dpr = 1;
  let pulse = 0;
  let fly = null;
  let raf = 0;
  let last = 0;
  let viewDirty = false;
  let onScreen = true;
  let destroyed = false;
  const pointers = new Map();
  let drag = null;
  let pinch = null;
  let downPos = null;
  const q = [0, 0, 0];
  let cs = 1, ss = 0, ct = 1, st = 0;

  function syncTrig() {
    const spinA = (state.view.lon - 90) * RAD;
    const tiltB = state.view.lat * RAD;
    cs = Math.cos(spinA);
    ss = Math.sin(spinA);
    ct = Math.cos(tiltB);
    st = Math.sin(tiltB);
  }

  function rotate(x, y, z, out) {
    const rx = x * cs + z * ss;
    const rz = -x * ss + z * cs;
    out[0] = rx;
    out[1] = y * ct - rz * st;
    out[2] = y * st + rz * ct;
    return out;
  }

  function setPoints(points) {
    state.points = new Map((points ?? []).map((p) => [p.id, p]));
    rebuildArcs();
  }

  function rebuildArcs() {
    state.arcs = state.arcSpecs.map((spec) => buildArc(spec, state.points)).filter(Boolean);
  }
  setPoints(options.points);

  function applyAria() {
    if (state.interactive) {
      canvas.tabIndex = 0;
      canvas.setAttribute("role", "application");
      canvas.style.cursor = "grab";
      canvas.style.touchAction = "none";
    } else {
      canvas.removeAttribute("tabindex");
      canvas.setAttribute("role", "img");
      canvas.style.cursor = "";
      canvas.style.touchAction = "";
    }
    canvas.setAttribute("aria-label", state.label);
  }

  function motionOf() {
    if (drag) return "drag";
    if (fly) return "fly";
    if (state.spin && !reduced.matches) return "spin";
    return "still";
  }

  function animating() {
    return motionOf() !== "still" || (!reduced.matches && state.arcs.some((a) => a.spec.state === "active"));
  }

  function running() {
    return onScreen && !document.hidden;
  }

  function schedule() {
    if (!raf && !destroyed && running()) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    raf = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    state.motion = motionOf();
    if (running()) {
      if (state.motion === "spin") {
        state.view.lon = wrapLon(state.view.lon - SPIN_RATE * dt);
        viewDirty = true;
      }
      if (state.motion === "fly" && fly) {
        const t = Math.max(0, Math.min(1, (now - fly.start) / Math.max(1, fly.duration)));
        const e = easeInOut(t);
        state.view.lat = fly.from.lat + (fly.to.lat - fly.from.lat) * e;
        state.view.lon = wrapLon(fly.from.lon + fly.delta * e);
        state.view.zoom = fly.from.zoom + (fly.to.zoom - fly.from.zoom) * e;
        viewDirty = true;
        if (t >= 1) fly = null;
      }
      if (state.arcs.some((a) => a.spec.state === "active") && !reduced.matches) {
        pulse = (pulse + dt / PULSE_PERIOD) % 1;
      }
    }
    draw();
    if (viewDirty) {
      viewDirty = false;
      canvas.dispatchEvent(new CustomEvent("sd:globe-view", { detail: { ...state.view }, bubbles: true }));
    }
    if (animating()) schedule();
  }

  function draw() {
    if (destroyed) return;
    if (tokensDirty) {
      Object.assign(tokens, readTokens(canvas));
      tokensDirty = false;
    }
    const cssW = canvas.clientWidth, cssH = canvas.clientHeight;
    const scale = Math.min(2, devicePixelRatio || 1);
    if (cssW !== width || cssH !== height || scale !== dpr) {
      width = cssW; height = cssH; dpr = scale;
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
    }
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!w || !h) return;
    const cx = w / 2, cy = h / 2;
    const radius = (Math.min(cssW, cssH) / 2) * 0.92 * state.view.zoom * dpr;
    syncTrig();
    const horizon = 1 / VIEW_DIST;
    const px = (v) => cx - (v[0] * radius * VIEW_F) / (VIEW_DIST - v[2]);
    const py = (v) => cy - (v[1] * radius * VIEW_F) / (VIEW_DIST - v[2]);
    const snap = (v) => Math.round(v);

    const bodyDir = Math.hypot(LIGHT[0], LIGHT[1]);
    const dirX = -LIGHT[0] / bodyDir, dirY = -LIGHT[1] / bodyDir;
    const midX = cx + dirX * 0.22 * radius, midY = cy + dirY * 0.22 * radius, midR2 = radius * radius;
    const litX = cx + dirX * 0.34 * radius, litY = cy + dirY * 0.34 * radius, litR2 = 0.78 * 0.78 * radius * radius;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.clip();
    ctx.fillStyle = tokens.sphere[0];
    ctx.fill();
    ctx.beginPath();
    ctx.arc(midX, midY, radius, 0, 2 * Math.PI);
    ctx.fillStyle = tokens.sphere[1];
    ctx.fill();
    ctx.beginPath();
    ctx.arc(litX, litY, radius * 0.78, 0, 2 * Math.PI);
    ctx.fillStyle = tokens.sphere[2];
    ctx.fill();
    ctx.restore();
    if (tokens.silhouette) {
      ctx.strokeStyle = tokens.line;
      ctx.lineWidth = dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
      ctx.stroke();
    }

    if (state.graticule) {
      ctx.strokeStyle = tokens.line;
      ctx.lineWidth = dpr;
      ctx.beginPath();
      for (let lon = -180; lon < 180; lon += 30) {
        let pen = false;
        for (let lat = -90; lat <= 90; lat += 3) {
          rotate(...toVec(lat, lon), q);
          if (q[2] > horizon) {
            const x = snap(px(q)), y = snap(py(q));
            pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            pen = true;
          } else pen = false;
        }
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        let pen = false;
        for (let lon = -180; lon <= 180; lon += 3) {
          rotate(...toVec(lat, lon), q);
          if (q[2] > horizon) {
            const x = snap(px(q)), y = snap(py(q));
            pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            pen = true;
          } else pen = false;
        }
      }
      ctx.stroke();
    }

    landLattice ??= buildLattice();
    landBatches ??= [new Float32Array(landLattice.length), new Float32Array(landLattice.length), new Float32Array(landLattice.length)];
    const sideCss = Math.max(1, (radius / dpr) * 0.0065);
    const dotSide = sideCss * dpr;
    const faceScale = 1 / (1 - horizon);
    bandCounts[0] = bandCounts[1] = bandCounts[2] = 0;
    for (let i = 0; i < landLattice.length; i += 3) {
      const x = landLattice[i], y = landLattice[i + 1], z = landLattice[i + 2];
      const rx = x * cs + z * ss;
      const rz = -x * ss + z * cs;
      const qy = y * ct - rz * st;
      const qz = y * st + rz * ct;
      if (qz <= horizon) continue;
      const side = dotSide * (0.35 + 0.65 * (qz - horizon) * faceScale);
      if (side < 0.5) continue;
      const p = (radius * VIEW_F) / (VIEW_DIST - qz);
      const sx = cx - rx * p, sy = cy - qy * p;
      const inLit = (sx - litX) * (sx - litX) + (sy - litY) * (sy - litY) < litR2;
      const band = inLit ? 0 : (sx - midX) * (sx - midX) + (sy - midY) * (sy - midY) < midR2 ? 1 : 2;
      const o = bandCounts[band] * 3;
      landBatches[band][o] = sx;
      landBatches[band][o + 1] = sy;
      landBatches[band][o + 2] = side;
      bandCounts[band]++;
    }
    for (let b = 0; b < 3; b++) {
      ctx.fillStyle = tokens.dots[2 - b];
      ctx.beginPath();
      const data = landBatches[b];
      for (let j = 0, n = bandCounts[b]; j < n; j++) {
        const o = j * 3;
        const half = data[o + 2] / 2;
        ctx.rect(Math.round(data[o]) - half, Math.round(data[o + 1]) - half, data[o + 2], data[o + 2]);
      }
      ctx.fill();
    }

    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";
    for (const arc of state.arcs) {
      const s = arc.samples;
      ctx.setLineDash([]);
      if (arc.spec.state === "pending") {
        ctx.strokeStyle = tokens.subtle;
        ctx.lineWidth = dpr;
        ctx.setLineDash([3 * dpr, 3 * dpr]);
      } else if (arc.spec.state === "cut") {
        ctx.strokeStyle = tokens.tones.danger;
        ctx.lineWidth = dpr;
        ctx.setLineDash([3 * dpr, 3 * dpr]);
      } else if (arc.spec.state === "active") {
        ctx.strokeStyle = tokens.tones[arc.spec.tone] || tokens.tones.accent;
        ctx.lineWidth = 2 * dpr;
      } else {
        ctx.strokeStyle = tokens.subtle;
        ctx.lineWidth = dpr;
      }
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i < s.length; i += 4) {
        rotate(s[i] * s[i + 3], s[i + 1] * s[i + 3], s[i + 2] * s[i + 3], q);
        const pd = (Math.sqrt(q[0] * q[0] + q[1] * q[1]) * VIEW_F) / (VIEW_DIST - q[2]);
        if (!(q[2] > horizon || pd >= 1)) {
          pen = false;
          continue;
        }
        const x = snap(px(q)), y = snap(py(q));
        pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        pen = true;
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (arc.spec.state === "active" && !reduced.matches) {
        const at = pulse * (s.length / 4 - 1);
        const i = Math.floor(at) * 4;
        const f = at - Math.floor(at);
        const j = Math.min(i + 4, s.length - 4);
        const x = s[i] + (s[j] - s[i]) * f, y = s[i + 1] + (s[j + 1] - s[i + 1]) * f, z = s[i + 2] + (s[j + 2] - s[i + 2]) * f;
        const alt = s[i + 3] + (s[j + 3] - s[i + 3]) * f;
        rotate(x * alt, y * alt, z * alt, q);
        const pd = (Math.sqrt(q[0] * q[0] + q[1] * q[1]) * VIEW_F) / (VIEW_DIST - q[2]);
        if (q[2] > horizon || pd >= 1) {
          ctx.fillStyle = ctx.strokeStyle;
          const p = 4 * dpr;
          ctx.fillRect(snap(px(q)) - p / 2, snap(py(q)) - p / 2, p, p);
        }
      }
    }

    const labels = [];
    for (const arc of state.arcs) {
      if (arc.spec.state !== "active") continue;
      for (const id of [arc.spec.from, arc.spec.to]) labels.push(id);
    }
    const drawn = new Set();
    for (const [id, point] of state.points) {
      const v = toVec(point.lat, point.lon);
      rotate(v[0], v[1], v[2], q);
      if (q[2] <= horizon) continue;
      const x = snap(px(q)), y = snap(py(q));
      const selected = id === state.selected;
      const hovered = id === state.hover;
      const size = Math.round((selected ? 9 : hovered ? 7 : 5) * dpr);
      ctx.fillStyle = tokens.tones[point.tone] || tokens.fg;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      if (selected) {
        const box = size + 8 * dpr;
        ctx.strokeStyle = tokens.tones.accent;
        ctx.lineWidth = dpr;
        ctx.strokeRect(x - box / 2 + 0.5 * dpr, y - box / 2 + 0.5 * dpr, box - dpr, box - dpr);
      }
      if ((selected || hovered || labels.includes(id)) && !drawn.has(id)) {
        drawn.add(id);
        labels.push({ x, y, text: point.label ?? id });
      }
    }

    ctx.font = `${Math.round(11 * dpr)}px ${tokens.mono}`;
    ctx.textBaseline = "middle";
    const placed = [];
    for (const item of labels) {
      if (!item.text) continue;
      const tw = ctx.measureText(item.text).width;
      const padX = 4 * dpr, boxW = Math.ceil(tw) + padX * 2, boxH = Math.round(16 * dpr);
      const by = item.y - boxH / 2;
      const right = item.x + 6 * dpr, left = item.x - 6 * dpr - boxW;
      const taken = (x) => placed.some((p) => x < p.x + p.w && x + boxW > p.x && by < p.y + boxH && by + boxH > p.y);
      const bx = right + boxW > w || (taken(right) && left >= 0 && !taken(left)) ? left : right;
      placed.push({ x: bx, y: by, w: boxW });
      ctx.fillStyle = tokens.tone3;
      ctx.fillRect(snap(bx), snap(by), boxW, boxH);
      ctx.fillStyle = tokens.fg;
      ctx.fillText(item.text, snap(bx) + padX, item.y);
    }
  }

  function project(id) {
    const point = state.points.get(id);
    if (!point) return null;
    syncTrig();
    const v = toVec(point.lat, point.lon);
    rotate(v[0], v[1], v[2], q);
    if (q[2] <= 1 / VIEW_DIST) return null;
    const radius = (Math.min(width, height) / 2) * 0.92 * state.view.zoom * dpr;
    const p = (radius * VIEW_F) / (VIEW_DIST - q[2]);
    return { x: canvas.width / 2 - q[0] * p, y: canvas.height / 2 - q[1] * p };
  }

  function hitTest(devX, devY, limitPx) {
    const limit = limitPx * dpr;
    let best = null, bestDist = limit;
    for (const id of state.points.keys()) {
      const at = project(id);
      if (!at) continue;
      const dist = Math.hypot(at.x - devX, at.y - devY);
      if (dist <= bestDist) {
        best = id;
        bestDist = dist;
      }
    }
    return best;
  }

  function cssPos(event) {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function setHover(id) {
    if (state.hover === id) return;
    state.hover = id;
    canvas.dispatchEvent(new CustomEvent("sd:globe-hover", { detail: { id, point: id ? state.points.get(id) : null }, bubbles: true }));
    schedule();
  }

  function select(id, emit = true) {
    state.selected = id;
    if (emit) {
      canvas.dispatchEvent(new CustomEvent("sd:globe-select", { detail: { id, point: id ? state.points.get(id) : null }, bubbles: true }));
    }
    schedule();
  }

  function onPointerDown(event) {
    if (!state.interactive || destroyed || event.button !== 0 || pointers.size >= 2) return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, cssPos(event));
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
      drag = null;
      downPos = null;
      canvas.style.cursor = "grabbing";
      return;
    }
    fly = null;
    downPos = pointers.get(event.pointerId);
    drag = { x: event.clientX, y: event.clientY };
    canvas.style.cursor = "grabbing";
    schedule();
  }

  function onPointerMove(event) {
    if (!state.interactive || destroyed) return;
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, cssPos(event));
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) set({ view: { zoom: Math.max(1, Math.min(6, state.view.zoom * (dist / pinch))) } });
      pinch = dist;
      return;
    }
    if (drag) {
      const radiusCss = (Math.min(width, height) / 2) * 0.92 * state.view.zoom;
      const degPerPx = (180 * (VIEW_DIST - 1)) / (Math.PI * radiusCss * VIEW_F);
      state.view.lon = wrapLon(state.view.lon - (event.clientX - drag.x) * degPerPx);
      state.view.lat = Math.max(-85, Math.min(85, state.view.lat + (event.clientY - drag.y) * degPerPx));
      drag = { x: event.clientX, y: event.clientY };
      viewDirty = true;
      schedule();
      return;
    }
    const pos = cssPos(event);
    setHover(hitTest(pos.x * dpr, pos.y * dpr, 10));
    canvas.style.cursor = state.hover ? "pointer" : "grab";
  }

  function onPointerUp(event) {
    if (!state.interactive || destroyed) return;
    const wasDrag = !!drag;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) {
      canvas.style.cursor = "grab";
      if (downPos && wasDrag) {
        const pos = cssPos(event);
        const moved = Math.hypot(pos.x - downPos.x, pos.y - downPos.y);
        if (moved < 4) {
          const hit = hitTest(pos.x * dpr, pos.y * dpr, 10);
          if (hit) select(hit);
        }
      }
    }
    drag = null;
    downPos = null;
    schedule();
  }

  function onPointerCancel(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    drag = null;
    downPos = null;
    if (state.interactive) canvas.style.cursor = "grab";
    schedule();
  }

  function onWheel(event) {
    if (!state.interactive || destroyed) return;
    const pos = cssPos(event);
    const radiusCss = (Math.min(width, height) / 2) * 0.92 * state.view.zoom;
    const dist = Math.hypot(pos.x - width / 2, pos.y - height / 2);
    if (dist > radiusCss || !event.deltaY) return;
    event.preventDefault();
    const pixels = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    api.zoomBy(Math.exp(-Math.max(-120, Math.min(120, pixels)) * 0.002));
  }

  function onKeydown(event) {
    if (!state.interactive || destroyed || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = 10;
    let handled = true;
    switch (event.key) {
      case "ArrowLeft": set({ view: { lon: wrapLon(state.view.lon - step) } }); break;
      case "ArrowRight": set({ view: { lon: wrapLon(state.view.lon + step) } }); break;
      case "ArrowUp": set({ view: { lat: Math.min(85, state.view.lat + step) } }); break;
      case "ArrowDown": set({ view: { lat: Math.max(-85, state.view.lat - step) } }); break;
      case "+": case "=": api.zoomBy(1.25); break;
      case "-": api.zoomBy(1 / 1.25); break;
      case "0": api.reset(); break;
      case "Enter": {
        const centre = toVec(state.view.lat, state.view.lon);
        let best = null, bestAngle = 15 * RAD;
        for (const [id, point] of state.points) {
          const v = toVec(point.lat, point.lon);
          const dot = Math.max(-1, Math.min(1, centre[0] * v[0] + centre[1] * v[1] + centre[2] * v[2]));
          const angle = Math.acos(dot);
          if (angle <= bestAngle) {
            best = id;
            bestAngle = angle;
          }
        }
        if (best) select(best);
        break;
      }
      case "Escape": select(null); break;
      default: handled = false;
    }
    if (handled) event.preventDefault();
  }

  function onTheme() {
    tokensDirty = true;
    schedule();
  }

  const resizeObserver = new ResizeObserver(schedule);
  const intersection = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1).isIntersecting;
    schedule();
  });
  const themeObserver = new MutationObserver(onTheme);
  const onVisibility = () => schedule();
  const onMotion = () => {
    if (fly) set({ view: fly.to });
    fly = null;
    schedule();
  };

  applyAria();
  resizeObserver.observe(canvas);
  intersection.observe(canvas);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"], subtree: true });
  document.addEventListener("visibilitychange", onVisibility);
  reduced.addEventListener("change", onMotion);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("lostpointercapture", onPointerCancel);
  scheme.addEventListener("change", onTheme);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("keydown", onKeydown);
  const onPointerLeave = () => setHover(null);
  canvas.addEventListener("pointerleave", onPointerLeave);

  function set(patch) {
    if (destroyed) return;
    if ("points" in patch) setPoints(patch.points);
    if ("arcs" in patch) {
      state.arcSpecs = patch.arcs ?? [];
      rebuildArcs();
    }
    if ("view" in patch) {
      fly = null;
      Object.assign(state.view, clampView({ ...state.view, ...patch.view }));
    }
    if ("selected" in patch) state.selected = patch.selected;
    if ("spin" in patch) state.spin = !!patch.spin;
    if ("graticule" in patch) state.graticule = !!patch.graticule;
    if ("interactive" in patch) {
      state.interactive = patch.interactive !== false;
      applyAria();
    }
    if ("label" in patch) {
      state.label = patch.label ?? "Globe";
      applyAria();
    }
    viewDirty = viewDirty || "view" in patch;
    schedule();
  }

  const api = {
    get canvas() {
      return canvas;
    },
    get view() {
      return { ...state.view };
    },
    update(options) {
      set(options ?? {});
    },
    flyTo(view, options = {}) {
      const to = clampView({ ...state.view, ...view });
      if (reduced.matches) {
        set({ view: to });
        return;
      }
      fly = {
        from: { ...state.view },
        to,
        delta: wrapLon(to.lon - state.view.lon),
        start: performance.now(),
        duration: Math.max(0, options.duration ?? 200),
      };
      schedule();
    },
    reset() {
      api.flyTo(home);
    },
    zoomBy(factor) {
      set({ view: { zoom: Math.max(1, Math.min(6, state.view.zoom * factor)) } });
    },
    select(id) {
      select(id ?? null);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      raf = 0;
      resizeObserver.disconnect();
      intersection.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduced.removeEventListener("change", onMotion);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("lostpointercapture", onPointerCancel);
      scheme.removeEventListener("change", onTheme);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("keydown", onKeydown);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      if (mounts.get(canvas) === api) mounts.delete(canvas);
    },
  };
  mounts.set(canvas, api);
  schedule();
  return api;
}

/** The mount for a canvas, or undefined. */
export function getGlobe(canvas) {
  return mounts.get(canvas);
}

/** Mount every canvas[data-sd-globe] under root that is not mounted yet. */
export function initGlobe(root = document) {
  for (const canvas of root.querySelectorAll("canvas[data-sd-globe]")) {
    if (mounts.has(canvas)) continue;
    const view = String(canvas.dataset.sdGlobeView ?? "").split(",").map(Number);
    mountGlobe(canvas, {
      spin: canvas.dataset.sdGlobe === "spin",
      graticule: true,
      interactive: !("sdGlobeStatic" in canvas.dataset),
      view: view.length === 3 && view.every(Number.isFinite) ? { lat: view[0], lon: view[1], zoom: view[2] } : undefined,
    });
  }
}

export function onGlobeClick(event) {
  const button = event.target.closest("[data-sd-globe-zoom]");
  if (!button) return;
  const canvas = document.getElementById(button.getAttribute("aria-controls") ?? "");
  const globe = canvas && getGlobe(canvas);
  if (!globe) return;
  const action = button.dataset.sdGlobeZoom;
  if (action === "in") globe.zoomBy(1.25);
  if (action === "out") globe.zoomBy(1 / 1.25);
  if (action === "reset") globe.reset();
}
