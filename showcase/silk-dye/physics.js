import { CHEMISTRY, GSM_PER_MOMME, REFERENCE_DEPTH, SILK_KS, dyeAbsorption, dyeLabel, encode, reflectanceOf } from "./catalog.js";

const REFERENCE_AMOUNT = (REFERENCE_DEPTH * 6 * GSM_PER_MOMME) / 1e4;
const S_DRY = 0.015;
const S_ENTRY = 0.62;
const SURFACE_TENSION = 0.072;
const UNDO_DEPTH = 8;
const FRONT_SHARE = 0.75;
const COVERED = 0.08;
const CONTACT_PASSES = 3;
const POOL_DRAIN = 30;
const DRY_RING_SHIFT = 0.5;
const MIN_DT = 1e-6;
const BLOCK_SHIFT = 4;
const DYE_SIDES = 6;

let transportScratch = null;
let stepStamp = 0;

function scratchFor(n) {
  if (!transportScratch || transportScratch.n < n) {
    transportScratch = {
      n, drawn: new Float64Array(n), overdrawn: new Int32Array(n), flagged: new Uint8Array(n),
      faceSeen: new Uint8Array(n * 2), faces: new Int32Array(n * 4), scale: new Float64Array(n * DYE_SIDES),
      faceFlux: new Float64Array(n * 2 * DYE_SIDES), faceStamp: new Int32Array(n * 2),
    };
  }
  return transportScratch;
}

export const BASELINE_CALIBRATION = Object.freeze({ permeabilityScale: 1, evaporationScale: 1, strikeScale: 1, coffeeRingScale: 1 });

export function saturationVaporPressure(tempC) {
  return 6.1094 * Math.exp((17.625 * tempC) / (tempC + 243.04));
}

export function evaporationRate({ tempC, humidityPct, airflow }) {
  return 3.2e-7 * saturationVaporPressure(tempC) * Math.max(0, 1 - humidityPct / 100) * airflow;
}

export function washburnDiffusivity(fabric, tempC) {
  const viscosity = 1e-3 * Math.exp(-0.024 * (tempC - 20));
  const radius = fabric.capillaryRadiusUm * 1e-6;
  return ((SURFACE_TENSION * radius) / (2 * viscosity)) * 1e4 * (fabric.porosity / 1.5);
}

export function dropImpact(volumeMl, heightCm, tension = SURFACE_TENSION, viscosity = 1) {
  const diameterCm = Math.cbrt((6 * volumeMl) / Math.PI);
  const velocity = Math.min(9, Math.sqrt(2 * 9.81 * (heightCm / 100)));
  const weber = (1000 * velocity * velocity * (diameterCm / 100)) / tension;
  const ohnesorge = (1e-3 * viscosity) / Math.sqrt(1000 * tension * (diameterCm / 100));
  const spread = Math.max(1.4, 0.9 * Math.pow(weber, 0.25) / Math.sqrt(viscosity));
  const splash = weber * Math.pow(ohnesorge, -0.4);
  return { diameterCm, velocity, weber, radiusCm: (spread * diameterCm) / 2, satellites: splash > 3000 ? Math.min(28, Math.floor((splash / 3000 - 1) * 7) + 2) : 0 };
}

const STEADY_HAND = Object.freeze({ amount: 1, width: 1, lean: null });
const PEN_RESPONSE = {
  dropper: { amount: [0.4, 1.5], lean: 0.6 },
  bottle: { amount: [0.25, 1.8], lean: 0.6 },
  brush: { amount: [0.35, 1.45], width: [0.35, 1.45], lean: 1.2 },
  mist: { amount: [0.35, 1.6], lean: 0.6 },
  salt: { amount: [0.35, 1.6], lean: 0.6 },
  solvent: { amount: [0.35, 1.6], lean: 0.6 },
  resist: { width: [0.5, 1.5] },
};
const MAX_TILT_DEG = 85;

function throughOne([low, high], pressure) {
  const p = Math.min(1, Math.max(0, pressure));
  return p <= 0.5 ? low + (1 - low) * (p / 0.5) : 1 + (high - 1) * ((p - 0.5) / 0.5);
}

const slope = (deg) => Math.tan((Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, deg || 0)) * Math.PI) / 180);

export function penResponse(applicator, pen) {
  if (!pen) return STEADY_HAND;
  const spec = PEN_RESPONSE[applicator] ?? {};
  const tu = slope(pen.tiltX), tv = slope(pen.tiltY);
  const len = Math.hypot(tu, tv, 1);
  const gain = spec.lean ?? 0;
  return {
    amount: spec.amount ? throughOne(spec.amount, pen.pressure) : 1,
    width: spec.width ? throughOne(spec.width, pen.pressure) : 1,
    lean: gain && (tu || tv) ? { u: (tu / len) * gain, v: (tv / len) * gain } : null,
  };
}

export function makeInk(brand, color, depthPct, fabric, pretreatment) {
  const chem = CHEMISTRY[color.chemistry] ?? CHEMISTRY.leveling;
  const gramsPerMl = ((depthPct / 100) * fabric.gsm) / fabric.capacityMlPerM2;
  const absorption = dyeAbsorption(color);
  return {
    key: brand.id + "|" + dyeLabel(color),
    brand: brand.short,
    code: color.code,
    name: color.name,
    hex: color.hex,
    gramsPerMl,
    kPerMl: absorption.map((a) => (gramsPerMl / REFERENCE_AMOUNT) * a),
    strike: chem.strikeRate * (pretreatment.strike[brand.kind] ?? 1),
    mobility: Math.min(1, (0.7 + 0.3 * chem.diffusivity) / Math.sqrt(brand.viscosity)),
    saltSensitivity: chem.saltSensitivity * (color.split ? 1.3 : 1),
    viscosity: brand.viscosity,
  };
}

function weaveNoise(nx, ny, seed) {
  const out = new Float32Array(nx * ny);
  let s = seed >>> 0 || 1;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const octave = (cell, stretch, amp) => {
    const gx = Math.ceil(nx / cell) + 2;
    const gy = Math.ceil(ny / (cell * stretch)) + 2;
    const grid = new Float32Array(gx * gy);
    for (let k = 0; k < grid.length; k++) grid[k] = rand();
    for (let y = 0; y < ny; y++) {
      const fy = y / (cell * stretch);
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      for (let x = 0; x < nx; x++) {
        const fx = x / cell;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const a = grid[y0 * gx + x0];
        const b = grid[y0 * gx + x0 + 1];
        const c = grid[(y0 + 1) * gx + x0];
        const d = grid[(y0 + 1) * gx + x0 + 1];
        out[y * nx + x] += amp * ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty);
      }
    }
  };
  octave(9, 3, 0.45);
  octave(3, 4, 0.35);
  octave(1, 6, 0.2);
  return out;
}

const STATE_FIELDS = ["fiber", "surface", "salt", "solvent", "resist", "mask", "pinned", "mixStrike", "mixMobility", "mixSalt"];

export function createSimulation({ widthCm, heightCm, fabric, cellBudget = 65536, seed = 7 }) {
  const nx = Math.max(8, Math.round(Math.sqrt((cellBudget * widthCm) / heightCm)));
  const ny = Math.max(8, Math.round(cellBudget / nx));
  const n = nx * ny;
  const dx = widthCm / nx;
  const dy = heightCm / ny;
  const cellArea = dx * dy;
  const f32 = () => new Float32Array(n);
  const rgb = () => [f32(), f32(), f32()];

  const sim = {
    nx, ny, n, dx, dy, widthCm, heightCm, fabric,
    fiber: f32(), surface: f32(), salt: f32(), solvent: f32(), resist: f32(), mask: f32().fill(1), pinned: f32(),
    mixStrike: f32(), mixMobility: f32(), mixSalt: f32(),
    mobileK: rgb(), backMobileK: rgb(), boundK: rgb(), backBoundK: rgb(),
    grain: weaveNoise(nx, ny, seed),
    gravityV: f32(), exposureFront: f32().fill(1), exposureBack: f32().fill(COVERED),
    contacts: { count: 0, a: new Int32Array(0), b: new Int32Array(0), faceA: new Uint8Array(0), faceB: new Uint8Array(0) },
    contactsActive: false,
    hang: false,
    conditions: { tempC: 22, humidityPct: 50, airflow: 1 },
    calibration: { ...BASELINE_CALIBRATION },
    elapsed: 0,
    appliedMl: 0,
    ledger: new Map(),
    wetSince: null,
    lastDryTime: null,
    version: 0,
  };

  const gx = f32();
  const gy = f32();
  const next = {
    w: f32(), solvent: f32(), mixStrike: f32(), mixMobility: f32(), mixSalt: f32(),
    mobF: rgb(), mobB: rgb(),
  };
  const out = f32();
  const fx = f32();
  const fy = f32();
  let box = null;
  let peakS = 0;
  let peakH = 0;
  const undo = [];
  const wetByContact = new Uint8Array(n);
  const blocksX = (nx + (1 << BLOCK_SHIFT) - 1) >> BLOCK_SHIFT;
  const blockWet = new Uint8Array(ny * blocksX);
  const blockActive = new Uint8Array(ny * blocksX);
  const runY = new Int32Array(ny * blocksX);
  const runFrom = new Int32Array(ny * blocksX);
  const runTo = new Int32Array(ny * blocksX);
  const mobile = [], mobileNext = [];
  for (let ch = 0; ch < 3; ch++) {
    mobile.push(sim.mobileK[ch], sim.backMobileK[ch]);
    mobileNext.push(next.mobF[ch], next.mobB[ch]);
  }
  const copies = [[next.solvent, sim.solvent], [next.mixStrike, sim.mixStrike], [next.mixMobility, sim.mixMobility], [next.mixSalt, sim.mixSalt]];
  for (let c = 0; c < DYE_SIDES; c++) copies.push([mobileNext[c], mobile[c]]);
  let liveBuckets = { source: null, flags: null, list: null, count: 0 };

  function markWet(i) {
    const y = (i / nx) | 0, x = i - y * nx, row = y * blocksX;
    blockWet[row + (x >> BLOCK_SHIFT)] = 1;
    if (x > 0) blockWet[row + ((x - 1) >> BLOCK_SHIFT)] = 1;
    if (x < nx - 1) blockWet[row + ((x + 1) >> BLOCK_SHIFT)] = 1;
  }

  const cap = () => fabric.capacityMlPerM2 / 1e4;

  function rebuildFaces() {
    const a = fabric.warpWeftAnisotropy;
    const ax = 1 / Math.sqrt(a);
    const ay = Math.sqrt(a);
    const { mask, resist, grain } = sim;
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const i = y * nx + x;
        if (x < nx - 1) {
          const j = i + 1;
          gx[i] = mask[i] * mask[j] * (1 - Math.max(resist[i], resist[j])) * (0.7 + 0.6 * (grain[i] + grain[j]) * 0.5) * ax;
        } else gx[i] = 0;
        if (y < ny - 1) {
          const j = i + nx;
          gy[i] = mask[i] * mask[j] * (1 - Math.max(resist[i], resist[j])) * (0.7 + 0.6 * (grain[i] + grain[j]) * 0.5) * ay;
        } else gy[i] = 0;
      }
    }
  }

  function water(i) {
    return sim.fiber[i] + sim.surface[i];
  }

  function grow(x0, y0, x1, y1) {
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(nx - 1, x1); y1 = Math.min(ny - 1, y1);
    if (!box) box = { x0, y0, x1, y1 };
    else {
      box.x0 = Math.min(box.x0, x0); box.y0 = Math.min(box.y0, y0);
      box.x1 = Math.max(box.x1, x1); box.y1 = Math.max(box.y1, y1);
    }
  }

  function setWater(i, w) {
    const c = cap();
    sim.fiber[i] = Math.min(w, c);
    sim.surface[i] = Math.max(0, w - c);
  }

  function cellOf(u, v) {
    const x = Math.min(nx - 1, Math.max(0, Math.floor(u / dx)));
    const y = Math.min(ny - 1, Math.max(0, Math.floor(v / dy)));
    return { x, y, i: y * nx + x };
  }

  function addLiquid(i, ml, ink, back) {
    if (sim.mask[i] < 0.5 || ml <= 0) return 0;
    const perArea = ml / cellArea;
    setWater(i, water(i) + perArea);
    markWet(i);
    if (ink) {
      const front = back ? sim.backMobileK : sim.mobileK;
      let k = 0;
      for (let c = 0; c < 3; c++) {
        const add = perArea * ink.kPerMl[c] * (1 - sim.resist[i]);
        front[c][i] += add;
        k += add;
      }
      sim.mixStrike[i] += k * ink.strike;
      sim.mixMobility[i] += k * ink.mobility;
      sim.mixSalt[i] += k * ink.saltSensitivity;
    }
    return ml;
  }

  function splat(u, v, ml, radiusCm, ink, back, profile = 1, lean = null) {
    const r = Math.max(radiusCm, dx * 0.75);
    const tilt = lean ? Math.hypot(lean.u, lean.v) : 0;
    const along = 1 + tilt;
    const lu = tilt ? lean.u / tilt : 0, lv = tilt ? lean.v / tilt : 0;
    const squash = 1 / (along * along) - 1;
    const reach = r * along;
    const x0 = Math.floor((u - reach) / dx), x1 = Math.ceil((u + reach) / dx);
    const y0 = Math.floor((v - reach) / dy), y1 = Math.ceil((v + reach) / dy);
    const cells = [];
    let total = 0;
    for (let y = Math.max(0, y0); y <= Math.min(ny - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(nx - 1, x1); x++) {
        const du = (x + 0.5) * dx - u, dv = (y + 0.5) * dy - v;
        const t = du * lu + dv * lv;
        const d2 = (du * du + dv * dv + (tilt ? t * t * squash : 0)) / (r * r);
        if (d2 > 1) continue;
        const i = y * nx + x;
        if (sim.mask[i] < 0.5) continue;
        const weight = Math.pow(1 - d2, profile) + 0.05;
        cells.push(i, weight);
        total += weight;
      }
    }
    if (!total) {
      const { i } = cellOf(u, v);
      cells.push(i, 1);
      total = 1;
    }
    let placed = 0;
    for (let k = 0; k < cells.length; k += 2) placed += addLiquid(cells[k], (ml * cells[k + 1]) / total, ink, back);
    grow(x0 - 1, y0 - 1, x1 + 1, y1 + 1);
    return placed;
  }

  function record(ink, ml) {
    sim.appliedMl += ml;
    if (!ink) return;
    const row = sim.ledger.get(ink.key) ?? { brand: ink.brand, code: ink.code, name: ink.name, hex: ink.hex, ml: 0, grams: 0 };
    row.ml += ml;
    row.grams += ml * ink.gramsPerMl;
    sim.ledger.set(ink.key, row);
  }

  function touched() {
    sim.version++;
    peakS = 1;
    peakH = Math.max(peakH, 0.2);
    if (sim.wetSince == null) sim.wetSince = sim.elapsed;
  }

  function seeded(u, v, salt) {
    let s = (Math.floor(u * 1000) * 73856093) ^ (Math.floor(v * 1000) * 19349663) ^ (salt * 83492791) ^ sim.version;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  const leanOffset = (lean, reachCm) => (lean ? { u: lean.u * reachCm, v: lean.v * reachCm } : { u: 0, v: 0 });

  function applyDrop({ u, v, volumeMl, heightCm, ink = null, back = false, lean = null }) {
    const hit = dropImpact(volumeMl, heightCm, SURFACE_TENSION, ink?.viscosity ?? 1);
    const rand = seeded(u, v, 1);
    const satelliteShare = hit.satellites ? 0.06 : 0;
    const carry = leanOffset(lean, hit.radiusCm);
    let placed = splat(u + carry.u, v + carry.v, volumeMl * (1 - satelliteShare), hit.radiusCm, ink, back, 0.6, lean);
    for (let k = 0; k < hit.satellites; k++) {
      const angle = rand() * Math.PI * 2;
      const dist = hit.radiusCm * (1.15 + rand() * 1.6);
      const share = (volumeMl * satelliteShare) / hit.satellites;
      const fling = leanOffset(lean, dist * 0.8);
      placed += splat(u + Math.cos(angle) * dist + fling.u, v + Math.sin(angle) * dist + fling.v, share, Math.max(dx, Math.cbrt(share) * 0.7), ink, back, 1);
    }
    record(ink, placed);
    touched();
    return hit;
  }

  function applySegment({ a, b, ml, widthCm, ink = null, back = false, direct = false, lean = null }) {
    const len = Math.hypot(b.u - a.u, b.v - a.v);
    const steps = Math.max(1, Math.ceil(len / (dx * 0.6)));
    const contact = leanOffset(lean, widthCm / 4);
    let placed = 0;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      placed += splat(a.u + (b.u - a.u) * t + contact.u, a.v + (b.v - a.v) * t + contact.v, ml / steps, widthCm / 2, ink, back, direct ? 0.3 : 1, lean);
    }
    record(ink, placed);
    touched();
  }

  function applyMist({ u, v, volumeMl, coneCm, ink = null, back = false, lean = null }) {
    const rand = seeded(u, v, 2);
    const count = Math.round(40 + volumeMl * 90);
    const aim = leanOffset(lean, coneCm * 0.5);
    let placed = 0;
    for (let k = 0; k < count; k++) {
      const r = coneCm * 0.5 * Math.sqrt(rand());
      const angle = rand() * Math.PI * 2;
      const share = volumeMl / count;
      placed += splat(u + aim.u + Math.cos(angle) * r, v + aim.v + Math.sin(angle) * r, share, Math.max(dx * 0.6, Math.cbrt(share) * 0.9), ink, back, 1);
    }
    record(ink, placed);
    touched();
  }

  function applySalt({ u, v, grainMm, grains, spreadCm, lean = null }) {
    const rand = seeded(u, v, 3);
    const strength = 0.7 * Math.pow(grainMm / 1.2, 3);
    const aim = leanOffset(lean, spreadCm * 0.5);
    for (let k = 0; k < grains; k++) {
      const r = spreadCm * 0.5 * Math.sqrt(rand());
      const angle = rand() * Math.PI * 2;
      const { i } = cellOf(u + aim.u + Math.cos(angle) * r, v + aim.v + Math.sin(angle) * r);
      if (sim.mask[i] > 0.5) sim.salt[i] = Math.min(3, sim.salt[i] + strength * (0.6 + rand() * 0.8));
    }
    sim.version++;
  }

  function applyResist({ a, b, lineMm }) {
    const half = Math.max(dx * 0.55, lineMm / 20);
    const len = Math.hypot(b.u - a.u, b.v - a.v);
    const steps = Math.max(1, Math.ceil(len / (dx * 0.5)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const u = a.u + (b.u - a.u) * t, v = a.v + (b.v - a.v) * t;
      const x0 = Math.floor((u - half) / dx), x1 = Math.floor((u + half) / dx);
      const y0 = Math.floor((v - half) / dy), y1 = Math.floor((v + half) / dy);
      for (let y = Math.max(0, y0); y <= Math.min(ny - 1, y1); y++) {
        for (let x = Math.max(0, x0); x <= Math.min(nx - 1, x1); x++) {
          const du = (x + 0.5) * dx - u, dv = (y + 0.5) * dy - v;
          if (du * du + dv * dv <= half * half * 1.2) sim.resist[y * nx + x] = 1;
        }
      }
    }
    rebuildFaces();
    sim.version++;
  }

  function applySolvent({ u: atU, v: atV, volumeMl, alcohol, back = false, lean = null }) {
    const hit = dropImpact(volumeMl, 3, SURFACE_TENSION - 0.05 * (alcohol / 100));
    const r = hit.radiusCm;
    const aim = leanOffset(lean, r);
    const u = atU + aim.u, v = atV + aim.v;
    const x0 = Math.floor((u - r) / dx), x1 = Math.ceil((u + r) / dx);
    const y0 = Math.floor((v - r) / dy), y1 = Math.ceil((v + r) / dy);
    splat(u, v, volumeMl, r, null, back, 0.6);
    for (let y = Math.max(0, y0); y <= Math.min(ny - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(nx - 1, x1); x++) {
        const du = (x + 0.5) * dx - u, dv = (y + 0.5) * dy - v;
        const d2 = (du * du + dv * dv) / (r * r);
        if (d2 <= 1) sim.solvent[y * nx + x] = Math.min(1, sim.solvent[y * nx + x] + (0.25 + 0.75 * (alcohol / 100)) * (1 - d2 * 0.5));
      }
    }
    record(null, volumeMl);
    touched();
  }

  function pretreat({ waterFraction = 0, salt = 0 }) {
    const c = cap();
    for (let i = 0; i < n; i++) {
      if (sim.mask[i] < 0.5) continue;
      if (waterFraction > 0) setWater(i, Math.max(water(i), c * waterFraction));
      if (salt > 0) sim.salt[i] = Math.max(sim.salt[i], salt);
    }
    if (waterFraction > 0) {
      grow(0, 0, nx - 1, ny - 1);
      blockWet.fill(1);
      touched();
    }
    sim.version++;
  }

  function stableDt() {
    const c = cap();
    const d0 = washburnDiffusivity(fabric, sim.conditions.tempC) * sim.calibration.permeabilityScale;
    const s = Math.min(1, peakS);
    const dCap = d0 * Math.sqrt(fabric.warpWeftAnisotropy) * 1.3 * s * s * s * 2.5;
    const dSurf = Math.min(8, 25 * peakH / 0.1);
    const limit = Math.min(dx, dy);
    let dt = (0.22 * limit * limit) / Math.max(1e-6, dCap + dSurf);
    if (sim.hang) dt = Math.min(dt, (0.4 * limit) / Math.max(1e-6, 12 * peakH + 0.15 * c));
    return Math.min(peakS > 0 ? 0.5 : 2, Math.max(MIN_DT, dt));
  }

  function buildRuns(X0, Y0, X1, Y1) {
    const b0 = X0 >> BLOCK_SHIFT, b1 = X1 >> BLOCK_SHIFT, width = 1 << BLOCK_SHIFT;
    let runs = 0;
    for (let y = Y0; y <= Y1; y++) {
      const row = y * blocksX, up = y > 0 ? row - blocksX : -1, down = y < ny - 1 ? row + blocksX : -1;
      let open = -1;
      for (let b = b0; b <= b1; b++) {
        const on = blockWet[row + b] | (up >= 0 ? blockWet[up + b] : 0) | (down >= 0 ? blockWet[down + b] : 0);
        blockActive[row + b] = on;
        if (on && open < 0) open = b;
        if (open >= 0 && (!on || b === b1)) {
          runY[runs] = y;
          runFrom[runs] = Math.max(X0, open * width);
          runTo[runs] = Math.min(X1, (on ? b : b - 1) * width + width - 1);
          runs++;
          open = -1;
        }
      }
    }
    blockWet.fill(0);
    return runs;
  }

  function processed(x, y, X0, Y0, X1, Y1) {
    return y >= Y0 && y <= Y1 && x >= X0 && x <= X1 && blockActive[y * blocksX + (x >> BLOCK_SHIFT)] === 1;
  }

  function liveBucketsFor(contacts) {
    if (liveBuckets.source !== contacts) {
      const count = contacts.bucketStart.length - 1;
      liveBuckets = { source: contacts, flags: new Uint8Array(count), list: new Int32Array(count), count: 0 };
    }
    liveBuckets.flags.fill(0);
    return liveBuckets;
  }

  function step(dt) {
    if (!box) {
      sim.elapsed += dt;
      return;
    }
    const c = cap();
    const calib = sim.calibration;
    const d0 = washburnDiffusivity(fabric, sim.conditions.tempC) * calib.permeabilityScale;
    const kx = (d0 * dt) / (dx * dx);
    const ky = (d0 * dt) / (dy * dy);
    const osm = 2.2;
    const entry = Math.min(0.95, Math.max(0.2, S_ENTRY / Math.sqrt(calib.permeabilityScale)));
    const gravity = sim.hang;
    const { fiber, surface, salt, solvent, mixStrike, mixMobility, mixSalt, mobileK, backMobileK, boundK, backBoundK, gravityV, mask } = sim;
    const X0 = Math.max(0, box.x0 - 1), Y0 = Math.max(0, box.y0 - 1);
    const X1 = Math.min(nx - 1, box.x1 + 1), Y1 = Math.min(ny - 1, box.y1 + 1);
    const runs = buildRuns(X0, Y0, X1, Y1);
    const { drawn, overdrawn: overdrawnCells, faceFlux, faceStamp } = scratchFor(n);
    const stamp = ++stepStamp;
    const contacts = sim.contactsActive && sim.contacts.count ? sim.contacts : null;
    const live = contacts && liveBucketsFor(contacts);
    const bucketOf = contacts ? contacts.bucketOf : null;

    for (let r = 0; r < runs; r++) {
      const from = runY[r] * nx + runFrom[r], to = runY[r] * nx + runTo[r] + 1;
      out.fill(0, from, to);
    }

    for (let r = 0; r < runs; r++) {
      const y = runY[r];
      for (let x = runFrom[r]; x <= runTo[r]; x++) {
        const i = y * nx + x;
        const wi = fiber[i] + surface[i];
        const si = Math.min(1, wi / c);
        const hi = Math.max(0, wi - c);
        for (let dir = 0; dir < 2; dir++) {
          const j = dir === 0 ? i + 1 : i + nx;
          const g = dir === 0 ? (x < X1 ? gx[i] : 0) : (y < Y1 ? gy[i] : 0);
          let f = 0;
          if (g > 0) {
            const wj = fiber[j] + surface[j];
            const sj = Math.min(1, wj / c);
            const dryI = si < S_DRY, dryJ = sj < S_DRY;
            if (!(dryI && dryJ)) {
              const pinned = (dryJ && si < entry) || (dryI && sj < entry);
              if (!pinned) {
                const sm = dryI || dryJ ? Math.max(si, sj) : (si + sj) * 0.5;
                const kr = sm * sm * sm;
                const k = dir === 0 ? kx : ky;
                f = k * kr * c * (si - sj + Math.max(-1.5, Math.min(1.5, osm * (salt[j] - salt[i]))));
                const hj = Math.max(0, wj - c);
                if ((hi > 0 || hj > 0) && si > entry && sj > entry) {
                  const dSurf = Math.min(8, (25 * (hi + hj)) / 0.2);
                  f += ((dSurf * dt) / (dir === 0 ? dx * dx : dy * dy)) * (hi - hj);
                }
                if (gravity && dir === 1) {
                  const gv = (gravityV[i] + gravityV[j]) * 0.5;
                  f += ((12 * (hi + hj) * 0.5 + 0.15 * c * kr) * gv * dt) / dy;
                }
                f *= g;
              }
            }
          }
          if (dir === 0) fx[i] = f;
          else fy[i] = f;
          if (f > 0) out[i] += f;
          else if (f < 0) out[j] -= f;
        }
      }
    }

    const nw = next.w;
    for (let r = 0; r < runs; r++) {
      const from = runY[r] * nx + runFrom[r], to = runY[r] * nx + runTo[r];
      for (let i = from; i <= to; i++) {
        const w = fiber[i] + surface[i];
        const o = out[i];
        out[i] = o > w ? (o > 0 ? w / o : 0) : 1;
        nw[i] = w;
      }
      for (let p = 0; p < copies.length; p++) {
        const dst = copies[p][0], src = copies[p][1];
        for (let i = from; i <= to; i++) dst[i] = src[i];
      }
    }

    const kd = (2e-4 * dt) / (dx * dy);
    const km = (0.9 * dt) / (dx * dy);
    for (let r = 0; r < runs; r++) {
      const y = runY[r];
      for (let x = runFrom[r]; x <= runTo[r]; x++) {
        const i = y * nx + x;
        for (let dir = 0; dir < 2; dir++) {
          const face = i * 2 + dir;
          if (dir === 0 ? x >= X1 : y >= Y1) continue;
          const j = dir === 0 ? i + 1 : i + nx;
          let f = dir === 0 ? fx[i] : fy[i];
          if (f > 0) f *= out[i];
          else if (f < 0) f *= out[j];
          const wi = fiber[i] + surface[i];
          const wj = fiber[j] + surface[j];
          if (f === 0 && (wi <= 0 || wj <= 0)) continue;
          faceStamp[face] = stamp;
          nw[i] -= f;
          nw[j] += f;
          const up = f >= 0 ? i : j;
          const down = f >= 0 ? j : i;
          const wUp = f >= 0 ? wi : wj;
          const share = wUp > 0 ? Math.abs(f) / wUp : 0;
          let kUp = 0;
          for (let s = 0; s < DYE_SIDES; s++) kUp += mobile[s][up];
          const mobility = kUp > 1e-12 ? mixMobility[up] / kUp : 1;
          const exclusion = kUp > 1e-12 ? Math.max(0, 1 - (mixSalt[up] / kUp) * Math.min(1, salt[down])) : 1;
          const carry = Math.min(1, share * mobility * exclusion);
          const sign = f >= 0 ? 1 : -1;
          const both = wi > 0 && wj > 0 && mask[i] > 0 && mask[j] > 0 && (dir === 0 ? gx[i] : gy[i]) > 0;
          const marangoni = both ? Math.max(-0.2, Math.min(0.2, km * (solvent[i] - solvent[j]))) : 0;
          const base = face * DYE_SIDES;
          const spread = both ? kd * mobility * Math.min(wi, wj) : 0;
          const invI = both ? 1 / wi : 0, invJ = both ? 1 / wj : 0;
          let moved = 0;
          for (let s = 0; s < DYE_SIDES; s++) {
            const src = mobile[s];
            let m = sign * carry * src[up];
            if (both) {
              m += spread * (src[i] * invI - src[j] * invJ);
              m += marangoni > 0 ? marangoni * src[i] : marangoni * src[j];
            }
            faceFlux[base + s] = m;
            mobileNext[s][i] -= m;
            mobileNext[s][j] += m;
            moved += m;
          }
          moveMix(i, j, moved, 1);
          const sUp = solvent[up];
          if (sUp > 0) {
            const ms = Math.min(1, share) * sUp * 0.5 * sign;
            next.solvent[i] -= ms;
            next.solvent[j] += ms;
          }
          drawn[i] += (sign > 0 ? carry : 0) + (both ? spread / wi : 0) + Math.max(0, marangoni);
          drawn[j] += (sign < 0 ? carry : 0) + (both ? spread / wj : 0) + Math.max(0, -marangoni);
        }
      }
    }

    let overdrawn = 0;
    for (let r = 0; r < runs; r++) {
      const from = runY[r] * nx + runFrom[r], to = runY[r] * nx + runTo[r];
      for (let i = from; i <= to; i++) {
        if (drawn[i] > 1 - 1e-9) overdrawnCells[overdrawn++] = i;
        drawn[i] = 0;
      }
    }
    if (overdrawn) rescaleOverdrawn(overdrawn, stamp);

    const evap = evaporationRate(sim.conditions) * calib.evaporationScale * dt;
    const zRate = fabric.zBleedConductance;
    const ring = 2.5 * calib.coffeeRingScale;
    const strikeScale = calib.strikeScale;
    let nbx0 = nx, nby0 = ny, nbx1 = -1, nby1 = -1;
    peakS = 0;
    peakH = 0;
    for (let r = 0; r < runs; r++) {
      const y = runY[r];
      for (let x = runFrom[r]; x <= runTo[r]; x++) {
        const i = y * nx + x;
        let w = Math.max(0, nw[i]);
        for (let ch = 0; ch < 3; ch++) {
          if (next.mobF[ch][i] < 0) next.mobF[ch][i] = 0;
          if (next.mobB[ch][i] < 0) next.mobB[ch][i] = 0;
          mobileK[ch][i] = next.mobF[ch][i];
          backMobileK[ch][i] = next.mobB[ch][i];
        }
        mixStrike[i] = Math.max(0, next.mixStrike[i]);
        mixMobility[i] = Math.max(0, next.mixMobility[i]);
        mixSalt[i] = Math.max(0, next.mixSalt[i]);
        solvent[i] = Math.max(0, next.solvent[i]);
        if (w <= 0) {
          fiber[i] = 0;
          surface[i] = 0;
          sim.pinned[i] = 0;
          continue;
        }
        const s = Math.min(1, w / c);
        let dryNeighbors = 0;
        if (x === 0 || mask[i - 1] < 0.5 || (processed(x - 1, y, X0, Y0, X1, Y1) ? nw[i - 1] : fiber[i - 1] + surface[i - 1]) <= 0) dryNeighbors++;
        if (x === nx - 1 || mask[i + 1] < 0.5 || (processed(x + 1, y, X0, Y0, X1, Y1) ? nw[i + 1] : fiber[i + 1] + surface[i + 1]) <= 0) dryNeighbors++;
        if (y === 0 || mask[i - nx] < 0.5 || (processed(x, y - 1, X0, Y0, X1, Y1) ? nw[i - nx] : fiber[i - nx] + surface[i - nx]) <= 0) dryNeighbors++;
        if (y === ny - 1 || mask[i + nx] < 0.5 || (processed(x, y + 1, X0, Y0, X1, Y1) ? nw[i + nx] : fiber[i + nx] + surface[i + nx]) <= 0) dryNeighbors++;
        const edge = dryNeighbors / 4;
        const held = sim.pinned[i];
        const pinned = (sim.pinned[i] = Math.min(1, Math.max(0, held + dt * (edge > 0 ? edge / 20 : -held / 5))));
        const exposure = sim.exposureFront[i] + sim.exposureBack[i];
        const loss = evap * exposure * (1 + ring * Math.max(edge * 0.5, pinned)) * (1 + 3 * solvent[i]);
        w = Math.max(0, w - loss);
        if (solvent[i] > 0) solvent[i] = Math.max(0, solvent[i] - (loss / Math.max(w + loss, 1e-9)) * 1.5);

        let kTotal = 0;
        for (let ch = 0; ch < 3; ch++) kTotal += mobileK[ch][i] + backMobileK[ch][i];
        if (kTotal > 1e-12) {
          const zf = (1 - Math.exp(-zRate * s * dt)) * 0.5;
          for (let ch = 0; ch < 3; ch++) {
            const d = (mobileK[ch][i] - backMobileK[ch][i]) * zf;
            mobileK[ch][i] -= d;
            backMobileK[ch][i] += d;
          }
          let bound = 0;
          for (let ch = 0; ch < 3; ch++) bound += boundK[ch][i] + backBoundK[ch][i];
          const rate = Math.min(0.05, mixStrike[i] / kTotal) * strikeScale * (s > 0.05 ? 1 : s / 0.05) * (1 - bound / (bound + 40)) * (1 - sim.resist[i]);
          const struck = 1 - Math.exp(-rate * dt);
          if (struck > 0) {
            for (let ch = 0; ch < 3; ch++) {
              const mf = mobileK[ch][i] * struck, mb = backMobileK[ch][i] * struck;
              mobileK[ch][i] -= mf; boundK[ch][i] += mf;
              backMobileK[ch][i] -= mb; backBoundK[ch][i] += mb;
            }
            const keep = 1 - struck;
            mixStrike[i] *= keep; mixMobility[i] *= keep; mixSalt[i] *= keep;
          }
        }

        const fed = wetByContact[i];
        wetByContact[i] = 0;
        if (w < c * 0.003 && loss > 0 && !fed) {
          for (let ch = 0; ch < 3; ch++) {
            boundK[ch][i] += mobileK[ch][i];
            backBoundK[ch][i] += backMobileK[ch][i];
            mobileK[ch][i] = 0;
            backMobileK[ch][i] = 0;
          }
          mixStrike[i] = 0; mixMobility[i] = 0; mixSalt[i] = 0; solvent[i] = 0;
          fiber[i] = 0;
          surface[i] = 0;
          markWet(i);
          continue;
        }
        fiber[i] = Math.min(w, c);
        surface[i] = Math.max(0, w - c);
        if (s > peakS) peakS = s;
        if (surface[i] > peakH) peakH = surface[i];
        markWet(i);
        if (bucketOf) {
          const bucket = bucketOf[i];
          if (bucket >= 0) live.flags[bucket] = 1;
        }
        if (x < nbx0) nbx0 = x;
        if (x > nbx1) nbx1 = x;
        if (y < nby0) nby0 = y;
        if (y > nby1) nby1 = y;
      }
    }
    box = nbx1 >= 0 ? { x0: nbx0, y0: nby0, x1: nbx1, y1: nby1 } : null;

    if (live) {
      let count = 0;
      for (let b = 0; b < live.flags.length; b++) if (live.flags[b]) live.list[count++] = b;
      live.count = count;
      for (let pass = 0; pass < CONTACT_PASSES; pass++) exchangeContacts(dt / CONTACT_PASSES, c, pass % 2 === 1, contacts, live);
    }

    sim.elapsed += dt;
    if (!box && sim.wetSince != null) {
      sim.lastDryTime = sim.elapsed - sim.wetSince;
      sim.wetSince = null;
    }
    sim.version++;
  }

  function moveMix(i, j, moved, sign) {
    if (moved === 0) return;
    const from = moved > 0 ? i : j;
    let kFrom = 0;
    for (let s = 0; s < DYE_SIDES; s++) kFrom += mobile[s][from];
    if (kFrom <= 1e-12) return;
    const ratio = sign * Math.min(1, Math.abs(moved) / kFrom) * (moved > 0 ? 1 : -1);
    const ms = ratio * sim.mixStrike[from], mm = ratio * sim.mixMobility[from], mz = ratio * sim.mixSalt[from];
    next.mixStrike[i] -= ms; next.mixStrike[j] += ms;
    next.mixMobility[i] -= mm; next.mixMobility[j] += mm;
    next.mixSalt[i] -= mz; next.mixSalt[j] += mz;
  }

  function rescaleOverdrawn(count, stamp) {
    const { overdrawn, flagged, faceSeen, faces, scale, faceFlux, faceStamp } = scratchFor(n);
    for (let k = 0; k < count; k++) {
      const i = overdrawn[k];
      flagged[i] = 1;
      scale.fill(0, i * DYE_SIDES, (i + 1) * DYE_SIDES);
    }
    let faceCount = 0;
    const visit = (face) => {
      if (faceStamp[face] !== stamp || faceSeen[face]) return;
      faceSeen[face] = 1;
      faces[faceCount++] = face;
    };
    for (let k = 0; k < count; k++) {
      const i = overdrawn[k], y = (i / nx) | 0, x = i - y * nx;
      if (x > 0) visit((i - 1) * 2);
      visit(i * 2);
      if (y > 0) visit((i - nx) * 2 + 1);
      visit(i * 2 + 1);
    }
    for (let k = 0; k < faceCount; k++) {
      const face = faces[k], a = face >> 1, b = face & 1 ? a + nx : a + 1;
      for (let s = 0; s < DYE_SIDES; s++) {
        const m = faceFlux[face * DYE_SIDES + s];
        if (m > 0 && flagged[a]) scale[a * DYE_SIDES + s] += m;
        else if (m < 0 && flagged[b]) scale[b * DYE_SIDES + s] -= m;
      }
    }
    for (let k = 0; k < count; k++) {
      const i = overdrawn[k];
      for (let s = 0; s < DYE_SIDES; s++) {
        const leaving = scale[i * DYE_SIDES + s], held = mobile[s][i];
        scale[i * DYE_SIDES + s] = leaving > held ? held / leaving : 1;
      }
    }
    for (let k = 0; k < faceCount; k++) {
      const face = faces[k], a = face >> 1, b = face & 1 ? a + nx : a + 1;
      faceSeen[face] = 0;
      let before = 0, after = 0;
      for (let s = 0; s < DYE_SIDES; s++) {
        const m = faceFlux[face * DYE_SIDES + s];
        const loser = m > 0 ? a : b;
        const kept = m !== 0 && flagged[loser] ? m * scale[loser * DYE_SIDES + s] : m;
        mobileNext[s][a] -= kept - m;
        mobileNext[s][b] += kept - m;
        before += m;
        after += kept;
      }
      if (after !== before) {
        moveMix(a, b, before, -1);
        moveMix(a, b, after, 1);
      }
    }
    for (let k = 0; k < count; k++) flagged[overdrawn[k]] = 0;
  }

  function exchangeContacts(dt, c, reverse, contacts, live) {
    const { a, b, faceA, faceB, bucketStart } = contacts;
    const rateOpen = Math.min(0.45, fabric.zBleedConductance * 0.7 * dt);
    const drainOpen = Math.min(0.45, POOL_DRAIN * dt);
    const { fiber, surface, mobileK, backMobileK, mixStrike, mixMobility, mixSalt, resist } = sim;
    let gx0 = nx, gy0 = ny, gx1 = -1, gy1 = -1;
    for (let q = 0; q < live.count; q++) {
      const bucket = live.list[reverse ? live.count - 1 - q : q];
      const start = bucketStart[bucket], end = bucketStart[bucket + 1];
      for (let s = start; s < end; s++) {
        const k = reverse ? start + end - 1 - s : s;
        const i = a[k], j = b[k];
        const wi = fiber[i] + surface[i], wj = fiber[j] + surface[j];
        if (wi <= 0 && wj <= 0) continue;
        const si = Math.min(1, wi / c), sj = Math.min(1, wj / c);
        if (Math.max(si, sj) < S_ENTRY * 0.6 && (si < S_DRY || sj < S_DRY)) continue;
        const open = (1 - resist[i]) * (1 - resist[j]);
        if (open <= 0) continue;
        const rate = rateOpen * open;
        const dw = (rate * (wi - wj) + drainOpen * open * (surface[i] - surface[j])) * 0.5;
        const sideI = faceA[k] === 0 ? mobileK : backMobileK;
        const sideJ = faceB[k] === 0 ? mobileK : backMobileK;
        let kI = 0, kJ = 0, moved = 0;
        for (let ch = 0; ch < 3; ch++) {
          kI += mobileK[ch][i] + backMobileK[ch][i];
          kJ += mobileK[ch][j] + backMobileK[ch][j];
        }
        const invI = wi > 0 ? 1 / wi : 0, invJ = wj > 0 ? 1 / wj : 0;
        for (let ch = 0; ch < 3; ch++) {
          const ci = sideI[ch][i] * invI, cj = sideJ[ch][j] * invJ;
          let m = dw > 0 ? dw * ci : dw * cj;
          if (wi > 0 && wj > 0) m += rate * 0.5 * (ci - cj) * Math.min(wi, wj);
          m = Math.max(-sideJ[ch][j], Math.min(sideI[ch][i], m));
          sideI[ch][i] -= m;
          sideJ[ch][j] += m;
          moved += m;
        }
        const from = moved >= 0 ? i : j, to = moved >= 0 ? j : i;
        const ratio = Math.min(1, Math.abs(moved) / Math.max(1e-12, moved >= 0 ? kI : kJ));
        const ms = mixStrike[from] * ratio, mm = mixMobility[from] * ratio, mz = mixSalt[from] * ratio;
        mixStrike[from] -= ms; mixStrike[to] += ms;
        mixMobility[from] -= mm; mixMobility[to] += mm;
        mixSalt[from] -= mz; mixSalt[to] += mz;
        const ni = wi - dw, nj = wj + dw;
        fiber[i] = Math.min(ni, c); surface[i] = Math.max(0, ni - c);
        fiber[j] = Math.min(nj, c); surface[j] = Math.max(0, nj - c);
        if (dw !== 0) {
          wetByContact[i] = 1;
          wetByContact[j] = 1;
          markWet(i);
          markWet(j);
          const yi = (i / nx) | 0, yj = (j / nx) | 0, xi = i - yi * nx, xj = j - yj * nx;
          gx0 = Math.min(gx0, xi, xj); gx1 = Math.max(gx1, xi, xj);
          gy0 = Math.min(gy0, yi, yj); gy1 = Math.max(gy1, yi, yj);
        }
      }
    }
    if (gx1 >= 0) grow(gx0, gy0, gx1, gy1);
  }

  function advance(seconds, budgetMs = 10) {
    const start = performance.now();
    let done = 0;
    while (box && done < seconds) {
      const dt = Math.min(stableDt(), seconds - done);
      step(dt);
      done += dt;
      if (performance.now() - start > budgetMs) break;
    }
    return done;
  }

  function shadeCell(front, back, i, scatter, mobileShare) {
    const lut = ENCODE_LUT;
    const p = i * 4;
    for (let ch = 0; ch < 3; ch++) {
      const fk = sim.boundK[ch][i] + sim.mobileK[ch][i] * mobileShare;
      const bk = sim.backBoundK[ch][i] + sim.backMobileK[ch][i] * mobileShare;
      const kf = (SILK_KS[ch] + 2 * (FRONT_SHARE * fk + (1 - FRONT_SHARE) * bk)) * scatter;
      const kb = (SILK_KS[ch] + 2 * (FRONT_SHARE * bk + (1 - FRONT_SHARE) * fk)) * scatter;
      front[p + ch] = lut[Math.min(4095, (reflectanceOf(kf) * 4095) | 0)];
      back[p + ch] = lut[Math.min(4095, (reflectanceOf(kb) * 4095) | 0)];
    }
    const alpha = sim.mask[i] > 0.5 ? 255 : 0;
    front[p + 3] = alpha;
    back[p + 3] = alpha;
  }

  function renderTexture(front, back, wet) {
    const c = cap();
    const { fiber, surface, resist, salt } = sim;
    for (let i = 0; i < n; i++) {
      const w = fiber[i] + surface[i];
      const s = Math.min(1, w / c);
      shadeCell(front, back, i, 1 / (1 - 0.42 * s), 1);
      const p = i * 4;
      wet[p] = (s * 255) | 0;
      wet[p + 1] = Math.min(255, (surface[i] / c) * 160) | 0;
      wet[p + 2] = (resist[i] * 255) | 0;
      wet[p + 3] = Math.min(255, salt[i] * 120) | 0;
    }
  }

  function renderDryPreview(front, back) {
    const ring = DRY_RING_SHIFT * sim.calibration.coffeeRingScale;
    for (let i = 0; i < n; i++) shadeCell(front, back, i, 1, Math.max(0.5, 1 + ring * (sim.pinned[i] - 0.25)));
  }

  function stats() {
    const c = cap();
    let present = 0, wetCells = 0, saturation = 0, waterTotal = 0;
    for (let i = 0; i < n; i++) {
      if (sim.mask[i] < 0.5) continue;
      present++;
      const w = sim.fiber[i] + sim.surface[i];
      waterTotal += w;
      const s = Math.min(1, w / c);
      saturation += s;
      if (s > 0.02) wetCells++;
    }
    const areaCm2 = present * cellArea;
    const silkGrams = (areaCm2 / 1e4) * fabric.gsm;
    let dyeGrams = 0;
    for (const row of sim.ledger.values()) dyeGrams += row.grams;
    return {
      elapsed: sim.elapsed,
      appliedMl: sim.appliedMl,
      wetAreaPct: present ? (100 * wetCells) / present : 0,
      saturationPct: present ? (100 * saturation) / present : 0,
      waterMl: waterTotal * cellArea,
      areaCm2,
      silkGrams,
      owgPct: silkGrams ? (100 * dyeGrams) / silkGrams : 0,
      wet: !!box,
    };
  }

  function measureSpot(threshold = 0.04) {
    let cells = 0, su = 0, sv = 0;
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const i = y * nx + x;
        let k = 0;
        for (let ch = 0; ch < 3; ch++) k += sim.boundK[ch][i] + sim.backBoundK[ch][i] + sim.mobileK[ch][i] + sim.backMobileK[ch][i];
        if (k > threshold) {
          cells++;
          su += x;
          sv += y;
        }
      }
    }
    const area = cells * cellArea;
    return { areaCm2: area, diameterMm: 20 * Math.sqrt(area / Math.PI), u: cells ? ((su / cells) + 0.5) * dx : 0, v: cells ? ((sv / cells) + 0.5) * dy : 0 };
  }

  function arrays() {
    const list = STATE_FIELDS.map((f) => sim[f]);
    for (const set of [sim.mobileK, sim.backMobileK, sim.boundK, sim.backBoundK]) list.push(...set);
    return list;
  }

  function snapshot() {
    const list = arrays();
    const data = new Float32Array(list.length * n);
    list.forEach((arr, k) => data.set(arr, k * n));
    undo.push({ data, elapsed: sim.elapsed, appliedMl: sim.appliedMl, ledger: structuredClone([...sim.ledger]), box: box && { ...box }, wetSince: sim.wetSince });
    if (undo.length > UNDO_DEPTH) undo.shift();
  }

  function restore() {
    const shot = undo.pop();
    if (!shot) return false;
    arrays().forEach((arr, k) => arr.set(shot.data.subarray(k * n, (k + 1) * n)));
    sim.elapsed = shot.elapsed;
    sim.appliedMl = shot.appliedMl;
    sim.ledger = new Map(shot.ledger);
    box = shot.box;
    blockWet.fill(1);
    sim.wetSince = shot.wetSince;
    peakS = 1;
    peakH = 0.01;
    rebuildFaces();
    sim.version++;
    return true;
  }

  function maskChanged() {
    rebuildFaces();
    for (let i = 0; i < n; i++) {
      if (sim.mask[i] >= 0.5) continue;
      sim.fiber[i] = 0;
      sim.surface[i] = 0;
    }
    sim.version++;
  }

  function reset() {
    for (const arr of arrays()) arr.fill(0);
    sim.mask.fill(1);
    sim.ledger = new Map();
    sim.elapsed = 0;
    sim.appliedMl = 0;
    sim.wetSince = null;
    sim.lastDryTime = null;
    box = null;
    blockWet.fill(0);
    peakS = 0;
    peakH = 0;
    rebuildFaces();
    sim.version++;
  }

  function wake() {
    let found = false;
    for (let i = 0; i < n && !found; i++) found = sim.fiber[i] + sim.surface[i] > 0;
    if (found) {
      grow(0, 0, nx - 1, ny - 1);
      blockWet.fill(1);
      peakS = 1;
      peakH = 0.01;
    }
    sim.version++;
  }

  function dynamics() {
    return { peakS, peakH, wetByContact };
  }

  function adoptDynamics({ seconds, peakS: s, peakH: h }) {
    peakS = s;
    peakH = h;
    let x0 = nx, y0 = ny, x1 = -1, y1 = -1;
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const i = y * nx + x;
        if (sim.fiber[i] + sim.surface[i] <= 0) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        y1 = y;
      }
    }
    box = x1 >= 0 ? { x0, y0, x1, y1 } : null;
    blockWet.fill(1);
    sim.elapsed += seconds;
    if (!box && sim.wetSince != null) {
      sim.lastDryTime = sim.elapsed - sim.wetSince;
      sim.wetSince = null;
    }
    sim.version++;
  }

  function isBlank() {
    if (box || sim.appliedMl > 0) return false;
    for (let i = 0; i < n; i++) if (sim.mask[i] < 0.5 || sim.resist[i] > 0 || sim.salt[i] > 0) return false;
    return true;
  }

  rebuildFaces();
  Object.assign(sim, {
    applyDrop, applySegment, applyMist, applySalt, applyResist, applySolvent, pretreat,
    step, advance, stableDt, renderTexture, renderDryPreview, stats, measureSpot, snapshot, restore, maskChanged, wake, reset, isBlank, dynamics, adoptDynamics,
    canUndo: () => undo.length > 0,
    cellOf,
  });
  Object.defineProperty(sim, "wet", { get: () => !!box });
  return sim;
}

function buildEncodeLut() {
  const lut = new Uint8Array(4096);
  for (let k = 0; k < 4096; k++) lut[k] = Math.round(Math.min(1, Math.max(0, encode(k / 4095))) * 255);
  return lut;
}

const ENCODE_LUT = buildEncodeLut();
