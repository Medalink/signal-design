/**
 * What every decor kind draws with. A kind receives one `row` per mount and
 * the 2D context `c`, already scaled to CSS pixels:
 *
 *   w, h        canvas size in CSS pixels      dpr    device pixels per CSS pixel
 *   t           the mount's clock in seconds   k      0 to 1, the fade-in
 *   dir         1 left to right, -1 right to left
 *   density, mode ("around" | "behind" | "front"), hues (see colors.js), cm (color mode)
 *   lab, ob     the label box, and the same box grown by CLEAR as center and half sizes
 *   p, s        particles and state of the kind, cleared whenever the geometry or kind changes
 *
 * Helpers return their answer through `hot`, one shared record, so no frame
 * allocates: `ink` leaves its brightness in `hot.am`, `sdf` the distance to the
 * label box and its normal, `steer` the heading it chose.
 */

export const PI = Math.PI;
export const CLEAR = 3;
const BAND = 24;

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));
export const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const ci6 = () => (Math.random() * 6) | 0;

export const hot = { sd: 0, nx: 0, ny: 0, vx: 0, vy: 0, am: 1 };

let paths = null;

/** The star, ray and leaf outlines, built on first use so importing the module touches no browser API. */
export function shapes() {
  paths ??= {
    star: new Path2D("M 0 -1 L 0.25 -0.25 L 1 0 L 0.25 0.25 L 0 1 L -0.25 0.25 L -1 0 L -0.25 -0.25 Z"),
    rays: new Path2D("M 0 -1 L 0.07 -0.07 L 1 0 L 0.07 0.07 L 0 1 L -0.07 0.07 L -1 0 L -0.07 -0.07 Z"),
    leaves: [
      "M -1 0 Q 0 -0.62 1 0 Q 0 0.62 -1 0 Z M -1.4 -0.06 h 0.45 v 0.12 h -0.45 Z",
      "M -1 0 Q 0 -0.3 1 0 Q 0 0.3 -1 0 Z",
      "M 1 0 L 0.5 0.22 L 0.7 0.7 L 0.2 0.45 L -0.1 0.95 L -0.35 0.4 L -0.9 0.5 L -0.6 0.08 L -1.3 0.05 L -1.3 -0.05 L -0.6 -0.08 L -0.9 -0.5 L -0.35 -0.4 L -0.1 -0.95 L 0.2 -0.45 L 0.7 -0.7 L 0.5 -0.22 Z",
      "M -1 0 L 0.2 -0.85 Q 1.1 -0.5 0.85 0 Q 1.1 0.5 0.2 0.85 Z M -1.45 -0.06 h 0.5 v 0.12 h -0.5 Z",
    ].map((d) => new Path2D(d)),
  };
  return paths;
}

/** Signed distance from (x, y) to the label box, with the outward normal. */
export function sdf(r, x, y) {
  const o = r.ob;
  const px = x - o.cx;
  const py = y - o.cy;
  const qx = Math.abs(px) - o.hw;
  const qy = Math.abs(py) - o.hh;
  if (qx > 0 && qy > 0) {
    hot.sd = Math.hypot(qx, qy);
    hot.nx = (qx / hot.sd) * Math.sign(px);
    hot.ny = (qy / hot.sd) * Math.sign(py);
  } else if (qx > qy) {
    hot.sd = qx;
    hot.nx = Math.sign(px) || 1;
    hot.ny = 0;
  } else {
    hot.sd = qy;
    hot.nx = 0;
    hot.ny = Math.sign(py) || 1;
  }
}

/** Bends a heading (vx, vy) around the label box when the text goes around; leaves it in `hot.vx`, `hot.vy`. */
export function steer(r, p, vx, vy, sp, dt) {
  hot.vx = vx;
  hot.vy = vy;
  if (r.mode !== "around") return;
  sdf(r, p.x, p.y);
  if (hot.sd >= BAND) return;
  const w = 1 - ss(0, BAND, Math.max(hot.sd, 0));
  const vn = vx * hot.nx + vy * hot.ny;
  if (vn < 0) {
    const tx = -hot.ny;
    const ty = hot.nx;
    const out = Math.sign((p.x - r.ob.cx) * tx + (p.y - r.ob.cy) * ty) || 1;
    const sx = vx - hot.nx * vn * w + tx * out * sp * 0.35 * w;
    const sy = vy - hot.ny * vn * w + ty * out * sp * 0.35 * w;
    const m = Math.hypot(sx, sy) || 1;
    const s2 = sp * (1 + 0.6 * w);
    hot.vx = (sx / m) * s2;
    hot.vy = (sy / m) * s2;
  }
  if (hot.sd < 0) {
    const push = -hot.sd * Math.min(1, dt * 14);
    p.x += hot.nx * push;
    p.y += hot.ny * push;
  }
}

/** The paint at (x, y) for particle color index `ci` and life fraction `u`, by the mount's color mode; sets `hot.am`. */
export function ink(r, ci, x, y, u) {
  const h = r.hues;
  hot.am = h.gain;
  switch (r.cm) {
    case "custom":
      return h.custom;
    case "spectrum":
      return h.spectrum[ci];
    case "sweep": {
      const f = ((((x / r.w) * 0.9 - r.t * 0.06 * r.dir) % 1) + 1) % 1;
      return h.sweep[(f * h.sweep.length) | 0];
    }
    case "heat":
      return h.heat[(clamp(u) * (h.heat.length - 1)) | 0];
    case "radiance": {
      sdf(r, x, y);
      const t = clamp(Math.max(hot.sd, 0) / (r.w * 0.28));
      hot.am = (1.3 - 0.9 * t) * h.gain;
      return h.radiance[(t * (h.radiance.length - 1)) | 0];
    }
    default:
      return h.element;
  }
}

export function dot(r, c, ci, x, y, s, a, u) {
  c.fillStyle = ink(r, ci, x, y, u);
  c.globalAlpha = clamp(a * hot.am) * r.k;
  c.fillRect(x, y, s, s);
}

export function line(r, c, ci, x0, y0, x1, y1, a, u) {
  c.strokeStyle = ink(r, ci, x1, y1, u);
  c.globalAlpha = clamp(a * hot.am) * r.k;
  c.beginPath();
  c.moveTo(x0, y0 + 0.5);
  c.lineTo(x1, y1 + 0.5);
  c.stroke();
}

/** True when (x, y) lies inside the label box and the text goes around it. */
export function boxed(r, x, y) {
  return r.mode === "around" && Math.abs(x - r.ob.cx) < r.ob.hw && Math.abs(y - r.ob.cy) < r.ob.hh;
}

/** `perK` particles per 1000 square CSS pixels, scaled by the mount's density. */
export function count(r, perK) {
  return Math.round((perK * r.density * r.w * r.h) / 1000);
}

/** Grows or trims `r.p` to `n` particles; a new one is made fresh (spread through the row) by `make(r, p, true)`. */
export function pool(r, n, make) {
  while (r.p.length < n) r.p.push(make(r, {}, true));
  if (r.p.length > n) r.p.length = n;
}
