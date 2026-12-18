/**
 * Rasterize Natural Earth land polygons into the globe's land mask.
 *
 *   node scripts/build-globe-land.mjs <ne_50m_land.geojson> [ne_50m_lakes.geojson]
 *
 * Download the 1:50m land and lake polygons (public domain) from
 * https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson
 * https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_lakes.geojson
 * and write src/js/globe/land-50m.js: a 960x480 equirectangular mask, 0.375
 * degrees per cell, row 0 at 90N, column 0 at 180W. Each row is filled by
 * scanline at its centre latitude with the even-odd rule, so a polygon's holes
 * stay open. Lakes that cover at least MIN_LAKE_CELLS cells are carved back
 * out; smaller ones would leave single-cell holes that light up as coast
 * inside a continent. The mask is stored as run lengths, ocean first and alternating,
 * each an unsigned LEB128 varint, as one base64 string.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const COLS = 960;
const ROWS = 480;
const STEP = 360 / COLS;
const MIN_LAKE_CELLS = 12;

const [landPath, lakesPath] = process.argv.slice(2);
if (!landPath) {
  console.error("usage: node scripts/build-globe-land.mjs <ne_50m_land.geojson> [ne_50m_lakes.geojson]");
  process.exit(2);
}

function polygonsOf(geometry) {
  if (geometry?.type === "Polygon") return [geometry.coordinates];
  if (geometry?.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

const mask = new Uint8Array(COLS * ROWS);

function cellsOf(rings) {
  const cells = [];
  let south = 90, north = -90;
  for (const ring of rings) for (const [, lat] of ring) {
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  const first = Math.max(0, Math.floor((90 - north) / STEP - 0.5));
  const last = Math.min(ROWS - 1, Math.ceil((90 - south) / STEP - 0.5));
  const xs = [];
  for (let row = first; row <= last; row++) {
    const lat = 90 - (row + 0.5) * STEP;
    xs.length = 0;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1, y1] = ring[j];
        const [x2, y2] = ring[i];
        if (y1 > lat !== y2 > lat) xs.push(x1 + ((x2 - x1) * (lat - y1)) / (y2 - y1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.ceil((xs[k] + 180) / STEP - 0.5));
      const to = Math.min(COLS - 1, Math.floor((xs[k + 1] + 180) / STEP - 0.5));
      for (let col = from; col <= to; col++) cells.push(row * COLS + col);
    }
  }
  return cells;
}

const read = (path) => JSON.parse(readFileSync(path, "utf8")).features ?? [];
for (const feature of read(landPath)) {
  for (const rings of polygonsOf(feature.geometry)) for (const cell of cellsOf(rings)) mask[cell] = 1;
}
let lakes = 0;
for (const feature of lakesPath ? read(lakesPath) : []) {
  const cells = polygonsOf(feature.geometry).flatMap(cellsOf);
  if (cells.length < MIN_LAKE_CELLS) continue;
  for (const cell of cells) mask[cell] = 0;
  lakes++;
}

const runs = [];
let current = 0, length = 0;
for (const cell of mask) {
  if (cell === current) length++;
  else {
    runs.push(length);
    current = cell;
    length = 1;
  }
}
runs.push(length);
const bytes = [];
for (let run of runs) {
  while (run > 0x7f) {
    bytes.push((run & 0x7f) | 0x80);
    run >>>= 7;
  }
  bytes.push(run);
}
const encoded = Buffer.from(bytes).toString("base64");
const land = mask.reduce((sum, cell) => sum + cell, 0);

const out = `/**
 * Land mask for sd-globe, rasterized from Natural Earth 1:50m land polygons
 * with the largest lakes carved out (public domain,
 * https://www.naturalearthdata.com).
 *
 * Regenerate: node scripts/build-globe-land.mjs <ne_50m_land.geojson> [ne_50m_lakes.geojson]
 *
 * ${COLS}x${ROWS} cells, ${STEP} degrees each, row 0 at 90N, column 0 at 180W,
 * filled by scanline at each row's centre latitude, even-odd rule. Stored as
 * run lengths, ocean first and alternating, each an unsigned LEB128 varint,
 * as one base64 string.
 */
export const LAND_COLS = ${COLS};
export const LAND_ROWS = ${ROWS};
export const LAND_RLE = "${encoded}";

/**
 * One byte per cell, row-major: 1 is land, 0 is water. Throws when the run
 * lengths are cut short or do not cover the grid exactly.
 */
export function decodeLand(rle = LAND_RLE) {
  const raw = atob(rle);
  const total = LAND_COLS * LAND_ROWS;
  const cells = new Uint8Array(total);
  let at = 0, value = 0;
  for (let i = 0; i < raw.length; ) {
    let run = 0, shift = 0, byte;
    do {
      if (i >= raw.length) throw new Error("land mask: truncated run length");
      if (shift > 14) throw new Error("land mask: run length too long");
      byte = raw.charCodeAt(i++);
      run |= (byte & 0x7f) << shift;
      shift += 7;
    } while (byte & 0x80);
    if (at + run > total) throw new Error(\`land mask: runs overflow \${total} cells\`);
    if (value) cells.fill(1, at, at + run);
    at += run;
    value ^= 1;
  }
  if (at !== total) throw new Error(\`land mask: \${at} of \${total} cells decoded\`);
  return cells;
}
`;

mkdirSync(new URL("../src/js/globe/", import.meta.url), { recursive: true });
writeFileSync(new URL("../src/js/globe/land-50m.js", import.meta.url), out);
const { decodeLand } = await import(`../src/js/globe/land-50m.js?${Date.now()}`);
const decoded = decodeLand();
if (decoded.length !== mask.length || decoded.some((cell, i) => cell !== mask[i])) {
  console.error("src/js/globe/land-50m.js does not decode back to the rasterized mask");
  process.exit(1);
}
console.log(`src/js/globe/land-50m.js: ${land} of ${COLS * ROWS} cells are land, ${lakes} lakes carved, ${runs.length} runs, ${encoded.length} base64 characters`);
