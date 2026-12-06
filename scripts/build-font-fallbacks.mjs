/**
 * Writes the metric-matched fallback faces into each src/font-<family>.css.
 *
 *   node scripts/build-font-fallbacks.mjs
 *
 * A web face swaps in late and, on its own, moves the page when it does: the
 * system font that stood in has other widths and other line metrics. Each
 * fallback face here is a local() system font with size-adjust and the
 * ascent, descent and line-gap overrides worked out from the real woff2
 * (@capsizecss/unpack) and the system font's published metrics
 * (@capsizecss/metrics), so the stand-in sets text on the same lines.
 *
 * The faces sit at the end of the family's own file (every rule whose family
 * ends in "Fallback" is replaced), so `signal-design/css/core` plus one font
 * file still works. Rerun it after a woff2 or a row below changes; a second
 * run changes nothing.
 *
 * Each row names the woff2 whose metrics set the numbers, the css file the
 * faces go into, and the system fonts that stand in, best first (`metrics` is
 * the font's key in @capsizecss/metrics, `local` the names a platform may know
 * it by). Menlo and Consolas have no published metrics, so the mono face leans
 * on Courier New, whose 0.6em advance is Source Code Pro's own.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fromFile } from "@capsizecss/unpack/fs";
import { createFontStack } from "@capsizecss/core";

const FAMILIES = [
  {
    family: "Source Code Pro",
    woff2: "source-code-pro-400.woff2",
    css: "font-source-code-pro.css",
    fallbacks: [{ metrics: "courierNew", local: ["Courier New", "CourierNewPSMT", "Liberation Mono", "Cousine"] }],
  },
  {
    family: "Literata",
    woff2: "literata-latin.woff2",
    css: "font-literata.css",
    fallbacks: [
      { metrics: "georgia", local: ["Georgia"] },
      { metrics: "timesNewRoman", local: ["Times New Roman", "TimesNewRomanPSMT", "Liberation Serif", "Tinos"] },
    ],
  },
  {
    family: "Leon Sans",
    woff2: "leon-sans.woff2",
    css: "font-leon-sans.css",
    fallbacks: [{ metrics: "arial", local: ["Arial", "ArialMT", "Liberation Sans", "Arimo"] }],
  },
  {
    family: "Geist",
    woff2: "geist-sans.woff2",
    css: "font-geist.css",
    xWidthAvg: 457,
    fallbacks: [{ metrics: "arial", local: ["Arial", "ArialMT", "Liberation Sans", "Arimo"] }],
  },
];

const FALLBACK_FACE = /\n*@font-face\s*\{[^}]*font-family:\s*"[^"]* Fallback[^"]*";[^}]*\}/g;
const dir = new URL("../src/", import.meta.url);

const rule = (face, locals) =>
  `@font-face {
  font-family: ${face.fontFamily};
  src: ${locals.map((name) => `local("${name}")`).join(", ")};
  size-adjust: ${face.sizeAdjust};
  ascent-override: ${face.ascentOverride};
  descent-override: ${face.descentOverride};${face.lineGapOverride ? `\n  line-gap-override: ${face.lineGapOverride};` : ""}
}`;

for (const { family, woff2, css, xWidthAvg, fallbacks } of FAMILIES) {
  const unpacked = await fromFile(fileURLToPath(new URL(`fonts/${woff2}`, dir)));
  const web = xWidthAvg
    ? { ...unpacked, xWidthAvg, subsets: { ...unpacked.subsets, latin: { ...unpacked.subsets?.latin, xWidthAvg } } }
    : unpacked;
  const system = await Promise.all(fallbacks.map(async ({ metrics }) => (await import(`@capsizecss/metrics/${metrics}`)).default));
  const { fontFaces } = createFontStack([web, ...system], { fontFaceFormat: "styleObject" });
  const block = fontFaces.map((entry, i) => rule(entry["@font-face"], fallbacks[i].local)).join("\n");

  const file = new URL(css, dir);
  const kept = readFileSync(file, "utf8").replace(FALLBACK_FACE, "").trimEnd();
  writeFileSync(file, `${kept}\n\n${block}\n`);
  console.log(`${css}: ${fontFaces.map((entry) => entry["@font-face"].fontFamily).join(", ")} for ${family}`);
}
