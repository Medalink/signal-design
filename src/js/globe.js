/**
 * sd-globe: a flat, square-styled globe of points and routes, drawn on a
 * canvas with Canvas 2D in a perspective projection: the camera sits 4.5
 * sphere radii out on the view axis, so the silhouette keeps exactly the
 * radius the orthographic disc had. Land comes from a Natural Earth 1:50m
 * mask at 0.375 degrees (src/js/globe/land-50m.js), sampled into point clouds by
 * src/js/globe/cloud.js. By default the sphere is shaded with three flat light
 * bands from a fixed view-space light over a 0.75 degree lattice of land
 * squares; arcs are great-circle lines lifted above the surface, points are
 * squares, and every color is a theme token.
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
 * Opt-in layers for a control room: `atmosphere` (the orbital look: a corona
 * and limb light in rimTone around a smoothly shaded ocean, land as a
 * Fibonacci stipple with lit 1:50m shorelines, and glowing nodes), `backside`
 * (the far hemisphere seen through the sphere), `coast` (lit shorelines),
 * geodesic `rings` on the surface, `mesh` and `stream` arcs, `borders`
 * (Natural Earth 1:50m country lines, src/js/globe/borders-50m.js), `cities`
 * (the 640 most populous places as lights, the largest bloomed,
 * src/js/globe/cities-50m.js), and `sweep()`, a wavefront that crosses the
 * whole sphere. Glows are radial sprites cached per
 * token color, added with "lighter" on dark themes. `project()`,
 * `projectLatLon()` and `geometry()` give CSS pixels for DOM callouts.
 *
 * Still by default. The spin, the active-arc pulses, ring ripples, streams and
 * sweeps stop while dragged, while the tab is hidden, while the canvas is off
 * screen, and under prefers-reduced-motion.
 */
import { ORBIT_STRIDE, borderLines, cityLights, createStipple, hash, landLattice, orbitCloud } from "./globe/cloud.js";

const RAD = Math.PI / 180;
const TONES = { accent: "--sd-accent", success: "--sd-success", danger: "--sd-danger", warning: "--sd-warning", pending: "--sd-pending", extra: "--sd-extra" };
const SPIN_RATE = 6;
const RADIUS_SCALE = 0.92;
const PULSE_PERIOD = 2.4;
const ARC_STEP = 2 * RAD;
const VIEW_DIST = 4.5;
const VIEW_F = Math.sqrt(VIEW_DIST * VIEW_DIST - 1);
const HORIZON = 1 / VIEW_DIST;
const LIGHT = [0.55, 0.6];
const CAP_STEPS = 96;
const SWEEP_BAND = 14 * RAD;
const ORBIT_SWEEP_BAND = 22 * RAD;
const SWEEP_LEAD = 4 * RAD;
const SWEEP_DURATION = 1600;
const STREAM_DENSITY = 8;
const ORBIT_FULL_RADIUS = 150;
const ORBIT_BACK_SHARE = 0.5;
const ORBIT_LIGHT = (() => {
  const len = Math.hypot(LIGHT[0], LIGHT[1], 0.9);
  return [LIGHT[0] / len, LIGHT[1] / len, 0.9 / len];
})();
const FLAT = { lit: 0, mid: 1, dim: 2, coast: 3, back: 4, sweep: 5 };
const ORBIT = { land: 0, coastDim: 4, coastLit: 5, ocean: 6, back: 7, lead: 8, band: 9, swept: 10, sweptCoast: 11 };
const ORBIT_LAND_ALPHA = [0.18, 0.34, 0.56, 0.86];
const CITY = { lit: 0, limb: 1, metro: 2, swept: 3 };
const METRO_WEIGHT = 0.72;
const stipple = createStipple(12);
const lights = createStipple(4);

function toVec(lat, lon) {
  const la = lat * RAD, lo = lon * RAD, c = Math.cos(la);
  return [c * Math.cos(lo), Math.sin(la), c * Math.sin(lo)];
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function normalize(a) {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
}

function capBasis(lat, lon) {
  const n = toVec(lat, lon);
  const u = normalize(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  return { n, u, v: cross(n, u) };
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

function finiteOr(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function clampView(view) {
  return {
    lat: Math.max(-85, Math.min(85, finiteOr(view.lat, 0))),
    lon: wrapLon(finiteOr(view.lon, 0)),
    zoom: Math.max(1, Math.min(6, finiteOr(view.zoom, 1))),
  };
}

function clampRadiusScale(scale) {
  return Math.max(0.3, Math.min(1, finiteOr(scale, RADIUS_SCALE)));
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
  const ends = cross(path[0], path[path.length - 1]);
  const normal = Math.hypot(ends[0], ends[1], ends[2]) > 1e-6 ? normalize(ends) : capBasis(from.lat, from.lon).u;
  return { spec, samples, normal, span: total / Math.PI };
}

function pointMap(points) {
  return new Map((points ?? []).map((p) => [p.id, p]));
}

function buildRing(spec) {
  return { spec, ...capBasis(spec.lat, spec.lon), angle: Math.max(0.5, Math.min(90, finiteOr(spec.radiusDeg, 8))) * RAD };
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

const partsCache = new Map();
function partsOf(color) {
  let d = partsCache.get(color);
  if (!d) {
    d = colorParts(color);
    partsCache.set(color, d);
  }
  return d;
}

function withAlpha(color, alpha) {
  const d = partsOf(color);
  return `rgba(${d[0]}, ${d[1]}, ${d[2]}, ${(alpha * d[3]) / 255})`;
}

function mix(a, b, t, alpha = 1) {
  const p = partsOf(a), r = partsOf(b);
  const at = (k) => Math.round(p[k] + (r[k] - p[k]) * t);
  return `rgba(${at(0)}, ${at(1)}, ${at(2)}, ${(alpha * (p[3] + (r[3] - p[3]) * t)) / 255})`;
}

const SPRITE = 64;
const sprites = new Map();
function spriteOf(color) {
  let sprite = sprites.get(color);
  if (sprite) return sprite;
  if (sprites.size > 32) sprites.clear();
  sprite = document.createElement("canvas");
  sprite.width = sprite.height = SPRITE;
  const g = sprite.getContext("2d");
  const half = SPRITE / 2;
  const fill = g.createRadialGradient(half, half, 0, half, half, half);
  fill.addColorStop(0, withAlpha(color, 1));
  fill.addColorStop(0.35, withAlpha(color, 0.35));
  fill.addColorStop(1, withAlpha(color, 0));
  g.fillStyle = fill;
  g.fillRect(0, 0, SPRITE, SPRITE);
  sprites.set(color, sprite);
  return sprite;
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
    tone2: read("--sd-tone-2"),
    tone3: read("--sd-tone-3"),
    sphere,
    dots,
    dark: luminanceOf(sphere[2]) < 0.5,
    silhouette,
    mono: read("--sd-font-data") || read("--sd-font-sans") || "sans-serif",
    tones,
  };
}

const mounts = new WeakMap();

/**
 * Mount a globe on a canvas. Options and the returned mount are typed in
 * index.d.ts (GlobeOptions, GlobeMount).
 * @param {HTMLCanvasElement} canvas
 * @param {import("./index.js").GlobeOptions} [options]
 */
export function mountGlobe(canvas, options = {}) {
  mounts.get(canvas)?.destroy();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const state = {
    view: clampView({ lat: 20, lon: 0, zoom: 1, ...options.view }),
    points: pointMap(options.points),
    arcSpecs: options.arcs ?? [],
    arcs: [],
    rings: (options.rings ?? []).map(buildRing),
    selected: options.selected ?? null,
    hover: null,
    spin: !!options.spin,
    spinRate: finiteOr(options.spinRate, SPIN_RATE),
    radiusScale: clampRadiusScale(options.radiusScale),
    graticule: options.graticule !== false,
    interactive: options.interactive !== false,
    atmosphere: !!options.atmosphere,
    backside: !!options.backside,
    coast: !!options.coast,
    borders: !!options.borders,
    cities: !!options.cities,
    rimTone: options.rimTone ?? null,
    autoLabels: options.autoLabels !== false,
    label: options.label ?? canvas.getAttribute("aria-label") ?? "Globe",
    motion: "still",
    sweep: null,
  };
  const home = { ...state.view };
  const tokens = readTokens(canvas);
  let tokensDirty = true;
  const scheme = matchMedia("(prefers-color-scheme: light)");
  let width = 0, height = 0, dpr = 1;
  let clock = 0;
  let fly = null;
  let sweepSeq = 0;
  let raf = 0;
  let last = 0;
  let ticking = false;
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

  function cssWidth() {
    return width || canvas.clientWidth;
  }

  function cssHeight() {
    return height || canvas.clientHeight;
  }

  function radiusCss() {
    return (Math.min(cssWidth(), cssHeight()) / 2) * state.radiusScale * state.view.zoom;
  }

  function screenOf(v) {
    syncTrig();
    rotate(v[0], v[1], v[2], q);
    const p = (radiusCss() * VIEW_F) / (VIEW_DIST - q[2]);
    return { x: cssWidth() / 2 - q[0] * p, y: cssHeight() / 2 - q[1] * p, visible: q[2] > HORIZON, z: q[2] };
  }

  function rebuildArcs() {
    state.arcs = state.arcSpecs.map((spec) => buildArc(spec, state.points)).filter(Boolean);
  }
  rebuildArcs();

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

  function moving(arc) {
    const style = arc.spec.style ?? "route";
    return style === "stream" ? arc.spec.state !== "cut" : style === "route" && arc.spec.state === "active";
  }

  function animating() {
    if (motionOf() !== "still") return true;
    if (reduced.matches) return false;
    return !!state.sweep || state.rings.some((r) => r.spec.pulse) || state.arcs.some(moving);
  }

  function running() {
    return onScreen && !document.hidden;
  }

  function schedule() {
    if (!raf && !destroyed && running()) {
      if (!ticking) last = 0;
      raf = requestAnimationFrame(tick);
    }
  }

  function finishSweep(sweep = state.sweep) {
    if (!sweep || state.sweep !== sweep) return;
    clearTimeout(sweep.timer);
    state.sweep = null;
    schedule();
    sweep.onComplete?.();
  }

  function tick(now) {
    raf = 0;
    ticking = true;
    try {
      frame(now);
    } finally {
      ticking = false;
    }
    if (!raf) last = 0;
  }

  function frame(now) {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    state.motion = motionOf();
    if (running()) {
      if (state.motion === "spin") {
        state.view.lon = wrapLon(state.view.lon - state.spinRate * dt);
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
      if (!reduced.matches) clock += dt;
    }
    draw(now);
    if (viewDirty) {
      viewDirty = false;
      canvas.dispatchEvent(new CustomEvent("sd:globe-view", { detail: { ...state.view }, bubbles: true }));
    }
    if (state.sweep && now - state.sweep.start >= state.sweep.duration) finishSweep(state.sweep);
    if (animating()) schedule();
  }

  let bodyCache = null;

  function cachedOrbitBody(w, h, radius, rim) {
    const key = [w, h, radius, rim, tokens.fg, tokens.tone2, ...tokens.sphere].join("|");
    if (bodyCache?.key === key) return bodyCache.layer;
    const layer = bodyCache?.layer ?? document.createElement("canvas");
    layer.width = w;
    layer.height = h;
    const g = layer.getContext("2d");
    const ox = w / 2, oy = h / 2;
    const outer = Math.min(radius * 1.14, Math.hypot(ox - 2.5, oy - 2.5) - 2);
    const dark = tokens.dark;
    if (outer > radius) {
      const corona = g.createRadialGradient(ox, oy, radius * 0.96, ox, oy, outer);
      corona.addColorStop(0, mix(rim, tokens.fg, 0.55, dark ? 0.3 : 0.16));
      corona.addColorStop(0.3, mix(rim, tokens.fg, 0.3, dark ? 0.1 : 0.06));
      corona.addColorStop(1, withAlpha(rim, 0));
      g.fillStyle = corona;
      g.fillRect(0, 0, w, h);
    }
    const length = Math.hypot(LIGHT[0], LIGHT[1]);
    const litX = ox - (LIGHT[0] / length) * 0.34 * radius, litY = oy - (LIGHT[1] / length) * 0.34 * radius;
    g.save();
    g.beginPath();
    g.arc(ox, oy, radius, 0, 2 * Math.PI);
    g.clip();
    g.clearRect(0, 0, w, h);
    const body = g.createRadialGradient(litX, litY, 0, litX, litY, radius * 1.4);
    if (dark) {
      body.addColorStop(0, tokens.sphere[1]);
      body.addColorStop(1, tokens.sphere[0]);
    } else {
      body.addColorStop(0, tokens.tone2);
      body.addColorStop(0.55, tokens.sphere[2]);
      body.addColorStop(1, tokens.sphere[0]);
    }
    g.fillStyle = body;
    g.fillRect(0, 0, w, h);
    const tint = g.createRadialGradient(litX, litY, 0, litX, litY, radius * 1.35);
    tint.addColorStop(0, mix(rim, tokens.fg, 0.3, dark ? 0.11 : 0.06));
    tint.addColorStop(0.55, withAlpha(rim, dark ? 0.045 : 0.025));
    tint.addColorStop(1, withAlpha(rim, 0));
    g.fillStyle = tint;
    g.fillRect(0, 0, w, h);
    const limb = g.createRadialGradient(ox, oy, radius * 0.62, ox, oy, radius);
    const lift = dark ? 1 : 0.5;
    limb.addColorStop(0, withAlpha(rim, 0));
    limb.addColorStop(0.55, withAlpha(rim, 0.04 * lift));
    limb.addColorStop(0.85, mix(rim, tokens.fg, 0.3, 0.14 * lift));
    limb.addColorStop(0.96, mix(rim, tokens.fg, 0.6, 0.34 * lift));
    limb.addColorStop(1, mix(rim, tokens.fg, 0.7, 0.55 * lift));
    g.fillStyle = limb;
    g.fillRect(0, 0, w, h);
    g.restore();
    bodyCache = { key, layer };
    return layer;
  }

  function draw(now) {
    if (destroyed) return;
    if (tokensDirty) {
      Object.assign(tokens, readTokens(canvas));
      tokensDirty = false;
    }
    const cssW = canvas.clientWidth, cssH = canvas.clientHeight;
    if (cssW <= 0 || cssH <= 0) return;
    const scale = Math.min(2, devicePixelRatio || 1);
    if (cssW !== width || cssH !== height || scale !== dpr) {
      width = cssW; height = cssH; dpr = scale;
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      viewDirty = true;
    }
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    if (!w || !h) return;
    const cx = w / 2, cy = h / 2;
    const radius = radiusCss() * dpr;
    syncTrig();
    const px = (v) => cx - (v[0] * radius * VIEW_F) / (VIEW_DIST - v[2]);
    const py = (v) => cy - (v[1] * radius * VIEW_F) / (VIEW_DIST - v[2]);
    const snap = (v) => Math.round(v);
    const toneOf = (tone, fallback) => tokens.tones[tone] || fallback;

    const bodyDir = Math.hypot(LIGHT[0], LIGHT[1]);
    const dirX = -LIGHT[0] / bodyDir, dirY = -LIGHT[1] / bodyDir;
    const midX = cx + dirX * 0.22 * radius, midY = cy + dirY * 0.22 * radius, midR2 = radius * radius;
    const litX = cx + dirX * 0.34 * radius, litY = cy + dirY * 0.34 * radius, litR2 = 0.78 * 0.78 * radius * radius;
    const rim = toneOf(state.rimTone, tokens.fg);
    const orbital = state.atmosphere;
    const dark = tokens.dark;
    const glowMode = dark ? "lighter" : "source-over";

    const sweep = state.sweep && !reduced.matches ? state.sweep : null;
    const sweepAngle = sweep ? Math.min(1, Math.max(0, (now - sweep.start) / sweep.duration)) * Math.PI : 0;
    const sweepOuter = Math.cos(sweepAngle);
    const sweepInner = Math.cos(Math.max(0, sweepAngle - (orbital ? ORBIT_SWEEP_BAND : SWEEP_BAND)));
    const sweepLead = Math.cos(Math.max(0, sweepAngle - SWEEP_LEAD));
    const faceScale = 1 / (1 - HORIZON);

    if (orbital) collectOrbit();
    else collectLattice();

    function collectLattice() {
      const { vecs, coast } = landLattice();
      stipple.reset(vecs.length / 3);
      const dotSide = Math.max(1, (radius / dpr) * 0.0065) * dpr;
      const backSide = dotSide * 0.5;
      for (let i = 0, k = 0; i < vecs.length; i += 3, k++) {
        const x = vecs[i], y = vecs[i + 1], z = vecs[i + 2];
        const rx = x * cs + z * ss;
        const rz = -x * ss + z * cs;
        const qy = y * ct - rz * st;
        const qz = y * st + rz * ct;
        const p = (radius * VIEW_F) / (VIEW_DIST - qz);
        const sx = cx - rx * p, sy = cy - qy * p;
        if (qz <= HORIZON) {
          if (state.backside && backSide >= 0.5) stipple.push(FLAT.back, sx, sy, backSide);
          continue;
        }
        const side = dotSide * (0.35 + 0.65 * (qz - HORIZON) * faceScale);
        if (side < 0.5) continue;
        if (sweep) {
          const c = x * sweep.n[0] + y * sweep.n[1] + z * sweep.n[2];
          if (c > sweepOuter && c <= sweepInner) {
            stipple.push(FLAT.sweep, sx, sy, side);
            continue;
          }
        }
        if (state.coast && coast[k]) {
          stipple.push(FLAT.coast, sx, sy, side);
          continue;
        }
        const inLit = (sx - litX) * (sx - litX) + (sy - litY) * (sy - litY) < litR2;
        stipple.push(inLit ? FLAT.lit : (sx - midX) * (sx - midX) + (sy - midY) * (sy - midY) < midR2 ? FLAT.mid : FLAT.dim, sx, sy, side);
      }
    }

    function collectOrbit() {
      const cloud = orbitCloud();
      const d = cloud.data;
      stipple.reset(cloud.length);
      const radiusCssNow = radius / dpr;
      const keep = Math.min(1, Math.max(0.3, (radiusCssNow / ORBIT_FULL_RADIUS) ** 2));
      const dot = Math.min(1.7, Math.max(1, radiusCssNow * 0.0055)) * dpr;
      const [lx, ly, lz] = ORBIT_LIGHT;
      for (let i = 0; i < cloud.length; i++) {
        const o = i * ORBIT_STRIDE;
        const kind = i < cloud.interior ? 0 : i < cloud.coast ? 1 : 2;
        const rank = d[o + 4];
        if (kind !== 1 && rank > keep) continue;
        const x = d[o], y = d[o + 1], z = d[o + 2];
        const rx = x * cs + z * ss;
        const rz = -x * ss + z * cs;
        const qy = y * ct - rz * st;
        const qz = y * st + rz * ct;
        const p = (radius * VIEW_F) / (VIEW_DIST - qz);
        const sx = cx - rx * p, sy = cy - qy * p;
        if (qz <= HORIZON) {
          if (state.backside && kind === 1 && rank < ORBIT_BACK_SHARE) stipple.push(ORBIT.back, sx, sy, dot * 0.7);
          continue;
        }
        const depth = (qz - HORIZON) * faceScale;
        const side = dot * (kind === 1 ? 1.1 : kind === 2 ? 0.8 : 1) * (0.6 + 0.4 * depth);
        if (sweep) {
          const c = x * sweep.n[0] + y * sweep.n[1] + z * sweep.n[2];
          if (c > sweepOuter) {
            const batch = c <= sweepLead ? ORBIT.lead : c <= sweepInner ? ORBIT.band : kind === 1 ? ORBIT.sweptCoast : ORBIT.swept;
            stipple.push(batch, sx, sy, side);
            continue;
          }
        }
        if (kind === 2) {
          stipple.push(ORBIT.ocean, sx, sy, side);
          continue;
        }
        const lambert = Math.max(0, rx * lx + qy * ly + qz * lz);
        const shade = 0.3 + 0.7 * lambert + 0.4 * (1 - depth) ** 3;
        if (kind === 1) {
          stipple.push(shade > 0.6 ? ORBIT.coastLit : ORBIT.coastDim, sx, sy, side);
          continue;
        }
        stipple.push(ORBIT.land + Math.min(3, Math.floor(d[o + 3] * shade * 4)), sx, sy, side * (0.8 + 0.4 * d[o + 3]));
      }
    }

    const bloom = (x, y, r, color, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.drawImage(spriteOf(color), x - r, y - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    };

    if (orbital) {
      ctx.drawImage(cachedOrbitBody(w, h, radius, rim), 0, 0);
    } else {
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
    }
    if (state.backside) {
      if (orbital) stipple.fill(ctx, ORBIT.back, tokens.fg, dark ? 0.2 : 0.14, true);
      else stipple.fill(ctx, FLAT.back, tokens.fg, dark ? 0.14 : 0.1);
    }
    if (tokens.silhouette) {
      ctx.strokeStyle = tokens.line;
      ctx.lineWidth = dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
      ctx.stroke();
    }

    const arcAt = (s, t, out) => {
      const at = Math.max(0, Math.min(1, t)) * (s.length / 4 - 1);
      const i = Math.floor(at) * 4;
      const f = at - Math.floor(at);
      const j = Math.min(i + 4, s.length - 4);
      const alt = s[i + 3] + (s[j + 3] - s[i + 3]) * f;
      out[0] = (s[i] + (s[j] - s[i]) * f) * alt;
      out[1] = (s[i + 1] + (s[j + 1] - s[i + 1]) * f) * alt;
      out[2] = (s[i + 2] + (s[j + 2] - s[i + 2]) * f) * alt;
      return out;
    };
    const shown = () => q[2] > HORIZON || (Math.sqrt(q[0] * q[0] + q[1] * q[1]) * VIEW_F) / (VIEW_DIST - q[2]) >= 1;
    const lifted = [0, 0, 0];
    const arcPoint = (s, t) => {
      arcAt(s, t, lifted);
      rotate(lifted[0], lifted[1], lifted[2], q);
      return shown();
    };
    const streamPoint = (arc, t, offset) => {
      arcAt(arc.samples, t, lifted);
      const n = arc.normal;
      rotate(lifted[0] + n[0] * offset, lifted[1] + n[1] * offset, lifted[2] + n[2] * offset, q);
      return shown();
    };
    const traceArc = (s, front) => {
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i < s.length; i += 4) {
        rotate(s[i] * s[i + 3], s[i + 1] * s[i + 3], s[i + 2] * s[i + 3], q);
        if (shown() !== front) {
          pen = false;
          continue;
        }
        const x = snap(px(q)), y = snap(py(q));
        pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        pen = true;
      }
    };
    const traceCap = (cap, angle) => {
      const cr = Math.cos(angle), sr = Math.sin(angle);
      const { n, u, v } = cap;
      let pen = false;
      for (let k = 0; k <= CAP_STEPS; k++) {
        const t = (k / CAP_STEPS) * 2 * Math.PI;
        const ca = Math.cos(t) * sr, sa = Math.sin(t) * sr;
        rotate(n[0] * cr + u[0] * ca + v[0] * sa, n[1] * cr + u[1] * ca + v[1] * sa, n[2] * cr + u[2] * ca + v[2] * sa, q);
        if (q[2] > HORIZON) {
          const x = px(q), y = py(q);
          pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          pen = true;
        } else pen = false;
      }
    };
    const meshTone = orbital ? mix(tokens.fg, rim, 0.35) : tokens.subtle;

    if (state.backside) {
      ctx.lineWidth = 0.8 * dpr;
      ctx.globalAlpha = dark ? 0.16 : 0.12;
      for (const arc of state.arcs) {
        if (arc.spec.style !== "mesh") continue;
        ctx.strokeStyle = toneOf(arc.spec.tone, meshTone);
        traceArc(arc.samples, false);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    if (state.graticule) {
      ctx.strokeStyle = orbital ? rim : tokens.line;
      ctx.globalAlpha = orbital ? (dark ? 0.07 : 0.08) : 1;
      ctx.lineWidth = dpr;
      ctx.beginPath();
      for (let lon = -180; lon < 180; lon += 30) {
        let pen = false;
        for (let lat = -90; lat <= 90; lat += 3) {
          rotate(...toVec(lat, lon), q);
          if (q[2] > HORIZON) {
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
          if (q[2] > HORIZON) {
            const x = snap(px(q)), y = snap(py(q));
            pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            pen = true;
          } else pen = false;
        }
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const sweepTone = sweep ? toneOf(sweep.tone, tokens.tones.success) : null;
    if (orbital) {
      stipple.fill(ctx, ORBIT.ocean, mix(tokens.fg, rim, 0.5), dark ? 0.3 : 0.22, true);
      const landTone = mix(tokens.fg, rim, 0.12);
      for (let b = 0; b < 4; b++) stipple.fill(ctx, ORBIT.land + b, landTone, ORBIT_LAND_ALPHA[b], true);
      const coastTone = mix(tokens.fg, rim, 0.18);
      stipple.fill(ctx, ORBIT.coastDim, coastTone, 0.8, true);
      stipple.fill(ctx, ORBIT.coastLit, coastTone, 1, true);
      if (sweep) {
        stipple.fill(ctx, ORBIT.swept, sweepTone, 0.5, true);
        stipple.fill(ctx, ORBIT.sweptCoast, sweepTone, 0.85, true);
        stipple.fill(ctx, ORBIT.band, sweepTone, 1, true);
        stipple.fill(ctx, ORBIT.lead, mix(sweepTone, tokens.fg, 0.55), 1, true);
      }
    } else {
      const interior = (color) => (state.coast && color === tokens.fg ? tokens.subtle : color);
      stipple.fill(ctx, FLAT.lit, interior(tokens.dots[2]));
      stipple.fill(ctx, FLAT.mid, interior(tokens.dots[1]));
      stipple.fill(ctx, FLAT.dim, interior(tokens.dots[0]));
      stipple.fill(ctx, FLAT.coast, tokens.fg);
      if (sweep) stipple.fill(ctx, FLAT.sweep, sweepTone);
    }
    const sweptBy = (x, y, z, region) => {
      if (!sweep) return false;
      const c = x * sweep.n[0] + y * sweep.n[1] + z * sweep.n[2];
      return c > sweepOuter && (region || c <= sweepInner);
    };
    if (state.borders) {
      const { vecs, starts } = borderLines();
      const prev = [0, 0, 0];
      const limb = [0, 0, HORIZON];
      const toLimb = (a, b) => {
        const t = (HORIZON - a[2]) / (b[2] - a[2]);
        const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        const s = Math.sqrt((1 - HORIZON * HORIZON) / (x * x + y * y || 1));
        limb[0] = x * s;
        limb[1] = y * s;
        return limb;
      };
      const traceBorders = (lit) => {
        ctx.beginPath();
        for (let line = 0; line + 1 < starts.length; line++) {
          let pen = false, beforeLit = false;
          for (let k = starts[line]; k < starts[line + 1]; k++) {
            const o = k * 3;
            rotate(vecs[o], vecs[o + 1], vecs[o + 2], q);
            const nowLit = sweptBy(vecs[o], vecs[o + 1], vecs[o + 2], orbital);
            const front = q[2] > HORIZON, before = prev[2] > HORIZON;
            if (k > starts[line] && (front || before) && (beforeLit && nowLit) === lit) {
              if (front && before) {
                if (!pen) ctx.moveTo(px(prev), py(prev));
                ctx.lineTo(px(q), py(q));
                pen = true;
              } else if (before) {
                if (!pen) ctx.moveTo(px(prev), py(prev));
                const edge = toLimb(prev, q);
                ctx.lineTo(px(edge), py(edge));
                pen = false;
              } else {
                const edge = toLimb(prev, q);
                ctx.moveTo(px(edge), py(edge));
                ctx.lineTo(px(q), py(q));
                pen = true;
              }
            } else pen = false;
            beforeLit = nowLit;
            prev[0] = q[0];
            prev[1] = q[1];
            prev[2] = q[2];
          }
        }
      };
      ctx.lineJoin = "round";
      ctx.lineWidth = 0.75 * dpr;
      ctx.strokeStyle = orbital ? mix(tokens.fg, rim, 0.12) : tokens.fg;
      ctx.globalAlpha = dark ? (orbital ? 0.34 : 0.24) : 0.24;
      traceBorders(false);
      ctx.stroke();
      if (sweep) {
        ctx.strokeStyle = sweepTone;
        ctx.globalAlpha = 0.8;
        traceBorders(true);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.lineJoin = "miter";
    }
    if (state.cities) {
      const d = cityLights();
      const count = d.length / 4;
      lights.reset(count);
      const unit = Math.min(1.5, Math.max(0.75, radius / dpr / 260)) * dpr;
      const glowTone = orbital ? mix(tokens.fg, rim, 0.3) : tokens.fg;
      ctx.globalCompositeOperation = glowMode;
      for (let k = 0; k < count; k++) {
        const o = k * 4;
        const x = d[o], y = d[o + 1], z = d[o + 2], weight = d[o + 3];
        rotate(x, y, z, q);
        if (q[2] <= HORIZON) continue;
        const depth = (q[2] - HORIZON) * faceScale;
        const sx = px(q), sy = py(q);
        const metro = weight >= METRO_WEIGHT;
        const near = 0.5 + 0.5 * depth;
        if (dark && metro) bloom(sx, sy, (9 + (7 * (weight - METRO_WEIGHT)) / (1 - METRO_WEIGHT)) * unit * near, glowTone, 0.6 * near);
        else if (dark) bloom(sx, sy, (3.5 + (2.5 * weight) / METRO_WEIGHT) * unit * near, glowTone, 0.3 * near);
        const side = (metro ? 2.2 + 0.6 * weight : 1.3 + (0.8 * weight) / METRO_WEIGHT) * unit * (0.7 + 0.3 * depth);
        const batch = sweptBy(x, y, z) ? CITY.swept : metro ? CITY.metro : depth < 0.35 ? CITY.limb : CITY.lit;
        lights.push(batch, sx, sy, side);
      }
      ctx.globalCompositeOperation = "source-over";
      lights.fill(ctx, CITY.limb, tokens.fg, dark ? 0.5 : 0.3);
      lights.fill(ctx, CITY.lit, tokens.fg, dark ? 0.9 : 0.5);
      lights.fill(ctx, CITY.metro, tokens.fg, dark ? 1 : 0.75);
      if (sweep) lights.fill(ctx, CITY.swept, mix(sweepTone, tokens.fg, 0.35), 1);
    }
    if (sweep) {
      ctx.strokeStyle = sweepTone;
      ctx.beginPath();
      traceCap(sweep, sweepAngle);
      ctx.globalCompositeOperation = orbital ? glowMode : "source-over";
      ctx.globalAlpha = orbital ? 0.3 : 0.22;
      ctx.lineWidth = (orbital ? 8 : 6) * dpr;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2 * dpr;
      ctx.stroke();
      ctx.globalCompositeOperation = "source-over";
    }

    if (orbital) {
      ctx.strokeStyle = mix(rim, tokens.fg, 0.55);
      ctx.globalAlpha = dark ? 0.75 : 0.5;
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0, radius - 0.75 * dpr), 0, 2 * Math.PI);
      ctx.stroke();
      ctx.strokeStyle = rim;
      ctx.globalAlpha = dark ? 0.3 : 0.2;
      ctx.lineWidth = dpr;
      const halo = Math.min(radius + 3.5 * dpr, Math.hypot(cx - 2.5, cy - 2.5) - 2 - dpr);
      if (halo > radius) {
        ctx.beginPath();
        ctx.arc(cx, cy, halo, 0, 2 * Math.PI);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    const ripple = reduced.matches ? -1 : (clock / PULSE_PERIOD) % 1;
    for (const ring of state.rings) {
      const tone = toneOf(ring.spec.tone, tokens.tones.accent);
      const centre = screenOf(ring.n);
      if (ring.spec.halo && centre.visible) {
        const x = centre.x * dpr, y = centre.y * dpr;
        const reach = Math.max(6 * dpr, Math.sin(ring.angle) * radius * 0.9);
        if (orbital) {
          ctx.globalCompositeOperation = glowMode;
          bloom(x, y, reach * 1.2, tone, dark ? 0.45 : 0.28);
          bloom(x, y, reach * 0.4, tone, dark ? 0.85 : 0.45);
          bloom(x, y, 8 * dpr, mix(tone, tokens.fg, 0.55), dark ? 0.9 : 0.35);
          ctx.globalCompositeOperation = "source-over";
        } else bloom(x, y, reach, tone, dark ? 0.5 : 0.35);
        const core = Math.round(4 * dpr);
        ctx.fillStyle = tone;
        ctx.fillRect(snap(x) - core / 2, snap(y) - core / 2, core, core);
      }
      ctx.strokeStyle = tone;
      ctx.lineWidth = 1.5 * dpr;
      ctx.setLineDash(ring.spec.dashed ? [4 * dpr, 3 * dpr] : []);
      ctx.beginPath();
      traceCap(ring, ring.angle);
      ctx.stroke();
      ctx.setLineDash([]);
      if (ring.spec.pulse && ripple >= 0) {
        ctx.globalAlpha = Math.pow(1 - ripple, 1.5);
        ctx.lineWidth = dpr;
        ctx.beginPath();
        traceCap(ring, ring.angle * (0.15 + 1.65 * ripple));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";
    const pulse = (clock / PULSE_PERIOD) % 1;
    state.arcs.forEach((arc, index) => {
      const s = arc.samples;
      const { style = "route", state: arcState, tone } = arc.spec;
      ctx.setLineDash([]);
      if (style === "mesh") {
        ctx.strokeStyle = arcState === "cut" ? tokens.tones.danger : toneOf(tone, meshTone);
        ctx.lineWidth = 0.8 * dpr;
        if (arcState === "cut" || arcState === "pending") ctx.setLineDash([3 * dpr, 3 * dpr]);
        ctx.globalAlpha = 0.6;
        traceArc(s, true);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.setLineDash([]);
        return;
      }
      if (style === "stream") {
        if (arcState === "cut") {
          ctx.strokeStyle = tokens.tones.danger;
          ctx.lineWidth = dpr;
          ctx.setLineDash([3 * dpr, 3 * dpr]);
          ctx.globalAlpha = 0.5;
          traceArc(s, true);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.setLineDash([]);
          return;
        }
        drawStream(arc, index, toneOf(tone, tokens.tones.accent));
        return;
      }
      if (arcState === "pending") {
        ctx.strokeStyle = tokens.subtle;
        ctx.lineWidth = dpr;
        ctx.setLineDash([3 * dpr, 3 * dpr]);
      } else if (arcState === "cut") {
        ctx.strokeStyle = tokens.tones.danger;
        ctx.lineWidth = dpr;
        ctx.setLineDash([3 * dpr, 3 * dpr]);
      } else if (arcState === "active") {
        ctx.strokeStyle = toneOf(tone, tokens.tones.accent);
        ctx.lineWidth = 2 * dpr;
      } else {
        ctx.strokeStyle = tokens.subtle;
        ctx.lineWidth = dpr;
      }
      traceArc(s, true);
      ctx.stroke();
      ctx.setLineDash([]);
      if (arcState === "active" && !reduced.matches && arcPoint(s, pulse)) {
        ctx.fillStyle = ctx.strokeStyle;
        const p = 4 * dpr;
        ctx.fillRect(snap(px(q)) - p / 2, snap(py(q)) - p / 2, p, p);
      }
    });

    function drawStream(arc, index, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = dpr;
      ctx.globalAlpha = orbital ? 0.14 : 0.28;
      traceArc(arc.samples, true);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.globalCompositeOperation = orbital ? glowMode : "source-over";
      const count = Math.max(1, Math.min(240, Math.round(finiteOr(arc.spec.particles, 6) * STREAM_DENSITY)));
      const head = (clock * finiteOr(arc.spec.speed, 1)) / PULSE_PERIOD;
      const spread = 0.035 * Math.min(1, arc.span * 2);
      for (let k = 0; k < count; k++) {
        const seed = (index * 409 + k) * 8;
        const lane = ((k % 3) - 1) * 0.5 + (hash(seed) - 0.5) * 0.5;
        const pace = orbital ? 0.96 + 0.08 * hash(seed + 2) : 1;
        const t = (((head * pace + (k + 0.5 * hash(seed + 6)) / count) % 1) + 1) % 1;
        const fade = Math.min(1, t / 0.08, (1 - t) / 0.03);
        const offset = spread * lane * Math.sin(Math.PI * t);
        const bright = 0.45 + 0.55 * hash(seed + 3);
        const base = (0.9 + 1.3 * hash(seed + 4)) * dpr;
        for (let trail = 0; trail < 3; trail++) {
          const at = t - trail * 0.008;
          if (at < 0 || !streamPoint(arc, at, offset)) continue;
          const x = snap(px(q)), y = snap(py(q));
          const alpha = fade * bright * (1 - trail * 0.33);
          if (orbital && trail === 0 && hash(seed + 5) > 0.68) bloom(x, y, 7 * dpr, color, alpha * 0.55);
          const side = Math.max(1, Math.round(base * (1 - trail * 0.25)));
          ctx.globalAlpha = alpha;
          ctx.fillRect(x - side / 2, y - side / 2, side, side);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    const endpoints = new Set();
    for (const arc of state.arcs) {
      if (arc.spec.state !== "active" || (arc.spec.style ?? "route") !== "route") continue;
      endpoints.add(arc.spec.from);
      endpoints.add(arc.spec.to);
    }
    const labels = [];
    for (const [id, point] of state.points) {
      const v = toVec(point.lat, point.lon);
      rotate(v[0], v[1], v[2], q);
      if (q[2] <= HORIZON) continue;
      const x = snap(px(q)), y = snap(py(q));
      const selected = id === state.selected;
      const hovered = id === state.hover;
      const base = Math.max(1, finiteOr(point.size, 5));
      const size = Math.round((selected ? base + 4 : hovered ? base + 2 : base) * dpr);
      const color = toneOf(point.tone, tokens.fg);
      if (point.halo) {
        if (orbital) {
          ctx.globalCompositeOperation = glowMode;
          bloom(x, y, size * 4, mix(color, rim, 0.25), dark ? 0.5 : 0.3);
          bloom(x, y, size * 1.6, color, dark ? 0.8 : 0.4);
          ctx.globalCompositeOperation = "source-over";
        } else bloom(x, y, size * 3, color, dark ? 0.55 : 0.4);
      }
      ctx.fillStyle = color;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      if (selected) {
        const box = size + 8 * dpr;
        ctx.strokeStyle = tokens.tones.accent;
        ctx.lineWidth = dpr;
        ctx.strokeRect(x - box / 2 + 0.5 * dpr, y - box / 2 + 0.5 * dpr, box - dpr, box - dpr);
      }
      if (state.autoLabels && (point.showLabel ?? (selected || hovered || endpoints.has(id)))) {
        labels.push({ x, y, text: point.label ?? id });
      }
    }

    ctx.font = `${Math.round(12 * dpr)}px ${tokens.mono}`;
    ctx.textBaseline = "middle";
    const placed = [];
    for (const item of labels) {
      if (!item.text) continue;
      const tw = ctx.measureText(item.text).width;
      const padX = 4 * dpr, boxW = Math.ceil(tw) + padX * 2, boxH = Math.round(18 * dpr);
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
    return point ? screenOf(toVec(point.lat, point.lon)) : null;
  }

  function hitTest(x, y, limit) {
    let best = null, bestDist = limit;
    for (const id of state.points.keys()) {
      const at = project(id);
      if (!at.visible) continue;
      const dist = Math.hypot(at.x - x, at.y - y);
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
      const degPerPx = (180 * (VIEW_DIST - 1)) / (Math.PI * radiusCss() * VIEW_F);
      state.view.lon = wrapLon(state.view.lon - (event.clientX - drag.x) * degPerPx);
      state.view.lat = Math.max(-85, Math.min(85, state.view.lat + (event.clientY - drag.y) * degPerPx));
      drag = { x: event.clientX, y: event.clientY };
      viewDirty = true;
      schedule();
      return;
    }
    const pos = cssPos(event);
    setHover(hitTest(pos.x, pos.y, 10));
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
          const hit = hitTest(pos.x, pos.y, 10);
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
    const dist = Math.hypot(pos.x - width / 2, pos.y - height / 2);
    if (dist > radiusCss() || !event.deltaY) return;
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
    last = 0;
    schedule();
  });
  const themeObserver = new MutationObserver(onTheme);
  const onVisibility = () => {
    last = 0;
    schedule();
  };
  const onMotion = () => {
    if (fly) set({ view: fly.to });
    fly = null;
    if (reduced.matches) finishSweep();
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
    if ("points" in patch) state.points = pointMap(patch.points);
    if ("arcs" in patch) state.arcSpecs = patch.arcs ?? [];
    if ("points" in patch || "arcs" in patch) rebuildArcs();
    if ("rings" in patch) state.rings = (patch.rings ?? []).map(buildRing);
    if ("view" in patch) {
      fly = null;
      Object.assign(state.view, clampView({ ...state.view, ...patch.view }));
    }
    if ("selected" in patch) state.selected = patch.selected;
    if ("spin" in patch) state.spin = !!patch.spin;
    if ("spinRate" in patch) state.spinRate = finiteOr(patch.spinRate, SPIN_RATE);
    if ("radiusScale" in patch) state.radiusScale = clampRadiusScale(patch.radiusScale);
    if ("graticule" in patch) state.graticule = !!patch.graticule;
    if ("atmosphere" in patch) state.atmosphere = !!patch.atmosphere;
    if ("backside" in patch) state.backside = !!patch.backside;
    if ("coast" in patch) state.coast = !!patch.coast;
    if ("borders" in patch) state.borders = !!patch.borders;
    if ("cities" in patch) state.cities = !!patch.cities;
    if ("rimTone" in patch) state.rimTone = patch.rimTone ?? null;
    if ("autoLabels" in patch) state.autoLabels = patch.autoLabels !== false;
    if ("interactive" in patch) {
      state.interactive = patch.interactive !== false;
      applyAria();
    }
    if ("label" in patch) {
      state.label = patch.label ?? "Globe";
      applyAria();
    }
    viewDirty = viewDirty || "view" in patch || "radiusScale" in patch;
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
    project,
    projectLatLon(lat, lon) {
      return screenOf(toVec(lat, lon));
    },
    geometry() {
      return { cx: cssWidth() / 2, cy: cssHeight() / 2, radius: radiusCss(), width: cssWidth(), height: cssHeight() };
    },
    sweep(options = {}) {
      if (destroyed) return;
      const seq = ++sweepSeq;
      finishSweep();
      if (destroyed || seq !== sweepSeq) return;
      if (reduced.matches) {
        options.onComplete?.();
        return;
      }
      const duration = Math.max(1, finiteOr(options.duration, SWEEP_DURATION));
      const sweep = {
        ...capBasis(finiteOr(options.lat, 0), finiteOr(options.lon, 0)),
        tone: options.tone ?? "success",
        start: performance.now(),
        duration,
        onComplete: options.onComplete,
        timer: 0,
      };
      sweep.timer = setTimeout(() => finishSweep(sweep), duration + 250);
      state.sweep = sweep;
      schedule();
    },
    destroy() {
      destroyed = true;
      bodyCache = null;
      cancelAnimationFrame(raf);
      raf = 0;
      if (state.sweep) clearTimeout(state.sweep.timer);
      state.sweep = null;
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
