/**
 * The decor kinds made of loose particles: slow embers, snow, rain, confetti,
 * leaves and sparkles. Each is `{ text, init(r), step(r, dt, c) }`; see paint.js
 * for the row `r` and the helpers.
 */
import { PI, boxed, ci6, clamp, count, dot, hot, ink, line, pool, rand, shapes, steer } from "./paint.js";

const R = Math.random;

function stream(cfg) {
  const spawn = (r, p, fresh) => {
    const th = (cfg.angle * PI) / 180;
    const fs = Math.cos(th) * r.h;
    const fb = Math.sin(th) * r.w;
    p.l = cfg.lifetime * (0.6 + 0.8 * R());
    p.z = R();
    p.ph = rand(0, 6.28);
    p.tw = rand(1.2, 2.6);
    p.v = 0;
    p.ci = ci6();
    if (fresh) {
      p.x = rand(0, r.w);
      p.y = rand(0, r.h);
      p.a = rand(0, p.l);
    } else if (R() * (fs + fb) < fb) {
      p.x = rand(0, r.w);
      p.y = r.h + 2;
      p.a = 0;
    } else {
      p.x = r.dir > 0 ? -2 : r.w + 2;
      p.y = rand(0, r.h);
      p.a = 0;
    }
    return p;
  };
  return {
    text: cfg.text,
    init(r) {
      r.p = [];
    },
    step(r, dt, c) {
      const th = (cfg.angle * PI) / 180;
      const ux = r.dir * Math.cos(th);
      const uy = -Math.sin(th);
      const turn = Math.min(1, dt * 9);
      pool(r, count(r, cfg.density), spawn);
      c.lineWidth = 1;
      for (const p of r.p) {
        p.a += dt;
        if (p.a > p.l || p.x < -14 || p.x > r.w + 14 || p.y < -5 || p.y > r.h + 6) {
          spawn(r, p, false);
          continue;
        }
        let sp = cfg.speed * (0.5 + p.z);
        const wb = Math.sin(r.t * p.tw + p.ph) * 5;
        const vx = ux * sp - uy * wb;
        const vy = uy * sp + ux * wb;
        steer(r, p, vx, vy, sp, dt);
        if (!p.v) {
          p.vx = hot.vx;
          p.vy = hot.vy;
          p.v = 1;
        }
        p.vx += (hot.vx - p.vx) * turn;
        p.vy += (hot.vy - p.vy) * turn;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const env = Math.min(1, p.a / 0.3) * Math.min(1, (p.l - p.a) / Math.min(1.2, p.l * 0.6));
        const a = (0.14 + 0.55 * p.z) * env;
        const u = p.a / p.l;
        dot(r, c, p.ci, p.x, p.y, p.z > 0.75 ? 2 : p.z > 0.4 ? 1.5 : 1, a, u);
      }
    },
  };
}

export const embers = stream({ angle: 48, speed: 5, lifetime: 8, density: 11, text: "behind" });

export const snow = {
  text: "around",
  init(r) {
    r.p = [];
    r.s.pile = new Float32Array(Math.ceil((r.lab.x1 - r.lab.x0) / 2) + 1);
  },
  step(r, dt, c) {
    const L = r.lab;
    const pile = r.s.pile;
    const make = (r, p, fresh) => {
      p.x = rand(-12, r.w + 12);
      p.y = fresh ? rand(0, r.h) : -2;
      p.z = R();
      p.ph = rand(0, 6.28);
      p.ci = ci6();
      return p;
    };
    pool(r, count(r, 5), make);
    for (let i = 0; i < pile.length; i++) pile[i] = Math.max(0, pile[i] - dt * 0.3);
    for (const p of r.p) {
      p.y += (9 + 20 * p.z) * dt;
      p.x += (r.dir * 5 + Math.sin(r.t * 1.1 + p.ph) * 7) * dt;
      if (r.mode === "around" && p.x > L.x0 && p.x < L.x1) {
        const col = ((p.x - L.x0) / 2) | 0;
        const top = L.y0 - 1 - pile[col];
        if (p.y >= top && p.y <= top + 3) {
          pile[col] = Math.min(4, pile[col] + 0.7);
          if (col > 0) pile[col - 1] = Math.min(4, pile[col - 1] + 0.25);
          if (col < pile.length - 1) pile[col + 1] = Math.min(4, pile[col + 1] + 0.25);
          make(r, p, false);
          continue;
        }
      }
      if (p.y > r.h + 2) {
        make(r, p, false);
        continue;
      }
      dot(r, c, p.ci, p.x, p.y, p.z > 0.6 ? 2 : 1.5, 0.25 + 0.6 * p.z, p.y / r.h);
    }
    if (r.mode === "around") {
      for (let i = 0; i < pile.length; i++) {
        if (pile[i] <= 0.3) continue;
        const x = L.x0 + i * 2;
        c.fillStyle = ink(r, i % 6, x, L.y0, 0);
        c.globalAlpha = clamp(0.8 * hot.am) * r.k;
        c.fillRect(x, L.y0 - 1 - pile[i], 2, pile[i]);
      }
    }
  },
};

export const rain = {
  text: "around",
  init(r) {
    r.p = [];
    r.s.q = [];
  },
  step(r, dt, c) {
    const L = r.lab;
    const q = r.s.q;
    const make = (r, p, fresh) => {
      p.x = rand(-20, r.w + 20);
      p.y = fresh ? rand(-30, r.h) : rand(-30, -4);
      p.z = R();
      p.ci = ci6();
      return p;
    };
    const splash = (x, y, ci) => {
      for (let i = 0; i < 3; i++) q.push({ x, y, vx: rand(-45, 45), vy: -rand(25, 70), a: 0, l: rand(0.18, 0.38), ci });
    };
    pool(r, count(r, 3.2), make);
    c.lineWidth = 1;
    for (const p of r.p) {
      const k = 0.7 + 0.6 * p.z;
      const vx = r.dir * 70 * k;
      const vy = 300 * k;
      const py = p.y;
      p.x += vx * dt;
      p.y += vy * dt;
      if (r.mode === "around" && p.x > L.x0 - 1 && p.x < L.x1 + 1 && p.y >= L.y0 - 2 && py < L.y0 - 2) {
        splash(p.x, L.y0 - 2, p.ci);
        make(r, p, false);
        continue;
      }
      if (p.y >= r.h - 1) {
        splash(p.x, r.h - 1, p.ci);
        make(r, p, false);
        continue;
      }
      const len = 6 + 6 * p.z;
      const m = Math.hypot(vx, vy);
      line(r, c, p.ci, p.x - (vx / m) * len, p.y - (vy / m) * len, p.x, p.y, 0.18 + 0.4 * p.z, p.y / r.h);
    }
    let j = 0;
    for (const s of q) {
      s.a += dt;
      if (s.a >= s.l) continue;
      s.vy += 380 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      dot(r, c, s.ci, s.x, s.y, 1, (1 - s.a / s.l) * 0.7, 1);
      q[j++] = s;
    }
    q.length = j;
  },
};

export const confetti = {
  text: "around",
  init(r) {
    r.p = [];
  },
  step(r, dt, c) {
    const make = (r, p, fresh) => {
      p.x = rand(-12, r.w + 12);
      p.y = fresh ? rand(0, r.h) : -4;
      p.z = R();
      p.ph = rand(0, 6.28);
      p.fs = rand(2.5, 6);
      p.w = rand(3, 5.5);
      p.h = rand(1.5, 2.5);
      p.ci = ci6();
      return p;
    };
    pool(r, count(r, 4.8), make);
    const k = r.dpr;
    for (const p of r.p) {
      const sp = 9 + 16 * p.z;
      steer(r, p, r.dir * 9 + Math.sin(r.t * 1.6 + p.ph) * 14, sp, sp, dt);
      p.x += hot.vx * dt;
      p.y += hot.vy * dt;
      if (p.y > r.h + 4 || p.x < -20 || p.x > r.w + 20) {
        make(r, p, false);
        continue;
      }
      const flip = Math.cos(r.t * p.fs + p.ph);
      const ang = Math.sin(r.t * 0.9 + p.ph) * 0.9 + p.ph;
      const cs = Math.cos(ang) * k;
      const sn = Math.sin(ang) * k;
      const w = p.w * Math.max(0.18, Math.abs(flip));
      c.fillStyle = ink(r, p.ci, p.x, p.y, p.y / r.h);
      c.globalAlpha = clamp((0.4 + 0.5 * p.z) * (flip < 0 ? 0.6 : 1) * hot.am) * r.k;
      c.setTransform(cs, sn, -sn, cs, p.x * k, p.y * k);
      c.fillRect(-w / 2, -p.h / 2, w, p.h);
    }
    c.setTransform(k, 0, 0, k, 0, 0);
  },
};

const FALL = [2, 3, 4, 2, 3];

export const leaves = {
  text: "around",
  init(r) {
    r.p = [];
  },
  step(r, dt, c) {
    const k = r.dpr;
    const outlines = shapes().leaves;
    const make = (r, p, fresh) => {
      p.x = rand(-16, r.w + 16);
      p.y = fresh ? rand(0, r.h) : -8;
      p.z = R();
      p.ph = rand(0, 6.28);
      p.om = rand(1.4, 2.6);
      p.fs = rand(1.5, 4);
      p.s = rand(3.2, 5.4);
      p.k = (R() * outlines.length) | 0;
      p.ci = FALL[(R() * 5) | 0];
      p.u = rand(0.2, 0.7);
      p.spin = R() < 0.3 ? rand(-1.2, 1.2) : 0;
      p.rest = 0;
      return p;
    };
    pool(r, Math.max(8, count(r, 2.7)), make);
    for (const p of r.p) {
      let ang;
      let flip;
      let al = 1;
      if (p.rest > 0) {
        p.rest -= dt;
        if (p.rest <= 0) {
          make(r, p, false);
          continue;
        }
        ang = p.ra;
        flip = 1;
        al = Math.min(1, p.rest / 0.8);
      } else {
        const sw = r.t * p.om + p.ph;
        const sp = 10 + 12 * p.z;
        steer(r, p, r.dir * 8 + Math.cos(sw) * 20, sp + Math.sin(2 * sw) * 5, sp + 10, dt);
        p.x += hot.vx * dt;
        p.y += hot.vy * dt;
        if (p.x < -24 || p.x > r.w + 24) {
          make(r, p, false);
          continue;
        }
        ang = Math.sin(sw) * 0.9 + p.spin * r.t + p.ph;
        flip = Math.cos(r.t * p.fs + p.ph);
        if (p.y > r.h - 3) {
          p.rest = rand(1.4, 3);
          p.ra = rand(-0.3, 0.3) + (R() < 0.5 ? 0 : PI);
          p.y = r.h - 2.5;
        }
      }
      const sx = p.s * (Math.abs(flip) < 0.2 ? 0.2 * (flip < 0 ? -1 : 1) : flip);
      const cs = Math.cos(ang);
      const sn = Math.sin(ang);
      c.fillStyle = ink(r, p.ci, p.x, p.y, p.u);
      c.globalAlpha = clamp((0.42 + 0.5 * p.z) * al * (flip < 0 ? 0.65 : 1) * hot.am) * r.k;
      c.setTransform(cs * sx * k, sn * sx * k, -sn * p.s * k, cs * p.s * k, p.x * k, p.y * k);
      c.fill(outlines[p.k]);
    }
    c.setTransform(k, 0, 0, k, 0, 0);
  },
};

export const sparkles = {
  text: "around",
  init(r) {
    r.p = [];
  },
  step(r, dt, c) {
    const k = r.dpr;
    const { star, rays } = shapes();
    const make = (r, p, fresh) => {
      p.x = rand(2, r.w - 2);
      p.y = rand(3, r.h - 3);
      const tight = boxed(r, p.x, p.y);
      if (tight) {
        const top = r.ob.cy - r.ob.hh - 1;
        const bottom = r.ob.cy + r.ob.hh + 1;
        const above = top > 2;
        const below = bottom < r.h - 2;
        if (above && below) p.y = R() < 0.5 ? rand(2, top) : rand(bottom, r.h - 2);
        else if (above) p.y = rand(2, top);
        else if (below) p.y = rand(bottom, r.h - 2);
        else {
          const after = r.ob.cx + r.ob.hw + 1;
          p.x = after < r.w - 2 ? rand(after, r.w - 2) : rand(2, Math.max(2, r.ob.cx - r.ob.hw - 1));
        }
      }
      p.z = R();
      p.l = rand(0.7, 1.9);
      p.a = fresh ? rand(0, p.l) : -rand(0, 0.8);
      p.s = tight ? rand(1.8, 3) : p.z > 0.86 ? rand(5.5, 7.5) : rand(2, 4.5);
      p.rot = rand(-0.5, 0.5);
      p.ci = ci6();
      p.sq = R() < 0.3;
      return p;
    };
    pool(r, Math.max(8, count(r, 3.6)), make);
    for (const p of r.p) {
      p.a += dt;
      p.x += r.dir * (2 + 5 * p.z) * dt;
      if (p.a > p.l || p.x < -8 || p.x > r.w + 8) {
        make(r, p, false);
        continue;
      }
      if (p.a < 0 || boxed(r, p.x, p.y)) continue;
      const f = p.a / p.l;
      const e = Math.pow(Math.sin(PI * f), 1.4);
      c.fillStyle = ink(r, p.ci, p.x, p.y, f);
      c.globalAlpha = clamp((0.35 + 0.65 * p.z) * e * hot.am) * r.k;
      if (p.sq) {
        const s = p.s > 4 ? 2 : 1.5;
        c.setTransform(k, 0, 0, k, 0, 0);
        c.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        continue;
      }
      const ang = p.rot * (f - 0.5);
      const s = p.s * (0.35 + 0.65 * e) * k;
      const cs = Math.cos(ang) * s;
      const sn = Math.sin(ang) * s;
      c.setTransform(cs, sn, -sn, cs, p.x * k, p.y * k);
      c.fill(star);
      if (p.s > 5) {
        c.setTransform(cs * 1.7, sn * 1.7, -sn * 1.7, cs * 1.7, p.x * k, p.y * k);
        c.globalAlpha *= 0.6;
        c.fill(rays);
      }
    }
    c.setTransform(k, 0, 0, k, 0, 0);
  },
};
