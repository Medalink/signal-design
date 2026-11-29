/**
 * Rasterize Natural Earth land polygons into the globe's land bitmask.
 *
 *   node scripts/build-globe-land.mjs <path to ne_110m_land.geojson>
 *
 * Download the 1:110m land polygons (public domain) from
 * https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson
 * and write src/js/globe/land.js: a 480x240 equirectangular bitmask,
 * 0.75 degrees per cell, row 0 at 90N, column 0 at 180W, each cell sampled at
 * its centre with the even-odd point-in-polygon rule. The bits are packed
 * MSB first, row-major, and stored as one base64 string.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const COLS = 480;
const ROWS = 240;
const STEP = 0.75;

const input = process.argv[2];
if (!input) {
  console.error("usage: node scripts/build-globe-land.mjs <path to ne_110m_land.geojson>");
  process.exit(2);
}

const geojson = JSON.parse(readFileSync(input, "utf8"));

function ringsOf(geometry) {
  if (geometry.type === "Polygon") return geometry.coordinates;
  if (geometry.type === "MultiPolygon") return geometry.coordinates.flat();
  return [];
}

function inside(lon, lat, rings) {
  let crossings = 0;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[j];
      const [x2, y2] = ring[i];
      if (y1 > lat !== y2 > lat && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) crossings++;
    }
  }
  return crossings % 2 === 1;
}

const bytes = new Uint8Array(Math.ceil((COLS * ROWS) / 8));
let land = 0;
for (const feature of geojson.features ?? []) {
  const rings = ringsOf(feature.geometry);
  if (!rings.length) continue;
  for (let row = 0; row < ROWS; row++) {
    const lat = 90 - (row + 0.5) * STEP;
    for (let col = 0; col < COLS; col++) {
      const lon = -180 + (col + 0.5) * STEP;
      if (!inside(lon, lat, rings)) continue;
      const bit = row * COLS + col;
      if (!(bytes[bit >> 3] & (0x80 >> (bit & 7)))) {
        bytes[bit >> 3] |= 0x80 >> (bit & 7);
        land++;
      }
    }
  }
}

const encoded = Buffer.from(bytes).toString("base64");

const out = `/**
 * Land mask for sd-globe, rasterized from Natural Earth 1:110m land polygons
 * (public domain, https://www.naturalearthdata.com).
 *
 * Regenerate: node scripts/build-globe-land.mjs <path to ne_110m_land.geojson>
 *
 * ${COLS}x${ROWS} cells, ${STEP} degrees each, row 0 at 90N, column 0 at 180W,
 * cell centre sampled, even-odd rule. Bits are packed MSB first, row-major,
 * as one base64 string.
 */
export const LAND_COLS = ${COLS};
export const LAND_ROWS = ${ROWS};
export const LAND = "${encoded}";
`;

mkdirSync(new URL("../src/js/globe/", import.meta.url), { recursive: true });
writeFileSync(new URL("../src/js/globe/land.js", import.meta.url), out);
console.log(`src/js/globe/land.js: ${land} of ${COLS * ROWS} cells are land`);
