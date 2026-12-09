/**
 * The circuit kind: traces routed on a grid of 4px cells that run across the
 * row (and jog around every run of the row's content, `r.obs`, when the text
 * goes around it, so a title and a group of buttons at the far end are both kept clear), with
 * pulses that travel each trace and light a pad at either end. The layout is
 * built once per size, density, direction and text mode, then only the pulses
 * move. A layout that leaves part of the row's width without a trace is drawn
 * again, up to `TRIES` times, and the fullest one is kept. See paint.js for the
 * row `r`.
 */
import { ci6, clamp, dot, hot, ink, line, rand } from "./paint.js";

const R = Math.random;
const TENTHS = 10;
const TRIES = 4;

function tenthsCrossed(r, traces) {
  const crossed = new Uint8Array(TENTHS);
  const tenth = r.w / TENTHS;
  for (const T of traces) {
    const a = T.xs[0];
    const b = T.xs[T.xs.length - 1];
    const from = Math.max(0, Math.floor((Math.min(a, b) + 1) / tenth));
    const to = Math.min(TENTHS - 1, Math.floor((Math.max(a, b) - 1) / tenth));
    for (let i = from; i <= to; i++) crossed[i] = 1;
  }
  return crossed.reduce((sum, hit) => sum + hit, 0);
}

function build(r) {
  let fullest = [];
  let most = -1;
  for (let tries = 0; tries < TRIES && most < TENTHS; tries++) {
    const traces = layout(r);
    const crossed = tenthsCrossed(r, traces);
    if (crossed > most) {
      fullest = traces;
      most = crossed;
    }
  }
  return fullest;
}

function layout(r) {
  const P = 4;
  const cols = Math.ceil(r.w / P) + 1;
  const nL = Math.max(3, Math.floor((r.h - 4) / P));
  const y0 = Math.round((r.h - (nL - 1) * P) / 2);
  const occ = new Uint8Array(cols * nL);
  const diag = new Uint8Array(cols * nL);
  const X = (ci) => (r.dir > 0 ? ci * P : r.w - ci * P);
  const Y = (l) => y0 + l * P;
  if (r.mode === "around") {
    for (const o of r.obs ?? [r.ob]) {
      for (let ci = 0; ci < cols; ci++) {
        for (let l = 0; l < nL; l++) {
          if (Math.abs(X(ci) - o.cx) < o.hw + 3 && Math.abs(Y(l) - o.cy) < o.hh + 1) occ[ci * nL + l] = 2;
        }
      }
    }
  }
  const free = (ci, l) => l >= 0 && l < nL && ci < cols && !occ[ci * nL + l];
  const ok = (ci, l, dl) => free(ci + 1, l + dl) && (!dl || !diag[ci * nL + Math.min(l, l + dl)]);
  const route = (c0, l0, maxLen, replay) => {
    if (!free(c0, l0)) return null;
    const cells = [c0, l0];
    const moves = [];
    let ci = c0;
    let l = l0;
    let run = 0;
    let jog = 0;
    let jd = 0;
    while (ci < cols - 1 && moves.length < maxLen) {
      let dl;
      if (replay) {
        if (moves.length >= replay.length) break;
        dl = replay[moves.length];
        if (!ok(ci, l, dl)) return null;
      } else {
        if (jog <= 0) {
          const la = Math.min(cols - 1, ci + 7);
          let need = 0;
          for (let k = 1; k <= 7 && ci + k < cols; k++) {
            if (occ[(ci + k) * nL + l] === 2) {
              need = 1;
              break;
            }
          }
          if (need) {
            let best = l;
            let bd = 99;
            for (let t = 0; t < nL; t++) {
              if (occ[la * nL + t] !== 2 && Math.abs(t - l) < bd) {
                bd = Math.abs(t - l);
                best = t;
              }
            }
            if (bd < 99 && bd > 0) {
              jd = Math.sign(best - l);
              jog = bd;
            }
          } else if (run >= 3 && R() < 0.09) {
            jd = R() < 0.5 ? -1 : 1;
            jog = 1 + ((R() * 3) | 0);
          }
        }
        dl = jog > 0 ? jd : 0;
        if (!ok(ci, l, dl)) {
          const a = R() < 0.5 ? -1 : 1;
          dl = ok(ci, l, 0) ? 0 : ok(ci, l, a) ? a : ok(ci, l, -a) ? -a : 9;
          jog = 0;
        }
        if (dl === 9) break;
      }
      if (dl) {
        jog--;
        run = 0;
      } else run++;
      ci++;
      l += dl;
      cells.push(ci, l);
      moves.push(dl);
    }
    return { cells, moves };
  };
  const pulse = () => ({ s: 0, wait: rand(0, 2.5), sp: rand(45, 150), tail: rand(18, 70), pk: R() < 0.28, br: rand(0.55, 1), ph: rand(0, 6.28), hit: 0 });
  const traces = [];
  const commit = (res) => {
    const cells = res.cells;
    const n = cells.length / 2;
    const xs = [];
    const ys = [];
    const cum = [0];
    for (let i = 0; i < n; i++) {
      const ci = cells[i * 2];
      const l = cells[i * 2 + 1];
      occ[ci * nL + l] = 1;
      if (i < n - 1 && cells[i * 2 + 3] !== l) diag[ci * nL + Math.min(l, cells[i * 2 + 3])] = 1;
      const inn = i > 0 ? l - cells[i * 2 - 1] : 9;
      const out = i < n - 1 ? cells[i * 2 + 3] - l : 8;
      if (inn !== out) {
        xs.push(X(ci));
        ys.push(Y(l));
      }
    }
    for (let k = 1; k < xs.length; k++) cum.push(cum[k - 1] + Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]));
    const L = cum[cum.length - 1];
    traces.push({
      xs,
      ys,
      cum,
      L,
      ps: cells[0] > 0,
      pe: cells[cells.length - 2] < cols - 1,
      lw: R() < 0.2 ? 1.5 : 1,
      ci: ci6(),
      base: rand(0.1, 0.17),
      f0: 0,
      f1: 0,
      pulses: L > 160 && R() < 0.5 ? [pulse(), pulse()] : [pulse()],
    });
  };
  for (let n = Math.round(nL * 3.4 * r.density); n > 0; n--) {
    const c0 = R() < 0.45 ? 0 : 2 + ((R() * cols * 0.85) | 0);
    const l0 = (R() * nL) | 0;
    const maxLen = R() < 0.55 ? cols : 10 + ((R() * 45) | 0);
    const lead = route(c0, l0, maxLen);
    if (!lead || lead.moves.length < 6) continue;
    commit(lead);
    for (let b = 1; b <= 2 && R() < 0.4; b++) {
      const mate = route(c0, l0 + b, maxLen, lead.moves);
      if (!mate || mate.moves.length < 6) break;
      commit(mate);
    }
  }
  return traces;
}

export const circuit = {
  text: "around",
  init(r) {
    r.s.key = "";
  },
  step(r, dt, c) {
    const key = r.mode + r.dir + r.density + "|" + r.w;
    if (r.s.key !== key) {
      r.s.key = key;
      r.s.tr = build(r);
    }
    let AX = 0;
    let AY = 0;
    const at = (T, q) => {
      let i = 1;
      while (i < T.cum.length - 1 && T.cum[i] < q) i++;
      const f = (q - T.cum[i - 1]) / (T.cum[i] - T.cum[i - 1] || 1);
      AX = T.xs[i - 1] + (T.xs[i] - T.xs[i - 1]) * f;
      AY = T.ys[i - 1] + (T.ys[i] - T.ys[i - 1]) * f;
    };
    const pad = (T, x, y, f) => {
      c.fillStyle = ink(r, T.ci, x, y, 1 - f);
      c.globalAlpha = clamp((0.28 + 0.7 * f) * hot.am) * r.k;
      c.fillRect(x - 1.5, y - 1, 3, 3);
    };
    const fade = Math.exp(-dt * 5);
    for (const T of r.s.tr) {
      const last = T.xs.length - 1;
      c.lineWidth = T.lw;
      for (let i = 1; i <= last; i++) line(r, c, T.ci, T.xs[i - 1], T.ys[i - 1], T.xs[i], T.ys[i], T.base, 0.9);
      T.f0 *= fade;
      T.f1 *= fade;
      if (T.ps) pad(T, T.xs[0], T.ys[0], T.f0);
      if (T.pe) pad(T, T.xs[last], T.ys[last], T.f1);
      for (const u of T.pulses) {
        if (u.wait > 0) {
          u.wait -= dt;
          if (u.wait <= 0) T.f0 = 1;
          continue;
        }
        u.s += u.sp * (0.75 + 0.25 * Math.sin(r.t * 1.3 + u.ph)) * dt;
        if (u.s >= T.L && !u.hit) {
          u.hit = 1;
          T.f1 = 1;
        }
        if (u.s - u.tail > T.L) {
          Object.assign(u, { s: 0, wait: rand(0.2, 2.6), sp: rand(45, 150), tail: rand(18, 70), pk: R() < 0.28, br: rand(0.55, 1), hit: 0 });
          continue;
        }
        const s1 = Math.min(u.s, T.L);
        const s0 = Math.max(0, u.s - u.tail);
        let px = 0;
        let py = 0;
        for (let q = s1; q >= s0; q -= 3) {
          at(T, q);
          if (q < s1 && !(u.pk && (((u.s - q) / 5) | 0) % 2 === 1)) line(r, c, T.ci, AX, AY, px, py, Math.pow(1 - (u.s - q) / u.tail, 1.7) * u.br, (u.s - q) / u.tail);
          px = AX;
          py = AY;
        }
        if (u.s <= T.L) {
          at(T, u.s);
          dot(r, c, T.ci, AX - 1.25, AY - 0.75, 2.5, u.br, 0);
        }
      }
    }
  },
};
