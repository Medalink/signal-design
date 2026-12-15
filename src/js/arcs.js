/**
 * sd-arcs: concentric rings, each cut into equal arcs, whose motion says what
 * running work is doing. A state change morphs one motion into the next.
 *
 *   <span class="sd-arcs" data-sd-arcs data-state="think" role="status" aria-label="Thinking"></span>
 *
 * The engine reads data-state (wait, think, work, search, write, step,
 * parallel, progress, done), data-value (0 to 100, progress), data-active
 * (running calls, parallel), data-lines (1 to 6), data-cuts (1 to 8), data-line
 * (flat, bold, hairline, squares, cells, ticks, taper), data-sweep (pinned, spin,
 * ride) and data-paused from the host and never writes them, nor any ARIA. Size
 * and color come from CSS: --sd-arcs-size, color or --tone, and, for a color per
 * ring or a gradient around the rings, --sd-arcs-colors or --sd-arcs-sweep (a
 * comma list of colors; the sweep wins).
 *
 *   import { mountArcs } from "signal-design/js";
 *   const arcs = mountArcs(host);   // arcs.destroy() on teardown
 *
 * Every number the drawing reads glides toward its target on a critically
 * damped spring. It sleeps off screen, while the tab is hidden, and once
 * settled with the clock stopped; under prefers-reduced-motion it holds one
 * frame per state and every change snaps.
 */
const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;
const PACE = 1 / 3;
const MAX_LINES = 6;
const GAP = 0.22;
const TRACK = 0.22;
const TAIL_STEPS = [1, 0.66, 0.4, 0.22];
const FLOOR = 0.18;
const WORK_MIN = 0.15;
const WORK_RUN = 0.68;
const WORK_LAG = 0.32;
const CALL_PACE = [1, 1.4, 0.7, 1.2, 0.9, 1.6];

/** The states a host may name, in the order the engine blends them. */
export const ARC_STATES = ["wait", "think", "work", "search", "write", "step", "parallel", "progress", "done"];

const SWEEPS = ["pinned", "spin", "ride"];
const SWEEP_STOPS = 8;

const onGrid = (x, dpr) => Math.round(x * dpr) / dpr;
const solid = (px, dpr) => Math.max(1 / dpr, onGrid(px, dpr));
const atX = (c, r, angle) => c + Math.sin(angle) * r;
const atY = (c, r, angle) => c - Math.cos(angle) * r;

const onArc = { from: 0, to: 0 };
const lay = { from: 0, to: 0, step: 1, first: 0, last: -1 };

function along(a, lo, hi) {
  onArc.from = a.dir > 0 ? lo - a.tail : a.tail - hi;
  onArc.to = a.dir > 0 ? hi - a.tail : a.tail - lo;
  return onArc;
}

function lattice(a, r, lo, hi, item, period) {
  const { from, to } = along(a, lo, hi);
  const length = a.closed ? TAU * r : a.length * r;
  const step = a.closed ? length / Math.max(1, Math.round(length / period)) : period;
  lay.from = Math.max(0, from * r);
  lay.to = Math.min(length, to * r);
  lay.step = step;
  lay.first = Math.max(0, Math.floor((lay.from - item) / step));
  lay.last = a.closed ? Math.min(Math.round(length / step) - 1, Math.floor(lay.to / step)) : Math.floor(lay.to / step);
  return lay;
}

function band(ctx, g, c, r, lo, hi) {
  ctx.lineWidth = g.stroke;
  ctx.beginPath();
  if (hi - lo >= TAU - 1e-6) ctx.arc(c, c, r, 0, TAU);
  else ctx.arc(c, c, r, lo - HALF_PI, hi - HALF_PI);
  ctx.stroke();
}

function dots(ctx, g, c, r, lo, hi, a) {
  const side = g.stroke;
  const { from, to, step, first, last } = lattice(a, r, lo, hi, side, side * 2);
  const room = a.closed ? Infinity : a.length * r;
  for (let i = first; i <= last; i++) {
    const start = i * step;
    const mid = start + side / 2;
    if (mid < from || mid >= to || start + side > room + 1e-6) continue;
    const angle = a.tail + (a.dir * mid) / r;
    ctx.fillRect(onGrid(atX(c, r, angle) - side / 2, g.dpr), onGrid(atY(c, r, angle) - side / 2, g.dpr), side, side);
  }
}

function cells(ctx, g, c, r, lo, hi, a) {
  const cell = g.stroke * 2.4;
  const { from, to, step, first, last } = lattice(a, r, lo, hi, cell, g.stroke * 3.25);
  ctx.lineWidth = g.stroke;
  ctx.beginPath();
  for (let i = first; i <= last; i++) {
    const x0 = Math.max(i * step, from);
    const x1 = Math.min(i * step + cell, to);
    if (x1 - x0 < 0.05) continue;
    const a0 = a.tail + (a.dir * (a.dir > 0 ? x0 : x1)) / r - HALF_PI;
    const a1 = a.tail + (a.dir * (a.dir > 0 ? x1 : x0)) / r - HALF_PI;
    ctx.moveTo(c + Math.cos(a0) * r, c + Math.sin(a0) * r);
    ctx.arc(c, c, r, a0, a1);
  }
  ctx.stroke();
}

function ticks(ctx, g, c, r, lo, hi, a) {
  const width = g.stroke;
  const half = g.pitch * 0.275;
  const { from, to, step, first, last } = lattice(a, r, lo, hi, width, Math.max(3, g.s / 22));
  const room = a.closed ? Infinity : a.length * r;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = first; i <= last; i++) {
    const start = i * step;
    const mid = start + width / 2;
    if (mid < from || mid >= to || start + width > room + 1e-6) continue;
    const angle = a.tail + (a.dir * mid) / r;
    ctx.moveTo(atX(c, r - half, angle), atY(c, r - half, angle));
    ctx.lineTo(atX(c, r + half, angle), atY(c, r + half, angle));
  }
  ctx.stroke();
}

function taper(ctx, g, c, r, lo, hi, a) {
  if (a.closed) return band(ctx, g, c, r, lo, hi);
  const { from, to } = along(a, lo, hi);
  for (let q = 0; q < TAIL_STEPS.length; q++) {
    const x0 = Math.max((a.length * (TAIL_STEPS.length - 1 - q)) / TAIL_STEPS.length, from);
    const x1 = Math.min((a.length * (TAIL_STEPS.length - q)) / TAIL_STEPS.length, to);
    if (x1 - x0 <= 0 || (x1 - x0) * r < 0.05) continue;
    const a0 = a.tail + a.dir * (a.dir > 0 ? x0 : x1);
    const a1 = a.tail + a.dir * (a.dir > 0 ? x1 : x0);
    ctx.lineWidth = solid(g.stroke * (1 - q / TAIL_STEPS.length), g.dpr);
    ctx.beginPath();
    ctx.arc(c, c, r, a0 - HALF_PI, a1 - HALF_PI);
    ctx.stroke();
  }
}

const LINES = {
  flat: {
    size(s, dpr, g) {
      g.stroke = Math.max(1, onGrid(s / 72, dpr));
      g.pitch = Math.max(g.stroke * 3, s * 0.075);
      g.reach = g.stroke / 2;
    },
    span: band,
  },
  bold: {
    size(s, dpr, g) {
      g.stroke = onGrid(Math.max(2, s / 22), dpr);
      g.pitch = g.stroke * 2;
      g.reach = g.stroke / 2;
    },
    span: band,
  },
  hairline: {
    size(s, dpr, g) {
      g.stroke = 1;
      g.pitch = Math.max(4, s * 0.05);
      g.reach = 0.5;
    },
    span: band,
  },
  squares: {
    upright: true,
    size(s, dpr, g) {
      g.stroke = onGrid(Math.max(2, s / 36), dpr);
      g.pitch = Math.max(g.stroke * 2.5, s * 0.075);
      g.reach = g.stroke / 2;
    },
    span: dots,
  },
  cells: {
    size(s, dpr, g) {
      g.stroke = onGrid(Math.max(2, s / 36), dpr);
      g.pitch = Math.max(g.stroke * 2.5, s * 0.075);
      g.reach = g.stroke / 2;
    },
    span: cells,
  },
  ticks: {
    size(s, dpr, g) {
      g.stroke = Math.max(1, onGrid(s / 72, dpr));
      g.pitch = Math.max(g.stroke * 4, s * 0.09);
      g.reach = g.pitch * 0.275;
    },
    span: ticks,
  },
  taper: {
    size(s, dpr, g) {
      g.stroke = onGrid(Math.max(1, s / 26), dpr);
      g.pitch = Math.max(g.stroke * 2.5, s * 0.075);
      g.reach = g.stroke / 2;
    },
    span: taper,
  },
};

/** The line styles a host may name in data-line. */
export const ARC_LINES = Object.keys(LINES);

function splitColors(raw) {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= raw.length; i++) {
    const ch = raw[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (i === raw.length || (ch === "," && depth === 0)) {
      const part = raw.slice(start, i).trim();
      if (part) out.push(part);
      start = i + 1;
    }
  }
  return out;
}

const REDUCED_MOTION_CLOCK = [0.1, 0.1, 0.25, 1.4, 0.25, 0.12, 0.35, 0.2, 0.1];

const LOCK_CLICKS = [
  [1, 2, -1, 2],
  [-2, 1, 2, -1],
  [2, -1, 1, 1],
  [-1, 2, -2, 2],
  [2, -2, 1, -1],
  [-1, 1, -1, 2],
];

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const clamp01 = (x) => clamp(x, 0, 1);
const smooth = (x) => x * x * (3 - 2 * x);
const easeOut = (x) => 1 - (1 - x) ** 3;
const easeInOut = (x) => (x < 0.5 ? 16 * x ** 5 : 1 - (2 - 2 * x) ** 5 / 2);

class Glide {
  constructor(x, ms) {
    this.x = this.t = x;
    this.v = 0;
    this.ms = ms;
  }
  to(target, ms = this.ms) {
    this.t = target;
    this.ms = ms;
  }
  snap(target = this.t) {
    this.x = this.t = target;
    this.v = 0;
  }
  get settled() {
    return this.x === this.t && this.v === 0;
  }
  step(dt, instant) {
    if (instant) return this.snap();
    const w = 4.5 / (this.ms / 1000);
    const c1 = this.x - this.t;
    const c2 = this.v + w * c1;
    const e = Math.exp(-w * dt);
    this.x = this.t + (c1 + c2 * dt) * e;
    this.v = (c2 - w * (c1 + c2 * dt)) * e;
    if (Math.abs(this.x - this.t) < 1e-3 && Math.abs(this.v) < 1e-3) this.snap();
  }
}

const makePose = () => ({ turn: 0, span: 1, close: 0, lift: 0, tail: 0, dim: 0, litFrom: 0, litTo: 1 });
function resetPose(p) {
  p.turn = p.lift = p.tail = p.dim = p.close = p.litFrom = 0;
  p.span = p.litTo = 1;
  return p;
}

const MOTIONS = {
  wait(ring, clocks, live, pose) {
    pose.turn = ring.dir * TAU * clocks.c * (1 + 0.2 * ring.j);
  },
  think(ring, clocks, live, pose) {
    pose.turn = ring.dir * TAU * clocks.c * 0.75 * (1 + 0.2 * ring.j);
    pose.tail = 1;
  },
  work(ring, clocks, live, pose) {
    const { seg, dir, j } = ring;
    const open = seg * (1 - GAP);
    const cycle = clocks.c * 2 - 0.08 * j;
    const k = Math.floor(cycle);
    const p = cycle - k;
    const head = WORK_MIN * open + seg * smooth(clamp01(p / WORK_RUN));
    const tail = seg * smooth(clamp01((p - WORK_LAG) / WORK_RUN));
    pose.turn = dir * (seg * k + tail);
    pose.span = (head - tail) / open;
  },
  search(ring, clocks, live, pose) {
    const { seg, j } = ring;
    const v = (((clocks.c - 0.04 * j) % 2) + 2) % 2;
    const moves = LOCK_CLICKS[j];
    let moved = 0;
    let lift = 0;
    for (let i = 0; i < moves.length; i++) {
      const x = clamp01((v - 0.25 * i) / 0.1);
      moved += moves[i] * easeInOut(x);
      lift = Math.max(lift, 0.5 * Math.sin(Math.PI * x));
    }
    const align = easeInOut(clamp01((v - 0.95) / 0.25));
    const rest = easeInOut(clamp01((v - 1.6) / 0.2));
    pose.turn = (moved * seg * (1 - align) - ((j * seg) / 2) * align) * (1 - rest);
    pose.lift = Math.max(lift, align * (1 - rest));
  },
  write(ring, clocks, live, pose) {
    const { seg, dir, j } = ring;
    const open = seg * (1 - GAP);
    const cycle = clocks.c * 1.5 - 0.06 * j;
    const k = Math.floor(cycle);
    const p = cycle - k;
    const erase = easeOut(clamp01((p - 0.55) / 0.2));
    const walk = smooth(clamp01((p - 0.75) / 0.25));
    pose.span = easeOut(clamp01(p / 0.2)) * (1 - erase);
    pose.turn = dir * (seg * k + open * erase + (seg - open) * walk);
  },
  step(ring, clocks, live, pose) {
    const { seg, dir, j } = ring;
    const cycle = clocks.c * 2 - 0.12 * j;
    const k = Math.floor(cycle);
    const progress = clamp01((cycle - k) / 0.4);
    pose.turn = dir * seg * (k + easeInOut(progress));
    pose.lift = Math.sin(Math.PI * progress);
  },
  parallel(ring, clocks, live, pose) {
    const running = clamp01(live.active - ring.j);
    pose.turn = ring.dir * TAU * clocks.rings[ring.j];
    pose.close = 1 - running;
    pose.dim = 1 - running;
  },
  progress(ring, clocks, live, pose) {
    const { j, dir } = ring;
    if (j > 0) {
      pose.turn = dir * TAU * clocks.c * 0.5 * (1 + 0.2 * j);
      return;
    }
    const u = clocks.c - Math.floor(clocks.c);
    const looping = 1 - live.valued;
    const from = u < 0.6 ? 0 : easeInOut((u - 0.6) / 0.4);
    const to = u < 0.4 ? easeInOut(u / 0.4) : 1;
    pose.litFrom = from * looping;
    pose.litTo = to * looping + live.value * live.valued;
  },
  done(ring, clocks, live, pose) {
    MOTIONS.wait(ring, clocks, live, pose);
    pose.close = 1;
    pose.lift = 1;
  },
};
const MOTION_LIST = ARC_STATES.map((name) => MOTIONS[name]);

const mounts = new Map();
const fromDocument = new Set();
export const arcSurfaces = new WeakMap();

function milliseconds(style, name, fallback) {
  const raw = style.getPropertyValue(name).trim();
  const value = parseFloat(raw);
  if (!Number.isFinite(value)) return fallback;
  return raw.endsWith("ms") ? value : raw.endsWith("s") ? value * 1000 : fallback;
}

function number(raw, lo, hi, fallback) {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? clamp(value, lo, hi) : fallback;
}

/** Mount the rings on one host. Returns the same handle when the host is mounted already. */
export function mountArcs(host) {
  const known = mounts.get(host);
  if (known) return known;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const ctx = canvas.getContext("2d");
  const style = getComputedStyle(host);
  const move = milliseconds(style, "--sd-motion-move", 200);
  const fast = milliseconds(style, "--sd-motion-fast", 120);
  const reducedQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const schemeQuery = matchMedia("(prefers-color-scheme: dark)");

  const want = { state: 0, value: null, active: null, lines: 3, cuts: 3, paused: false, line: "flat", sweep: "pinned" };
  const weights = ARC_STATES.map((_, i) => new Glide(i === 0 ? 1 : 0, move));
  const rings = new Glide(3, move);
  const rate = new Glide(1, move);
  const track = { value: new Glide(0, move), valued: new Glide(0, move), active: new Glide(3, move) };
  const fade = new Glide(1, fast);
  const glides = [...weights, rings, rate, track.value, track.valued, track.active, fade];
  const live = { value: 0, valued: 0, active: 3 };
  const clocks = { c: 0, rings: new Float64Array(MAX_LINES) };
  const shifts = new Float64Array(ARC_STATES.length * MAX_LINES);
  const ring = { j: 0, dir: 1, seg: TAU / 3 };
  const pose = makePose();
  const mix = makePose();
  const edges = new Float64Array(8);
  let shownCuts = 3;
  let fadingCuts = 0;
  let size = 0;
  let fit = MAX_LINES;
  let reduced = reducedQuery.matches;
  let visible = false;
  let frame = 0;
  let last = 0;
  let colorUntil = 0;
  let destroyed = false;
  let particles;
  const geometry = { s: 0, dpr: 1, stroke: 1, pitch: 3, reach: 0.5, outer: 0 };
  const shape = { tail: 0, length: 0, dir: 1, closed: false, rot: 0 };
  const paint = { colors: "", sweep: "", size: 0, dpr: 1, host: "", nth: [], stops: null, gradient: null, turning: null, matrix: null };
  const mixProbe = getComputedStyle(canvas);

  function measure() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const s = size;
    geometry.s = s;
    geometry.dpr = dpr;
    LINES[want.line].size(s, dpr, geometry);
    const { pitch } = geometry;
    const outer = s / 2 - geometry.reach;
    let count = 0;
    while (count < MAX_LINES && outer - count * pitch >= s * FLOOR) count++;
    fit = Math.max(1, count);
    const room = outer - Math.max(0, rings.x - 1) * pitch - s * FLOOR;
    geometry.outer = particles ? outer - Math.min(s * 0.09, Math.max(0, room)) : outer;
  }

  function mixed(a, b, t) {
    canvas.style.color = `color-mix(in oklch, ${a} ${Math.round((1 - t) * 100)}%, ${b})`;
    const out = canvas.style.color ? mixProbe.color : a;
    canvas.style.color = "";
    return out;
  }

  function sweepStops(list) {
    const ring = [...list, list[0]];
    const count = list.length;
    const offsets = [];
    const colors = [];
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < SWEEP_STOPS; k++) {
        const t = k / SWEEP_STOPS;
        offsets.push((i + t) / count);
        colors.push(k === 0 || ring[i] === ring[i + 1] ? ring[i] : mixed(ring[i], ring[i + 1], t));
      }
    }
    offsets.push(1);
    colors.push(ring[count]);
    return { offsets, colors };
  }

  function conic(stops, start) {
    const g = ctx.createConicGradient(start, size / 2, size / 2);
    for (let i = 0; i < stops.offsets.length; i++) g.addColorStop(stops.offsets[i], stops.colors[i]);
    return g;
  }

  function turningPattern(gradient) {
    if (typeof DOMMatrix !== "function") return null;
    const px = Math.max(1, Math.round(size * geometry.dpr));
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = px;
    const sheetCtx = sheet.getContext("2d");
    if (!sheetCtx) return null;
    sheetCtx.setTransform(geometry.dpr, 0, 0, geometry.dpr, 0, 0);
    sheetCtx.fillStyle = gradient;
    sheetCtx.fillRect(0, 0, size, size);
    const pattern = ctx.createPattern(sheet, "no-repeat");
    if (!pattern || typeof pattern.setTransform !== "function") return null;
    paint.matrix ??= new DOMMatrix();
    return pattern;
  }

  function turnedPattern(turn) {
    const m = paint.matrix;
    const c = size / 2;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const k = 1 / paint.dpr;
    m.a = cos * k;
    m.b = sin * k;
    m.c = -sin * k;
    m.d = cos * k;
    m.e = c - (cos * c - sin * c);
    m.f = c - (sin * c + cos * c);
    paint.turning.setTransform(m);
    return paint.turning;
  }

  function rebuildPaint(colors, sweep) {
    paint.colors = colors;
    paint.sweep = sweep;
    paint.size = size;
    paint.dpr = geometry.dpr;
    paint.nth = splitColors(colors);
    paint.stops = paint.gradient = paint.turning = null;
    const list = splitColors(sweep);
    if (!list.length) return;
    if (typeof ctx.createConicGradient !== "function") {
      paint.nth = list;
      return;
    }
    for (const stops of [sweepStops(list), { offsets: list.map((_, i) => i / list.length).concat(1), colors: [...list, list[0]] }]) {
      try {
        paint.gradient = conic(stops, -HALF_PI);
        paint.stops = stops;
        paint.turning = turningPattern(paint.gradient);
        return;
      } catch {
        paint.gradient = null;
      }
    }
  }

  function readPaint() {
    paint.host = style.color;
    const colors = style.getPropertyValue("--sd-arcs-colors").trim();
    const sweep = style.getPropertyValue("--sd-arcs-sweep").trim();
    if (colors !== paint.colors || sweep !== paint.sweep || size !== paint.size || geometry.dpr !== paint.dpr) rebuildPaint(colors, sweep);
  }

  function ringPaint(j, turn) {
    if (paint.gradient && turn && LINES[want.line].upright) return paint.turning ? turnedPattern(turn) : conic(paint.stops, turn - HALF_PI);
    if (paint.gradient) return paint.gradient;
    return paint.nth.length ? paint.nth[j % paint.nth.length] : paint.host;
  }

  function sweepTurn(p) {
    if (!paint.gradient || want.sweep === "pinned") return 0;
    if (want.sweep === "ride") return p.turn;
    return reduced ? 0 : clocks.c * TAU;
  }

  function read() {
    const d = host.dataset;
    want.line = ARC_LINES.includes(d.line) ? d.line : "flat";
    want.sweep = SWEEPS.includes(d.sweep) ? d.sweep : "pinned";
    want.state = Math.max(0, ARC_STATES.indexOf(d.state));
    want.lines = Math.round(number(d.lines, 1, MAX_LINES, 3));
    const cuts = Math.round(number(d.cuts, 1, 8, 3));
    const value = number(d.value, 0, 100, null);
    want.value = value === null ? null : value / 100;
    want.active = number(d.active, 0, want.lines, null);
    want.paused = "paused" in d;
    return cuts;
  }

  function anchorEntering(state) {
    if (weights[state].x > 0) return;
    const seg = TAU / shownCuts;
    ring.seg = seg;
    for (let j = 0; j < MAX_LINES; j++) {
      const shown = blend(j).turn;
      MOTION_LIST[state](ring, clocks, live, resetPose(pose));
      shifts[state * MAX_LINES + j] = Math.round((shown - pose.turn) / seg) * seg;
    }
  }

  function aim(cuts, snap) {
    measure();
    if (!snap && cuts === shownCuts) anchorEntering(want.state);
    const done = ARC_STATES[want.state] === "done";
    const target = want.paused || done || reduced ? 0 : 1;
    weights.forEach((g, i) => g.to(i === want.state ? 1 : 0));
    rings.to(Math.min(want.lines, fit));
    track.value.to(want.value ?? 0);
    track.valued.to(want.value === null ? 0 : 1);
    track.active.to(want.active ?? want.lines);
    rate.to(target, target === 1 ? move * 2 : move);
    if (cuts !== shownCuts) {
      fadingCuts = snap || reduced ? 0 : shownCuts;
      shownCuts = cuts;
      fade.snap(fadingCuts ? 0 : 1);
      fade.to(1);
    }
    if (snap) for (const g of glides) g.snap();
    if (reduced) holdFrame();
  }

  function holdFrame() {
    clocks.c = REDUCED_MOTION_CLOCK[want.state];
    for (let j = 0; j < MAX_LINES; j++) clocks.rings[j] = clocks.c * CALL_PACE[j];
  }

  function refresh(snap = false) {
    aim(read(), snap);
    wake();
  }

  function advance(dt) {
    for (const g of glides) g.step(dt, reduced);
    live.value = track.value.x;
    live.valued = track.valued.x;
    live.active = track.active.x;
    if (fadingCuts && fade.x >= 1) fadingCuts = 0;
    if (reduced) return;
    const r = rate.x;
    clocks.c += dt * PACE * r;
    for (let j = 0; j < MAX_LINES; j++) {
      const surge = 1 + 0.5 * Math.sin(TAU * (clocks.rings[j] + 0.17 * j));
      clocks.rings[j] += dt * PACE * r * CALL_PACE[j] * surge * clamp01(track.active.x - j);
    }
  }

  function steady() {
    if (fadingCuts) return false;
    for (let i = 0; i < weights.length; i++) if (weights[i].x !== (i === want.state ? 1 : 0)) return false;
    return true;
  }

  function alignShifts() {
    const seg = TAU / shownCuts;
    ring.seg = seg;
    const here = want.state;
    for (let j = 0; j < MAX_LINES; j++) {
      ring.j = j;
      ring.dir = j % 2 ? -1 : 1;
      MOTION_LIST[here](ring, clocks, live, resetPose(pose));
      const shown = pose.turn + shifts[here * MAX_LINES + j];
      for (let m = 0; m < MOTION_LIST.length; m++) {
        if (m === here) continue;
        MOTION_LIST[m](ring, clocks, live, resetPose(pose));
        shifts[m * MAX_LINES + j] = Math.round((shown - pose.turn) / seg) * seg;
      }
    }
  }

  function blend(j) {
    ring.j = j;
    ring.dir = j % 2 ? -1 : 1;
    let total = 0;
    mix.turn = mix.span = mix.close = mix.lift = mix.tail = mix.dim = mix.litFrom = mix.litTo = 0;
    for (let m = 0; m < MOTION_LIST.length; m++) {
      const w = weights[m].x;
      if (w <= 0) continue;
      MOTION_LIST[m](ring, clocks, live, resetPose(pose));
      mix.turn += w * (pose.turn + shifts[m * MAX_LINES + j]);
      mix.span += w * pose.span;
      mix.close += w * pose.close;
      mix.lift += w * pose.lift;
      mix.tail += w * pose.tail;
      mix.dim += w * pose.dim;
      mix.litFrom += w * pose.litFrom;
      mix.litTo += w * pose.litTo;
      total += w;
    }
    if (total <= 0) return resetPose(mix);
    const inv = 1 / total;
    mix.turn *= inv;
    mix.span *= inv;
    mix.close *= inv;
    mix.lift *= inv;
    mix.tail *= inv;
    mix.dim *= inv;
    mix.litFrom *= inv;
    mix.litTo *= inv;
    return mix;
  }

  function arc(c, r, lo, hi, alpha) {
    if (alpha < 0.004 || (hi - lo) * r < 0.05) return;
    ctx.globalAlpha = alpha;
    LINES[want.line].span(ctx, geometry, c, r, lo - shape.rot, hi - shape.rot, shape);
  }

  function strokeSpan(c, r, lo, hi, alpha, litFrom, litTo) {
    if (litFrom <= 0 && litTo >= 1) return arc(c, r, lo, hi, alpha);
    const turns = Math.floor(lo / TAU) * TAU;
    lo -= turns;
    hi -= turns;
    let n = 0;
    edges[n++] = lo;
    edges[n++] = hi;
    for (let copy = 0; copy < 2; copy++) {
      const a = copy * TAU + litFrom * TAU;
      const b = copy * TAU + litTo * TAU;
      if (a > lo && a < hi) edges[n++] = a;
      if (b > lo && b < hi) edges[n++] = b;
    }
    for (let i = 1; i < n; i++) {
      for (let k = i; k > 0 && edges[k] < edges[k - 1]; k--) {
        const swap = edges[k];
        edges[k] = edges[k - 1];
        edges[k - 1] = swap;
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const mid = (edges[i] + edges[i + 1]) / 2;
      const inside = (mid >= litFrom * TAU && mid <= litTo * TAU) || (mid >= TAU + litFrom * TAU && mid <= TAU + litTo * TAU);
      arc(c, r, edges[i] + turns, edges[i + 1] + turns, inside ? alpha : alpha * TRACK);
    }
  }

  function drawRing(c, r, j, p, alpha, cuts, seg) {
    const dir = j % 2 ? -1 : 1;
    const close = clamp01(p.close);
    const gap = seg * GAP * (1 - close);
    const length = clamp01(p.span) * (seg - gap);
    const litFrom = clamp01(p.litFrom);
    const litTo = clamp01(p.litTo);
    const flat = p.tail < 1e-3;
    if (particles?.level && close < 1 && litTo > litFrom) {
      const start = (j * seg) / 2 + p.turn + (dir * gap) / 2;
      const useColor = !paint.gradient && !paint.nth.length;
      if (useColor) ctx.fillStyle = mixProbe.color;
      particles.ring(ctx, c, r, start, dir * length, cuts, j, p, alpha * (1 - close), shape.rot);
      if (useColor) ctx.fillStyle = paint.host;
      if (particles.options.render !== "overlay" && particles.options.opacity) {
        alpha *= 1 - particles.level * (1 - close);
        if (alpha < 0.004) return;
      }
    }
    shape.dir = dir;
    if (flat && close >= 0.985 && p.span >= 0.999) {
      shape.closed = true;
      shape.tail = -shape.rot;
      shape.length = TAU;
      shape.dir = 1;
      strokeSpan(c, r, 0, TAU, alpha, litFrom, litTo);
      return;
    }
    shape.closed = false;
    shape.length = length;
    for (let i = 0; i < cuts; i++) {
      const tail = (j * seg) / 2 + p.turn + i * seg + (dir * gap) / 2;
      shape.tail = tail - shape.rot;
      if (flat) {
        const end = tail + dir * length;
        strokeSpan(c, r, Math.min(tail, end), Math.max(tail, end), alpha, litFrom, litTo);
        continue;
      }
      for (let k = 0; k < TAIL_STEPS.length; k++) {
        const a = tail + (dir * length * (TAIL_STEPS.length - k - 1)) / TAIL_STEPS.length;
        const b = tail + (dir * length * (TAIL_STEPS.length - k)) / TAIL_STEPS.length;
        const piece = alpha * (1 - clamp01(p.tail) * (1 - TAIL_STEPS[k]));
        strokeSpan(c, r, Math.min(a, b), Math.max(a, b), piece, litFrom, litTo);
      }
    }
  }

  function drawLayer(cuts, layerFade) {
    const { s, dpr, outer, pitch } = geometry;
    const c = s / 2;
    const seg = TAU / cuts;
    ring.seg = seg;
    const shown = rings.x;
    const upright = LINES[want.line].upright === true;
    for (let j = 0; j < MAX_LINES; j++) {
      const presence = clamp01(shown - j);
      if (presence <= 0) break;
      const r = Math.round((outer - j * pitch) * dpr * 2) / (dpr * 2);
      if (r < s * FLOOR) break;
      const p = blend(j);
      const base = 1 - 0.55 * Math.min(1, j / Math.max(shown - 1, 1));
      const alpha = (base + (1 - base) * clamp01(p.lift)) * (1 - 0.35 * clamp01(p.dim)) * presence * layerFade;
      const turn = sweepTurn(p);
      ctx.strokeStyle = ctx.fillStyle = ringPaint(j, turn);
      const rotated = turn !== 0 && !upright;
      shape.rot = rotated ? turn : 0;
      if (rotated) {
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate(turn);
        ctx.translate(-c, -c);
      }
      drawRing(c, r, j, p, alpha, cuts, seg);
      if (rotated) ctx.restore();
    }
    shape.rot = 0;
  }

  function draw() {
    if (!ctx || size <= 0) return;
    measure();
    readPaint();
    const { s, dpr } = geometry;
    const px = Math.round(s * dpr);
    if (canvas.width !== px) canvas.width = canvas.height = px;
    ctx.setTransform(px / s, 0, 0, px / s, 0, 0);
    ctx.clearRect(0, 0, s, s);
    ctx.lineCap = "butt";
    if (steady()) alignShifts();
    drawLayer(shownCuts, fadingCuts ? fade.x : 1);
    if (fadingCuts) drawLayer(fadingCuts, 1 - fade.x);
    ctx.globalAlpha = 1;
  }

  function settled(now) {
    if (rate.x !== 0 || now < colorUntil) return false;
    for (let i = 0; i < glides.length; i++) if (!glides[i].settled) return false;
    return true;
  }
  const runnable = () => visible && !document.hidden && !destroyed;

  function tick(now) {
    frame = 0;
    if (!runnable()) {
      last = 0;
      return;
    }
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    advance(dt);
    particles?.step(dt, want.paused, ARC_STATES[want.state] === "done", Math.ceil(rings.x) * (shownCuts + fadingCuts));
    draw();
    if (settled(now) && !particles?.running) last = 0;
    else schedule();
  }

  function schedule() {
    if (!frame && runnable()) frame = requestAnimationFrame(tick);
  }

  function wake() {
    schedule();
  }

  const resize = new ResizeObserver((entries) => {
    const entry = entries[entries.length - 1];
    size = entry.contentBoxSize?.[0]?.inlineSize ?? entry.contentRect.width;
    measure();
    rings.to(Math.min(want.lines, fit));
    wake();
  });
  const intersect = new IntersectionObserver(
    (entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      wake();
    },
    { rootMargin: "64px" },
  );
  const attributes = new MutationObserver(() => refresh());
  const rootTheme = new MutationObserver(() => wake());
  const onColor = (event) => {
    if (event.propertyName !== "color") return;
    colorUntil = performance.now() + fast + 80;
    wake();
  };
  const onReduced = () => {
    reduced = reducedQuery.matches;
    refresh(true);
  };
  const onWake = () => wake();
  let dprQuery = null;
  const onDpr = () => {
    watchDpr();
    wake();
  };
  function watchDpr() {
    dprQuery?.removeEventListener("change", onDpr);
    dprQuery = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    dprQuery.addEventListener("change", onDpr);
  }
  watchDpr();

  size = host.clientWidth;
  measure();
  aim(read(), true);
  resize.observe(host);
  intersect.observe(host);
  attributes.observe(host, { attributes: true, attributeFilter: ["data-state", "data-value", "data-active", "data-lines", "data-cuts", "data-paused", "data-tone", "data-line", "data-sweep", "style", "class"] });
  rootTheme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style", "class"] });
  host.addEventListener("transitionrun", onColor);
  document.addEventListener("sd:theme", onWake);
  document.addEventListener("visibilitychange", onWake);
  reducedQuery.addEventListener("change", onReduced);
  schemeQuery.addEventListener("change", onWake);

  const handle = {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersect.disconnect();
      attributes.disconnect();
      rootTheme.disconnect();
      host.removeEventListener("transitionrun", onColor);
      document.removeEventListener("sd:theme", onWake);
      document.removeEventListener("visibilitychange", onWake);
      reducedQuery.removeEventListener("change", onReduced);
      schemeQuery.removeEventListener("change", onWake);
      dprQuery.removeEventListener("change", onDpr);
      particles?.destroy();
      arcSurfaces.delete(host);
      canvas.remove();
      mounts.delete(host);
      fromDocument.delete(host);
    },
  };
  arcSurfaces.set(host, {
    canvas,
    wake,
    attach(layer) {
      particles = layer;
      wake();
    },
  });
  mounts.set(host, handle);
  return handle;
}

let watching = false;

/** Mount every [data-sd-arcs] under root, and the ones added later; a mount whose host leaves the document is destroyed. */
export function initArcs(root = document) {
  const mountAll = (node) => {
    const hosts = [...(node.matches?.("[data-sd-arcs]") ? [node] : []), ...(node.querySelectorAll?.("[data-sd-arcs]") ?? [])];
    for (const host of hosts) {
      if (mounts.has(host)) continue;
      mountArcs(host);
      fromDocument.add(host);
    }
  };
  mountAll(root);
  if (watching) return;
  watching = true;
  new MutationObserver((records) => {
    for (const host of fromDocument) if (!host.isConnected) mounts.get(host)?.destroy();
    for (const record of records) {
      for (const node of record.addedNodes) if (node.nodeType === 1) mountAll(node);
      if (record.type === "attributes") mountAll(record.target);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-sd-arcs"] });
}
