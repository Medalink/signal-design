/**
 * The decor kinds drawn as a field across the whole row: march (a dotted
 * grid with a traveling wave), mesh (linked points with signals running along
 * the links) and dappled light (drifting soft patches). Each is
 * `{ text, init(r), step(r, dt, c) }`; see paint.js for the row `r`.
 */
import { CLEAR, boxed, ci6, clamp, count, dot, gauss, hot, ink, line, rand, ss, steer } from "./paint.js";

const R = Math.random;

export const march = {
  text: "around",
  init() {},
  step(r, dt, c) {
    const q = Math.sqrt(r.density);
    const gx = 14 / q;
    const gy = Math.max(5, 8 / q);
    const v = 12;
    const L = r.lab;
    const cy = (L.y0 + L.y1) / 2;
    const hh = (L.y1 - L.y0) / 2 + CLEAR;
    const H = r.h / 2;
    const lanes = Math.max(1, Math.floor(r.h / gy));
    const y0 = (r.h - (lanes - 1) * gy) / 2;
    const shift = r.t * v * r.dir;
    const off = shift % gx;
    const per = 5;
    const wc = ((r.t % per) / per) * (r.w + 300) - 150;
    const wx = r.dir > 0 ? wc : r.w - wc;
    for (let j = 0; j < lanes; j++) {
      const yb = y0 + j * gy;
      for (let x = -2 * gx + (j & 1 ? gx / 2 : 0) + off; x < r.w + gx; x += gx) {
        let y = yb;
        if (r.mode === "around") {
          const d = ss(L.x0 - 30, L.x0 - 2, x) * (1 - ss(L.x1 + 2, L.x1 + 30, x));
          const o = yb - cy;
          const sg = o >= 0 ? 1 : -1;
          y = cy + sg * (hh * d + Math.abs(o) * (1 - (d * hh) / H));
        }
        const id = Math.round((x - shift) / gx);
        dot(r, c, (((id * 5 + j * 3) % 6) + 6) % 6, x, y, 1.5, 0.2 + 0.5 * gauss(x - wx, 46), x / r.w);
      }
    }
  },
};

export const mesh = {
  text: "behind",
  color: "element",
  init(r) {
    r.p = [];
    r.s.sig = [];
  },
  step(r, dt, c) {
    const RR = 52;
    const P = r.p;
    const n = Math.max(8, count(r, 2.1));
    const span = r.w + 2 * RR;
    const sig = r.s.sig;
    if (P.length !== n) {
      P.length = 0;
      sig.length = 0;
      for (let i = 0; i < n; i++) {
        P.push({ x: -RR + ((i + rand(0.25, 0.75)) / n) * span, hy: i & 1 ? rand(0.14, 0.36) : rand(0.64, 0.86), ph: rand(0, 6.28), z: R(), ci: ci6(), nb: [] });
      }
      for (const p of P) p.y = p.hy * r.h;
    }
    for (const p of P) {
      steer(r, p, r.dir * 8, (p.hy * r.h + Math.sin(r.t * 0.7 + p.ph) * 3 - p.y) * 2, 8, dt);
      p.x += hot.vx * dt;
      p.y = clamp(p.y + hot.vy * dt, 3, r.h - 4);
      if (p.x > r.w + RR) p.x -= span;
      else if (p.x < -RR) p.x += span;
      p.nb.length = 0;
    }
    c.lineWidth = 1;
    const seen = new Set();
    for (let i = 0; i < n; i++) {
      const best = [[-1, RR], [-1, RR], [-1, RR]];
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const d = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y);
        if (d < best[2][1]) {
          best[2] = [j, d];
          best.sort((a, b) => a[1] - b[1]);
        }
      }
      for (const [j, d] of best) {
        if (j < 0) continue;
        const key = Math.min(i, j) * n + Math.max(i, j);
        if (seen.has(key)) continue;
        seen.add(key);
        const A = P[i];
        const B = P[j];
        const mx = (A.x + B.x) / 2;
        const my = (A.y + B.y) / 2;
        if (boxed(r, mx, my) || boxed(r, (A.x + mx) / 2, (A.y + my) / 2) || boxed(r, (B.x + mx) / 2, (B.y + my) / 2)) continue;
        A.nb.push(j);
        B.nb.push(i);
        line(r, c, A.ci, A.x, A.y, B.x, B.y, Math.pow(1 - d / RR, 1.3) * 0.36 + 0.04, d / RR);
      }
    }
    const want = Math.max(2, Math.round(n / 8));
    while (sig.length < want) sig.push({ a: (R() * n) | 0, b: -1, t: 0, sp: rand(40, 85), ci: ci6() });
    sig.length = want;
    for (const s of sig) {
      if (s.a >= n) s.a = 0;
      const A = P[s.a];
      if (s.b < 0 || s.b >= n) {
        const opts = A.nb.filter((j) => (P[j].x - A.x) * r.dir > 0);
        if (!opts.length) {
          s.a = (R() * n) | 0;
          continue;
        }
        s.b = opts[(R() * opts.length) | 0];
        s.t = 0;
      }
      const B = P[s.b];
      const d = Math.hypot(B.x - A.x, B.y - A.y);
      if (d > RR * 1.2) {
        s.a = (R() * n) | 0;
        s.b = -1;
        continue;
      }
      s.t += (s.sp / Math.max(8, d)) * dt;
      if (s.t >= 1) {
        s.a = s.b;
        s.b = -1;
        continue;
      }
      const t0 = Math.max(0, s.t - 10 / d);
      const x = A.x + (B.x - A.x) * s.t;
      const y = A.y + (B.y - A.y) * s.t;
      line(r, c, s.ci, A.x + (B.x - A.x) * t0, A.y + (B.y - A.y) * t0, x, y, 0.85, 0);
      dot(r, c, s.ci, x - 1, y - 0.5, 2, 1, 0);
    }
    for (const p of P) {
      if (p.z > 0.7) {
        c.strokeStyle = ink(r, p.ci, p.x, p.y, 0);
        c.globalAlpha = clamp(0.7 * hot.am) * r.k;
        c.strokeRect(Math.round(p.x) - 1.5, Math.round(p.y) - 1.5, 4, 4);
      } else dot(r, c, p.ci, p.x - 1, p.y - 0.5, 2, 0.45 + 0.4 * p.z, 0);
    }
  },
};

export const dapple = {
  text: "behind",
  init(r) {
    r.s.b = null;
  },
  step(r, dt, c) {
    const cs = 3;
    const span = r.w + 120;
    if (!r.s.b || r.s.d !== r.density) {
      r.s.d = r.density;
      const n = Math.max(5, Math.round((span / 34) * r.density));
      r.s.b = Array.from({ length: n }, (_, i) => ({ x: ((i + rand(0.1, 0.9)) / n) * span, y: rand(0.15, 0.85), rx: rand(12, 30), ry: rand(7, 15), ph: rand(0, 6.28), per: rand(0.3, 0.9), v: rand(3, 9) }));
    }
    const B = r.s.b;
    for (const b of B) {
      b.x = (b.x + r.dir * b.v * dt + span) % span;
      b.cx = b.x - 60;
      b.cy = b.y * r.h + Math.sin(r.t * 0.5 + b.ph) * 3;
      b.I = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(r.t * b.per + b.ph), 1.3);
    }
    for (let i = 0; i * cs < r.w; i++) {
      for (let j = 0; j * cs < r.h; j++) {
        const x = i * cs + 1;
        const y = j * cs + 1;
        let L = 0;
        for (const b of B) {
          const dx = (x - b.cx) / b.rx;
          if (dx > 1 || dx < -1) continue;
          const dy = (y - b.cy) / b.ry;
          const q = 1 - dx * dx - dy * dy;
          if (q > 0) L += b.I * q * q;
        }
        if (L < 0.06 || boxed(r, x, y)) continue;
        L *= 0.75 + 0.25 * Math.sin(x * 0.35 + r.t * 1.3) * Math.sin(y * 0.5 - r.t * 0.9);
        dot(r, c, 2, i * cs, j * cs, cs - 1, Math.min(0.5, L * 0.42), 0.2);
      }
    }
  },
};
