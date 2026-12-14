import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const source = "https://raw.githubusercontent.com/ofrohn/d3-celestial/7e720a3de062059d4c5400a379146a601d9010e0/data/stars.8.json";
const file = process.argv[2];
if (!file) throw new Error(`Run node scripts/build-space-stars.mjs <stars.8.json> from ${source}`);
const data = readFileSync(file);
if (createHash("sha256").update(data).digest("hex") !== "e3ec6cde89bae0dde064d91c1edb9ec53c3c40d5c12fdf5d30f9a4de5dbc2143") {
  throw new Error(`Use the XHIP catalog from ${source}`);
}
const { features } = JSON.parse(data);
const bytes = Buffer.alloc(features.length * 5);
for (const [i, { geometry, properties }] of features.entries()) {
  const [ra, dec] = geometry.coordinates;
  bytes.writeInt16LE(Math.round(ra * 180), i * 5);
  bytes.writeInt16LE(Math.round(dec * 360), i * 5 + 2);
  bytes.writeUInt8(Math.round((properties.mag + 2) * 20), i * 5 + 4);
}
const license = readFileSync(new URL("../src/js/space/LICENSE.txt", import.meta.url), "utf8").trim();
const rows = bytes.toString("base64").match(/.{1,120}/g);
const module = `/*! ${license} */\nexport const XHIP =\n  "${rows.join('" +\n  "')}";\n`;
writeFileSync(new URL("../src/js/space/stars.js", import.meta.url), module);
console.log(`${features.length} catalog stars`);
