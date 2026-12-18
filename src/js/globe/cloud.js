/**
 * The point clouds sd-globe draws its land from, built once from the land
 * mask on first use, and the batcher that fills them by brightness.
 *
 * The lattice is the flat globe's: rows 0.75 degrees apart, each row as many
 * points as its circumference holds. The orbit cloud is the atmosphere
 * globe's: land on a golden-angle (Fibonacci) spiral, so it has no rows to
 * show; water-touching land cells of the 0.375 degree mask, jittered and
 * thinned toward the poles by latitude, as coast; and a sparse scatter of the spiral over water. Each orbit point
 * carries a brightness weight (noise over the sphere plus nearness to the
 * coast) and a rank that thins the cloud when the sphere is small. Country
 * borders and city lights are decoded once, on first use.
 */
import { decodeBorders } from "./borders-50m.js";
import { decodeCities } from "./cities-50m.js";
import { LAND_COLS, LAND_ROWS, decodeLand } from "./land-50m.js";

const RAD = Math.PI / 180;
const CELL = 360 / LAND_COLS;
const LATTICE_STEP = 0.75;
const ORBIT_SPIRAL = 96000;
const OCEAN_SHARE = 0.045;
const COAST_JITTER = 0.15;
const SPIRAL_JITTER = 0.24;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const CHAMFER_STRAIGHT = 3;
const CHAMFER_DIAGONAL = 4;
export const ORBIT_STRIDE = 5;

let cells = null;
const mask = () => (cells ??= decodeLand());

function cellIndex(lat, lon) {
  const row = Math.min(LAND_ROWS - 1, Math.max(0, Math.floor((90 - lat) / CELL)));
  const col = ((Math.floor((lon + 180) / CELL) % LAND_COLS) + LAND_COLS) % LAND_COLS;
  return row * LAND_COLS + col;
}

const isLand = (lat, lon) => mask()[cellIndex(lat, lon)] === 1;

/** A deterministic hash of an integer to [0, 1). */
export function hash(n) {
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

let lattice = null;

/** The flat globe's land: { vecs: x,y,z per point, coast: 1 where a neighbour 0.75 degrees away is water }. */
export function landLattice() {
  if (lattice) return lattice;
  const rows = Math.round(180 / LATTICE_STEP);
  const vecs = [];
  const coast = [];
  for (let row = 0; row < rows; row++) {
    const lat = 90 - (row + 0.5) * LATTICE_STEP;
    const count = Math.max(1, Math.round(2 * rows * Math.cos(lat * RAD)));
    for (let i = 0; i < count; i++) {
      const lon = -180 + ((i + 0.5) * 360) / count;
      if (!isLand(lat, lon)) continue;
      const la = lat * RAD, lo = lon * RAD, c = Math.cos(la);
      vecs.push(c * Math.cos(lo), Math.sin(la), c * Math.sin(lo));
      const inland = isLand(lat + LATTICE_STEP, lon) && isLand(lat - LATTICE_STEP, lon) && isLand(lat, lon - LATTICE_STEP) && isLand(lat, lon + LATTICE_STEP);
      coast.push(inland ? 0 : 1);
    }
  }
  lattice = { vecs: new Float32Array(vecs), coast: new Uint8Array(coast) };
  return lattice;
}

function chamferDistanceToWater(land) {
  const d = new Uint8Array(land.length);
  for (let i = 0; i < land.length; i++) d[i] = land[i] ? 255 : 0;
  const at = (row, col) => d[row * LAND_COLS + ((col + LAND_COLS) % LAND_COLS)];
  for (let row = 0; row < LAND_ROWS; row++) {
    for (let col = 0; col < LAND_COLS; col++) {
      const i = row * LAND_COLS + col;
      if (!d[i]) continue;
      let best = Math.min(d[i], at(row, col - 1) + CHAMFER_STRAIGHT);
      if (row > 0) best = Math.min(best, at(row - 1, col) + CHAMFER_STRAIGHT, at(row - 1, col - 1) + CHAMFER_DIAGONAL, at(row - 1, col + 1) + CHAMFER_DIAGONAL);
      d[i] = Math.min(255, best);
    }
  }
  for (let row = LAND_ROWS - 1; row >= 0; row--) {
    for (let col = LAND_COLS - 1; col >= 0; col--) {
      const i = row * LAND_COLS + col;
      if (!d[i]) continue;
      let best = Math.min(d[i], at(row, col + 1) + CHAMFER_STRAIGHT);
      if (row < LAND_ROWS - 1) best = Math.min(best, at(row + 1, col) + CHAMFER_STRAIGHT, at(row + 1, col - 1) + CHAMFER_DIAGONAL, at(row + 1, col + 1) + CHAMFER_DIAGONAL);
      d[i] = Math.min(255, best);
    }
  }
  return d;
}

function terrain(x, y, z) {
  const broad = Math.sin(4.3 * x + 1.7) * Math.sin(3.9 * y + 0.6) * Math.sin(4.7 * z + 2.3);
  const middle = Math.sin(11.2 * x + 0.4) * Math.sin(10.6 * y + 2.9) * Math.sin(12.1 * z + 1.1);
  const fine = Math.sin(27.5 * x + 2.2) * Math.sin(25.8 * y + 0.8) * Math.sin(29.3 * z + 1.9);
  return Math.max(-1, Math.min(1, 1.8 * (0.55 * broad + 0.3 * middle + 0.15 * fine)));
}

let orbit = null;

/**
 * The atmosphere globe's cloud: data holds x, y, z, weight, rank per point
 * (ORBIT_STRIDE floats); points [0, interior) are land, [interior, coast)
 * shoreline and [coast, length) water.
 */
export function orbitCloud() {
  if (orbit) return orbit;
  const land = mask();
  const distance = chamferDistanceToWater(land);
  const interior = [];
  const ocean = [];
  for (let i = 0; i < ORBIT_SPIRAL; i++) {
    const height = 1 - (2 * (i + 0.5)) / ORBIT_SPIRAL;
    const lat = Math.max(-89.9, Math.min(89.9, Math.asin(height) / RAD + (hash(i * 4 + 5) - 0.5) * 2 * SPIRAL_JITTER));
    const lon = (((i * GOLDEN_ANGLE) / RAD) % 360) - 180 + ((hash(i * 4 + 6) - 0.5) * 2 * SPIRAL_JITTER) / Math.max(0.2, Math.cos(lat * RAD));
    const la = lat * RAD, lo = lon * RAD, r = Math.cos(la);
    const x = r * Math.cos(lo), y = Math.sin(la), z = r * Math.sin(lo);
    const cell = cellIndex(lat, lon);
    const h = hash(i * 2 + 1);
    if (land[cell]) {
      const near = Math.exp(-distance[cell] / (3 * CHAMFER_STRAIGHT));
      const weight = 0.5 + 0.3 * terrain(x, y, z) + 0.25 * near + 0.2 * (h - 0.5);
      interior.push(x, y, z, Math.max(0.15, Math.min(1, weight)), hash(i * 2 + 2));
    } else if (h < OCEAN_SHARE) {
      ocean.push(x, y, z, 0.6 + 6 * h, hash(i * 2 + 2));
    }
  }
  const coast = [];
  const water = (row, col) => row >= 0 && row < LAND_ROWS && !land[row * LAND_COLS + ((col + LAND_COLS) % LAND_COLS)];
  for (let row = 0; row < LAND_ROWS; row++) {
    for (let col = 0; col < LAND_COLS; col++) {
      const i = row * LAND_COLS + col;
      if (!land[i] || !(water(row - 1, col) || water(row + 1, col) || water(row, col - 1) || water(row, col + 1))) continue;
      const lat = 90 - (row + 0.5) * CELL + (hash(i * 3 + 1) * 2 - 1) * COAST_JITTER;
      if (hash(i * 3 + 7) > Math.max(0.2, Math.cos(lat * RAD))) continue;
      const lon = -180 + (col + 0.5) * CELL + (hash(i * 3 + 2) * 2 - 1) * COAST_JITTER;
      const la = lat * RAD, lo = lon * RAD, c = Math.cos(la);
      coast.push(c * Math.cos(lo), Math.sin(la), c * Math.sin(lo), 0.75 + 0.25 * hash(i * 3 + 3), hash(i * 3 + 4));
    }
  }
  const data = new Float32Array(interior.length + coast.length + ocean.length);
  data.set(interior, 0);
  data.set(coast, interior.length);
  data.set(ocean, interior.length + coast.length);
  orbit = {
    data,
    interior: interior.length / ORBIT_STRIDE,
    coast: (interior.length + coast.length) / ORBIT_STRIDE,
    length: data.length / ORBIT_STRIDE,
  };
  return orbit;
}

let borders = null;

/** Country borders on the unit sphere: { vecs: x, y, z per point, starts: line k is points [starts[k], starts[k + 1]) }. */
export const borderLines = () => (borders ??= decodeBorders());

let cities = null;

/** City lights: x, y, z, weight per city, largest first. */
export const cityLights = () => (cities ??= decodeCities());

/**
 * Squares grouped by batch: push() them in any order, then fill() each batch
 * as one path, so a frame of tens of thousands of points costs one fill per
 * brightness step. `whole` snaps each square to whole device pixels, which
 * keeps it crisp and lets WebKit fill the path without antialiasing work.
 */
export function createStipple(batches) {
  let capacity = 0, count = 0, sorted = false;
  let ids, xs, ys, sides, order;
  const counts = new Int32Array(batches);
  const starts = new Int32Array(batches + 1);
  const cursor = new Int32Array(batches);
  function sort() {
    starts[0] = 0;
    for (let b = 0; b < batches; b++) starts[b + 1] = starts[b] + counts[b];
    cursor.set(starts.subarray(0, batches));
    for (let i = 0; i < count; i++) order[cursor[ids[i]]++] = i;
    sorted = true;
  }
  return {
    reset(size) {
      if (size > capacity) {
        capacity = size;
        ids = new Uint8Array(size);
        xs = new Float32Array(size);
        ys = new Float32Array(size);
        sides = new Float32Array(size);
        order = new Int32Array(size);
      }
      count = 0;
      sorted = false;
      counts.fill(0);
    },
    push(batch, x, y, side) {
      ids[count] = batch;
      xs[count] = x;
      ys[count] = y;
      sides[count] = side;
      counts[batch]++;
      count++;
    },
    fill(ctx, batch, style, alpha = 1, whole = false) {
      if (!counts[batch]) return;
      if (!sorted) sort();
      ctx.fillStyle = style;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (let k = starts[batch]; k < starts[batch + 1]; k++) {
        const i = order[k];
        if (whole) {
          const side = Math.max(1, Math.round(sides[i]));
          ctx.rect(Math.round(xs[i] - side / 2), Math.round(ys[i] - side / 2), side, side);
        } else {
          const half = sides[i] / 2;
          ctx.rect(Math.round(xs[i]) - half, Math.round(ys[i]) - half, sides[i], sides[i]);
        }
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    },
  };
}
