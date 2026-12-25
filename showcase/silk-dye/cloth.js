const VISUAL_LAYER_GAP = 6;
const VISUAL_LAYER_CAP = 12;
const TABLE_LIFT = 0.03;
const FRAME_HEIGHT = 4;
const ROD_RADIUS = 1.6;
const OPEN_AIR = 1;
const COVERED = 0.08;
const INNER = 0.04;
const BUCKET_CELLS = 1.5;
const MIN_FOLD_SPAN = 1.5;
const MIN_FACET_AREA = 1e-6;

export function createCloth({ widthCm, heightCm }) {
  return { widthCm, heightCm, mount: "flat", flipped: false, preset: "flat", stages: [] };
}

const crease = (px, py, nx, ny) => {
  const len = Math.hypot(nx, ny);
  return { type: "crease", p: [px, py], n: [nx / len, ny / len] };
};

function accordion(axis, length, panels, origin = [0, 0]) {
  const step = length / panels;
  const out = [];
  for (let m = 1; m < panels; m++) {
    const odd = m % 2 === 1;
    const at = odd ? step : 0;
    out.push(crease(origin[0] + axis[0] * at, origin[1] + axis[1] * at, axis[0] * (odd ? 1 : -1), axis[1] * (odd ? 1 : -1)));
  }
  return out;
}

export function presetStages(id, w, h) {
  const long = Math.max(w, h) / Math.min(w, h) > 1.6;
  const alongY = h >= w;
  switch (id) {
    case "book-h": return [crease(0, h / 2, 0, 1)];
    case "book-v": return [crease(w / 2, 0, 1, 0)];
    case "quarters": return [crease(w / 2, 0, 1, 0), crease(0, h / 2, 0, 1)];
    case "accordion-4": return accordion(alongY ? [0, 1] : [1, 0], alongY ? h : w, 4);
    case "fan": {
      const len = Math.hypot(w, h);
      return accordion([w / len, h / len], len, 6);
    }
    case "diagonal": return [crease(0, 0, h, -w)];
    case "triangle": {
      if (!long) return [crease(0, 0, h, -w), crease(0, h, h, w), crease(0, h / 2, 0, 1)];
      const stages = alongY ? [crease(w / 2, 0, 1, 0), crease(w / 4, 0, 1, 0)] : [crease(0, h / 2, 0, 1), crease(0, h / 4, 0, 1)];
      const s = (alongY ? w : h) / 4;
      const count = Math.floor((alongY ? h : w) / s) - 1;
      for (let k = 0; k < count; k++) {
        if (alongY) stages.push(crease(0, k * s, 1, -1), crease(0, (k + 1) * s, 0, -1));
        else stages.push(crease(k * s, 0, -1, 1), crease((k + 1) * s, 0, -1, 0));
      }
      return stages;
    }
    case "scrunch": return [{ type: "scrunch", seed: 11 }];
    default: return [];
  }
}

function hash(x, y, seed) {
  let s = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed, 2246822519)) | 0;
  s = Math.imul(s ^ (s >>> 13), 1274126177);
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const tx = x - x0, ty = y - y0;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = hash(x0, y0, seed), b = hash(x0 + 1, y0, seed), c = hash(x0, y0 + 1, seed), d = hash(x0 + 1, y0 + 1, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

function scrunchMap(x, y, w, h, seed) {
  const scale = 0.12 / Math.max(1, Math.min(w, h) / 40);
  const cx = w / 2, cy = h / 2;
  const amp = 0.16 * Math.min(w, h);
  const nx = smoothNoise(x * scale, y * scale, seed) - 0.5;
  const ny = smoothNoise(x * scale + 17.3, y * scale - 9.1, seed) - 0.5;
  return {
    x: cx + (x - cx) * 0.42 + nx * amp * 2,
    y: cy + (y - cy) * 0.42 + ny * amp * 2,
    key: smoothNoise(x * scale * 1.7 + 3.1, y * scale * 1.7 + 5.7, seed + 1),
    ridge: (smoothNoise(x * scale * 2.3, y * scale * 2.3, seed + 2) - 0.5) * 2.4,
  };
}

function applyStage(stage, x, y, key, parity, depth, w, h) {
  if (stage.type === "scrunch") {
    const m = scrunchMap(x, y, w, h, stage.seed);
    return { x: m.x, y: m.y, key: key + m.key, parity, moved: true };
  }
  const d = (x - stage.p[0]) * stage.n[0] + (y - stage.p[1]) * stage.n[1];
  if (d <= 0) return { x, y, key, parity, moved: false, d: 0 };
  return { x: x - 2 * d * stage.n[0], y: y - 2 * d * stage.n[1], key: 2 * depth - 1 - key, parity: parity ^ 1, moved: true, d };
}

export function foldPoint(stages, u, v, w, h) {
  let x = u, y = v, key = 0, parity = 0, depth = 1;
  for (const stage of stages) {
    const r = applyStage(stage, x, y, key, parity, depth, w, h);
    x = r.x; y = r.y; key = r.key; parity = r.parity;
    depth = stage.type === "scrunch" ? depth + 1 : depth * 2;
  }
  return { x, y, key, parity };
}

const bucketId = (x, y) => Math.floor(x / BUCKET_CELLS) * 1000003 + Math.floor(y / BUCKET_CELLS);

function rankLayers(xs, ys, keys, count, cell) {
  const z = new Float32Array(count);
  const buckets = new Map();
  for (let i = 0; i < count; i++) {
    const id = bucketId(xs[i] / cell, ys[i] / cell);
    let list = buckets.get(id);
    if (!list) buckets.set(id, (list = []));
    list.push(i);
  }
  let maxRank = 0;
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => keys[a] - keys[b]);
    let rank = 0;
    for (let k = 0; k < list.length; k++) {
      if (k > 0 && keys[list[k]] !== keys[list[k - 1]]) rank++;
      z[list[k]] = rank;
    }
    maxRank = Math.max(maxRank, rank);
  }
  return { z, maxRank };
}

export function createMesh(cloth, vertexBudget = 12000) {
  const { widthCm: w, heightCm: h } = cloth;
  const mx = Math.max(12, Math.round(Math.sqrt((vertexBudget * w) / h)));
  const my = Math.max(12, Math.round(vertexBudget / mx));
  const count = mx * my;
  const uv = new Float32Array(count * 2);
  for (let j = 0; j < my; j++) {
    for (let i = 0; i < mx; i++) {
      const k = j * mx + i;
      uv[k * 2] = (i / (mx - 1)) * w;
      uv[k * 2 + 1] = (j / (my - 1)) * h;
    }
  }
  const indices = new Uint32Array((mx - 1) * (my - 1) * 6);
  let t = 0;
  for (let j = 0; j < my - 1; j++) {
    for (let i = 0; i < mx - 1; i++) {
      const a = j * mx + i, b = a + 1, c = a + mx, d = c + 1;
      indices[t++] = a; indices[t++] = c; indices[t++] = b;
      indices[t++] = b; indices[t++] = c; indices[t++] = d;
    }
  }
  return {
    mx, my, count, uv, indices,
    positions: new Float32Array(count * 3),
    normals: new Float32Array(count * 3),
    vertexMask: new Uint8Array(count).fill(1),
    stageData: null,
    bounds: { min: [0, 0, 0], max: [0, 0, 0] },
  };
}

const meshSpacing = (mesh, cloth) => Math.max(cloth.widthCm / (mesh.mx - 1), cloth.heightCm / (mesh.my - 1));

export function prepareStages(mesh, cloth, fabric) {
  const { widthCm: w, heightCm: h, stages } = cloth;
  const { count, uv } = mesh;
  const gap = (fabric.thicknessMm / 10) * VISUAL_LAYER_GAP;
  const cell = meshSpacing(mesh, cloth);
  let xs = new Float32Array(count), ys = new Float32Array(count);
  let keys = new Float64Array(count);
  for (let k = 0; k < count; k++) { xs[k] = uv[k * 2]; ys[k] = uv[k * 2 + 1]; }
  const levels = [{ xs, ys, z: new Float32Array(count), ridge: null, layers: 1 }];
  let depth = 1;
  for (const stage of stages) {
    const nx = new Float32Array(count), ny = new Float32Array(count), nk = new Float64Array(count);
    const moved = new Uint8Array(count), dist = new Float32Array(count);
    const ridge = stage.type === "scrunch" ? new Float32Array(count) : null;
    for (let k = 0; k < count; k++) {
      const r = applyStage(stage, xs[k], ys[k], keys[k], 0, depth, w, h);
      nx[k] = r.x; ny[k] = r.y; nk[k] = r.key; moved[k] = r.moved ? 1 : 0; dist[k] = r.d ?? 0;
      if (ridge) ridge[k] = scrunchMap(xs[k], ys[k], w, h, stage.seed).ridge;
    }
    levels[levels.length - 1].moved = moved;
    levels[levels.length - 1].dist = dist;
    levels[levels.length - 1].stage = stage;
    const { z, maxRank } = rankLayers(nx, ny, nk, count, cell);
    const step = gap * Math.min(1, VISUAL_LAYER_CAP / Math.max(1, maxRank));
    for (let k = 0; k < count; k++) z[k] *= step;
    levels.push({ xs: nx, ys: ny, z, ridge, layers: maxRank + 1 });
    xs = nx; ys = ny; keys = nk;
    depth = stage.type === "scrunch" ? depth + 1 : depth * 2;
  }
  mesh.stageData = levels;
}

function drapePoint(u, v, w, h) {
  const a = (Math.PI * ROD_RADIUS) / 2;
  const s = v - h / 2;
  const rodZ = h / 2 + 6;
  const sway = Math.abs(s) > a ? 0.35 * Math.sin(u * 0.45) * Math.min(1, (Math.abs(s) - a) / 25) : 0;
  if (Math.abs(s) <= a) {
    const phi = s / ROD_RADIUS;
    return [u - w / 2, -ROD_RADIUS * Math.sin(phi), rodZ + ROD_RADIUS * Math.cos(phi)];
  }
  const side = s < 0 ? 1 : -1;
  return [u - w / 2, side * (ROD_RADIUS + sway), rodZ - (Math.abs(s) - a)];
}

export function rodHeight(cloth) {
  return cloth.heightCm / 2 + 6;
}

function foldedPose(mesh, cloth, progress, out, lift) {
  const { widthCm: w, heightCm: h } = cloth;
  const levels = mesh.stageData;
  const last = levels.length - 1;
  const p = Math.max(0, Math.min(last, progress));
  const k = Math.min(last, Math.floor(p));
  const t = p - k;
  const from = levels[k];
  const to = levels[Math.min(last, k + 1)];
  const theta = t * Math.PI;
  const blend = (1 - Math.cos(theta)) / 2;
  for (let i = 0; i < mesh.count; i++) {
    let x = from.xs[i], y = from.ys[i];
    let z = from.z[i];
    if (from.ridge) z += from.ridge[i];
    if (t > 0 && k < last) {
      const stage = from.stage;
      const z1 = to.z[i] + (to.ridge ? to.ridge[i] * blend : 0);
      if (stage.type === "scrunch") {
        x += (to.xs[i] - x) * blend;
        y += (to.ys[i] - y) * blend;
        z = z + (z1 - z) * blend;
      } else if (from.moved[i]) {
        const d = from.dist[i];
        const fx = x - d * stage.n[0], fy = y - d * stage.n[1];
        x = fx + stage.n[0] * d * Math.cos(theta);
        y = fy + stage.n[1] * d * Math.cos(theta);
        z = z + (z1 - z) * blend + d * Math.sin(theta);
      } else z = z + (z1 - z) * blend;
    } else if (k === last && levels[last].ridge) z = levels[last].z[i] + levels[last].ridge[i];
    out[i * 3] = x - w / 2;
    out[i * 3 + 1] = h / 2 - y;
    out[i * 3 + 2] = z + lift;
  }
}

function mountPose(mesh, cloth, mount, progress, out) {
  if (mount === "hang") {
    for (let i = 0; i < mesh.count; i++) {
      const q = drapePoint(mesh.uv[i * 2], mesh.uv[i * 2 + 1], cloth.widthCm, cloth.heightCm);
      out[i * 3] = q[0]; out[i * 3 + 1] = q[1]; out[i * 3 + 2] = q[2];
    }
    return;
  }
  foldedPose(mesh, cloth, mount === "flat" ? progress : 0, out, mount === "frame" ? FRAME_HEIGHT : TABLE_LIFT);
}

const scratch = { a: null, b: null };

export function poseMesh(mesh, cloth, { progress, flip, mountFrom, mountTo, mountT }) {
  const pos = mesh.positions;
  const n = mesh.count * 3;
  if (!scratch.a || scratch.a.length < n) {
    scratch.a = new Float32Array(n);
    scratch.b = new Float32Array(n);
  }
  if (mountT >= 1 || mountFrom === mountTo) mountPose(mesh, cloth, mountTo, progress, pos);
  else {
    mountPose(mesh, cloth, mountFrom, progress, scratch.a);
    mountPose(mesh, cloth, mountTo, progress, scratch.b);
    const s = (1 - Math.cos(mountT * Math.PI)) / 2;
    for (let i = 0; i < n; i++) pos[i] = scratch.a[i] + (scratch.b[i] - scratch.a[i]) * s;
  }
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mesh.count; i++) {
    if (!mesh.vertexMask[i]) continue;
    for (let c = 0; c < 3; c++) {
      const v = pos[i * 3 + c];
      if (v < min[c]) min[c] = v;
      if (v > max[c]) max[c] = v;
    }
  }
  if (!isFinite(min[0])) { min = [0, 0, 0]; max = [0, 0, 0]; }
  if (flip > 0) {
    const angle = flip * Math.PI;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    if (mountTo === "hang") {
      for (let i = 0; i < mesh.count; i++) {
        const x = pos[i * 3], y = pos[i * 3 + 1];
        pos[i * 3] = x * cos - y * sin;
        pos[i * 3 + 1] = x * sin + y * cos;
      }
    } else {
      const cx = (min[0] + max[0]) / 2, zc = (min[2] + max[2]) / 2;
      const raise = Math.sin(angle) * (max[0] - min[0]) * 0.4;
      for (let i = 0; i < mesh.count; i++) {
        const x = pos[i * 3] - cx, z = pos[i * 3 + 2] - zc;
        pos[i * 3] = cx + x * cos + z * sin;
        pos[i * 3 + 2] = zc - x * sin + z * cos + raise;
      }
    }
    for (let i = 0; i < mesh.count; i++) {
      if (!mesh.vertexMask[i]) continue;
      for (let c = 0; c < 3; c++) {
        const v = pos[i * 3 + c];
        if (v < min[c]) min[c] = v;
        if (v > max[c]) max[c] = v;
      }
    }
  }
  mesh.bounds = { min, max };
  computeNormals(mesh);
}

function computeNormals(mesh) {
  const { mx, my, positions: p, normals } = mesh;
  for (let j = 0; j < my; j++) {
    for (let i = 0; i < mx; i++) {
      const k = j * mx + i;
      const l = j * mx + Math.max(0, i - 1), r = j * mx + Math.min(mx - 1, i + 1);
      const u = Math.max(0, j - 1) * mx + i, d = Math.min(my - 1, j + 1) * mx + i;
      const tux = p[r * 3] - p[l * 3], tuy = p[r * 3 + 1] - p[l * 3 + 1], tuz = p[r * 3 + 2] - p[l * 3 + 2];
      const tvx = p[d * 3] - p[u * 3], tvy = p[d * 3 + 1] - p[u * 3 + 1], tvz = p[d * 3 + 2] - p[u * 3 + 2];
      let nx = tvy * tuz - tvz * tuy, ny = tvz * tux - tvx * tuz, nz = tvx * tuy - tvy * tux;
      const len = Math.hypot(nx, ny, nz) || 1;
      normals[k * 3] = nx / len; normals[k * 3 + 1] = ny / len; normals[k * 3 + 2] = nz / len;
    }
  }
}

export function syncVertexMask(mesh, sim) {
  for (let k = 0; k < mesh.count; k++) {
    const { i } = sim.cellOf(Math.min(sim.widthCm - 1e-3, mesh.uv[k * 2]), Math.min(sim.heightCm - 1e-3, mesh.uv[k * 2 + 1]));
    mesh.vertexMask[k] = sim.mask[i] > 0.5 ? 1 : 0;
  }
}

const emptyContacts = () => ({ count: 0, a: new Int32Array(0), b: new Int32Array(0), faceA: new Uint8Array(0), faceB: new Uint8Array(0), bucketStart: new Int32Array(1), bucketOf: new Int32Array(0), layers: 1, fold: null });

function nearestIn(group, i, fx, fy) {
  let best = group[0], bestD = Infinity;
  for (const j of group) {
    const d = (fx[j] - fx[i]) ** 2 + (fy[j] - fy[i]) ** 2;
    if (d < bestD) { bestD = d; best = j; }
  }
  return best;
}

export function computeContacts(cloth, sim) {
  const { widthCm: w, heightCm: h, stages, flipped } = cloth;
  const n = sim.n;
  const upExposure = flipped ? COVERED : OPEN_AIR;
  const downExposure = flipped ? OPEN_AIR : COVERED;
  const expose = (i, face, value) => ((face === 0 ? sim.exposureFront : sim.exposureBack)[i] = value);
  if (!stages.length) {
    for (let i = 0; i < n; i++) { expose(i, 0, upExposure); expose(i, 1, downExposure); }
    sim.contacts = emptyContacts();
    return 0;
  }
  const fx = new Float32Array(n), fy = new Float32Array(n), key = new Float64Array(n), upFace = new Uint8Array(n);
  for (let y = 0; y < sim.ny; y++) {
    for (let x = 0; x < sim.nx; x++) {
      const i = y * sim.nx + x;
      const r = foldPoint(stages, (x + 0.5) * sim.dx, (y + 0.5) * sim.dy, w, h);
      fx[i] = r.x; fy[i] = r.y; key[i] = r.key; upFace[i] = r.parity;
    }
  }
  const buckets = new Map();
  for (let i = 0; i < n; i++) {
    if (sim.mask[i] < 0.5) continue;
    const id = bucketId(fx[i] / sim.dx, fy[i] / sim.dy);
    let list = buckets.get(id);
    if (!list) buckets.set(id, (list = []));
    list.push(i);
  }
  sim.exposureFront.fill(INNER);
  sim.exposureBack.fill(INNER);
  const a = [], b = [], faceA = [], faceB = [], bucketStart = [0];
  const bucketOf = new Int32Array(n).fill(-1);
  const link = (lower, upper) => {
    a.push(lower); faceA.push(upFace[lower]);
    b.push(upper); faceB.push(1 - upFace[upper]);
  };
  const stacks = new Map();
  let layers = 1;
  for (const [id, list] of buckets) {
    list.sort((p, q) => key[p] - key[q]);
    const groups = [];
    for (const i of list) {
      const group = groups[groups.length - 1];
      if (group && key[group[0]] === key[i]) group.push(i);
      else groups.push([i]);
    }
    for (const i of groups[0]) expose(i, 1 - upFace[i], downExposure);
    for (const i of groups[groups.length - 1]) expose(i, upFace[i], upExposure);
    if (groups.length > 1) {
      for (const i of list) bucketOf[i] = bucketStart.length - 1;
    }
    for (let r = 1; r < groups.length; r++) {
      const lower = groups[r - 1], upper = groups[r];
      const lowerLarger = lower.length >= upper.length;
      const [large, small] = lowerLarger ? [lower, upper] : [upper, lower];
      const reached = new Set();
      for (const i of large) {
        const j = nearestIn(small, i, fx, fy);
        reached.add(j);
        if (lowerLarger) link(i, j);
        else link(j, i);
      }
      for (const j of small) {
        if (reached.has(j)) continue;
        const i = nearestIn(large, j, fx, fy);
        if (lowerLarger) link(i, j);
        else link(j, i);
      }
    }
    if (groups.length > 1) bucketStart.push(a.length);
    layers = Math.max(layers, groups.length);
    stacks.set(id, groups);
  }
  sim.contacts = {
    count: a.length, a: Int32Array.from(a), b: Int32Array.from(b), faceA: Uint8Array.from(faceA), faceB: Uint8Array.from(faceB),
    bucketStart: Int32Array.from(bucketStart), bucketOf, layers, fold: { fx, fy, upFace, stacks },
  };
  return a.length;
}

function stackAt(cloth, sim, u, v) {
  const fold = sim.contacts.fold;
  if (!fold || !cloth.stages.length) return null;
  const r = foldPoint(cloth.stages, u, v, cloth.widthCm, cloth.heightCm);
  const groups = fold.stacks.get(bucketId(r.x / sim.dx, r.y / sim.dy));
  return groups ? { fold, r, groups } : null;
}

function nearestCell(group, fold, r) {
  let best = group[0], bestD = Infinity;
  for (const i of group) {
    const d = (fold.fx[i] - r.x) ** 2 + (fold.fy[i] - r.y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

const cellCentre = (sim, i) => ({ u: ((i % sim.nx) + 0.5) * sim.dx, v: (Math.floor(i / sim.nx) + 0.5) * sim.dy });

export function topLayerAt(cloth, sim, u, v) {
  const stack = stackAt(cloth, sim, u, v);
  if (!stack) return { u, v, frontFace: !cloth.flipped };
  const { fold, r, groups } = stack;
  const top = cloth.flipped ? groups[0] : groups[groups.length - 1];
  const own = sim.cellOf(u, v).i;
  const cell = top.includes(own) ? own : nearestCell(top, fold, r);
  const frontFace = (fold.upFace[cell] ^ (cloth.flipped ? 1 : 0)) === 0;
  return cell === own ? { u, v, frontFace } : { ...cellCentre(sim, cell), frontFace };
}

export function stackLandingPoints(cloth, sim, u, v) {
  const stack = stackAt(cloth, sim, u, v);
  if (!stack) return [{ u, v }];
  const { fold, r, groups } = stack;
  const below = (cloth.flipped ? groups : groups.slice().reverse()).slice(1);
  const { u: topU, v: topV } = topLayerAt(cloth, sim, u, v);
  return [{ u: topU, v: topV }, ...below.map((group) => cellCentre(sim, nearestCell(group, fold, r)))];
}

export function mountExposure(cloth, sim) {
  if (cloth.mount === "flat") return computeContacts(cloth, sim);
  sim.exposureFront.fill(1);
  sim.exposureBack.fill(1);
  return 0;
}

export function gravityField(mesh, cloth, sim) {
  sim.gravityV.fill(0);
  if (cloth.mount !== "hang") return;
  const { mx, my, positions: p } = mesh;
  const gv = new Float32Array(mx * my);
  for (let j = 0; j < my; j++) {
    for (let i = 0; i < mx; i++) {
      const u = Math.max(0, j - 1) * mx + i, d = Math.min(my - 1, j + 1) * mx + i;
      const tx = p[d * 3] - p[u * 3], ty = p[d * 3 + 1] - p[u * 3 + 1], tz = p[d * 3 + 2] - p[u * 3 + 2];
      gv[j * mx + i] = -tz / (Math.hypot(tx, ty, tz) || 1);
    }
  }
  for (let y = 0; y < sim.ny; y++) {
    const j = Math.min(my - 1, Math.round(((y + 0.5) / sim.ny) * (my - 1)));
    for (let x = 0; x < sim.nx; x++) {
      const i = Math.min(mx - 1, Math.round(((x + 0.5) / sim.nx) * (mx - 1)));
      sim.gravityV[y * sim.nx + x] = gv[j * mx + i];
    }
  }
}

function sides(mesh, p, n) {
  const last = mesh.stageData[mesh.stageData.length - 1];
  let plus = 0, minus = 0;
  for (let k = 0; k < mesh.count; k++) {
    if (!mesh.vertexMask[k]) continue;
    const d = (last.xs[k] - p[0]) * n[0] + (last.ys[k] - p[1]) * n[1];
    if (d > 1e-6) plus++;
    else if (d < -1e-6) minus++;
  }
  return { plus, minus };
}

function smallSideFirst(stage, mesh) {
  const { plus, minus } = sides(mesh, stage.p, stage.n);
  if (!plus || !minus) return null;
  return plus > minus ? { ...stage, n: [-stage.n[0], -stage.n[1]] } : stage;
}

function clipHalf(poly, a, b, c, side) {
  const out = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k], q = poly[(k + 1) % poly.length];
    const dp = side * (a * p[0] + b * p[1] + c), dq = side * (a * q[0] + b * q[1] + c);
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

function polyArea(poly) {
  let s = 0;
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k], q = poly[(k + 1) % poly.length];
    s += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(s) / 2;
}

function chord(poly, a, b, c) {
  const hits = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k], q = poly[(k + 1) % poly.length];
    const dp = a * p[0] + b * p[1] + c, dq = a * q[0] + b * q[1] + c;
    if (dp === 0) hits.push(p);
    else if (dp * dq < 0) {
      const t = dp / (dp - dq);
      hits.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  if (hits.length < 2) return null;
  const along = (p) => p[1] * a - p[0] * b;
  hits.sort((p, q) => along(p) - along(q));
  return [hits[0], hits[hits.length - 1]];
}

function reflectAffine(m, { p, n }) {
  const [n0, n1] = n;
  const r00 = 1 - 2 * n0 * n0, r01 = -2 * n0 * n1, r11 = 1 - 2 * n1 * n1;
  const s = 2 * (p[0] * n0 + p[1] * n1);
  return [
    r00 * m[0] + r01 * m[3], r00 * m[1] + r01 * m[4], r00 * m[2] + r01 * m[5] + s * n0,
    r01 * m[0] + r11 * m[3], r01 * m[1] + r11 * m[4], r01 * m[2] + r11 * m[5] + s * n1,
  ];
}

function foldFacets(stages, w, h) {
  let facets = [{ poly: [[0, 0], [w, 0], [w, h], [0, h]], m: [1, 0, 0, 0, 1, 0] }];
  const creases = [];
  for (let s = 0; s < stages.length; s++) {
    const stage = stages[s];
    if (stage.type !== "crease") return { facets: null, creases };
    const [n0, n1] = stage.n, [p0, p1] = stage.p;
    const next = [];
    for (const { poly, m } of facets) {
      const a = n0 * m[0] + n1 * m[3], b = n0 * m[1] + n1 * m[4], c = n0 * (m[2] - p0) + n1 * (m[5] - p1);
      const stay = clipHalf(poly, a, b, c, 1), moved = clipHalf(poly, a, b, c, -1);
      const keepStay = polyArea(stay) > MIN_FACET_AREA, keepMoved = polyArea(moved) > MIN_FACET_AREA;
      if (keepStay) next.push({ poly: stay, m });
      if (keepMoved) next.push({ poly: moved, m: reflectAffine(m, stage) });
      const segment = keepStay && keepMoved && chord(poly, a, b, c);
      if (segment) creases.push({ stage: s, a: segment[0], b: segment[1] });
    }
    facets = next;
  }
  return { facets, creases };
}

export function creaseLines(cloth) {
  return foldFacets(cloth.stages, cloth.widthCm, cloth.heightCm).creases;
}

function bundleBox(cloth, mesh) {
  const last = mesh.stageData[mesh.stageData.length - 1];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < mesh.count; k++) {
    if (!mesh.vertexMask[k]) continue;
    x0 = Math.min(x0, last.xs[k]); x1 = Math.max(x1, last.xs[k]);
    y0 = Math.min(y0, last.ys[k]); y1 = Math.max(y1, last.ys[k]);
  }
  if (!isFinite(x0)) return null;
  const { facets } = foldFacets(cloth.stages, cloth.widthCm, cloth.heightCm);
  if (!facets) return [x0, y0, x1, y1];
  const exact = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { poly, m } of facets) {
    for (const [u, v] of poly) {
      const x = m[0] * u + m[1] * v + m[2], y = m[3] * u + m[4] * v + m[5];
      exact[0] = Math.min(exact[0], x); exact[1] = Math.min(exact[1], y);
      exact[2] = Math.max(exact[2], x); exact[3] = Math.max(exact[3], y);
    }
  }
  const tolerance = meshSpacing(mesh, cloth) * 1.5;
  return [x0, y0, x1, y1].map((value, k) => (Math.abs(value - exact[k]) < tolerance ? exact[k] : value));
}

function diagonalCrease(cloth, mesh, [x0, y0, x1, y1]) {
  const sx = x1 - x0, sy = y1 - y0;
  const previous = cloth.stages[cloth.stages.length - 1];
  let best = null;
  for (const stage of [crease(x0, y0, sy, -sx), crease(x1, y0, sy, sx)]) {
    const { plus, minus } = sides(mesh, stage.p, stage.n);
    if (!plus || !minus) continue;
    const repeat = previous?.kind === "diag" && Math.abs(previous.n[0] * stage.n[1] - previous.n[1] * stage.n[0]) < 1e-6;
    const score = Math.min(plus, minus) / (plus + minus) - (repeat ? 0.01 : 0);
    if (!best || score > best.score) best = { stage, score };
  }
  return best && smallSideFirst(best.stage, mesh);
}

function foldFor(cloth, mesh, kind) {
  const box = bundleBox(cloth, mesh);
  if (!box) return null;
  const [x0, y0, x1, y1] = box;
  const sx = x1 - x0, sy = y1 - y0;
  switch (kind) {
    case "half-v": return sx >= MIN_FOLD_SPAN ? [crease(x0 + sx / 2, 0, 1, 0)] : null;
    case "half-h": return sy >= MIN_FOLD_SPAN ? [crease(0, y0 + sy / 2, 0, 1)] : null;
    case "diag": {
      const stage = Math.min(sx, sy) >= MIN_FOLD_SPAN && diagonalCrease(cloth, mesh, box);
      return stage ? [stage] : null;
    }
    case "accordion": {
      const alongY = sy >= sx;
      const span = alongY ? sy : sx;
      return span >= 3 * MIN_FOLD_SPAN ? accordion(alongY ? [0, 1] : [1, 0], span, 3, [x0, y0]) : null;
    }
    default: return null;
  }
}

export function appendFold(cloth, mesh, kind) {
  const added = foldFor(cloth, mesh, kind);
  if (!added) return false;
  const { plus, minus } = sides(mesh, added[0].p, added[0].n);
  if (!plus || !minus) return false;
  cloth.stages.push(...added.map((stage) => ({ ...stage, kind })));
  cloth.preset = "custom";
  return true;
}

export function popFold(cloth) {
  if (!cloth.stages.pop()) return false;
  cloth.preset = cloth.stages.length ? "custom" : "flat";
  return true;
}

export function customCrease(cloth, mesh, a, b) {
  const { widthCm: w, heightCm: h, stages } = cloth;
  const pa = foldPoint(stages, a.u, a.v, w, h), pb = foldPoint(stages, b.u, b.v, w, h);
  const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  if (len < 0.5) return false;
  const stage = smallSideFirst({ type: "crease", p: [pa.x, pa.y], n: [-(pb.y - pa.y) / len, (pb.x - pa.x) / len], kind: "crease" }, mesh);
  if (!stage) return false;
  stages.push(stage);
  cloth.preset = "custom";
  return true;
}

function keepLargestPiece(sim) {
  const { nx, ny, mask } = sim;
  const label = new Int32Array(sim.n).fill(-1);
  const sizes = [];
  const stack = [];
  for (let s = 0; s < sim.n; s++) {
    if (mask[s] < 0.5 || label[s] >= 0) continue;
    const id = sizes.length;
    let size = 0;
    stack.push(s);
    label[s] = id;
    while (stack.length) {
      const i = stack.pop();
      size++;
      const x = i % nx, y = (i / nx) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < nx - 1 ? i + 1 : -1, y > 0 ? i - nx : -1, y < ny - 1 ? i + nx : -1]) {
        if (j >= 0 && mask[j] >= 0.5 && label[j] < 0) {
          label[j] = id;
          stack.push(j);
        }
      }
    }
    sizes.push(size);
  }
  if (sizes.length < 2) return;
  const keep = sizes.indexOf(Math.max(...sizes));
  for (let i = 0; i < sim.n; i++) if (label[i] >= 0 && label[i] !== keep) mask[i] = 0;
}

export function cutPath(sim, points) {
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1], b = points[k];
    const len = Math.hypot(b.u - a.u, b.v - a.v);
    const steps = Math.max(1, Math.ceil(len / (Math.min(sim.dx, sim.dy) * 0.4)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const { i } = sim.cellOf(a.u + (b.u - a.u) * t, a.v + (b.v - a.v) * t);
      sim.mask[i] = 0;
    }
  }
  keepLargestPiece(sim);
  sim.maskChanged();
}

function cutWhere(sim, test) {
  for (let y = 0; y < sim.ny; y++) {
    for (let x = 0; x < sim.nx; x++) {
      if (test((x + 0.5) * sim.dx, (y + 0.5) * sim.dy)) sim.mask[y * sim.nx + x] = 0;
    }
  }
  keepLargestPiece(sim);
  sim.maskChanged();
}

export function trimCorners(sim) {
  const leg = Math.min(sim.widthCm, sim.heightCm) * 0.15;
  const { widthCm: w, heightCm: h } = sim;
  cutWhere(sim, (u, v) => Math.min(u, w - u) + Math.min(v, h - v) < leg);
}

export function trimBias(sim) {
  const { widthCm: w, heightCm: h } = sim;
  const rise = Math.min(w, h * 0.4);
  cutWhere(sim, (u, v) => v > h - rise + (u / w) * rise);
}

export function restoreMask(sim) {
  sim.mask.fill(1);
  sim.maskChanged();
}

export function raycastCloth(mesh, origin, dir, solid = null) {
  const { positions: p, indices, uv, vertexMask } = mesh;
  let best = Infinity, hit = null;
  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t], i1 = indices[t + 1], i2 = indices[t + 2];
    if (!vertexMask[i0] && !vertexMask[i1] && !vertexMask[i2]) continue;
    const ax = p[i0 * 3], ay = p[i0 * 3 + 1], az = p[i0 * 3 + 2];
    const e1x = p[i1 * 3] - ax, e1y = p[i1 * 3 + 1] - ay, e1z = p[i1 * 3 + 2] - az;
    const e2x = p[i2 * 3] - ax, e2y = p[i2 * 3 + 1] - ay, e2z = p[i2 * 3 + 2] - az;
    const px = dir[1] * e2z - dir[2] * e2y, py = dir[2] * e2x - dir[0] * e2z, pz = dir[0] * e2y - dir[1] * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det;
    const sx = origin[0] - ax, sy = origin[1] - ay, sz = origin[2] - az;
    const bu = (sx * px + sy * py + sz * pz) * inv;
    if (bu < 0 || bu > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const bv = (dir[0] * qx + dir[1] * qy + dir[2] * qz) * inv;
    if (bv < 0 || bu + bv > 1) continue;
    const dist = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (dist <= 0 || dist >= best) continue;
    const w0 = 1 - bu - bv;
    const u = w0 * uv[i0 * 2] + bu * uv[i1 * 2] + bv * uv[i2 * 2];
    const v = w0 * uv[i0 * 2 + 1] + bu * uv[i1 * 2 + 1] + bv * uv[i2 * 2 + 1];
    if (solid && !solid(u, v)) continue;
    best = dist;
    hit = { hit: true, u, v, frontFace: det > 0, distance: dist, worldPos: [origin[0] + dir[0] * dist, origin[1] + dir[1] * dist, origin[2] + dir[2] * dist] };
  }
  return hit ?? { hit: false };
}

export function surfacePoint(mesh, u, v) {
  const fx = (u / mesh.uv[(mesh.mx - 1) * 2]) * (mesh.mx - 1);
  const fy = (v / mesh.uv[(mesh.count - 1) * 2 + 1]) * (mesh.my - 1);
  const i = Math.max(0, Math.min(mesh.mx - 2, Math.floor(fx)));
  const j = Math.max(0, Math.min(mesh.my - 2, Math.floor(fy)));
  const tx = Math.max(0, Math.min(1, fx - i)), ty = Math.max(0, Math.min(1, fy - j));
  const p = mesh.positions;
  const at = (k, c) => p[k * 3 + c];
  const a = j * mesh.mx + i, b = a + 1, c = a + mesh.mx, d = c + 1;
  const n = mesh.normals;
  const out = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    out[k] = (at(a, k) * (1 - tx) + at(b, k) * tx) * (1 - ty) + (at(c, k) * (1 - tx) + at(d, k) * tx) * ty + n[a * 3 + k] * 0.05;
  }
  return out;
}
