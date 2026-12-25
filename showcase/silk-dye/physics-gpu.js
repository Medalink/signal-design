import { evaporationRate, washburnDiffusivity } from "./physics.js";

const MAX_STEPS = 1024;
const CELL_GROUP = 256;
const BUCKET_GROUP = 64;
const HEADER_WORDS = 16;
const CONTROL_BYTES = (HEADER_WORDS + MAX_STEPS) * 4;
const PARAM_WORDS = 20;
const DYNAMIC_FIELDS = 20;
const STATE_FIELDS = 23;
const INPUT_FIELDS = 6;
const WORK_FIELDS = 36;
const FED = 19;
const S_ENTRY = 0.62;
const BATCH_OVERHEAD_MS = 1.5;
const PASSES = ["plan", "flux", "limit", "transport", "scale", "gather", "finish"];

const WGSL = `
struct Params {
  nx: u32, ny: u32, n: u32, buckets: u32,
  pairs: u32, contacts: u32, hang: u32, goal: f32,
  dx: f32, dy: f32, cap: f32, d0: f32,
  entry: f32, evap: f32, ring: f32, zRate: f32,
  strike: f32, ax: f32, ay: f32, sqrtAniso: f32,
}

struct Control {
  dt: f32, done: f32, steps: u32, wet: u32,
  accS: atomic<u32>, accH: atomic<u32>, accWet: atomic<u32>, spare0: u32,
  peakS: f32, peakH: f32, spare1: u32, spare2: u32,
  spare3: u32, spare4: u32, spare5: u32, spare6: u32,
  dts: array<f32, ${MAX_STEPS}>,
}

@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read_write> control: Control;
@group(0) @binding(2) var<storage, read_write> state: array<f32>;
@group(0) @binding(3) var<storage, read_write> inputs: array<f32>;
@group(0) @binding(4) var<storage, read_write> work: array<f32>;
@group(0) @binding(5) var<storage, read> pairs: array<u32>;

const S_DRY: f32 = 0.015;
const S_ENTRY: f32 = ${S_ENTRY};
const POOL_DRAIN: f32 = 30.0;
const MIN_DT: f32 = 1e-6;
const MAX_STEPS: u32 = ${MAX_STEPS}u;

const FIBER: u32 = 0u;
const SURFACE: u32 = 1u;
const SOLVENT: u32 = 2u;
const PINNED: u32 = 3u;
const MIX: u32 = 4u;
const MOB: u32 = 7u;
const BND: u32 = 13u;
const FED: u32 = ${FED}u;
const SALT: u32 = 20u;
const RESIST: u32 = 21u;
const MASK: u32 = 22u;

const GX: u32 = 0u;
const EXPF: u32 = 2u;
const EXPB: u32 = 3u;
const GRAV: u32 = 4u;
const GRAIN: u32 = 5u;

const FX: u32 = 0u;
const LIM: u32 = 2u;
const NW: u32 = 3u;
const NSOLV: u32 = 4u;
const NMIX: u32 = 5u;
const NMOB: u32 = 8u;
const SCALE: u32 = 14u;
const FWATER: u32 = 20u;
const FSOLV: u32 = 22u;
const FFLUX: u32 = 24u;

var<workgroup> wgS: atomic<u32>;
var<workgroup> wgH: atomic<u32>;
var<workgroup> wgWet: atomic<u32>;
var<workgroup> wgDt: f32;

fn st(f: u32, i: u32) -> f32 { return state[f * params.n + i]; }
fn put(f: u32, i: u32, v: f32) { state[f * params.n + i] = v; }
fn inp(f: u32, i: u32) -> f32 { return inputs[f * params.n + i]; }
fn wk(f: u32, i: u32) -> f32 { return work[f * params.n + i]; }
fn putWk(f: u32, i: u32, v: f32) { work[f * params.n + i] = v; }
fn water(i: u32) -> f32 { return st(FIBER, i) + st(SURFACE, i); }
fn faceFlux(face: u32, s: u32) -> f32 { return work[FFLUX * params.n + face * 6u + s]; }

fn decayed(x: f32) -> f32 {
  if (x < 1e-3) { return x * (1.0 - x * 0.5 * (1.0 - x / 3.0)); }
  return 1.0 - exp(-x);
}

fn opens(i: u32, dir: u32) -> bool {
  if (dir == 0u) { return i % params.nx + 1u < params.nx; }
  return i / params.nx + 1u < params.ny;
}

fn across(i: u32, dir: u32) -> u32 { return select(i + params.nx, i + 1u, dir == 0u); }

fn conductance(i: u32, j: u32) -> f32 {
  return st(MASK, i) * st(MASK, j) * (1.0 - max(st(RESIST, i), st(RESIST, j))) * (0.7 + 0.6 * (inp(GRAIN, i) + inp(GRAIN, j)) * 0.5);
}

@compute @workgroup_size(${CELL_GROUP}) fn faces(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.n) { return; }
  var gx = 0.0;
  var gy = 0.0;
  if (opens(i, 0u)) { gx = conductance(i, i + 1u) * params.ax; }
  if (opens(i, 1u)) { gy = conductance(i, i + params.nx) * params.ay; }
  inputs[GX * params.n + i] = gx;
  inputs[(GX + 1u) * params.n + i] = gy;
}

fn stableDt(peakS: f32, peakH: f32) -> f32 {
  let s = min(1.0, peakS);
  let dCap = params.d0 * params.sqrtAniso * 1.3 * s * s * s * 2.5;
  let dSurf = min(8.0, 25.0 * peakH / 0.1);
  let reach = min(params.dx, params.dy);
  var dt = (0.22 * reach * reach) / max(1e-6, dCap + dSurf);
  if (params.hang == 1u) { dt = min(dt, (0.4 * reach) / max(1e-6, 12.0 * peakH + 0.15 * params.cap)); }
  return min(select(2.0, 0.5, peakS > 0.0), max(MIN_DT, dt));
}

@compute @workgroup_size(1) fn plan() {
  let peakS = bitcast<f32>(atomicLoad(&control.accS));
  let peakH = bitcast<f32>(atomicLoad(&control.accH));
  let wet = atomicLoad(&control.accWet) > 0u;
  let remaining = params.goal - control.done;
  var dt = 0.0;
  if (wet && remaining > params.goal * 1e-6 && control.steps < MAX_STEPS) {
    dt = min(stableDt(peakS, peakH), remaining);
    control.dts[control.steps] = dt;
    control.steps = control.steps + 1u;
    control.done = control.done + dt;
    control.peakS = peakS;
    control.peakH = peakH;
    atomicStore(&control.accS, 0u);
    atomicStore(&control.accH, 0u);
    atomicStore(&control.accWet, 0u);
  }
  control.dt = dt;
  control.wet = select(0u, 1u, wet);
}

@compute @workgroup_size(${CELL_GROUP}) fn flux(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  let dt = control.dt;
  if (i >= params.n || dt == 0.0) { return; }
  let c = params.cap;
  let entry = params.entry;
  let wi = water(i);
  let si = min(1.0, wi / c);
  let hi = max(0.0, wi - c);
  for (var dir = 0u; dir < 2u; dir++) {
    var f = 0.0;
    let g = inp(GX + dir, i);
    if (opens(i, dir) && g > 0.0) {
      let j = across(i, dir);
      let wj = water(j);
      let sj = min(1.0, wj / c);
      let dryI = si < S_DRY;
      let dryJ = sj < S_DRY;
      let pinned = (dryJ && si < entry) || (dryI && sj < entry);
      if (!(dryI && dryJ) && !pinned) {
        let sm = select((si + sj) * 0.5, max(si, sj), dryI || dryJ);
        let kr = sm * sm * sm;
        let span = select(params.dy * params.dy, params.dx * params.dx, dir == 0u);
        let k = (params.d0 * dt) / span;
        f = k * kr * c * (si - sj + clamp(2.2 * (st(SALT, j) - st(SALT, i)), -1.5, 1.5));
        let hj = max(0.0, wj - c);
        if ((hi > 0.0 || hj > 0.0) && si > entry && sj > entry) {
          let dSurf = min(8.0, (25.0 * (hi + hj)) / 0.2);
          f += ((dSurf * dt) / span) * (hi - hj);
        }
        if (params.hang == 1u && dir == 1u) {
          let gv = (inp(GRAV, i) + inp(GRAV, j)) * 0.5;
          f += ((12.0 * (hi + hj) * 0.5 + 0.15 * c * kr) * gv * dt) / params.dy;
        }
        f *= g;
      }
    }
    putWk(FX + dir, i, f);
  }
}

@compute @workgroup_size(${CELL_GROUP}) fn limit(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.n || control.dt == 0.0) { return; }
  var o = 0.0;
  if (i >= params.nx) { o += max(0.0, -wk(FX + 1u, i - params.nx)); }
  if (i % params.nx > 0u) { o += max(0.0, -wk(FX, i - 1u)); }
  o += max(0.0, wk(FX, i));
  o += max(0.0, wk(FX + 1u, i));
  let w = water(i);
  putWk(LIM, i, select(1.0, select(0.0, w / o, o > 0.0), o > w));
}

@compute @workgroup_size(${CELL_GROUP}) fn transport(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  let dt = control.dt;
  if (i >= params.n || dt == 0.0) { return; }
  let kd = (2e-4 * dt) / (params.dx * params.dy);
  let km = (0.9 * dt) / (params.dx * params.dy);
  for (var dir = 0u; dir < 2u; dir++) {
    let face = i * 2u + dir;
    var f = 0.0;
    var ms = 0.0;
    var m = array<f32, 6>(0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    if (opens(i, dir)) {
      let j = across(i, dir);
      f = wk(FX + dir, i);
      if (f > 0.0) { f *= wk(LIM, i); } else if (f < 0.0) { f *= wk(LIM, j); }
      let wi = water(i);
      let wj = water(j);
      if (f != 0.0 || (wi > 0.0 && wj > 0.0)) {
        let forward = f >= 0.0;
        let up = select(j, i, forward);
        let down = select(i, j, forward);
        let wUp = select(wj, wi, forward);
        let share = select(0.0, abs(f) / wUp, wUp > 0.0);
        var kUp = 0.0;
        for (var s = 0u; s < 6u; s++) { kUp += st(MOB + s, up); }
        let held = kUp > 1e-12;
        let mobility = select(1.0, st(MIX + 1u, up) / kUp, held);
        let exclusion = select(1.0, max(0.0, 1.0 - (st(MIX + 2u, up) / kUp) * min(1.0, st(SALT, down))), held);
        let carry = min(1.0, share * mobility * exclusion);
        let heading = select(-1.0, 1.0, forward);
        let both = wi > 0.0 && wj > 0.0 && st(MASK, i) > 0.0 && st(MASK, j) > 0.0 && inp(GX + dir, i) > 0.0;
        var marangoni = 0.0;
        var spread = 0.0;
        var invI = 0.0;
        var invJ = 0.0;
        if (both) {
          marangoni = clamp(km * (st(SOLVENT, i) - st(SOLVENT, j)), -0.2, 0.2);
          spread = kd * mobility * min(wi, wj);
          invI = 1.0 / wi;
          invJ = 1.0 / wj;
        }
        for (var s = 0u; s < 6u; s++) {
          let a = st(MOB + s, i);
          let b = st(MOB + s, j);
          var flow = heading * carry * select(b, a, forward);
          if (both) {
            flow += spread * (a * invI - b * invJ);
            flow += select(marangoni * b, marangoni * a, marangoni > 0.0);
          }
          m[s] = flow;
        }
        let sUp = st(SOLVENT, up);
        if (sUp > 0.0) { ms = min(1.0, share) * sUp * 0.5 * heading; }
      }
    }
    putWk(FWATER, face, f);
    putWk(FSOLV, face, ms);
    for (var s = 0u; s < 6u; s++) { work[FFLUX * params.n + face * 6u + s] = m[s]; }
  }
}

@compute @workgroup_size(${CELL_GROUP}) fn scale(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.n || control.dt == 0.0) { return; }
  let hasUp = i >= params.nx;
  let hasLeft = i % params.nx > 0u;
  for (var s = 0u; s < 6u; s++) {
    var leaving = 0.0;
    if (hasUp) { leaving += max(0.0, -faceFlux((i - params.nx) * 2u + 1u, s)); }
    if (hasLeft) { leaving += max(0.0, -faceFlux((i - 1u) * 2u, s)); }
    leaving += max(0.0, faceFlux(i * 2u, s));
    leaving += max(0.0, faceFlux(i * 2u + 1u, s));
    let held = st(MOB + s, i);
    work[SCALE * params.n + i * 6u + s] = select(1.0, held / leaving, leaving > held);
  }
}

fn kept(face: u32, s: u32, a: u32, b: u32) -> f32 {
  let m = faceFlux(face, s);
  return m * work[SCALE * params.n + select(b, a, m > 0.0) * 6u + s];
}

fn mixFlow(face: u32, a: u32, b: u32) -> vec3<f32> {
  var moved = 0.0;
  for (var s = 0u; s < 6u; s++) { moved += kept(face, s, a, b); }
  if (moved == 0.0) { return vec3<f32>(0.0); }
  let src = select(b, a, moved > 0.0);
  var held = 0.0;
  for (var s = 0u; s < 6u; s++) { held += st(MOB + s, src); }
  if (held <= 1e-12) { return vec3<f32>(0.0); }
  let ratio = min(1.0, abs(moved) / held) * select(-1.0, 1.0, moved > 0.0);
  return ratio * vec3<f32>(st(MIX, src), st(MIX + 1u, src), st(MIX + 2u, src));
}

@compute @workgroup_size(${CELL_GROUP}) fn gather(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  if (i >= params.n || control.dt == 0.0) { return; }
  let nx = params.nx;
  let hasUp = i >= nx;
  let hasLeft = i % nx > 0u;
  let hasRight = opens(i, 0u);
  let hasDown = opens(i, 1u);
  let upFace = select(0u, (i - nx) * 2u + 1u, hasUp);
  let leftFace = select(0u, (i - 1u) * 2u, hasLeft);
  var w = water(i);
  var solvent = st(SOLVENT, i);
  var mixes = vec3<f32>(st(MIX, i), st(MIX + 1u, i), st(MIX + 2u, i));
  if (hasUp) {
    w += wk(FWATER, upFace);
    solvent += wk(FSOLV, upFace);
    mixes += mixFlow(upFace, i - nx, i);
  }
  if (hasLeft) {
    w += wk(FWATER, leftFace);
    solvent += wk(FSOLV, leftFace);
    mixes += mixFlow(leftFace, i - 1u, i);
  }
  w -= wk(FWATER, i * 2u);
  w -= wk(FWATER, i * 2u + 1u);
  solvent -= wk(FSOLV, i * 2u);
  solvent -= wk(FSOLV, i * 2u + 1u);
  if (hasRight) { mixes -= mixFlow(i * 2u, i, i + 1u); }
  if (hasDown) { mixes -= mixFlow(i * 2u + 1u, i, i + nx); }
  for (var s = 0u; s < 6u; s++) {
    var v = st(MOB + s, i);
    if (hasUp) { v += kept(upFace, s, i - nx, i); }
    if (hasLeft) { v += kept(leftFace, s, i - 1u, i); }
    if (hasRight) { v -= kept(i * 2u, s, i, i + 1u); }
    if (hasDown) { v -= kept(i * 2u + 1u, s, i, i + nx); }
    putWk(NMOB + s, i, v);
  }
  putWk(NW, i, w);
  putWk(NSOLV, i, solvent);
  putWk(NMIX, i, mixes.x);
  putWk(NMIX + 1u, i, mixes.y);
  putWk(NMIX + 2u, i, mixes.z);
}

fn dryAt(j: u32) -> bool { return st(MASK, j) < 0.5 || wk(NW, j) <= 0.0; }

fn finishCell(i: u32, dt: f32) {
  let nx = params.nx;
  let x = i % nx;
  let y = i / nx;
  let c = params.cap;
  var w = max(0.0, wk(NW, i));
  var mob = array<f32, 6>(0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
  var bnd = array<f32, 6>(0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
  for (var s = 0u; s < 6u; s++) {
    mob[s] = max(0.0, wk(NMOB + s, i));
    bnd[s] = st(BND + s, i);
  }
  var mixS = max(0.0, wk(NMIX, i));
  var mixM = max(0.0, wk(NMIX + 1u, i));
  var mixZ = max(0.0, wk(NMIX + 2u, i));
  var solvent = max(0.0, wk(NSOLV, i));
  var fiber = 0.0;
  var surface = 0.0;
  if (w <= 0.0) {
    put(PINNED, i, 0.0);
  } else {
    let s = min(1.0, w / c);
    var dry = 0.0;
    if (x == 0u || dryAt(i - 1u)) { dry += 1.0; }
    if (x + 1u == nx || dryAt(i + 1u)) { dry += 1.0; }
    if (y == 0u || dryAt(i - nx)) { dry += 1.0; }
    if (y + 1u == params.ny || dryAt(i + nx)) { dry += 1.0; }
    let edge = dry / 4.0;
    let held = st(PINNED, i);
    let pinned = clamp(held + dt * select(-held / 5.0, edge / 20.0, edge > 0.0), 0.0, 1.0);
    put(PINNED, i, pinned);
    let exposure = inp(EXPF, i) + inp(EXPB, i);
    let loss = params.evap * dt * exposure * (1.0 + params.ring * max(edge * 0.5, pinned)) * (1.0 + 3.0 * solvent);
    w = max(0.0, w - loss);
    if (solvent > 0.0) { solvent = max(0.0, solvent - (loss / max(w + loss, 1e-9)) * 1.5); }
    var total = 0.0;
    for (var ch = 0u; ch < 3u; ch++) { total += mob[ch * 2u] + mob[ch * 2u + 1u]; }
    if (total > 1e-12) {
      let zf = decayed(params.zRate * s * dt) * 0.5;
      var bound = 0.0;
      for (var ch = 0u; ch < 3u; ch++) {
        let d = (mob[ch * 2u] - mob[ch * 2u + 1u]) * zf;
        mob[ch * 2u] -= d;
        mob[ch * 2u + 1u] += d;
        bound += bnd[ch * 2u] + bnd[ch * 2u + 1u];
      }
      let rate = min(0.05, mixS / total) * params.strike * select(s / 0.05, 1.0, s > 0.05) * (1.0 - bound / (bound + 40.0)) * (1.0 - st(RESIST, i));
      let struck = decayed(rate * dt);
      if (struck > 0.0) {
        for (var k = 0u; k < 6u; k++) {
          let moved = mob[k] * struck;
          mob[k] -= moved;
          bnd[k] += moved;
        }
        let keep = 1.0 - struck;
        mixS *= keep;
        mixM *= keep;
        mixZ *= keep;
      }
    }
    let fed = st(FED, i) > 0.0;
    put(FED, i, 0.0);
    if (w < c * 0.003 && loss > 0.0 && !fed) {
      for (var k = 0u; k < 6u; k++) {
        bnd[k] += mob[k];
        mob[k] = 0.0;
      }
      mixS = 0.0;
      mixM = 0.0;
      mixZ = 0.0;
      solvent = 0.0;
    } else {
      fiber = min(w, c);
      surface = max(0.0, w - c);
      atomicMax(&wgS, bitcast<u32>(s));
      atomicMax(&wgH, bitcast<u32>(surface));
      atomicOr(&wgWet, 1u);
    }
  }
  put(FIBER, i, fiber);
  put(SURFACE, i, surface);
  put(SOLVENT, i, solvent);
  put(MIX, i, mixS);
  put(MIX + 1u, i, mixM);
  put(MIX + 2u, i, mixZ);
  for (var k = 0u; k < 6u; k++) {
    put(MOB + k, i, mob[k]);
    put(BND + k, i, bnd[k]);
  }
}

@compute @workgroup_size(${CELL_GROUP}) fn finish(@builtin(global_invocation_id) gid: vec3<u32>, @builtin(local_invocation_index) li: u32) {
  if (li == 0u) { wgDt = control.dt; }
  let dt = workgroupUniformLoad(&wgDt);
  if (dt == 0.0) { return; }
  if (gid.x < params.n) { finishCell(gid.x, dt); }
  workgroupBarrier();
  if (li == 0u && atomicLoad(&wgWet) > 0u) {
    atomicMax(&control.accS, atomicLoad(&wgS));
    atomicMax(&control.accH, atomicLoad(&wgH));
    atomicOr(&control.accWet, 1u);
  }
}

fn exchange(k: u32, c: f32, rateOpen: f32, drainOpen: f32) {
  let pa = pairs[k * 2u];
  let pb = pairs[k * 2u + 1u];
  let i = pa & 0x7fffffffu;
  let j = pb & 0x7fffffffu;
  let wi = water(i);
  let wj = water(j);
  if (wi <= 0.0 && wj <= 0.0) { return; }
  let si = min(1.0, wi / c);
  let sj = min(1.0, wj / c);
  if (max(si, sj) < S_ENTRY * 0.6 && (si < S_DRY || sj < S_DRY)) { return; }
  let open = (1.0 - st(RESIST, i)) * (1.0 - st(RESIST, j));
  if (open <= 0.0) { return; }
  let rate = rateOpen * open;
  let dw = (rate * (wi - wj) + drainOpen * open * (st(SURFACE, i) - st(SURFACE, j))) * 0.5;
  var kI = 0.0;
  var kJ = 0.0;
  for (var ch = 0u; ch < 3u; ch++) {
    kI += st(MOB + ch * 2u, i) + st(MOB + ch * 2u + 1u, i);
    kJ += st(MOB + ch * 2u, j) + st(MOB + ch * 2u + 1u, j);
  }
  let invI = select(0.0, 1.0 / wi, wi > 0.0);
  let invJ = select(0.0, 1.0 / wj, wj > 0.0);
  var moved = 0.0;
  for (var ch = 0u; ch < 3u; ch++) {
    let fi = MOB + ch * 2u + (pa >> 31u);
    let fj = MOB + ch * 2u + (pb >> 31u);
    let ai = st(fi, i);
    let bj = st(fj, j);
    let ci = ai * invI;
    let cj = bj * invJ;
    var m = select(dw * cj, dw * ci, dw > 0.0);
    if (wi > 0.0 && wj > 0.0) { m += rate * 0.5 * (ci - cj) * min(wi, wj); }
    m = max(-bj, min(ai, m));
    put(fi, i, ai - m);
    put(fj, j, bj + m);
    moved += m;
  }
  let forward = moved >= 0.0;
  let src = select(j, i, forward);
  let dst = select(i, j, forward);
  let ratio = min(1.0, abs(moved) / max(1e-12, select(kJ, kI, forward)));
  for (var q = 0u; q < 3u; q++) {
    let v = st(MIX + q, src) * ratio;
    put(MIX + q, src, st(MIX + q, src) - v);
    put(MIX + q, dst, st(MIX + q, dst) + v);
  }
  let ni = wi - dw;
  let nj = wj + dw;
  put(FIBER, i, min(ni, c));
  put(SURFACE, i, max(0.0, ni - c));
  put(FIBER, j, min(nj, c));
  put(SURFACE, j, max(0.0, nj - c));
  if (dw != 0.0) {
    put(FED, i, 1.0);
    put(FED, j, 1.0);
  }
}

@compute @workgroup_size(${BUCKET_GROUP}) fn contacts(@builtin(global_invocation_id) gid: vec3<u32>) {
  let bucket = gid.x;
  let dt = control.dt;
  if (bucket >= params.buckets || dt == 0.0 || params.contacts == 0u) { return; }
  let start = pairs[params.pairs + bucket];
  let end = pairs[params.pairs + bucket + 1u];
  let sub = dt / 3.0;
  let rateOpen = min(0.45, params.zRate * 0.7 * sub);
  let drainOpen = min(0.45, POOL_DRAIN * sub);
  for (var sweep = 0u; sweep < 3u; sweep++) {
    for (var q = start; q < end; q++) {
      exchange(select(q, start + end - 1u - q, sweep == 1u), params.cap, rateOpen, drainOpen);
    }
  }
}
`;

const dynamicFields = (sim) => [
  sim.fiber, sim.surface, sim.solvent, sim.pinned, sim.mixStrike, sim.mixMobility, sim.mixSalt,
  ...[0, 1, 2].flatMap((ch) => [sim.mobileK[ch], sim.backMobileK[ch]]),
  ...[0, 1, 2].flatMap((ch) => [sim.boundK[ch], sim.backBoundK[ch]]),
];

function packContacts(contacts) {
  const count = contacts.count;
  const buckets = Math.max(0, (contacts.bucketStart?.length ?? 1) - 1);
  const words = new Uint32Array(Math.max(4, count * 2 + buckets + 1));
  for (let k = 0; k < count; k++) {
    words[k * 2] = contacts.a[k] | (contacts.faceA[k] << 31);
    words[k * 2 + 1] = contacts.b[k] | (contacts.faceB[k] << 31);
  }
  if (buckets) words.set(contacts.bucketStart, count * 2);
  return { words, count, buckets };
}

export async function createGpuAccelerator() {
  if (!navigator.gpu) return null;
  let adapter = null;
  try {
    adapter = await navigator.gpu.requestAdapter();
  } catch {
    adapter = null;
  }
  if (!adapter || (adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter)) return null;
  let device;
  try {
    device = await adapter.requestDevice();
  } catch {
    return null;
  }
  let alive = true;
  device.lost.then(() => {
    alive = false;
  });
  device.pushErrorScope("validation");
  const module = device.createShaderModule({ code: WGSL });
  const compiled = await module.getCompilationInfo();
  const bindLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: "uniform" } },
      ...[1, 2, 3, 4].map((binding) => ({ binding, visibility: GPUShaderStage.COMPUTE, buffer: { type: "storage" } })),
      { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: "read-only-storage" } },
    ],
  });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [bindLayout] });
  let pipelines;
  try {
    const names = ["faces", ...PASSES, "contacts"];
    const built = await Promise.all(names.map((entryPoint) => device.createComputePipelineAsync({ layout, compute: { module, entryPoint } })));
    pipelines = Object.fromEntries(names.map((name, k) => [name, built[k]]));
  } catch {
    pipelines = null;
  }
  const invalid = await device.popErrorScope();
  if (!pipelines || invalid || compiled.messages.some((m) => m.type === "error")) {
    device.destroy();
    return null;
  }

  const header = new ArrayBuffer(HEADER_WORDS * 4);
  const headerF = new Float32Array(header);
  const headerU = new Uint32Array(header);
  const paramBuffer = new ArrayBuffer(PARAM_WORDS * 4);
  const paramF = new Float32Array(paramBuffer);
  const paramU = new Uint32Array(paramBuffer);
  const uniforms = device.createBuffer({ size: PARAM_WORDS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const control = device.createBuffer({ size: CONTROL_BYTES, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC });
  let grid = null;
  let pairs = null;
  let packed = null;
  let bound = null;
  let syncedVersion = -1;
  let busy = false;
  let msPerStep = 0.2;
  let lastDt = 0;

  function allocate(n) {
    if (grid?.n === n) return;
    if (grid) for (const buffer of [grid.state, grid.inputs, grid.work, grid.staging]) buffer.destroy();
    const storage = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC;
    grid = {
      n,
      state: device.createBuffer({ size: STATE_FIELDS * n * 4, usage: storage }),
      inputs: device.createBuffer({ size: INPUT_FIELDS * n * 4, usage: storage }),
      work: device.createBuffer({ size: WORK_FIELDS * n * 4, usage: GPUBufferUsage.STORAGE }),
      staging: device.createBuffer({ size: CONTROL_BYTES + DYNAMIC_FIELDS * n * 4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }),
      hostState: new Float32Array(STATE_FIELDS * n),
      hostInputs: new Float32Array(INPUT_FIELDS * n),
      faces: true,
      group: null,
    };
  }

  function bindGroup() {
    if (!grid.group) {
      grid.group = device.createBindGroup({
        layout: bindLayout,
        entries: [uniforms, control, grid.state, grid.inputs, grid.work, pairs].map((buffer, binding) => ({ binding, resource: { buffer } })),
      });
    }
    return grid.group;
  }

  function uploadContacts(contacts) {
    if (packed?.source === contacts) return;
    const next = packContacts(contacts);
    if (!pairs || pairs.size < next.words.byteLength) {
      pairs?.destroy();
      pairs = device.createBuffer({ size: next.words.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
      grid.group = null;
    }
    device.queue.writeBuffer(pairs, 0, next.words);
    packed = { ...next, source: contacts };
  }

  function upload(sim) {
    const { n } = sim;
    allocate(n);
    const { hostState, hostInputs } = grid;
    dynamicFields(sim).forEach((field, f) => hostState.set(field, f * n));
    const { peakS, peakH, wetByContact } = sim.dynamics();
    for (let i = 0; i < n; i++) hostState[FED * n + i] = wetByContact[i];
    hostState.set(sim.salt, (FED + 1) * n);
    hostState.set(sim.resist, (FED + 2) * n);
    hostState.set(sim.mask, (FED + 3) * n);
    device.queue.writeBuffer(grid.state, 0, hostState);
    hostInputs.set(sim.exposureFront, 2 * n);
    hostInputs.set(sim.exposureBack, 3 * n);
    hostInputs.set(sim.gravityV, 4 * n);
    hostInputs.set(sim.grain, 5 * n);
    device.queue.writeBuffer(grid.inputs, 0, hostInputs);
    headerU.fill(0);
    headerF[4] = peakS;
    headerF[5] = peakH;
    headerU[6] = sim.wet ? 1 : 0;
    device.queue.writeBuffer(control, 0, header);
    grid.faces = true;
    bound = sim;
    syncedVersion = sim.version;
  }

  function writeParams(sim, seconds) {
    const { fabric, conditions, calibration } = sim;
    const contactsLive = sim.contactsActive && sim.contacts.count > 0;
    paramU.set([sim.nx, sim.ny, sim.n, contactsLive ? packed.buckets : 0, packed.count * 2, contactsLive ? 1 : 0, sim.hang ? 1 : 0]);
    paramF[7] = seconds;
    paramF.set([
      sim.dx, sim.dy, fabric.capacityMlPerM2 / 1e4, washburnDiffusivity(fabric, conditions.tempC) * calibration.permeabilityScale,
      Math.min(0.95, Math.max(0.2, S_ENTRY / Math.sqrt(calibration.permeabilityScale))), evaporationRate(conditions) * calibration.evaporationScale,
      2.5 * calibration.coffeeRingScale, fabric.zBleedConductance, calibration.strikeScale,
      1 / Math.sqrt(fabric.warpWeftAnisotropy), Math.sqrt(fabric.warpWeftAnisotropy), Math.sqrt(fabric.warpWeftAnisotropy),
    ], 8);
    device.queue.writeBuffer(uniforms, 0, paramBuffer);
    return contactsLive;
  }

  function stepsFor(sim, seconds, budgetMs) {
    const affordable = Math.max(4, Math.floor(budgetMs / msPerStep));
    const guess = lastDt > 0 ? lastDt : sim.stableDt();
    return Math.min(MAX_STEPS, affordable, Math.ceil(seconds / Math.max(guess, 1e-6) * 1.25) + 2);
  }

  async function run(sim, seconds, budgetMs) {
    if (busy || !alive) return null;
    busy = true;
    try {
      if (bound !== sim || sim.version !== syncedVersion) upload(sim);
      uploadContacts(sim.contacts);
      device.queue.writeBuffer(control, 4, new Uint32Array([0, 0]));
      const contactsLive = writeParams(sim, seconds);
      const steps = stepsFor(sim, seconds, budgetMs);
      const cells = Math.ceil(sim.n / CELL_GROUP);
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginComputePass();
      pass.setBindGroup(0, bindGroup());
      if (grid.faces) {
        pass.setPipeline(pipelines.faces);
        pass.dispatchWorkgroups(cells);
        grid.faces = false;
      }
      for (let k = 0; k < steps; k++) {
        pass.setPipeline(pipelines.plan);
        pass.dispatchWorkgroups(1);
        for (const name of PASSES.slice(1)) {
          pass.setPipeline(pipelines[name]);
          pass.dispatchWorkgroups(cells);
        }
        if (contactsLive) {
          pass.setPipeline(pipelines.contacts);
          pass.dispatchWorkgroups(Math.ceil(packed.buckets / BUCKET_GROUP));
        }
      }
      pass.end();
      encoder.copyBufferToBuffer(control, 0, grid.staging, 0, CONTROL_BYTES);
      encoder.copyBufferToBuffer(grid.state, 0, grid.staging, CONTROL_BYTES, DYNAMIC_FIELDS * sim.n * 4);
      const submittedVersion = sim.version;
      const started = performance.now();
      device.queue.submit([encoder.finish()]);
      await grid.staging.mapAsync(GPUMapMode.READ);
      msPerStep = msPerStep * 0.7 + Math.max(0.02, (performance.now() - started - BATCH_OVERHEAD_MS) / steps) * 0.3;
      const bytes = grid.staging.getMappedRange();
      const head = new Float32Array(bytes, 0, HEADER_WORDS + MAX_STEPS);
      const taken = new Uint32Array(bytes, 0, HEADER_WORDS)[2];
      let done = 0;
      for (let k = 0; k < taken; k++) done += head[HEADER_WORDS + k];
      if (taken) lastDt = head[HEADER_WORDS + taken - 1];
      const fresh = bound === sim && sim.version === submittedVersion;
      if (fresh) {
        const { n } = sim;
        const data = new Float32Array(bytes, CONTROL_BYTES, DYNAMIC_FIELDS * n);
        dynamicFields(sim).forEach((field, f) => field.set(data.subarray(f * n, (f + 1) * n)));
        const { wetByContact } = sim.dynamics();
        for (let i = 0; i < n; i++) wetByContact[i] = data[FED * n + i] > 0 ? 1 : 0;
        sim.adoptDynamics({ seconds: done, peakS: head[4], peakH: head[5] });
        syncedVersion = sim.version;
      } else syncedVersion = -1;
      grid.staging.unmap();
      return fresh ? done : null;
    } catch {
      alive = false;
      device.destroy();
      return null;
    } finally {
      busy = false;
    }
  }

  return {
    get ready() { return alive; },
    get busy() { return busy; },
    run,
  };
}
