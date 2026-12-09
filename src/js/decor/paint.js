/**
 * What every decor kind draws with. A kind receives one `row` per mount and
 * the 2D context `c`, already scaled to CSS pixels:
 *
 *   w, h        canvas size in CSS pixels      dpr    device pixels per CSS pixel
 *   t           the mount's clock in seconds   k      0 to 1, the fade-in and the fade-out: multiply every alpha by it
 *   out         0 to 1, how far the mount is into its exit (0 while it stays): a kind adds no particles once it is above 0, and may let them fall
 *   lead        0 to 1, how near the pointer is predicted to be (already in `t`'s pace); bright is 1 + 0.5 * lead, which `ink` folds into `hot.am`
 *   dir         1 left to right, -1 right to left
 *   density     what the author asked for; crowd is the same eased toward it, the one `count` reads. A kind that rebuilds its field when the density changes reads `density`
 *   mode ("around" | "behind" | "front"), hues (see colors.js), cm (color mode)
 *   avoid       0 to 3, how strongly particles keep off the label box when mode is "around"
 *   pile        0 to 3, how far leaves build up on the bottom edge before the oldest fade
 *   lab, ob     the label box, and the same box grown by CLEAR as center and half sizes
 *   obs         every run of the content, each as `ob` is (the label box is the widest)
 *   p, s        particles and state of the kind, cleared whenever the geometry or kind changes
 *
 * Helpers return their answer through `hot`, one shared record, so no frame
 * allocates: `ink` leaves its brightness in `hot.am`, `sdf` the distance to the
 * label box and its normal, `steer` the heading it chose, `repel` the dimming
 * to draw with in `hot.dim`.
 */

export const PI = Math.PI;
export const CLEAR = 3;
const BAND = 24;
const SKIP_GROW = 6;
const PUSH = 50;
const GAIN = 0.5;
const TANGENT = 1.5;
const POW = 3;
const DEPTH = 6;
const DIM_FROM = -2;
const DIM_TO = 5;
const SPEED_CAP = 120;

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const gauss = (d, s) => Math.exp(-(d * d) / (2 * s * s));
export const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const ci6 = () => (Math.random() * 6) | 0;

export const hot = { sd: 0, nx: 0, ny: 0, vx: 0, vy: 0, am: 1, dim: 1 };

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

/**
 * Bends a heading (vx, vy) around the label box when the text goes around; leaves it in `hot.vx`, `hot.vy`.
 * `r.avoid` scales it: 1 is the band and weight the kinds were tuned with, 0 leaves the heading alone, and
 * more than 1 widens the band.
 */
export function steer(r, p, vx, vy, sp, dt) {
  hot.vx = vx;
  hot.vy = vy;
  if (r.mode !== "around" || r.avoid <= 0) return;
  sdf(r, p.x, p.y);
  const band = BAND * r.avoid;
  if (hot.sd >= band) return;
  const w = (1 - ss(0, band, Math.max(hot.sd, 0))) * Math.min(1, r.avoid);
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
  const gain = h.gain * r.bright;
  hot.am = gain;
  switch (r.cm) {
    case "custom":
      return h.custom;
    case "person":
      return h.person;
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
      hot.am = (1.3 - 0.9 * t) * gain;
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

/** True when (x, y) lies inside the label box and the text goes around it. Never at `avoid` 0; the box grows by 6px per step of `avoid` above 1. */
export function boxed(r, x, y) {
  if (r.mode !== "around" || r.avoid <= 0) return false;
  const grow = Math.max(0, r.avoid - 1) * SKIP_GROW;
  return Math.abs(x - r.ob.cx) < r.ob.hw + grow && Math.abs(y - r.ob.cy) < r.ob.hh + grow;
}

/**
 * Pushes a particle with velocity (p.vx, p.vy) off the label box for a step of `h` seconds when the text goes
 * around. The push is zero at the edge of a field `BAND * (0.6 + 0.9 * avoid)` wide, rises smoothly toward the
 * box and keeps growing with depth inside it, along the outward normal plus a smaller push along the tangent on
 * the side the particle is already on, so it flows round the word. The strength is `avoid` times a constant.
 * Leaves in `hot.dim` how much to dim the particle: 1 away from the box, falling smoothly to 0 inside it.
 */
export function repel(r, p, h) {
  hot.dim = 1;
  if (r.mode !== "around" || r.avoid <= 0) return;
  sdf(r, p.x, p.y);
  hot.dim = 1 - Math.min(1, r.avoid) * (1 - ss(DIM_FROM, DIM_TO, hot.sd));
  const reach = BAND * (0.6 + 0.9 * r.avoid);
  if (hot.sd >= reach) return;
  const near = hot.sd > 0 ? Math.pow(1 - ss(0, reach, hot.sd), POW) : 1 - hot.sd / DEPTH;
  const a = PUSH * Math.pow(r.avoid, GAIN) * near * h;
  const tx = -hot.ny;
  const ty = hot.nx;
  const apart = Math.sign((p.x - r.ob.cx) * tx + (p.y - r.ob.cy) * ty) || 1;
  const down = ss(0.2, 0.5, Math.abs(ty));
  const side = apart * (1 - down) + Math.sign(ty) * down;
  p.vx += (hot.nx + tx * side * TANGENT) * a;
  p.vy += (hot.ny + ty * side * TANGENT) * a;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > SPEED_CAP) {
    p.vx *= SPEED_CAP / speed;
    p.vy *= SPEED_CAP / speed;
  }
}

/** `perK` particles per 1000 square CSS pixels, scaled by the mount's eased density. */
export function count(r, perK) {
  return Math.round((perK * r.crowd * r.w * r.h) / 1000);
}

/** Grows or trims `r.p` to `n` particles. The first fill is made fresh (spread through the row) by `make(r, p, true)`; later growth comes in at the edge. Adds none while the mount is leaving. */
export function pool(r, n, make) {
  const fresh = !r.p.length;
  while (r.p.length < n && !r.out) r.p.push(make(r, {}, fresh));
  if (r.p.length > n) r.p.length = n;
}
