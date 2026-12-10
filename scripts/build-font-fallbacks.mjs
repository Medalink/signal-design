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
 *
 * A row with `weights` writes one face per weight. Geist sets medium 2.4% and
 * semibold 4.7% wider than regular, and Arial has no medium, so one face sized
 * for regular left labels, buttons and headings narrow until Geist arrived and
 * their lines rewrapped. Each `xWidthAvg` there is Geist's at that weight,
 * scaled from the regular calibration by widths measured in Chromium; 983 is
 * Arial Bold's (Liberation Sans Bold, which shares its metrics).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fromFile } from "@capsizecss/unpack/fs";
import { createFontStack } from "@capsizecss/core";

const ARIAL = { metrics: "arial", local: ["Arial", "ArialMT", "Liberation Sans", "Arimo"] };
const ARIAL_BOLD = {
  metrics: "arial",
  xWidthAvg: 983,
  local: ["Arial Bold", "Arial-BoldMT", "Liberation Sans Bold", "LiberationSans-Bold", "Arimo Bold", "Arimo-Bold"],
};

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
    fallbacks: [ARIAL],
  },
  {
    family: "Geist",
    woff2: "geist-sans.woff2",
    css: "font-geist.css",
    weights: [
      { weight: 400, xWidthAvg: 457, fallbacks: [ARIAL] },
      { weight: 500, xWidthAvg: 468, fallbacks: [ARIAL] },
      { weight: 600, xWidthAvg: 478, fallbacks: [ARIAL_BOLD] },
    ],
  },
];

const FALLBACK_FACE = /\n*@font-face\s*\{[^}]*font-family:\s*"[^"]* Fallback[^"]*";[^}]*\}/g;
const dir = new URL("../src/", import.meta.url);

const withWidth = (metrics, xWidthAvg) =>
  xWidthAvg ? { ...metrics, xWidthAvg, subsets: { ...metrics.subsets, latin: { ...metrics.subsets?.latin, xWidthAvg } } } : metrics;

const rule = (face, locals, weight) =>
  `@font-face {
  font-family: ${face.fontFamily};${weight ? `\n  font-weight: ${weight};` : ""}
  src: ${locals.map((name) => `local("${name}")`).join(", ")};
  size-adjust: ${face.sizeAdjust};
  ascent-override: ${face.ascentOverride};
  descent-override: ${face.descentOverride};${face.lineGapOverride ? `\n  line-gap-override: ${face.lineGapOverride};` : ""}
}`;

for (const { family, woff2, css, fallbacks, weights = [{ fallbacks }] } of FAMILIES) {
  const web = await fromFile(fileURLToPath(new URL(`fonts/${woff2}`, dir)));
  const faces = [];
  for (const { weight, xWidthAvg, fallbacks } of weights) {
    const system = await Promise.all(
      fallbacks.map(async (fallback) => withWidth((await import(`@capsizecss/metrics/${fallback.metrics}`)).default, fallback.xWidthAvg)),
    );
    const { fontFaces } = createFontStack([withWidth(web, xWidthAvg), ...system], { fontFaceFormat: "styleObject" });
    faces.push(...fontFaces.map((entry, i) => ({ name: entry["@font-face"].fontFamily, css: rule(entry["@font-face"], fallbacks[i].local, weight) })));
  }

  const file = new URL(css, dir);
  const kept = readFileSync(file, "utf8").replace(FALLBACK_FACE, "").trimEnd();
  writeFileSync(file, `${kept}\n\n${faces.map((face) => face.css).join("\n")}\n`);
  console.log(`${css}: ${[...new Set(faces.map((face) => face.name))].join(", ")} for ${family}`);
}
