/**
 * Encode Natural Earth country borders and city lights for sd-globe.
 *
 *   node scripts/build-globe-features.mjs <ne_50m_admin_0_boundary_lines_land.geojson> <ne_50m_populated_places.geojson>
 *
 * Download the 1:50m land boundary lines and populated places (public domain) from
 * https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_boundary_lines_land.geojson
 * https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_populated_places.geojson
 *
 * src/js/globe/borders-50m.js: every land boundary line, simplified with
 * Douglas-Peucker at TOLERANCE degrees, then quantized to 1/QUANT degree.
 * Each line is its point count, then its first point and the deltas to each
 * next one, lon before lat, every number a zigzag LEB128 varint, all as one
 * base64 string.
 *
 * src/js/globe/cities-50m.js: the CITY_COUNT most populous places, largest
 * first, each as lat and lon in hundredths of a degree (int16, little-endian)
 * and a weight byte: log population scaled to [0, 1] between the smallest
 * and largest kept city, then raised to the power that puts the
 * MEGA_COUNT-th city at weight MEGA, so the renderer's bloom threshold picks
 * out that many metros.
 */
import { readFileSync, writeFileSync } from "node:fs";

const TOLERANCE = 0.15;
const QUANT = 50;
const CITY_COUNT = 640;
const MEGA = 0.72;
const MEGA_COUNT = 76;

const [bordersPath, citiesPath] = process.argv.slice(2);
if (!bordersPath || !citiesPath) {
  console.error("usage: node scripts/build-globe-features.mjs <boundary_lines_land.geojson> <populated_places.geojson>");
  process.exit(2);
}
const read = (path) => JSON.parse(readFileSync(path, "utf8")).features ?? [];

function simplify(line, tolerance) {
  if (line.length < 3) return line;
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const stack = [[0, line.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop();
    const [ax, ay] = line[from], [bx, by] = line[to];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    let far = -1, best = tolerance;
    for (let i = from + 1; i < to; i++) {
      const [px, py] = line[i];
      const d = len ? Math.abs(dy * (px - ax) - dx * (py - ay)) / len : Math.hypot(px - ax, py - ay);
      if (d > best) {
        best = d;
        far = i;
      }
    }
    if (far < 0) continue;
    keep[far] = 1;
    stack.push([from, far], [far, to]);
  }
  return line.filter((_, i) => keep[i]);
}

const classes = {};
const lines = [];
let sourcePoints = 0;
for (const feature of read(bordersPath)) {
  const kind = feature.properties?.FEATURECLA ?? "unknown";
  classes[kind] = (classes[kind] ?? 0) + 1;
  const { type, coordinates } = feature.geometry ?? {};
  const parts = type === "LineString" ? [coordinates] : type === "MultiLineString" ? coordinates : [];
  for (const part of parts) {
    sourcePoints += part.length;
    const quantized = [];
    for (const [lon, lat] of simplify(part, TOLERANCE)) {
      const q = [Math.round(lon * QUANT), Math.round(lat * QUANT)];
      const prev = quantized.at(-1);
      if (!prev || prev[0] !== q[0] || prev[1] !== q[1]) quantized.push(q);
    }
    if (quantized.length >= 2) lines.push(quantized);
  }
}

const varints = [];
const put = (n) => {
  let z = n < 0 ? -2 * n - 1 : 2 * n;
  while (z > 0x7f) {
    varints.push((z & 0x7f) | 0x80);
    z = Math.floor(z / 128);
  }
  varints.push(z);
};
for (const line of lines) {
  put(line.length);
  let px = 0, py = 0;
  for (const [x, y] of line) {
    put(x - px);
    put(y - py);
    px = x;
    py = y;
  }
}
const bordersB64 = Buffer.from(varints).toString("base64");
const keptPoints = lines.reduce((sum, line) => sum + line.length, 0);

const bordersOut = `/**
 * Country borders for sd-globe: Natural Earth 1:50m land boundary lines
 * (public domain, https://www.naturalearthdata.com), every class kept
 * (international, disputed, indefinite, lines of control).
 *
 * Regenerate: node scripts/build-globe-features.mjs <boundary_lines_land.geojson> <populated_places.geojson>
 *
 * ${lines.length} lines, simplified with Douglas-Peucker at ${TOLERANCE} degrees and
 * quantized to 1/${QUANT} degree. Each line is its point count, then its first
 * point and the deltas to each next one, lon before lat, every number a zigzag
 * LEB128 varint, as one base64 string.
 */
export const BORDER_QUANT = ${QUANT};
export const BORDER_LINES = ${lines.length};
export const BORDERS = "${bordersB64}";

const RAD = Math.PI / 180;
const MAX_STEP = 1.5;

/**
 * The lines as [lon, lat] degree pairs, one Float64Array per line. Throws
 * when a number is cut short or a point falls off the globe.
 */
export function decodeBorderLines(data = BORDERS) {
  const raw = atob(data);
  let i = 0;
  const next = () => {
    let n = 0, scale = 1, byte;
    do {
      if (i >= raw.length) throw new Error("borders: truncated number");
      if (scale > 2 ** 28) throw new Error("borders: number too long");
      byte = raw.charCodeAt(i++);
      n += (byte & 0x7f) * scale;
      scale *= 128;
    } while (byte & 0x80);
    return n % 2 ? -(n + 1) / 2 : n / 2;
  };
  const lines = [];
  while (i < raw.length) {
    const count = next();
    if (count < 2) throw new Error(\`borders: line \${lines.length} has \${count} points\`);
    if (count * 2 > raw.length - i) throw new Error(\`borders: line \${lines.length} claims \${count} points in \${raw.length - i} bytes\`);
    const line = new Float64Array(count * 2);
    let x = 0, y = 0;
    for (let k = 0; k < count; k++) {
      x += next();
      y += next();
      const lon = x / BORDER_QUANT, lat = y / BORDER_QUANT;
      if (Math.abs(lon) > 180 || Math.abs(lat) > 90) throw new Error(\`borders: point \${lon},\${lat} is off the globe\`);
      line[k * 2] = lon;
      line[k * 2 + 1] = lat;
    }
    lines.push(line);
  }
  if (lines.length !== BORDER_LINES) throw new Error(\`borders: \${lines.length} of \${BORDER_LINES} lines decoded\`);
  return lines;
}

/**
 * The lines on the unit sphere, x, y, z per point, split so no step spans
 * more than MAX_STEP degrees of arc. Splits run evenly in lat and lon, so a
 * long straight border follows its parallel instead of cutting under the
 * surface. Line k is points
 * [starts[k], starts[k + 1]).
 */
export function decodeBorders(data = BORDERS) {
  const vecs = [];
  const starts = [0];
  const push = (lon, lat) => {
    const la = lat * RAD, lo = lon * RAD, c = Math.cos(la);
    vecs.push(c * Math.cos(lo), Math.sin(la), c * Math.sin(lo));
  };
  for (const line of decodeBorderLines(data)) {
    push(line[0], line[1]);
    for (let k = 2; k < line.length; k += 2) {
      const lon0 = line[k - 2], lat0 = line[k - 1], lon1 = line[k], lat1 = line[k + 1];
      const widest = lat0 * lat1 <= 0 ? 1 : Math.max(Math.cos(lat0 * RAD), Math.cos(lat1 * RAD));
      const arc = Math.hypot(lat1 - lat0, (lon1 - lon0) * widest);
      const steps = Math.max(1, Math.ceil(arc / MAX_STEP));
      for (let s = 1; s <= steps; s++) push(lon0 + ((lon1 - lon0) * s) / steps, lat0 + ((lat1 - lat0) * s) / steps);
    }
    starts.push(vecs.length / 3);
  }
  return { vecs: new Float32Array(vecs), starts: new Uint32Array(starts) };
}
`;

const places = read(citiesPath)
  .map((f) => ({ name: f.properties.nameascii ?? f.properties.name, lat: f.properties.latitude, lon: f.properties.longitude, pop: f.properties.pop_max }))
  .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon) && c.pop > 0)
  .sort((a, b) => b.pop - a.pop || a.name.localeCompare(b.name))
  .slice(0, CITY_COUNT);
const top = Math.log(places[0].pop), bottom = Math.log(places.at(-1).pop);
const scaled = (pop) => (Math.log(pop) - bottom) / (top - bottom);
const power = Math.log(MEGA) / Math.log(scaled(places[MEGA_COUNT - 1].pop));
const cityBytes = Buffer.alloc(places.length * 5);
places.forEach((c, k) => {
  c.weight = Math.round(255 * scaled(c.pop) ** power);
  cityBytes.writeInt16LE(Math.round(c.lat * 100), k * 5);
  cityBytes.writeInt16LE(Math.round(c.lon * 100), k * 5 + 2);
  cityBytes.writeUInt8(c.weight, k * 5 + 4);
});
const citiesB64 = cityBytes.toString("base64");

const citiesOut = `/**
 * City lights for sd-globe: the ${places.length} most populous places in Natural Earth
 * 1:50m populated places (public domain, https://www.naturalearthdata.com),
 * largest first.
 *
 * Regenerate: node scripts/build-globe-features.mjs <boundary_lines_land.geojson> <populated_places.geojson>
 *
 * Five bytes per city: lat and lon in hundredths of a degree (int16,
 * little-endian), then a weight byte: log population scaled from
 * ${places.at(-1).pop.toLocaleString("en-US")} (0) to ${places[0].pop.toLocaleString("en-US")} (255), raised to the power
 * ${power.toFixed(3)} so the ${MEGA_COUNT} largest weigh at least ${MEGA}. One base64 string.
 */
export const CITY_COUNT = ${places.length};
export const CITIES = "${citiesB64}";

const RAD = Math.PI / 180;

/**
 * x, y, z on the unit sphere and a weight in [0, 1] per city, largest first.
 * Throws when the bytes do not hold CITY_COUNT cities or a city falls off
 * the globe.
 */
export function decodeCities(data = CITIES) {
  const raw = atob(data);
  if (raw.length !== CITY_COUNT * 5) throw new Error(\`cities: \${raw.length} bytes for \${CITY_COUNT} cities\`);
  const int16 = (at) => {
    const n = raw.charCodeAt(at) | (raw.charCodeAt(at + 1) << 8);
    return n > 0x7fff ? n - 0x10000 : n;
  };
  const out = new Float32Array(CITY_COUNT * 4);
  for (let k = 0; k < CITY_COUNT; k++) {
    const lat = int16(k * 5) / 100, lon = int16(k * 5 + 2) / 100;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error(\`cities: city \${k} at \${lat},\${lon} is off the globe\`);
    const la = lat * RAD, lo = lon * RAD, c = Math.cos(la);
    out.set([c * Math.cos(lo), Math.sin(la), c * Math.sin(lo), raw.charCodeAt(k * 5 + 4) / 255], k * 4);
  }
  return out;
}
`;

const bordersUrl = new URL("../src/js/globe/borders-50m.js", import.meta.url);
const citiesUrl = new URL("../src/js/globe/cities-50m.js", import.meta.url);
writeFileSync(bordersUrl, bordersOut);
writeFileSync(citiesUrl, citiesOut);

const { decodeBorderLines, decodeBorders } = await import(`${bordersUrl.href}?${Date.now()}`);
const decoded = decodeBorderLines();
const same = decoded.length === lines.length && decoded.every((line, k) => line.length === lines[k].length * 2 && lines[k].every(([x, y], j) => line[j * 2] === x / QUANT && line[j * 2 + 1] === y / QUANT));
if (!same) {
  console.error("src/js/globe/borders-50m.js does not decode back to the simplified lines");
  process.exit(1);
}
const sphere = decodeBorders();
const { decodeCities } = await import(`${citiesUrl.href}?${Date.now()}`);
const cities = decodeCities();
for (let k = 0; k < places.length; k++) {
  if (Math.abs(cities[k * 4 + 3] - places[k].weight / 255) > 1e-6) {
    console.error(`src/js/globe/cities-50m.js: city ${k} weight does not decode back`);
    process.exit(1);
  }
}

const regionOf = ({ lat, lon }) =>
  lon < -30 ? (lat > 12 ? "North America" : "South America")
  : lon < 60 ? (lat > 35 ? "Europe" : lat > 12 && lon > 34 ? "Middle East" : "Africa")
  : lat < -10 ? "Oceania" : "Asia";
const regions = {};
for (const c of places) regions[regionOf(c)] = (regions[regionOf(c)] ?? 0) + 1;
const mega = places.filter((c) => c.weight / 255 >= MEGA);
console.log(`borders: ${JSON.stringify(classes)}`);
console.log(`src/js/globe/borders-50m.js: ${lines.length} lines, ${sourcePoints} -> ${keptPoints} points (${sphere.vecs.length / 3} after densifying), ${bordersB64.length} base64 characters, ${bordersOut.length} bytes`);
console.log(`src/js/globe/cities-50m.js: ${places.length} cities, ${mega.length} at weight >= ${MEGA}, ${citiesB64.length} base64 characters, ${citiesOut.length} bytes`);
console.log(`cities by region: ${JSON.stringify(regions)}`);
console.log(`smallest kept: ${places.at(-1).name} (${places.at(-1).pop}); smallest at weight >= ${MEGA}: ${mega.at(-1).name} (${mega.at(-1).pop})`);
