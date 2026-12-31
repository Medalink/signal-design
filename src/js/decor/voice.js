/**
 * The voice kind: a level history that scrolls across the row, the newest
 * reading at the edge it arrives from (the right, unless the direction says
 * otherwise). Each version is one pure draw function `(row, ctx)` over the same
 * history (see level.js); the helpers read it through the module's registers so
 * no frame allocates beyond the closures a version builds.
 *
 *   PK, AV, PM   the peak, the mean of the averages and the mean of the peaks over the last `span()`
 *   NEAR         0 to 1, how close an x is to the label box; INNER is the half height of the gap kept for the
 *                text when it goes around, ROOM what is left above it
 *   AMP          the height every reading is scaled by (the others recede), K the alpha scale (fade-in and recede)
 *   Q, F         the link quality at the end of the last `span()` (not a number when it is not measured) and
 *                the fate most of it had (0 heard, REPAIRED, DROPPED)
 */
import { paintHighlight } from "./highlight.js";
import { DROPPED, HZ, LEN, MASK, REPAIRED, SPEED, advance, blank, levelOf } from "./level.js";
import { clamp, hot, ink, ss } from "./paint.js";

const MAXP = 4096;
const WAVES = [
  [19, 0, 1, 0.5],
  [31, 1.9, 0.72, 0.38],
  [47, 4.1, 0.5, 0.32],
];

let src = null;
let K = 1;
let AMP = 1;
let PK = 0;
let AV = 0;
let PM = 0;
let Q = NaN;
let F = 0;
let NEAR = 0;
let INNER = 0;
let ROOM = 0;

const PX = new Float32Array(MAXP);
const PP = new Float32Array(MAXP);
const PV = new Float32Array(MAXP);
const PH = new Float32Array(MAXP);
const PN = new Float32Array(MAXP);
const PR = new Float32Array(MAXP);
const PQ = new Float32Array(MAXP);

const mod6 = (n) => (((n | 0) % 6) + 6) % 6;

const RGBA_LIMIT = 512;
const rgbas = new Map();

function alphas(color) {
  const [, red, green, blue] = /(\d+)\D+(\d+)\D+(\d+)/.exec(color);
  const table = new Array(256);
  for (let i = 0; i < 256; i++) table[i] = `rgba(${red},${green},${blue},${(i / 255).toFixed(3)})`;
  if (rgbas.size >= RGBA_LIMIT) rgbas.clear();
  rgbas.set(color, table);
  return table;
}

const rgba = (color, a) => (rgbas.get(color) ?? alphas(color))[(a * 255 + 0.5) | 0];

function span(t0, t1) {
  const i0 = Math.max(Math.round(t0 * HZ), src.n - LEN, 0);
  const i1 = Math.min(Math.round(t1 * HZ), src.n);
  PK = 0;
  AV = 0;
  PM = 0;
  Q = NaN;
  F = 0;
  if (i1 <= i0) return;
  let repaired = 0;
  let dropped = 0;
  for (let i = i0; i < i1; i++) {
    const p = src.pk[i & MASK];
    if (p > PK) PK = p;
    PM += p;
    AV += src.av[i & MASK];
    const fate = src.f[i & MASK];
    if (fate === DROPPED) dropped++;
    else if (fate === REPAIRED) repaired++;
  }
  Q = src.q[(i1 - 1) & MASK];
  if (dropped * 2 >= i1 - i0) F = DROPPED;
  else if ((dropped + repaired) * 2 >= i1 - i0) F = REPAIRED;
  PM *= AMP / (i1 - i0);
  AV *= AMP / (i1 - i0);
  PK *= AMP;
}

const one = (i) => (i < 0 || i >= src.n || i < src.n - LEN ? 0 : src.pk[i & MASK]);

function at(t) {
  const f = t * HZ - 0.5;
  const i = Math.floor(f);
  const u = f - i;
  return (one(i) * (1 - u) + one(i + 1) * u) * AMP;
}

function geo(r, x) {
  const o = r.ob;
  NEAR = ss(o.cx - o.hw - 16, o.cx - o.hw, x) * (1 - ss(o.cx + o.hw, o.cx + o.hw + 16, x));
  INNER = r.mode === "around" ? o.hh * NEAR : 0;
  ROOM = r.h / 2 - 3 - INNER;
}

const aged = (f) => (0.4 + 0.6 * Math.pow(1 - clamp(f), 1.4)) * clamp((1 - f) / 0.1);
const fade = (r, f) => aged(f) * (r.mode === "behind" ? 1 - 0.6 * NEAR : 1);

function tone(r, c, ci, x, y, u, a) {
  c.fillStyle = ink(r, ci, x, y, u);
  c.globalAlpha = clamp(a * hot.am) * K;
}

function pair(c, x, w, cy, inner, h) {
  if (inner > 0.01) {
    c.fillRect(x, cy - inner - h, w, h);
    c.fillRect(x, cy + inner, w, h);
  } else c.fillRect(x, cy - h, w, h * 2);
}

function slices(r, pitch, wide, fn) {
  const dur = pitch / SPEED;
  const j = Math.floor(src.T / dur + 1e-9);
  const px = (src.T - j * dur) * SPEED;
  const N = Math.ceil(r.w / pitch) + 1;
  for (let k = 0; k <= N; k++) {
    const tr = px + k * pitch;
    const x = r.dir < 0 ? r.w - tr : tr - pitch;
    if (x < -pitch || x > r.w) continue;
    span((j - k - wide) * dur, (j - k + 1 + wide) * dur);
    geo(r, x + pitch / 2);
    fn(x, tr / r.w, j - k);
  }
}

function collect(r, pitch, wide) {
  let n = 0;
  slices(r, pitch, wide, (x) => {
    if (n < MAXP) {
      PX[n] = x + pitch / 2;
      PP[n] = PM;
      PV[n] = AV;
      PH[n] = PK;
      PN[n] = INNER;
      PR[n] = ROOM;
      n++;
    }
  });
  return n;
}

function trace(c, a, b, top, bot) {
  if (b <= a) return;
  c.moveTo(PX[a], top(a));
  for (let i = a + 1; i < b; i++) c.lineTo(PX[i], top(i));
  for (let i = b - 1; i >= a; i--) c.lineTo(PX[i], bot(i));
  c.closePath();
}

function band(c, n, top, bot) {
  c.beginPath();
  trace(c, 0, n, top, bot);
  c.fill();
}

function wash(r, c, a, y, gap) {
  const g = c.createLinearGradient(0, 0, r.w, 0);
  const n = Math.max(8, Math.ceil(r.w / 8));
  const heat = r.cm === "heat";
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * r.w;
    const tr = r.dir < 0 ? r.w - x : x;
    geo(r, x);
    let al = a * fade(r, tr / r.w);
    if (gap && r.mode === "around") al *= 1 - NEAR;
    const color = ink(r, mod6(i / 4), x, y, heat ? at(src.T - tr / SPEED) : 0);
    g.addColorStop(i / n, rgba(color, clamp(al * hot.am) * K));
  }
  return g;
}

function ribbon(r, c, cy, n, h) {
  if (r.mode === "around") {
    band(c, n, (i) => cy - PN[i] - h(i), (i) => cy - PN[i]);
    band(c, n, (i) => cy + PN[i], (i) => cy + PN[i] + h(i));
  } else band(c, n, (i) => cy - h(i), (i) => cy + h(i));
}

function envelope(r, c) {
  const cy = r.h / 2;
  const n = collect(r, 2, 1);
  c.globalAlpha = 1;
  c.fillStyle = wash(r, c, 0.34, cy, false);
  ribbon(r, c, cy, n, (i) => Math.max(0.5, PP[i] * PR[i]));
  c.fillStyle = wash(r, c, 0.92, cy, false);
  ribbon(r, c, cy, n, (i) => Math.max(0.5, PV[i] * PR[i]));
}

function scope(r, c) {
  const cy = r.h / 2;
  const H = r.h / 2 - 3;
  const q = r.density;
  c.beginPath();
  for (let x = 0; x <= r.w; x += 0.5) {
    const t = src.T - (r.dir < 0 ? r.w - x : x) / SPEED;
    c.lineTo(x, cy + at(t) * H * (0.72 * Math.sin(t * 46 * q) + 0.28 * Math.sin(t * 77 * q + 1.3)));
  }
  c.globalAlpha = 1;
  c.lineWidth = 1.25;
  c.lineJoin = "round";
  c.strokeStyle = wash(r, c, 0.95, cy, true);
  c.stroke();
}

function segments(r, c) {
  const pitch = Math.max(3, Math.round(4 / r.density));
  const bw = pitch - 1;
  const cy = Math.round(r.h / 2);
  slices(r, pitch, 0, (x, f, id) => {
    const inner = Math.round(INNER);
    const max = Math.max(1, Math.floor((r.h / 2 - 3 - inner) / 3));
    const X = Math.round(x);
    const g = fade(r, f);
    const ci = mod6(id / 6);
    const na = Math.max(1, Math.round(AV * max));
    const np = Math.max(na, Math.round(PK * max));
    const hush = PK < 0.08;
    for (let i = 0; i < np; i++) {
      const a = hush ? 0.4 : i < na ? 0.92 : i === np - 1 ? 0.7 : 0.24;
      const top = cy - inner - 3 - i * 3;
      tone(r, c, ci, X + bw / 2, top, (i + 1) / max, a * g);
      c.fillRect(X, top, bw, 2);
      c.fillRect(X, cy + inner + 1 + i * 3, bw, 2);
    }
  });
}

function loudness(r, c) {
  const n = collect(r, 2, 1);
  const base = r.h - 2;
  const o = r.ob;
  const full = r.h - 6;
  const low = Math.max(3, base - (o.cy + o.hh) - 1);
  const room = (i) => (r.mode === "around" ? full + (low - full) * (PN[i] / o.hh) : full);
  const decay = Math.exp(-(2 / SPEED) / 0.5);
  let hold = 0;
  for (let i = n - 1; i >= 0; i--) {
    hold = Math.max(PH[i], hold * decay);
    PQ[i] = hold;
  }
  c.globalAlpha = 1;
  c.fillStyle = wash(r, c, 0.5, base, false);
  band(c, n, (i) => base - Math.max(0.5, PV[i] * room(i)), () => base);
  c.beginPath();
  for (let i = 0; i < n; i++) c.lineTo(PX[i], base - Math.max(0.5, PQ[i] * room(i)) - 0.5);
  c.lineWidth = 1;
  c.lineJoin = "round";
  c.strokeStyle = wash(r, c, 0.95, base, false);
  c.stroke();
}

function memo(r, c) {
  const pitch = Math.max(3, Math.round(5 / r.density));
  const bw = Math.max(2, pitch - 2);
  const cy = Math.round(r.h / 2);
  slices(r, pitch, 0, (x, f, id) => {
    const inner = Math.round(INNER);
    const h = Math.max(1, Math.round(PM * 0.95 * (r.h / 2 - 3 - inner)));
    const X = Math.round(x);
    tone(r, c, mod6(id / 4), X + bw / 2, cy - inner - h, PM, 0.95 * fade(r, f));
    pair(c, X, bw, cy, inner, h);
  });
}

function waves(r, c) {
  const cy = r.h / 2;
  const H = r.h / 2 - 3;
  const q = r.density;
  const n = Math.min(MAXP, Math.ceil(r.w) + 1);
  for (let x = 0; x < n; x++) {
    const t = src.T - (r.dir < 0 ? r.w - x : x) / SPEED;
    span(t - 0.05, t + 0.05);
    PQ[x] = PM;
    PH[x] = t;
  }
  c.globalAlpha = 1;
  for (const [w, ph, gain, a] of WAVES) {
    c.beginPath();
    c.moveTo(0, cy);
    for (let x = 0; x < n; x++) c.lineTo(x, cy + Math.min(1, PQ[x] * 1.25) * H * gain * Math.sin(PH[x] * w * q + ph));
    c.lineTo(n - 1, cy);
    c.closePath();
    c.fillStyle = wash(r, c, a, cy, true);
    c.fill();
  }
  c.fillStyle = wash(r, c, 0.5, cy, true);
  c.fillRect(0, cy - 0.5, r.w, 1);
}

function strata(r, c) {
  const cy = Math.round(r.h / 2);
  const n = collect(r, 2, 1);
  if (!n) return;
  const stripes = (a) => {
    c.fillStyle = wash(r, c, a, cy, false);
    for (let y = cy - 1 - 4 * Math.ceil(r.h / 8); y < r.h; y += 4) c.fillRect(0, y, r.w, 2);
  };
  const inside = (h, a) => {
    c.save();
    c.beginPath();
    if (r.mode === "around") {
      trace(c, 0, n, (i) => cy - PN[i] - h(i), (i) => cy - PN[i]);
      trace(c, 0, n, (i) => cy + PN[i], (i) => cy + PN[i] + h(i));
    } else trace(c, 0, n, (i) => cy - h(i), (i) => cy + h(i));
    c.clip();
    stripes(a);
    c.restore();
  };
  c.globalAlpha = 1;
  inside((i) => Math.max(0.5, PP[i] * PR[i]), 0.36);
  inside((i) => Math.max(0.5, PV[i] * PR[i]), 0.95);
}

function words(r, c) {
  const cy = r.h / 2;
  const n = collect(r, 2, 0);
  const s = r.dir < 0 ? 1 : -1;
  if (!n) return;
  const peak = (a, b) => {
    let m = 0;
    for (let k = Math.max(0, a); k < Math.min(n, b); k++) if (PP[k] > m) m = PP[k];
    return m;
  };
  const breaks = (k) => PH[k] <= 0.26 * AMP || (PP[k] <= PP[Math.max(0, k - 1)] && PP[k] <= PP[Math.min(n - 1, k + 1)] && PP[k] < 0.72 * Math.min(peak(k - 3, k), peak(k + 1, k + 4)));
  const X = (k, a, b) => PX[k] + (k === a ? s : 0) - (k === b - 1 ? s : 0);
  const half = (a, b, top, bot) => {
    c.moveTo(X(a, a, b), top(a));
    for (let k = a + 1; k < b; k++) c.lineTo(X(k, a, b), top(k));
    for (let k = b - 1; k >= a; k--) c.lineTo(X(k, a, b), bot(k));
    c.closePath();
  };
  c.globalAlpha = 1;
  c.fillStyle = wash(r, c, 0.42, cy, false);
  if (r.mode === "around") {
    band(c, n, (i) => cy - PN[i] - 0.5, (i) => cy - PN[i]);
    band(c, n, (i) => cy + PN[i], (i) => cy + PN[i] + 0.5);
  } else band(c, n, () => cy - 0.5, () => cy + 0.5);
  c.fillStyle = wash(r, c, 0.92, cy, false);
  c.beginPath();
  for (let a = 0; a < n; ) {
    if (breaks(a)) {
      a++;
      continue;
    }
    let b = a;
    let sum = 0;
    while (b < n && !breaks(b)) sum += PP[b++];
    const level = sum / (b - a);
    const h = (k) => Math.max(1.5, level * PR[k]);
    if (b - a >= 2) {
      if (r.mode === "around") {
        half(a, b, (k) => cy - PN[k] - h(k), (k) => cy - PN[k]);
        half(a, b, (k) => cy + PN[k], (k) => cy + PN[k] + h(k));
      } else half(a, b, (k) => cy - h(k), (k) => cy + h(k));
    }
    a = b;
  }
  c.fill();
}

function trail(r, c) {
  const cy = r.h / 2;
  const n = collect(r, 2, 1);
  if (!n) return;
  const taper = (i) => 1 - 0.78 * ss(0, 0.9, (r.dir < 0 ? r.w - PX[i] : PX[i]) / r.w);
  const decay = Math.exp(-(2 / SPEED) / 0.5);
  let hold = 0;
  for (let i = Math.min(n - 1, 60); i >= 0; i--) hold = Math.max(PH[i], hold * decay);
  c.globalAlpha = 1;
  c.fillStyle = wash(r, c, 0.34, cy, false);
  ribbon(r, c, cy, n, (i) => Math.max(0.5, PP[i] * PR[i] * taper(i)));
  c.fillStyle = wash(r, c, 0.92, cy, false);
  ribbon(r, c, cy, n, (i) => Math.max(0.5, PV[i] * PR[i] * taper(i)));
  const x = r.dir < 0 ? r.w - 3 : 0;
  span(src.T - 0.04, src.T);
  geo(r, x + 1.5);
  const now = Math.max(1, PK * ROOM);
  const cap = Math.max(now + 2, hold * ROOM);
  tone(r, c, 0, x + 1.5, cy - INNER - now, PK, 1);
  pair(c, x, 3, cy, INNER, now);
  c.fillRect(x, cy - INNER - cap - 1, 3, 1);
  c.fillRect(x, cy + INNER + cap, 3, 1);
}

const DROP_MARK = 2;

function skyline(r, c) {
  const pitch = Math.max(3, Math.round(5 / r.density));
  const bw = Math.max(2, pitch - 2);
  const base = r.h - 2;
  const o = r.ob;
  const full = r.h - 7;
  const low = Math.max(3, base - (o.cy + o.hh) - 2);
  slices(r, pitch, 0, (x, f, id) => {
    const room = r.mode === "around" ? full + (low - full) * NEAR : full;
    const X = Math.round(x);
    const g = fade(r, f);
    if (F === DROPPED) {
      c.fillStyle = r.hues.fg;
      c.globalAlpha = clamp(g) * K;
      c.fillRect(X, base - DROP_MARK, bw, DROP_MARK);
      return;
    }
    const h = Math.max(1, Math.round(AV * room));
    const cap = Math.max(h + 2, Math.round(PK * room));
    tone(r, c, mod6(id / 4), X + bw / 2, base - h, AV, 0.92 * g);
    if (F === REPAIRED) c.fillStyle = r.hues.muted;
    else if (Q === Q) c.fillStyle = r.hues.tiers[Math.round(Q)];
    c.fillRect(X, base - h, bw, h);
    if (PK > 0.08) {
      c.globalAlpha = clamp(0.6 * g * hot.am) * K;
      c.fillRect(X, base - cap - 1, bw, 1);
    }
  });
}

/** The versions of the voice kind, the first being the default. */
export const VOICES = { envelope, scope, segments, loudness, memo, waves, strata, words, trail, skyline };

export const voice = {
  text: "around",
  color: "person",
  direction: "rtl",
  talk: true,
  init(r) {
    r.s.level = levelOf(r.host);
  },
  wake(r) {
    const level = levelOf(r.host);
    const now = performance.now();
    blank(level, level.wall ? ((now - level.wall) / 1000) * r.tempo : 0);
    level.wall = now;
  },
  step(r, dt, c) {
    src = r.s.level;
    advance(src, dt, performance.now());
    const lit = r.member ? r.member.lit : 1;
    K = r.k * (1 - 0.9 * r.recede * (1 - lit));
    AMP = 1 - 0.6 * r.recede * (1 - lit);
    if (r.member) paintHighlight(r, c, r.member.held);
    VOICES[r.voice](r, c);
    AMP = 1;
  },
};
