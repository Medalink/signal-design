#!/usr/bin/env node
/**
 * signal-design command line.
 *
 *   npx signal-design check <url> [more urls] [--a11y] [--widths 1280,768,375] [--theme ink] [--skip rule,rule]
 *
 * Loads each URL in Chromium and fails (exit 1) on what Signal does not allow:
 * corners off the radius scale, blurred shadows, a font weight or family outside Signal's,
 * a color written by hand, colored navigation or headings, a second primary
 * button in one view, a text field named only by its placeholder, a :hover
 * rule outside @media (hover: hover), horizontal overflow, a layout shift of
 * 0.1 or more while the fonts arrive (each font is held back 600ms), fonts
 * that did not load, console errors, a control with a hit area under 24 by 24px
 * (44 by 44 on a phone), `transition: all`, a viewport that disables zoom and a
 * color-scheme that disagrees with the theme. --a11y adds an axe-core audit (WCAG
 * 2.2 A/AA). Every finding
 * starts with its rule (see RULES in rules.mjs). --skip turns rules off for the
 * run; data-sd-check-ignore="rule …" on an element exempts that element and
 * what it holds. Where `fleet` is on the PATH (the owner's build machines), the
 * check first waits for a slot in the machine's build queue (bin/share.mjs).
 * Needs playwright in your project (and axe-core for --a11y):
 *
 *   pnpm add -D playwright axe-core && npx playwright install chromium
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { takeTurn } from "./share.mjs";
import { RULES, TARGET_MIN, TARGET_MIN_COARSE, sweep, typeRule, colorRule, navColorRule, primaryRule, labelRule, hoverRule, targetRule, transitionRule, zoomRule, schemeRule, fontFaces, overflow, holdFonts, watchShifts, shiftFindings, CHROMIUM_LAUNCH } from "./rules.mjs";

const USAGE = `Usage: signal-design check <url> [url…] [--a11y] [--widths 1280,768,375] [--theme ink|graphite|paper] [--skip rule,rule]

Checks a page against Signal's rules: corners on the radius scale, no blurred shadows, font
weights 400, 500 and 600 only, Signal's font families, no hard-coded colors, grey navigation
and headings, one primary button per view, a label on every text field, hover styles
only under @media (hover: hover), no horizontal overflow, no layout shift of 0.1 or
more when the fonts arrive (it holds each font back 600ms to see), Source Code Pro
loaded, no console errors, a hit area of 24 by 24px or more on every control
(44 by 44 at 480px and narrower, on an emulated touch screen), no
"transition: all", a viewport that allows zoom, and a color-scheme that
matches the theme. --a11y also runs axe-core (WCAG 2.2 A/AA).

Every finding starts with its rule: ${RULES.join(", ")}.
--skip turns rules off for the whole run. To exempt one part of a page, put
data-sd-check-ignore="rule rule" on its element.`;

const args = process.argv.slice(2);
const [command, ...rest] = args;
if (command !== "check" || rest.includes("--help") || !rest.some((a) => /^https?:|^file:/.test(a))) {
  console.log(USAGE);
  process.exit(command === "check" || command === "--help" || !command ? 0 : 1);
}

/** Every value given for a flag, as "--name value" or "--name=value". */
const values = (name) => rest.flatMap((a, i) => (a === `--${name}` ? [rest[i + 1]] : a.startsWith(`--${name}=`) ? [a.slice(name.length + 3)] : []));
const flag = (name) => values(name)[0];
const urls = rest.filter((a) => /^https?:|^file:/.test(a));
const PHONE = 480;
const widths = (flag("widths") || "1280,768,375").split(",").map(Number);
const theme = flag("theme");
const a11y = rest.includes("--a11y");
// --skip may be given more than once; the names add up.
const skips = values("skip");
const names = (value) => (value ?? "").split(",").filter(Boolean);
const skip = new Set(skips.flatMap(names));
const unknown = [...skip].filter((name) => !RULES.includes(name));
// Every --skip needs a name, so a bare one after a good one is not dropped.
if (skips.some((value) => !names(value).length) || unknown.length) {
  console.error(`${unknown.length ? `Unknown rule for --skip: ${unknown.join(", ")}` : "--skip needs rule names."}
Rules: ${RULES.join(", ")}`);
  process.exit(2);
}

const require = createRequire(`${process.cwd()}/`);
let chromium;
try {
  const mod = await import(pathToFileURL(require.resolve("playwright")).href);
  chromium = mod.chromium ?? mod.default?.chromium;
  if (!chromium) throw new Error("no chromium export");
} catch {
  console.error("signal-design check needs Playwright in this project:\n  pnpm add -D playwright && npx playwright install chromium");
  process.exit(2);
}
let axeSource = null;
if (a11y && !skip.has("a11y")) {
  try {
    axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
  } catch {
    console.error("--a11y needs axe-core in this project:\n  pnpm add -D axe-core");
    process.exit(2);
  }
}

await takeTurn("signal-design check");
const browser = await chromium.launch(CHROMIUM_LAUNCH);
let problems = 0;
/** A finding is "<rule>: <what>". */
const report = (where, finding) => {
  problems++;
  console.log(`FAIL ${where}: ${finding}`);
};

for (const url of urls) {
  for (const width of widths) {
    const where = `${url} @${width}px`;
    const before = problems;
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    if (theme) await page.addInitScript((t) => localStorage.setItem("sd-theme", t), theme);
    if (!skip.has("shift")) {
      await holdFonts(page);
      await page.addInitScript(watchShifts);
    }
    await page.goto(url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const shifts = skip.has("shift") ? [] : await page.evaluate(() => window.__sdShifts());
    // Render content the browser is skipping, so every part gets checked.
    await page.addStyleTag({ content: "*{content-visibility:visible!important}" });
    await page.waitForTimeout(200);

    if (!skip.has("console")) for (const e of errors) report(where, `console: ${e}`);
    for (const b of shiftFindings(shifts)) report(where, b);
    if (!skip.has("fonts")) {
      const faces = await page.evaluate(fontFaces);
      if (faces.length && faces.some((f) => !f.endsWith("loaded"))) report(where, `fonts: not loaded: ${faces.join(" ")}`);
      if (!faces.length) report(where, "fonts: Source Code Pro is not loaded (is signal-design's CSS on the page?)");
    }
    if (!skip.has("corners") || !skip.has("shadows") || !skip.has("statusbar")) {
      const found = (await page.evaluate(sweep)).filter((b) => !skip.has(b.slice(0, b.indexOf(":"))));
      for (const b of found.slice(0, 20)) report(where, b);
    }
    if (!skip.has("type")) for (const b of (await page.evaluate(typeRule)).slice(0, 20)) report(where, b);
    if (!skip.has("color")) for (const b of (await page.evaluate(colorRule)).slice(0, 20)) report(where, b);
    if (!skip.has("nav-color")) for (const b of (await page.evaluate(navColorRule)).slice(0, 20)) report(where, b);
    if (!skip.has("primary")) for (const b of (await page.evaluate(primaryRule)).slice(0, 20)) report(where, b);
    if (!skip.has("label")) for (const b of (await page.evaluate(labelRule)).slice(0, 20)) report(where, b);
    if (!skip.has("overflow")) {
      const over = await page.evaluate(overflow);
      if (over.px > 0) report(where, `overflow: ${over.px}px wider than the window: ${over.culprits.join(" | ")}`);
    }

    if (!skip.has("hover") && width === widths[0]) for (const b of (await page.evaluate(hoverRule)).slice(0, 20)) report(where, b);
    if (!skip.has("transition") && width === widths[0]) for (const b of (await page.evaluate(transitionRule)).slice(0, 20)) report(where, b);
    if (!skip.has("zoom") && width === widths[0]) for (const b of (await page.evaluate(zoomRule)).slice(0, 20)) report(where, b);
    if (!skip.has("scheme") && width === widths[0]) for (const b of (await page.evaluate(schemeRule)).slice(0, 20)) report(where, b);
    if (!skip.has("target") && width > PHONE) for (const b of (await page.evaluate(targetRule, TARGET_MIN)).slice(0, 20)) report(where, b);

    if (axeSource && width === widths[0]) {
      await page.evaluate(axeSource);
      const result = await page.evaluate(() =>
        window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] }),
      );
      for (const v of result.violations) {
        for (const n of v.nodes.slice(0, 5)) report(where, `a11y: ${v.id} (${v.impact}): ${v.help} at ${n.target.join(" ")}`);
      }
    }
    await page.close();
    if (!skip.has("target") && width <= PHONE) {
      const touch = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: true, isMobile: true });
      const phone = await touch.newPage();
      if (theme) await phone.addInitScript((t) => localStorage.setItem("sd-theme", t), theme);
      await phone.goto(url, { waitUntil: "networkidle" });
      await phone.evaluate(() => document.fonts.ready);
      await phone.addStyleTag({ content: "*{content-visibility:visible!important}" });
      await phone.waitForTimeout(200);
      for (const b of (await phone.evaluate(targetRule, TARGET_MIN_COARSE)).slice(0, 20)) report(where, b);
      await touch.close();
    }
    if (problems === before) console.log(`ok   ${where}`);
  }
}
await browser.close();
console.log(problems ? `\n${problems} problem(s)` : "\nAll Signal checks passed.");
process.exit(problems ? 1 : 0);
