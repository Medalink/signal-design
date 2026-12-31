/**
 * Hard-rule sweep of the showcase pages in Chromium and WebKit.
 *
 *   node scripts/check.mjs [baseUrl] [screenshotDir] [--engine chromium|webkit] [--only|--except lib-buttons,charts,behaviors,webkit-1,...] [--jobs N] [--times]
 *
 * Pages run in parallel, both engines at once, --jobs at a time (default: half
 * the CPUs, at most 16, and either one lowered to what the available memory
 * holds; see bin/share.mjs); output prints in the same order as a serial run.
 * Where `fleet` is on the PATH, the sweep first waits for a slot in the
 * machine's build queue.
 * --times ends with the 20 slowest jobs, to keep the order below honest.
 *
 * Pages: every page in showcase/pages.js (the overview, the library pages and
 * the example apps; a page's name here is its file without .html), and the
 * prebuilt dist/signal.css loaded without Tailwind (scripts/standalone.html).
 * Fails on: console errors, a font face that did not load, any corner
 * off the radius scale, any blurred shadow outside Signal's elevation steps and edge
 * shadows, a font weight or family outside Signal's,
 * a hard-coded color, colored navigation, a second primary button on an example
 * screen, a text field named only by its placeholder, horizontal scroll at
 * phone width, a layout shift of 0.1 or more when the fonts arrive late
 * (Chromium, 1280px, with each font held back 600ms), and broken JS behaviors.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { AsyncLocalStorage } from "node:async_hooks";
import { format } from "node:util";
import { join } from "node:path";
import ts from "typescript";
import { fileURLToPath } from "node:url";
import { chromium, webkit } from "playwright";
import { sweep as rulesSweep, typeRule, colorRule, navColorRule, primaryRule, labelRule, hoverRule, transitionRule, zoomRule, schemeRule, targetRule, TARGET_MIN, TARGET_MIN_COARSE, fontFaces, holdFonts, watchShifts, shiftFindings, CHROMIUM_LAUNCH } from "../bin/rules.mjs";
import { checkLivingTable, checkLivingTableTypes } from "./check-living-table.mjs";
import { checkReact, checkReactSsr, checkReactTypes, reactSuites } from "./check-react.mjs";
import { checkFonts } from "./check-fonts.mjs";
import { checkSidebarResize } from "./check-sidebar-resize.mjs";
import { checkHashRedirects, checkShowcasePages, checkShowcaseRegistry } from "./check-showcase-pages.mjs";
import { checkShowcaseBar } from "./check-showcase-bar.mjs";
import { gotoSettled } from "./settle.mjs";
import { TRANSIENT_ATTEMPTS, transient, watchStalls, watchTransient } from "./transient.mjs";
import { ALL, EXAMPLES, HOME, LIBRARY, byId, keyOf } from "../showcase/pages.js";
import { GB, MB, halfTheCpus, pagesAtOnce, takeTurn } from "../bin/share.mjs";

await takeTurn("check.mjs");

const PEAK_PER_PAGE = { chromium: 250 * MB, webkit: 400 * MB };
const sweepCost = (engines) => ({ fixed: engines.length * GB, perPage: Math.max(...engines.map((name) => PEAK_PER_PAGE[name])) });

// One file per component in scripts/checks/, each exporting
// `default async (page, where, fail)` and `page`, the id of the library page
// (showcase/pages.js) whose blocks it tests. They run on that page once per
// engine, at 1280px in ink. A new check is a new file, not an edit here. A
// slow check can also export `parts`: it then runs once per part, each on a
// fresh page of its own, as `default(page, where, fail, part)`.
const checksDir = new URL("./checks/", import.meta.url);
const componentChecks = await Promise.all(
  readdirSync(checksDir).filter((f) => f.endsWith(".mjs")).sort().map(async (f) => {
    const mod = await import(new URL(f, checksDir).href);
    if (typeof mod.default !== "function" || !byId(mod.page)) {
      console.log(`FAIL scripts/checks/${f}: needs a default function and \`export const page = "<id>"\` naming a library page (${LIBRARY.map((p) => p.id).join(", ")}); got ${JSON.stringify(mod.page)}`);
      process.exit(1);
    }
    return { file: f, page: mod.page, run: mod.default, parts: mod.parts };
  }),
);

const args = process.argv.slice(2);
/** Remove `--flag a,b` from args; null when absent. */
function listFlag(flag) {
  const at = args.indexOf(flag);
  return at < 0 ? null : (args.splice(at, 2)[1] ?? "").split(",").filter(Boolean);
}
// A group names several parts at once, so a CI job lists neither pages nor
// edits itself when a page is added. webkit-1 is the first WebKit job: the
// overview and every library page from the registry, plus the example pages
// and the standalone page that fill it out. The second WebKit job takes
// `--except webkit-1`, which leaves every other page and the behavior groups.
const groups = {
  "webkit-1": [keyOf(HOME), ...LIBRARY.map(keyOf), "charts", "form", "landing", "standalone"],
};
const expand = (names) => names?.flatMap((name) => groups[name] ?? [name]);
const onlyEngines = listFlag("--engine");
const onlyParts = expand(listFlag("--only"));
const exceptParts = expand(listFlag("--except"));
const jobsFlag = listFlag("--jobs");
const showTimes = args.includes("--times") && !!args.splice(args.indexOf("--times"), 1);
const asked = jobsFlag ? Number(jobsFlag[0]) : undefined;
if (jobsFlag && (!Number.isInteger(asked) || asked < 1)) {
  console.log(`FAIL --jobs ${jobsFlag.join(",")}: use a whole number of 1 or more`);
  process.exit(1);
}
const base = (args[0] || "http://localhost:5178/").replace(/\/?$/, "/");
const apiUrl = `${base}@fs/${fileURLToPath(new URL("../src/js/index.js", import.meta.url)).replace(/\\/g, "/")}`;
const pageUrl = (page) => `${base}${page.file}`;
const pages = {
  ...Object.fromEntries(ALL.map((p) => [keyOf(p), pageUrl(p)])),
  standalone: new URL("./standalone.html", import.meta.url).href,
};
// The behavior tests that build their own elements need only a page that runs init().
const jsPage = pageUrl(byId("setup"));
if (!existsSync(new URL("../dist/signal.css", import.meta.url))) {
  console.log("FAIL dist/signal.css missing: run pnpm build:css first");
  process.exit(1);
}
const shots = args[1];
const parts = [...Object.keys(pages), "behaviors"];
for (const [flag, given, allowed] of [["--engine", onlyEngines, ["chromium", "webkit"]], ["--only", onlyParts, parts], ["--except", exceptParts, parts]]) {
  const unknown = given?.filter((name) => !allowed.includes(name)) ?? [];
  if (given?.length === 0 || unknown.length) {
    console.log(`FAIL unknown ${flag} ${unknown.join(", ")}: use ${[...allowed, ...(flag === "--engine" ? [] : Object.keys(groups))].join(", ")}`);
    process.exit(1);
  }
}
const engines = Object.fromEntries(Object.entries({ chromium, webkit }).filter(([name]) => !onlyEngines || onlyEngines.includes(name)));
const concurrency = pagesAtOnce("check.mjs", { asked, preset: halfTheCpus(), ...sweepCost(Object.keys(engines)) });
const runs =(part) => (!onlyParts || onlyParts.includes(part)) && !exceptParts?.includes(part);
const themes = ["ink", "graphite", "paper"];
const examplePages = new Set(EXAMPLES.map(keyOf));
// Desktop, small laptop, tablet, phone. The in-between widths run in ink only.
const widths = [1280, 1024, 768, 375];
let failures = 0;

// A job's lines are held until every job listed before it has printed.
const held = new AsyncLocalStorage();
const print = console.log;
console.log = (...parts) => {
  const job = held.getStore();
  if (job) job.lines.push(format(...parts));
  else print(...parts);
};

function fail(where, msg) {
  failures++;
  if (held.getStore()) held.getStore().failed++;
  console.log(`FAIL ${where}: ${msg}`);
}

// The hard-rule sweep is shared with the `signal-design check` CLI.
const sweep = rulesSweep;

try {
  checkLivingTableTypes();
  console.log("ok   living table types 1 strict consumer compilation");
} catch (error) { fail("living table types", error.message); }

try {
  checkReactTypes();
  console.log("ok   react types 1 strict consumer compilation");
} catch (error) { fail("react types", error.message); }
try {
  console.log(`ok   react server render ${await checkReactSsr()} components without a DOM`);
} catch (error) { fail("react server render", error.message); }

if (runs("behaviors")) {
  const problems = checkShowcaseRegistry();
  for (const problem of problems) fail("showcase registry", problem);
  if (!problems.length) console.log(`ok   showcase registry ${ALL.length} pages have their files, scripts, icons and sections`);
}

async function checkCopy(page, name) {
  await page.goto(jsPage);
  const result = await page.evaluate(async () => {
    const errors = [];
    let assertions = 0;
    const assert = (ok, message) => { assertions++; if (!ok) errors.push(message); };
    const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    const root = document.createElement("div");
    root.innerHTML = '<pre id="copy-behavior-line" tabindex="0"><code>npm test</code></pre><button data-sd-copy="#copy-behavior-line">Copy</button>';
    document.body.append(root);
    const written = [];
    const profiles = [
      { name: "absent", clipboard: undefined, message: "Copy unavailable. Select the line instead.", tone: "danger" },
      { name: "rejected", clipboard: { writeText: () => Promise.reject(new DOMException("Denied", "NotAllowedError")) }, message: "Copy unavailable. Select the line instead.", tone: "danger" },
      { name: "success", clipboard: { writeText: async (text) => { written.push(text); } }, message: "Copied", tone: "success" },
    ];
    try {
      for (const profile of profiles) {
        document.querySelector(".sd-toaster")?.replaceChildren();
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: profile.clipboard });
        root.querySelector("button").click();
        await Promise.resolve();
        await Promise.resolve();
        const toasts = [...document.querySelectorAll(".sd-toaster .sd-toast")];
        assert(toasts.length === 1, `${profile.name}: expected one copy toast, got ${toasts.length}`);
        assert(toasts[0]?.textContent === profile.message, `${profile.name}: copy feedback text ${toasts[0]?.textContent}`);
        assert(toasts[0]?.dataset.tone === profile.tone, `${profile.name}: copy feedback tone ${toasts[0]?.dataset.tone}`);
      }
      assert(written.join("|") === "npm test", `success: clipboard payload ${written.join("|")}`);
    } finally {
      if (original) Object.defineProperty(navigator, "clipboard", original);
      else delete navigator.clipboard;
      root.remove();
      document.querySelector(".sd-toaster")?.replaceChildren();
    }
    return { errors, assertions };
  });
  for (const error of result.errors) fail(`${name} copy`, error);
  if (!result.errors.length) console.log(`ok   ${name} copy ${result.assertions} behavioral assertions`);
}

async function checkCountdown(page, name) {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.goto(jsPage);
  await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
  let assertions = 0;
  let failed = false;
  const assert = (ok, message) => { assertions++; if (!ok) { failed = true; fail(`${name} countdown`, message); } };
  await page.evaluate(async (apiUrl) => {
    const { mountCountdown } = await import(apiUrl);
    const root = document.createElement("div");
    root.dataset.sdCountdown = "";
    root.innerHTML = '<span data-sd-countdown-value></span><div class="sd-progress" role="progressbar" aria-label="Elapsed time"></div>';
    document.body.append(root);
    const events = [];
    root.addEventListener("sd:countdown", ({ detail }) => events.push(detail));
    window.countdownProbe = { root, events, timer: mountCountdown(root) };
  }, apiUrl);
  const set = (remainingMs, running) => page.evaluate((value) => window.countdownProbe.timer.set(value), { remainingMs, running });
  const read = () => page.evaluate(() => {
    const { root, events } = window.countdownProbe;
    const bar = root.querySelector('[role="progressbar"]');
    return { state: root.dataset.state, value: root.querySelector("[data-sd-countdown-value]").textContent,
      min: bar.getAttribute("aria-valuemin"), max: bar.getAttribute("aria-valuemax"), now: bar.getAttribute("aria-valuenow"),
      text: bar.getAttribute("aria-valuetext"), fill: bar.style.getPropertyValue("--value"), events: events.map((event) => event.state) };
  });
  await set(3000, false);
  let state = await read();
  assert(state.state === "paused" && state.value === "3", "initial paused seconds");
  assert(state.min === "0" && state.max === "100" && state.now === "0" && state.fill === "0", "initial numeric progress");
  await page.clock.runFor(1000);
  assert(JSON.stringify(await read()) === JSON.stringify(state), "paused timer changed");
  await set(1500, true);
  await page.evaluate(() => {
    const probe = window.countdownProbe;
    probe.attributes = [];
    probe.observer = new MutationObserver((records) => probe.attributes.push(...records.map((record) => record.attributeName)));
    probe.observer.observe(probe.root, { subtree: true, attributes: true,
      attributeFilter: ["data-state", "aria-valuemin", "aria-valuemax", "aria-valuetext"] });
  });
  await page.clock.runFor(600);
  state = await read();
  assert(state.state === "running" && state.value === "1" && state.now === "70" && state.fill === "70", "running deadline/progress");
  assert(state.text === "1 second remaining, running", "accessible remaining time");
  assert(state.events.join(",") === "paused,running", "ticks emitted state changes");
  const attributes = await page.evaluate(() => {
    window.countdownProbe.observer.disconnect();
    return window.countdownProbe.attributes;
  });
  assert(attributes.join(",") === "aria-valuetext", "unchanged state or ARIA produced duplicate mutations");
  await set(900, false);
  state = await read();
  await page.clock.runFor(2000);
  assert(JSON.stringify(await read()) === JSON.stringify(state), "pause lost supplied remaining time");
  await set(900, true);
  await page.clock.runFor(500);
  assert((await read()).now === "87", "resume did not retain elapsed progress");
  await set(4000, true);
  state = await read();
  assert(state.now === "0" && state.value === "4", "authoritative extension did not resync");
  await page.clock.runFor(1000);
  assert((await read()).now === "25" && (await read()).value === "3", "resynced deadline did not run");
  await page.clock.fastForward(5000);
  state = await read();
  assert(state.state === "complete" && state.value === "0" && state.now === "100" && state.fill === "100", "delayed tick did not complete at deadline");
  assert(state.events.filter((event) => event === "complete").length === 1, "completion emitted more than once");
  await set(-100, true);
  assert((await read()).state === "complete" && (await read()).value === "0", "negative time was not clamped");
  await set(2000, true);
  assert((await read()).now === "0" && (await read()).state === "running", "new countdown after completion did not reset duration");
  await page.evaluate(() => window.countdownProbe.timer.dispose());
  state = await read();
  await page.clock.runFor(5000);
  await set(1000, true);
  assert(JSON.stringify(await read()) === JSON.stringify(state), "dispose left updates or events active");
  await page.evaluate(() => { window.countdownProbe.root.remove(); delete window.countdownProbe; });
  if (!failed) console.log(`ok   ${name} countdown ${assertions} behavioral assertions`);
}
function checkFeedTypes() {
  const dir = mkdtempSync(join(tmpdir(), "signal-feed-types-"));
  const fixture = join(dir, "feed.mts");
  const module = fileURLToPath(new URL("../src/js/index.js", import.meta.url)).replace(/\\/g, "/");
  writeFileSync(fixture, `import { mountFeed, type FeedState } from ${JSON.stringify(module)};
const root = document.createElement("div");
root.addEventListener("sd:feed", (event) => {
  const state: FeedState = event.detail;
  console.log(state.activeId, state.aboveCount);
  // @ts-expect-error FeedState does not include arbitrary properties.
  console.log(event.detail.missing);
});
document.addEventListener("sd:feed", (event) => {
  const state: FeedState = event.detail;
  console.log(state.activeId);
});
mountFeed(root);
`);
  try {
    const program = ts.createProgram([fixture], {
      strict: true, noEmit: true, target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext,
      lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
    });
    const diagnostics = ts.getPreEmitDiagnostics(program);
    if (diagnostics.length) fail("feed types", ts.formatDiagnostics(diagnostics, {
      getCanonicalFileName: (file) => file, getCurrentDirectory: () => dir, getNewLine: () => "\n",
    }));
    else console.log("ok   feed types 1 strict consumer compilation");
    return diagnostics.length === 0;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}


async function checkLegacyRepeat(page, name) {
  const before = failures;
  await page.goto(pages["lib-live-feed"]);
  const feed = page.locator("#demo-feed");
  for (let i = 0; i < 4; i++) await page.locator("#feed-insert").click();
  const index = () => feed.evaluate((root) => [...root.querySelectorAll(".sd-row[data-id]")].findIndex((row) => row.getAttribute("aria-current") === "true"));
  await feed.focus();
  const start = await index();
  if (start < 3) fail(name, `feed should start with 3 rows above the current one, got index ${start}`);
  // Each keydown of a held key moves the current row once: k up the list, then j back down.
  for (const [key, step] of [["k", -1], ["j", 1]]) {
    const from = await index();
    for (let n = 1; n <= 3; n++) {
      await page.keyboard.down(key);
      const at = await index();
      if (at !== from + step * n) fail(name, `holding ${key} should reach row index ${from + step * n}, got ${at}`);
    }
    await page.keyboard.up(key);
  }
  await page.goto(jsPage);
  await page.evaluate(async (apiUrl) => {
    const { hotkeys } = await import(apiUrl);
    window.repeatProbe = { calls: 0, repeatedCalls: 0 };
    window.repeatProbe.off = hotkeys({ x: () => window.repeatProbe.calls++ }, { repeat: false });
    window.repeatProbe.offRepeated = hotkeys({ y: () => window.repeatProbe.repeatedCalls++ });
  }, apiUrl);
  await page.keyboard.down("x");
  await page.keyboard.down("x");
  await page.keyboard.up("x");
  await page.keyboard.down("y");
  await page.keyboard.down("y");
  await page.keyboard.up("y");
  const { calls, repeatedCalls } = await page.evaluate(() => {
    const { calls, repeatedCalls, off, offRepeated } = window.repeatProbe;
    off();
    offRepeated();
    delete window.repeatProbe;
    return { calls, repeatedCalls };
  });
  if (calls !== 1) fail(name, `repeat-disabled action should run once, got ${calls}`);
  if (repeatedCalls !== 2) fail(name, `default-repeat action should run twice, got ${repeatedCalls}`);
  if (failures === before) console.log(`ok   ${name} legacy repeat 9 behavioral assertions`);
}


async function checkModifiedSequence(page, name) {
  await page.goto(jsPage);
  await page.evaluate(async (apiUrl) => {
    const { hotkeys } = await import(apiUrl);
    const root = document.createElement("div");
    root.tabIndex = 0;
    document.body.append(root);
    const calls = [];
    const off = hotkeys({
      "g shift+n": () => calls.push("shift"),
      "g mod+n": () => calls.push("mod"),
      "g alt+n": () => calls.push("alt"),
      "g mod+shift+n": () => calls.push("mod-shift"),
    }, { target: root, sequenceTimeout: 10000 });
    window.modifiedProbe = { root, off, calls };
    root.focus();
  }, apiUrl);
  const mod = await page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.platform) ? "Meta" : "Control");
  for (const [keys, expected] of [["Shift+n", "shift"], [mod + "+n", "mod"], ["Alt+n", "alt"], [mod + "+Shift+n", "mod-shift"]]) {
    await page.keyboard.press("g");
    await page.keyboard.press(keys);
    const calls = await page.evaluate(() => window.modifiedProbe.calls.splice(0));
    if (calls.length !== 1 || calls[0] !== expected) fail(name, `sequence g ${keys} should run ${expected}, got ${JSON.stringify(calls)}`);
  }
  await page.evaluate(() => {
    const { root, off } = window.modifiedProbe;
    off();
    root.remove();
    delete window.modifiedProbe;
  });
  console.log(`ok   ${name} modified sequences 4 behavioral assertions`);
}


async function checkFeedAndHotkeys(page, name) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(jsPage);
  const result = await page.evaluate(async (apiUrl) => {
    const { mountFeed, hotkeys } = await import(apiUrl);
    const errors = [];
    let assertions = 0;
    const assert = (ok, message) => { assertions++; if (!ok) errors.push(message); };
    const wait = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));
    // Poll for an expected outcome instead of sleeping a fixed time: a busy CI runner fires timers late.
    const until = async (done, ms = 2000) => {
      for (const end = performance.now() + ms; !done(); ) {
        if (performance.now() > end) return;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    };
    const root = document.createElement("div");
    root.dataset.sdFeed = "";
    root.tabIndex = 0;
    root.style.cssText = "position:fixed;top:0;left:0;width:400px;height:200px;overflow:auto;z-index:9999";
    const markup = (i) => `<article class="sd-row" data-id="row-${i}" data-order="${i}" style="height:80px;min-height:80px">Row ${i}</article>`;
    root.innerHTML = Array.from({ length: 12 }, (_, i) => markup(12 - i)).join("");
    document.body.append(root);
    let detail;
    let blocked = false;
    root.addEventListener("sd:feed", (event) => { detail = event.detail; });
    const feed = mountFeed(root, { activeId: "row-7", idleMs: 40, returnDistance: 20,
      returnTarget: () => "row-7", canReturn: () => !blocked });
    const current = () => root.querySelector('[aria-current="true"]')?.dataset.id;
    feed.select("row-7");
    await wait();
    const anchor = () => root.querySelector('[data-id="row-7"]').getBoundingClientRect().top - root.getBoundingClientRect().top;
    const top = anchor();
    feed.beforeUpdate();
    root.innerHTML = markup(13) + root.innerHTML;
    feed.afterUpdate();
    await until(() => Math.abs(anchor() - top) <= 1 && current() === "row-7");
    assert(Math.abs(anchor() - top) <= 1 && current() === "row-7", "feed insertion lost stable active anchor");
    assert(detail.aboveCount === 4, `feed above count ${detail.aboveCount}, expected 4`);
    const fallbackTop = root.querySelector('[data-id="row-9"]').getBoundingClientRect().top;
    feed.beforeUpdate();
    root.querySelector('[data-id="row-7"]').remove();
    const fallback = root.querySelector('[data-id="row-9"]');
    feed.afterUpdate();
    assert(Math.abs(fallback.getBoundingClientRect().top - fallbackTop) <= 1 && current() === "row-9", "feed removal lost visible fallback anchor or selection");
    feed.newest();
    assert(current() === "row-13", "feed newest did not use numeric order");
    feed.oldest();
    assert(current() === "row-1", "feed oldest did not use numeric order");
    feed.move(-1);
    assert(current() === "row-2", "feed movement did not follow DOM order");
    feed.select("missing");
    assert(current() === "row-2", "missing feed ID changed selection");
    feed.select("row-5");
    await wait();
    const jumped = root.scrollTop;
    await wait(100);
    assert(root.scrollTop === jumped && !detail.returnPending, "explicit jump armed idle return");
    root.querySelector('[data-id="row-6"]').insertAdjacentHTML("beforebegin", markup(7));
    feed.refresh();
    root.dispatchEvent(new WheelEvent("wheel"));
    root.scrollTop = 0;
    root.dispatchEvent(new Event("scroll"));
    assert(detail.returnPending, "user scroll did not announce idle return");
    blocked = true;
    await wait(100);
    assert(root.scrollTop === 0 && !detail.returnPending, "detail did not suppress pending return");
    blocked = false;
    root.dispatchEvent(new Event("scroll"));
    await until(() => root.scrollTop > 0);
    assert(root.scrollTop > 0, "idle return did not center consumer target");
    root.dispatchEvent(new WheelEvent("wheel"));
    root.scrollTop = 0;
    root.dispatchEvent(new Event("scroll"));
    feed.suspend();
    await wait(100);
    assert(root.scrollTop === 0 && !detail.returnPending, "suspend left idle return active");
    feed.suspend(false);
    root.dispatchEvent(new Event("scroll"));
    feed.dispose();
    const state = JSON.stringify(detail);
    await wait(100);
    feed.newest();
    assert(root.scrollTop === 0 && state === JSON.stringify(detail) && root.style.overflowAnchor === "", "feed dispose left work or changed original style");
    root.replaceChildren();
    root.removeAttribute("data-sd-feed");
    const empty = mountFeed(root);
    assert(root.hasAttribute("data-sd-feed"), "explicit mount did not mark its root");
    empty.move(1); empty.oldest(); empty.newest(); empty.beforeUpdate(); empty.afterUpdate();
    assert(detail.activeId === null && detail.aboveCount === 0, "empty feed state is invalid");
    empty.dispose();
    assert(!root.hasAttribute("data-sd-feed"), "dispose did not restore unmarked root");

    root.innerHTML = markup(3) + '<div style="height:800px">Long detail</div>' + markup(2) + markup(1);
    const expanded = mountFeed(root, { activeId: "row-3" });
    root.scrollTop = 300;
    await wait();
    expanded.beforeUpdate();
    root.innerHTML = markup(4) + root.innerHTML;
    expanded.afterUpdate();
    await until(() => root.scrollTop === 380);
    assert(root.scrollTop === 380, "update moved reading position inside tall detail");
    expanded.dispose();
    root.innerHTML = Array.from({ length: 12 }, (_, i) => markup(12 - i)).join("");
    const live = mountFeed(root, { idleMs: 80, returnDistance: 20, returnTarget: () => "row-7" });
    root.scrollTop = 160;
    root.dispatchEvent(new WheelEvent("wheel"));
    root.dispatchEvent(new Event("scroll"));
    assert(detail.returnPending, "live-update fixture did not arm return");
    const pendingStates = [];
    const onPending = ({ detail }) => pendingStates.push(detail.returnPending);
    root.addEventListener("sd:feed", onPending);
    root.dispatchEvent(new Event("scroll"));
    assert(pendingStates.length === 0, "scroll flapped unchanged pending state");
    live.beforeUpdate();
    root.innerHTML = markup(13) + root.innerHTML;
    live.afterUpdate();
    assert(pendingStates.every(Boolean), "update flapped pending state");
    root.removeEventListener("sd:feed", onPending);
    await until(() => root.scrollTop === 390 && !detail.returnPending);
    assert(root.scrollTop === 390 && !detail.returnPending, "live update canceled an armed idle return");
    root.insertAdjacentHTML("beforeend", '<button aria-expanded="true">Details</button>');
    root.dispatchEvent(new WheelEvent("wheel"));
    root.scrollTop = 0;
    root.dispatchEvent(new Event("scroll"));
    await wait(140);
    assert(root.scrollTop === 0 && !detail.returnPending, "expanded detail did not block default idle return");
    root.querySelector("button").remove();
    live.select("row-5");
    // select() ignores the scroll it causes until the next animation frame. A fixed sleep can end before a busy
    // page runs that frame, and the scrollbar-style scroll below would then be ignored as the feed's own.
    await wait();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    root.scrollTop = 0;
    root.dispatchEvent(new Event("scroll"));
    assert(detail.returnPending, "scrollbar-style scroll after a jump did not rearm return");
    await until(() => root.scrollTop === 390);
    assert(root.scrollTop === 390, "scrollbar-style scroll did not return");
    live.dispose();
    root.replaceChildren();

    let sequence = 0;
    let single = 0;
    let native = 0;
    let enabled = true;
    const off = hotkeys({ "g t": () => sequence++, t: () => single++, enter: () => native++, space: () => native++, "mod+x": () => single++ },
      { target: root, sequenceTimeout: 40, enabled: () => enabled });
    const key = (value, target = root, extra = {}) => {
      const event = new KeyboardEvent("keydown", { key: value, bubbles: true, cancelable: true, ...extra });
      target.dispatchEvent(event);
      return event;
    };
    root.focus();
    key("g"); key("t");
    assert(sequence === 1 && single === 0, "sequence also invoked final single key");
    key("g"); await wait(70); key("t");
    assert(sequence === 1 && single === 1, "sequence timeout did not fall back to single");
    key("g"); enabled = false; key("t"); enabled = true; key("t");
    assert(sequence === 1 && single === 2, "disabled context retained pending prefix");
    key("g"); key("t", root, { repeat: true });
    const handled = new KeyboardEvent("keydown", { key: "t", bubbles: true, cancelable: true });
    handled.preventDefault(); root.dispatchEvent(handled);
    assert(sequence === 1 && single === 2, "repeat or handled event triggered hotkey");
    const input = document.createElement("input");
    root.append(input); input.focus(); key("g", input); key("t", input);
    assert(sequence === 1 && single === 2, "typing invoked shortcuts");
    key("x", input, { ctrlKey: !/Mac|iPhone|iPad/.test(navigator.platform), metaKey: /Mac|iPhone|iPad/.test(navigator.platform) });
    assert(single === 3, "typing blocked the existing mod shortcut behavior");
    const button = document.createElement("button"); root.append(button); button.focus();
    assert(!key("Enter", button).defaultPrevented && !key(" ", button).defaultPrevented && native === 0, "native Enter or Space was intercepted");
    root.focus(); key("g"); input.focus(); root.focus(); key("t");
    assert(sequence === 1 && single === 4, "focus change retained pending sequence");
    const dialog = document.createElement("dialog"); dialog.innerHTML = "<button>Close</button>"; document.body.append(dialog);
    let global = 0;
    const offGlobal = hotkeys({ x: () => global++ });
    const offDialog = hotkeys({ x: () => single++ }, { target: dialog });
    dialog.showModal(); key("x", dialog.querySelector("button"));
    assert(global === 0 && single === 5, "modal shortcut escaped its context");
    dialog.close(); dialog.remove(); offDialog(); offGlobal();
    const lower = document.createElement("dialog");
    const upper = document.createElement("dialog");
    upper.innerHTML = "<button>Top modal</button>";
    document.body.append(upper, lower);
    let stacked = 0;
    const offUpper = hotkeys({ x: () => stacked++ }, { target: upper });
    lower.showModal(); upper.showModal();
    key("x", upper.querySelector("button"));
    assert(stacked === 1, "stacked modal used DOM order instead of event context");
    upper.close(); lower.close(); offUpper(); upper.remove(); lower.remove();
    key("g"); off(); key("t");
    assert(sequence === 1 && single === 5, "hotkey dispose left sequence or listeners");
    root.remove();
    return { errors, assertions };
  }, apiUrl);
  for (const error of result.errors) fail(`${name} feed/hotkeys`, error);
  if (!result.errors.length) console.log(`ok   ${name} feed/hotkeys ${result.assertions} behavioral assertions`);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const motion = await page.evaluate(async (apiUrl) => {
    const { mountFeed } = await import(apiUrl);
    const root = document.createElement("div");
    root.style.cssText = "position:fixed;top:0;left:0;width:400px;height:200px;overflow:auto";
    root.innerHTML = Array.from({ length: 12 }, (_, i) => `<article class="sd-row" data-id="motion-${i}" data-order="${i}" style="height:80px;min-height:80px">Row ${i}</article>`).join("");
    document.body.append(root);
    let state;
    root.addEventListener("sd:feed", ({ detail }) => { state = detail; });
    const feed = mountFeed(root, { returnTarget: () => "motion-5", idleMs: 40, returnDistance: 20 });
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    // Poll for an expected outcome instead of sleeping a fixed time: a busy CI runner fires timers late.
    const until = async (done, ms = 2000) => {
      for (const end = performance.now() + ms; !done(); ) {
        if (performance.now() > end) return;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    };
    feed.select("motion-11", { behavior: "smooth" });
    const jumped = () => root.scrollTop === 760 && !state.returnPending;
    await until(jumped);
    const jump = jumped();
    // The feed ignores scroll events until the frame after its own last step.
    for (let i = 0; i < 2; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    root.scrollTop = 0;
    const back = () => Math.abs(root.scrollTop - 310) <= 1 && !state.returnPending;
    await until(back, 3000);
    const returned = back();
    feed.select("motion-11", { behavior: "smooth" });
    await wait(50);
    feed.dispose();
    const at = root.scrollTop;
    await wait(250);
    const disposed = at === root.scrollTop;
    root.remove();
    return { jump, returned, disposed };
  }, apiUrl);
  for (const [key, passed] of Object.entries(motion)) if (!passed) fail(`${name} feed motion`, key);
  if (Object.values(motion).every(Boolean)) console.log(`ok   ${name} feed motion 3 behavioral assertions`);
}

if (!checkFeedTypes()) process.exit(1);

/** Every load of a page job starts in its theme with the sidebar at its default width. */
const startIn = (page, theme) => page.addInitScript((t) => {
  try { localStorage.setItem("sd-theme", t); localStorage.removeItem("sd-shell-sidebar"); } catch {}
}, theme);

/**
 * Wait for the finite animations and transitions in a subtree to finish, so the
 * next click cannot land mid-move. A busy run renders few frames, which can
 * slip Playwright's own stability check (two samples with no rendered frame
 * between them read the same stale box), and a click then lands between the
 * element's old and new position: the browser fires it on an ancestor, the
 * handler matches nothing, and the next step times out on a state that never
 * came. Loops (shimmer sweeps, typing squares) run forever and don't count.
 */
const settleMotion = (page, selector, timeout = 2000) =>
  page.waitForFunction((s) => {
    const el = document.querySelector(s);
    return !!el && el.getAnimations({ subtree: true }).every((a) => a.effect?.getComputedTiming().endTime === Infinity);
  }, selector, { timeout }).catch(() => {});

/** A Playwright timeout with its call log on one line: the log names the locator, which is the whole diagnosis. */
const firstLines = (error, n = 3) =>
  error.message.replace(/\x1b\[[0-9;]*m/g, "").split("\n").map((l) => l.trim()).filter((l) => l && l !== "Call log:").slice(0, n).join(" | ");

/**
 * The docs site skips rendering off-screen demo blocks and doc sections
 * (content-visibility: auto, showcase/app.css) until they near the viewport,
 * but the sweep asserts hard rules and behaviors across a whole page without
 * scrolling it: an ornament in a demo below the fold never draws, and a
 * bounding box taken before a scroll lands stale once the demo renders. Make
 * every block and section render as soon as the DOM exists, on every page.
 */
const renderWhole = (page) => page.addInitScript(() => {
  addEventListener("DOMContentLoaded", () => {
    const style = document.createElement("style");
    style.textContent = ".demo-block, .doc-section { content-visibility: visible !important; }";
    document.head.append(style);
  });
});

/** One page at one width in one theme: hard rules, then that page's behaviors. */
async function checkPage(page, where, name, pageName, url, width, theme) {
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  const shifting = name === "chromium" && width === widths[0] && theme === themes[0];
  let releaseFonts = null;
  if (shifting) {
    releaseFonts = await holdFonts(page);
    await page.addInitScript(watchShifts);
  }
  await gotoSettled(page, url);
  if (pageName === "standalone") await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
  await page.evaluate(() => document.fonts.ready);
  if (shifting) {
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const shifts = await page.evaluate(() => window.__sdShifts());
    await releaseFonts();
    for (const b of shiftFindings(shifts)) fail(where, b);
  }

  for (const e of errors) fail(where, `console: ${e}`);
  const actual = await page.evaluate(() => document.documentElement.dataset.theme);
  if (actual !== theme) fail(where, `theme is ${actual}`);
  const faces = await page.evaluate(fontFaces);
  if (faces.length < 2 || faces.some((f) => !f.endsWith("loaded"))) fail(where, `fonts: ${faces.join(" ") || "none"}`);

  for (const b of (await page.evaluate(sweep)).slice(0, 15)) fail(where, b);
  // The rules that read every element's style run at the first theme, at the
  // widest and the narrowest width, where phone-only chrome shows.
  // One primary button per view holds on the example screens; a library page shows variants side by side.
  if ((width === widths[0] || width === widths.at(-1)) && theme === themes[0]) {
    for (const rule of [typeRule, colorRule, navColorRule, labelRule, ...(examplePages.has(pageName) ? [primaryRule] : [])]) for (const b of (await page.evaluate(rule)).slice(0, 15)) fail(where, b);
  }

  if (width === widths[0] && theme === themes[0]) for (const rule of [hoverRule, transitionRule, zoomRule]) for (const b of (await page.evaluate(rule)).slice(0, 15)) fail(where, b);
  if (width === widths[0]) for (const b of (await page.evaluate(schemeRule)).slice(0, 15)) fail(where, b);
  if (width === widths[0] || width === widths.at(-1)) if (theme === themes[0]) for (const b of (await page.evaluate(targetRule, TARGET_MIN)).slice(0, 15)) fail(where, b);
  if (name === "chromium" && width === widths.at(-1) && theme === themes[0] && url.startsWith(base)) {
    const touch = await page.context().browser().newContext({ viewport: { width, height: 900 }, hasTouch: true, isMobile: true });
    try {
      const phone = await touch.newPage();
      await startIn(phone, theme);
      await renderWhole(phone);
      await gotoSettled(phone, url);
      await phone.evaluate(() => document.fonts.ready);
      for (const b of (await phone.evaluate(targetRule, TARGET_MIN_COARSE)).slice(0, 15)) fail(where, `touch ${b}`);
    } finally {
      await touch.close();
    }
  }

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 0) {
    const culprits = await page.evaluate(() =>
      [...document.querySelectorAll("body *")]
        .filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
        .slice(0, 5)
        .map((el) => el.outerHTML.slice(0, 90)),
    );
    fail(where, `overflow: ${overflow}px wider than the window: ${culprits.join(" | ")}`);
  }

  if (shots && theme !== "graphite") {
    await page.screenshot({ path: `${shots}/${name}-${pageName}-${width}-${theme}.png`, fullPage: pageName !== "shell" });
  }

  if (pageName === "standalone" && theme === "ink" && width === 1280) {
    const probe = await page.evaluate(() => ({
      btn: getComputedStyle(document.querySelector(".sd-btn-primary")).backgroundColor,
      primary: (() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--sd-primary)";
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return c;
      })(),
      h2: getComputedStyle(document.querySelector("h2")).fontSize,
    }));
    if (probe.btn !== probe.primary) fail(where, `primary button background ${probe.btn}, token ${probe.primary}`);
    if (probe.h2 !== "28px") fail(where, `h2 font-size ${probe.h2}`);
    const dist = readFileSync(new URL("../dist/signal.css", import.meta.url), "utf8");
    for (const k of ["sd-rise-in", "sd-fade-in", "sd-slide-in", "sd-peek-in"]) if (!dist.includes(`@keyframes ${k}`)) fail(where, `keyframes ${k} missing from dist`);
  }

  if (pageName === "shell") {
    const state = () => page.evaluate(() => ({ ...document.getElementById("shell").dataset, mainInert: document.getElementById("main").inert }));
    if (width === 1280 && theme === "ink") {
      const badge = (id) => page.evaluate((id) => { const b = document.querySelector(`[data-id="${id}"] .sd-badge`); return b && `${b.textContent}|${b.dataset.tone ?? ""}`; }, id);
      const tone = await page.evaluate(() => document.querySelector("[data-orphans-tile]").dataset.tone ?? "");
      if (tone) fail(where, `Orphaned is colored at 0 (${tone})`);
      await page.click('[data-sd-toggle="detail-checkout-api"]');
      await settleMotion(page, "#detail-checkout-api");
      await page.waitForFunction(() => document.getElementById("detail-checkout-api").getBoundingClientRect().height >= 100, null, { timeout: 2000 }).catch(() => {});
      const open = await page.evaluate(() => ({ h: document.getElementById("detail-checkout-api").getBoundingClientRect().height, expanded: document.querySelector('[data-sd-toggle="detail-checkout-api"]').getAttribute("aria-expanded") }));
      if (open.h < 100 || open.expanded !== "true") fail(where, `container row did not open ${JSON.stringify(open)}`);
      await page.click('[data-id="checkout-api"] [data-act="restart"]');
      if ((await badge("checkout-api")) !== "Restarting|pending") fail(where, `Restart did not show Restarting: ${await badge("checkout-api")}`);
      await page.waitForFunction(() => document.querySelector('[data-id="checkout-api"] .sd-badge').textContent === "Running", null, { timeout: 5000 }).catch(() => {});
      if ((await badge("checkout-api")) !== "Running|success") fail(where, `Restart did not end Running: ${await badge("checkout-api")}`);
      await page.click('th[data-sort="memory"]');
      const sorted = await page.evaluate(() => document.querySelector('th[data-sort="memory"]').getAttribute("aria-sort"));
      if (sorted !== "ascending") fail(where, `sorting by Memory gave aria-sort ${sorted}`);
      await page.click('[data-sd-toggle="detail-storefront"]');
      await settleMotion(page, "#detail-storefront");
      await page.waitForFunction(() => document.getElementById("detail-storefront").getBoundingClientRect().height >= 100, null, { timeout: 2000 }).catch(() => {});
      await page.click('[data-id="storefront"] [data-act="remove"]');
      if (!(await page.evaluate(() => document.getElementById("confirm-remove").open))) fail(where, "Remove did not ask first");
      await page.click("#confirm-remove [data-sd-close]:not([data-sd-close=remove])");
      if (!(await page.evaluate(() => !!document.querySelector('[data-id="storefront"]')))) fail(where, "Cancel removed the container");
      await page.click('[data-id="storefront"] [data-act="remove"]');
      await page.click('#confirm-remove [data-sd-close="remove"]');
      await page.waitForFunction(() => !document.querySelector('[data-id="storefront"]'), null, { timeout: 2000 }).catch(() => {});
      const gone = await page.evaluate(() => ({ row: !!document.querySelector('[data-id="storefront"]'), removed: document.querySelector("[data-removed-count]").textContent }));
      if (gone.row || gone.removed !== "4") fail(where, `confirmed Remove did not remove ${JSON.stringify(gone)}`);
    }
    if (width === 375 && theme === "ink") {
      await page.click('#shell [data-sd-shell="drawer"]');
      const s = await state();
      if (!("drawer" in s) || !s.mainInert) fail(where, `drawer did not open with the page inert ${JSON.stringify(s)}`);
      await page.click(".sd-shell-scrim", { position: { x: 360, y: 400 } });
      if ("drawer" in (await state())) fail(where, "scrim click did not close the drawer");
    }
  }

  // A skip link comes first in tab order and shows when focused.
  if (width === 1280 && theme === "ink" && pageName !== "standalone") {
    const skip = await page.evaluate(() => {
      const focusable = [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled && el.tabIndex >= 0);
      const link = document.querySelector(".sd-skip");
      if (!link) return "missing";
      if (focusable[0] !== link) return `first focusable is ${focusable[0]?.className || focusable[0]?.tagName}`;
      link.focus();
      const shown = link.getBoundingClientRect().top >= 0;
      link.blur();
      return shown ? "" : "not visible when focused";
    });
    if (skip) fail(where, `skip link: ${skip}`);
  }

  // Shift+T steps the theme on every page.
  if (width === 1280 && theme === "ink" && pageName !== "standalone") {
    await page.locator("body").press("Shift+T");
    const now = await page.evaluate(() => document.documentElement.dataset.theme);
    if (now !== "graphite") fail(where, `Shift+T gave theme ${now}`);
    await page.locator("body").press("Shift+T");
    await page.locator("body").press("Shift+T");
    await page.locator("body").press("Shift+T");
    if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== "ink") fail(where, "Shift+T did not come back to ink");
  }

  if (pageName === "chat" && width === 1280 && theme === "ink") {
    const aside = () => page.evaluate(() => ({ state: document.getElementById("shell").dataset.aside ?? "closed", expanded: document.querySelector('[data-sd-shell="aside"]').getAttribute("aria-expanded") }));
    const initial = await aside();
    if (initial.state !== "closed" || initial.expanded !== "false") fail(where, `the members aside should start closed at 1280px ${JSON.stringify(initial)}`);
    await page.locator("body").press("]");
    const opened = await aside();
    if (opened.state !== "open" || opened.expanded !== "true") fail(where, `] did not open the members aside ${JSON.stringify(opened)}`);
    await page.locator("body").press("]");
    const closed = await aside();
    if (closed.state !== "closed" || closed.expanded !== "false") fail(where, `] did not close the members aside ${JSON.stringify(closed)}`);
    // The aside's open/close shifts the dock; let it finish before the first click.
    await settleMotion(page, "#shell");
    const box = page.locator("[data-composer] textarea");
    await page.locator("[data-composer-emoji]").click();
    await page.locator("#emoji .sd-emoji-grid > button", { hasText: "🎉" }).click();
    if (!(await box.inputValue()).includes("🎉")) fail(where, `composer emoji button did not put the emoji in the message: ${await box.inputValue()}`);
    await box.fill("");
    await box.click();
    await box.type("Hi @ro");
    const shown = await page.evaluate(() => !document.getElementById("mentions").hidden && [...document.querySelectorAll('#mentions [role="option"]:not([hidden])')].map((o) => o.dataset.value).join(","));
    if (shown !== "Rosa") fail(where, `mention suggestions showed ${shown}`);
    await page.keyboard.press("Enter");
    if (!(await box.inputValue()).startsWith("Hi @Rosa ")) fail(where, `mention not inserted: ${await box.inputValue()}`);
    await page.keyboard.press("Enter");
    const sent = await page.evaluate(() => [...document.querySelectorAll("[data-feed] .sd-message-text")].at(-1).textContent.trim());
    if (sent !== "Hi @Rosa") fail(where, `send appended "${sent}"`);
    const r = page.locator("[data-sd-reaction]").first();
    const before = await r.locator("b").textContent();
    await r.click();
    const after = await r.locator("b").textContent();
    if (Number(after) !== Number(before) - 1 || (await r.getAttribute("aria-pressed")) !== "false") fail(where, `reaction toggle ${before}->${after}`);
    const poll = page.locator("[data-sd-poll]").first();
    await poll.locator(".sd-poll-option").nth(1).click();
    const votes = await poll.evaluate((p) => [...p.querySelectorAll(".sd-poll-option")].map((o) => o.getAttribute("aria-pressed")).join(","));
    if (votes !== "false,true,false") fail(where, `poll votes ${votes}`);
    await page.locator(".sd-message").first().click({ button: "right" });
    if (!(await page.evaluate(() => document.getElementById("msg-menu").matches(":popover-open")))) fail(where, "context menu did not open");
    await page.keyboard.press("Escape");
    await page.locator(".sd-message").first().hover();
    await settleMotion(page, "[data-feed]");
    await page.locator('.sd-message >> nth=0 >> .sd-message-actions [aria-label="Add reaction"]').click();
    await page.locator("#emoji .sd-emoji-grid > button", { hasText: "🎉" }).click();
    const party = await page.evaluate(() => [...document.querySelectorAll(".sd-message")][0].querySelector(".sd-reactions").textContent.includes("🎉"));
    if (!party) fail(where, "emoji picker did not add a reaction");
    await page.locator(".sd-message").nth(2).hover();
    await settleMotion(page, "[data-feed]");
    await page.locator('.sd-message >> nth=2 >> .sd-message-actions [aria-label="React 🔥"]').click();
    const fire = await page.evaluate(() => [...document.querySelectorAll(".sd-message")][2].querySelector(".sd-reactions")?.textContent.includes("🔥"));
    if (!fire) fail(where, "quick reaction did not add a reaction");
    await page.locator(".sd-message").nth(2).hover();
    await settleMotion(page, "[data-feed]");
    await page.locator('.sd-message >> nth=2 >> .sd-message-actions [aria-label="Reply"]').click();
    const reply = await page.evaluate(() => ({ bar: document.querySelector(".sd-composer-reply b")?.textContent, current: document.querySelectorAll('.sd-message[aria-current="true"]').length }));
    if (reply.bar !== "Rosa" || reply.current !== 1) fail(where, `reply bar ${JSON.stringify(reply)}`);
    await page.locator("[data-cancel-reply]").click();
    await page.evaluate(() => { const f = document.querySelector("[data-feed]"); f.scrollTop = 0; f.dispatchEvent(new Event("scroll")); });
    if (await page.locator("[data-jump]").isHidden()) fail(where, "jump to present did not show when scrolled up");
    await page.locator("[data-jump] button").click();
    await page.waitForFunction(() => document.querySelector("[data-jump]").hidden, null, { timeout: 2000 }).catch(() => fail(where, "jump to present did not return to the newest message"));
  }

  const library = LIBRARY.find((p) => keyOf(p) === pageName);
  if (library && width === 1280 && theme === "ink") {
    // Every block exists and has its code snapshot; the toolbar's Preview/Code
    // pair is the one control that flips them, so no per-block toggles remain.
    const flips = await page.evaluate(() => {
      const blocks = [...document.querySelectorAll(".demo-block")];
      return {
        blocks: blocks.length,
        toolbar: !!document.querySelector(".doc-preview-bar [data-code-all='code']"),
        toggles: blocks.filter((b) => b.querySelector(":scope > .demo-head [data-view='code']")).length,
      };
    });
    if (!flips.blocks || !flips.toolbar) fail(where, `demo blocks ${flips.blocks}, toolbar ${flips.toolbar}`);
    if (flips.toggles) fail(where, `per-block toggles remain on ${flips.toggles} of ${flips.blocks} blocks`);

    await checkShowcasePages(page, where, fail, library);
    for (const check of componentChecks.filter((c) => c.page === library.id && !c.parts)) await check.run(page, where, fail);
  }

  if (pageName === "lib-charts" && width === 1280 && theme === "ink") {
    const core = () => page.evaluate(() => {
      const c = document.querySelector("#core canvas").sdChart.chart;
      return {
        newest: c.$sd.newestX,
        yMax: c.scales.y.max,
        hidden: c.data.datasets.filter((_, i) => !c.isDatasetVisible(i)).map((d) => d.label),
        down: c.data.datasets.find((d) => d.label === "Core ↓")._color,
      };
    });
    // Drawn: the canvas has plenty of non-empty pixels.
    const inked = await page.evaluate(() => {
      const cv = document.querySelector("#core canvas");
      const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      return n;
    });
    if (inked < 5000) fail(where, `core chart looks blank (${inked} pixels)`);
    // Mono keeps series grey.
    const mono = (await core()).down;
    if (Math.max(mono.r, mono.g, mono.b) - Math.min(mono.r, mono.g, mono.b) > 12) fail(where, `mono series is colored ${JSON.stringify(mono)}`);
    // Hover: the tooltip lists bandwidth and latency with units.
    await page.locator("#core canvas:not(.sd-chart-fx)").scrollIntoViewIfNeeded();
    const box = await page.locator("#core canvas:not(.sd-chart-fx)").boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.waitForFunction(() => document.querySelector("#core canvas").sdChart.chart.tooltip.opacity > 0, null, { timeout: 2000 }).catch(() => {});
    const tip = await page.evaluate(() => {
      const t = document.querySelector("#core canvas").sdChart.chart.tooltip;
      return t.opacity ? t.body.flatMap((b) => b.lines).join(" | ") : "";
    });
    if (!/bps/.test(tip) || !/ ms/.test(tip)) fail(where, `tooltip "${tip}"`);
    await page.mouse.move(5, 5);
    // Legend: clicking a key hides that series.
    const hit = await page.evaluate(() => {
      const c = document.querySelector("#core canvas").sdChart.chart;
      const i = c.legend.legendItems.findIndex((l) => l.text === "Core ↑");
      const h = c.legend.legendHitBoxes[i];
      return h && { x: h.left + h.width / 2, y: h.top + h.height / 2 };
    });
    if (!hit) fail(where, "legend has no Core ↑ key");
    else {
      // Chart.js handles pointer events on the next animation frame.
      const coreUpHidden = (want) => page.waitForFunction((w) => {
        const c = document.querySelector("#core canvas").sdChart.chart;
        const i = c.data.datasets.findIndex((d) => d.label === "Core ↑");
        return !c.isDatasetVisible(i) === w;
      }, want, { timeout: 2000 }).catch(() => {});
      await page.mouse.click(box.x + hit.x, box.y + hit.y);
      await coreUpHidden(true);
      if (!(await core()).hidden.includes("Core ↑")) fail(where, "legend click did not hide Core ↑");
      await page.mouse.click(box.x + hit.x, box.y + hit.y);
      await coreUpHidden(false);
    }
    // Scale modes change the axis and are remembered.
    await page.click('#core [data-sd-chart-scale] [data-value="p90"]');
    const p90Max = (await core()).yMax;
    await page.click('#core [data-sd-chart-scale] [data-value="linear"]');
    const linearMax = (await core()).yMax;
    if (!(linearMax > p90Max)) fail(where, `linear max ${linearMax} not above p90 max ${p90Max}`);
    await page.click('#core [data-sd-chart-scale] [data-value="log"]');
    const logType = await page.evaluate(() => document.querySelector("#core canvas").sdChart.chart.scales.y.type);
    if (logType !== "sdSymlog") fail(where, `log mode scale type ${logType}`);
    await page.click('#core [data-sd-chart-scale] [data-value="clamp"]');
    // Live: the feed appends a point every 2 seconds.
    const before = (await core()).newest;
    await page.waitForFunction((b) => document.querySelector("#core canvas").sdChart.chart.$sd.newestX > b, before, { timeout: 6000 }).catch(() => {});
    if (!((await core()).newest > before)) fail(where, "live feed did not move the newest point");
    // Gallery: every generic chart draws, and the square charts render.
    // Charts build as they come near the screen, so visit each one.
    const blank = await page.evaluate(async () => {
      const drawn = (cv) => {
        const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
        return n >= 2000;
      };
      const blank = [];
      for (const cv of document.querySelectorAll('[id^="g-"] canvas:not(.sd-chart-fx)')) {
        cv.scrollIntoView({ block: "center" });
        const end = performance.now() + 3000;
        while (!drawn(cv) && performance.now() < end) await new Promise((resolve) => setTimeout(resolve, 20));
        if (!drawn(cv)) blank.push(cv.closest("figure").id);
      }
      return blank;
    });
    if (blank.length) fail(where, `blank gallery charts: ${blank.join(", ")}`);
    const squares = await page.evaluate(() => ({
      heat: document.querySelectorAll("[data-heat] > i").length,
      waffle: document.querySelectorAll("[data-waffle] > i").length,
      waffleW: document.querySelector("[data-waffle]").getBoundingClientRect().width,
      uptime: document.querySelectorAll("[data-uptime] .sd-uptime > i").length,
    }));
    if (squares.heat !== 168 || squares.waffle !== 100 || squares.waffleW < 150 || squares.uptime !== 360) fail(where, `square charts ${JSON.stringify(squares)}`);
    // Theme: spectrum colors the series.
    // The topbar's Theme popover owns the chart colors; it is closed here, so click the button directly.
    await page.evaluate(() => document.querySelector('#set-chart-colors [data-value="spectrum"]').click());
    await page.waitForFunction(() => {
      const c = document.querySelector("#core canvas").sdChart.chart.data.datasets.find((d) => d.label === "Core ↓")._color;
      return c.g > c.r + 60;
    }, null, { timeout: 2000 }).catch(() => {});
    const spec = (await core()).down;
    if (!(spec.g > spec.r + 60)) fail(where, `spectrum download is not green ${JSON.stringify(spec)}`);
    await page.evaluate(() => document.querySelector('#set-chart-colors [data-value="mono"]').click());
  }

  if (pageName === "charts" && width === 1280 && theme === "ink") {
    const view = () => page.evaluate(() => {
      const drawn = (id) => {
        const cv = document.querySelector(`#${id} canvas:not(.sd-chart-fx)`);
        const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
        let n = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
        return n;
      };
      const memory = document.querySelector("#memory canvas").sdChart.chart;
      return {
        pressed: [...document.querySelectorAll("#range [aria-pressed=true]")].map((b) => b.dataset.range).join(),
        cpu: drawn("cpu"),
        memory: drawn("memory"),
        series: memory.data.datasets.map((d) => d.label).join(),
        peak: document.getElementById("peak-memory").textContent,
        tone: document.getElementById("peak-memory-box").dataset.tone ?? "",
        label: document.querySelector("#cpu canvas").getAttribute("aria-label"),
        summary: document.querySelector("#memory [data-summary]").textContent,
        rows: document.querySelectorAll("#table tbody tr").length,
        over: document.querySelectorAll("#table td.text-danger").length,
        edges: [...document.querySelectorAll("[data-tone]:not(.sd-fps)")].map((el) => el.dataset.tone).filter((t) => t && t !== "danger").join(),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    const day = await view();
    if (day.pressed !== "24h" || day.cpu < 3000 || day.memory < 3000) fail(where, `stats charts did not draw for 24h ${JSON.stringify(day)}`);
    if (!day.series.includes("Over the limit") || day.tone !== "danger" || !/Over the limit for/.test(day.summary) || day.over < 1) fail(where, `24h memory over the limit is not marked in the chart, tile, summary and table ${JSON.stringify(day)}`);
    if (day.edges) fail(where, `stats colors something that is not over a limit: ${day.edges}`);
    if (day.rows !== 8 || !/24 hours/.test(day.label) || !/Peak/.test(day.label)) fail(where, `stats table or chart label ${JSON.stringify(day)}`);
    // Range: keyboard reachable, and every number follows it.
    await page.locator('#range [data-range="1h"]').focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("#range [aria-pressed=true]")?.dataset.range === "1h", null, { timeout: 2000 }).catch(() => {});
    const hour = await view();
    if (hour.pressed !== "1h" || hour.series !== "Total memory" || hour.tone || hour.summary.includes("Over the limit") || hour.over !== 0 || !/last hour/.test(hour.label)) fail(where, `1h does not stay under the limit ${JSON.stringify(hour)}`);
    if (hour.peak === day.peak) fail(where, "the peak memory tile did not change with the range");
    const again = await (async () => {
      await page.locator('#range [data-range="24h"]').click();
      return view();
    })();
    if (again.peak !== day.peak || again.summary.replace(/ at .*?(Average)/, "$1") !== day.summary.replace(/ at .*?(Average)/, "$1")) fail(where, "24h shows different numbers the second time");
    // Table: a header sorts from the keyboard.
    await page.locator('#table th[data-sort="name"] > button').focus();
    await page.keyboard.press("Enter");
    const names = await page.evaluate(() => [...document.querySelectorAll("#table tbody tr td:first-child")].map((td) => td.firstChild.textContent));
    if (names.join() !== [...names].sort().join()) fail(where, `table did not sort by name from the keyboard: ${names.join()}`);
    const sorted = await page.evaluate(() => document.querySelector('#table th[data-sort="name"]').getAttribute("aria-sort"));
    if (sorted !== "ascending") fail(where, `aria-sort is ${sorted}`);
  }

  // The two Watcher screens lead to each other from the rail; its other sections are dimmed and cannot be pressed.
  if ((pageName === "shell" || pageName === "charts") && width === 1280 && theme === "ink") {
    const rail = () => page.evaluate(() => [...document.querySelectorAll("#shell-rail .sd-rail-list > .sd-rail-item")].map((item) => `${item.textContent.trim()}:${item.disabled ? "disabled" : item.getAttribute("aria-current") === "page" ? "current" : item.getAttribute("href")}`).join());
    const dead = "Activity:disabled,Resources:disabled,Manage:disabled,Logs:disabled";
    const other = pageName === "shell" ? "charts" : "shell";
    const here = await rail();
    const expected = pageName === "shell" ? `Containers:current,Stats:./charts.html,${dead}` : `Containers:./shell.html,Stats:current,${dead}`;
    if (here !== expected) fail(where, `rail is ${here}`);
    await page.locator("#shell-rail .sd-rail-item", { hasText: pageName === "shell" ? "Stats" : "Containers" }).click();
    await page.waitForURL(`**/${other}.html`);
    const there = await rail();
    if (there === here || !there.startsWith(pageName === "shell" ? "Containers:./shell.html,Stats:current" : "Containers:current")) fail(where, `${other} rail after the click is ${there}`);
  }
}

// Seconds the slowest jobs take in WebKit on medaviper with 16 at a time
// (`--times`): a check split into parts (each part), a behavior group, or a
// page at its widest width in the first theme, where the interactive checks
// run. Any other such job counts 2, and a plain page 1.
const slow = { "schedule.mjs": 50, "react app": 40, "react overlays": 39, "react bindings": 35, "react editor": 34, "showcase bar": 22, "react gaps": 20, "old links": 11, "living tables": 11, chat: 9, "lib-ornaments": 8, "lib-charts": 8 };

// Every page, width and theme, and every behavior group, is a job on its own
// page (Playwright gives each page its own context: storage, focus, hover and
// viewport are its own). A pool runs the jobs across both engines at once, one
// browser per engine. Each job's output is held and printed in list order, so
// a run reads the same as one page at a time.
const jobs = [];
for (const name of Object.keys(engines)) {
  for (const [pageName, url] of Object.entries(pages).filter(([pageName]) => runs(pageName))) {
    for (const width of widths) {
      for (const theme of themes) {
        if ((width === 1024 || width === 768) && theme !== "ink") continue;
        const where = `${name} ${pageName} ${width}px ${theme}`;
        // A browser that dies mid-page is not a finding about Signal: relaunch
        // and run the page once more. A crash that repeats fails. WebKit's
        // renderer can also die while the browser process lives on, so a
        // "target has been closed" error counts as a crash as well.
        // Only 1280px and 375px in ink click, hover or type; the other loads
        // just read the page, so they share one page per worker.
        const reuse = url.startsWith(base) && (theme !== "ink" || (width !== widths[0] && width !== widths.at(-1)));
        jobs.push({ engine: name, where, reuse, cost: width === widths[0] && theme === themes[0] ? (slow[pageName] ?? 2) : 1, retry: true, run: async (page) => {
          const init = await startIn(page, theme);
          try {
            await checkPage(page, where, name, pageName, url, width, theme);
          } finally {
            await init.dispose().catch(() => {});
          }
          // checkPage fails a console error without throwing, so a failed
          // attempt reaches here; ok only when this attempt found nothing.
          if (!held.getStore()?.failed) console.log(`ok   ${where}`);
        }, viewport: { width, height: 900 } });
      }
    }
    // A check split into parts runs each part on the page as it loads at 1280px in ink.
    const library = LIBRARY.find((p) => keyOf(p) === pageName);
    for (const check of componentChecks.filter((c) => library && c.page === library.id && c.parts)) {
      const where = `${name} ${pageName} ${widths[0]}px ${themes[0]}`;
      for (const part of check.parts) {
        jobs.push({ engine: name, where, part, cost: slow[`${check.file} ${JSON.stringify(part)}`] ?? slow[check.file] ?? 2, retry: true, viewport: { width: widths[0], height: 900 }, run: async (page) => {
          await startIn(page, themes[0]);
          await gotoSettled(page, url);
          await page.evaluate(() => document.fonts.ready);
          await check.run(page, where, fail, part);
        } });
      }
    }
  }
  const behaviors = {
    copy: (page) => checkCopy(page, name),
    "legacy repeat": (page) => checkLegacyRepeat(page, name),
    "modified sequences": (page) => checkModifiedSequence(page, name),
    "feed/hotkeys": (page) => checkFeedAndHotkeys(page, name),
    countdown: (page) => checkCountdown(page, name),
    "living tables": async (page) => {
      const living = await checkLivingTable(page, base, name);
      for (const error of living.errors) fail("living tables", error);
      console.log(`ok   ${name} living tables ${living.passed} behavior checks`);
    },
    "sidebar resize": async (page) => {
      const resize = await checkSidebarResize(page, base, apiUrl);
      for (const error of resize.errors) fail(`${name} sidebar resize`, error);
      if (!resize.errors.length) console.log(`ok   ${name} sidebar resize ${resize.passed} behavior checks`);
    },
    "font faces": async (page) => {
      const faces = await checkFonts(page);
      for (const error of faces.errors) fail(`${name} font faces`, error);
      if (!faces.errors.length) console.log(`ok   ${name} font faces ${faces.passed} behavior checks`);
    },
    "react bindings": async (page) => {
      const react = await checkReact(page, base);
      for (const error of react.errors) fail(`${name} react bindings`, error);
      if (!react.errors.length) console.log(`ok   ${name} react bindings ${react.passed} behavior checks`);
    },
    ...Object.fromEntries(Object.entries(reactSuites).map(([suite, check]) => [`react ${suite}`, async (page) => {
      const react = await check(page, base);
      for (const error of react.errors) fail(`${name} react bindings`, error);
      if (!react.errors.length) console.log(`ok   ${name} react ${suite} ${react.passed} behavior checks`);
    }])),
    "old links": async (page) => {
      const redirects = await checkHashRedirects(page, base);
      for (const error of redirects.errors) fail(`${name} old links`, error);
      if (!redirects.errors.length) console.log(`ok   ${name} old links ${redirects.passed} hash redirects`);
    },
    // The bar check opens its own browser context, so that settings carry from page to page.
    "showcase bar": async (page) => {
      const bars = await checkShowcaseBar(page.context().browser(), base, name);
      for (const error of bars.errors) fail(`${name} showcase bar`, error);
      if (!bars.errors.length) console.log(`ok   ${name} showcase bar ${bars.passed} behavior checks`);
    },
  };
  // Each group gets a fresh page, and an exception fails that group only.
  for (const [label, run] of runs("behaviors") ? Object.entries(behaviors) : []) {
    jobs.push({ engine: name, where: `${name} ${label}`, cost: slow[label] ?? 2, retry: false, run });
  }
}

// One browser per engine, launched on first use. A job that finds it dead
// relaunches it once for everyone: the first to notice swaps in a new launch.
const browsers = Object.fromEntries(Object.entries(engines).map(([name, engine]) => {
  let current = null;
  let launching = null;
  const get = async () => {
    if (!launching || (current && !current.isConnected())) {
      current = null;
      launching = engine.launch(name === "chromium" ? CHROMIUM_LAUNCH : {}).then((browser) => {
        const newContext = browser.newContext.bind(browser);
        browser.newContext = async (...args) => {
          const context = await newContext(...args);
          const opened = held.getStore()?.opened;
          if (opened) {
            opened.contexts.push(context);
            await watchStalls(context, (ms) => opened.stalls.push(ms));
          }
          return context;
        };
        return (current = browser);
      }, (error) => {
        launching = null;
        throw error;
      });
    }
    return launching;
  };
  return [name, { get, close: () => current?.close() }];
}));

// A job that failed and met a transient network failure (scripts/transient.mjs)
// runs once more, since whatever failed after it may have failed for it; a
// failure that repeats fails. It met one when a FAIL line names it, or when
// the job's page saw a request error or a console error that matches, or when
// any context the job opens (its page or one a check opens) saw a clock stall
// of STALL_MS or more (https://github.com/Medalink/signal-design/commit/7b44b73).
// The page-level signals cover failures caused without naming them: a selector
// that never appears because its script was aborted, a network that never
// settles, or a fixed wait lost while the host descheduled the renderer. A
// failure on a job that saw no such error or stall is never retried.
//
// One retry is not always enough: the machine's network can churn for a whole
// sweep — veth pairs made and removed as other rings start and stop — and
// kill in-flight loads on the second attempt too, on a page whose checks all
// passed (the lab at ea8f832 failed on 25 of these). So a job keeps retrying
// while its attempt met a transient error or stall, up to TRANSIENT_ATTEMPTS;
// a failure that repeats past the last attempt fails and is logged as before.
const transientWhy = (out, met, stalled) => {
  const line = out.lines.find((l) => l.startsWith("FAIL ") && transient.test(l));
  if (line) return line.slice(5);
  if (out.failed && met.length) return `page saw ${met[0]}`;
  return out.failed && stalled.length ? `a page's clock stalled ${Math.max(...stalled)} ms (busy host)` : null;
};
/** A reused page starts each job as a fresh one would: its viewport, empty storage, no listeners from the last job. */
async function reset(page, viewport) {
  page.removeAllListeners("console");
  page.removeAllListeners("pageerror");
  await page.setViewportSize(viewport);
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
}

async function runJob(job, kept) {
  const out = held.getStore();
  for (let attempt = 1; ; attempt++) {
    const opened = (out.opened = { contexts: [], stalls: [] });
    let browser;
    let page;
    let watch = null;
    try {
      browser = await browsers[job.engine].get();
      const spare = kept[job.engine];
      delete kept[job.engine];
      page = job.reuse && spare?.context().browser() === browser && !spare.isClosed() ? spare : null;
      if (!page) await spare?.close().catch(() => {});
      if (page) {
        await reset(page, job.viewport);
        await watchStalls(page.context(), (ms) => opened.stalls.push(ms));
      } else {
        page = await browser.newPage(job.viewport ? { viewport: job.viewport } : undefined);
        // A kept page already carries it; addInitScript lives for the page's whole life.
        await renderWhole(page);
      }
      watch = watchTransient(page);
      await job.run(page);
      if (job.reuse) [kept[job.engine], page] = [page, null];
    } catch (error) {
      const crashed = (browser && !browser.isConnected()) || /has been closed|has crashed|Target closed/i.test(error.message);
      if (job.retry && crashed && attempt === 1) {
        console.log(`::warning::${job.where}: ${job.engine} crashed (${firstLines(error, 1)}); relaunched and retrying`);
        continue;
      }
      fail(job.where, firstLines(error));
    } finally {
      watch?.stop();
      await page?.close().catch(() => {});
      for (const context of opened.contexts) if (context !== kept[job.engine]?.context()) await context.close().catch(() => {});
    }
    const stalled = opened.stalls;
    const why = attempt < TRANSIENT_ATTEMPTS ? transientWhy(out, watch?.met ?? [], stalled) : null;
    if (!why) {
      if (out.failed && stalled.length) {
        console.log(`::warning::${job.where}: a page's clock stalled ${Math.max(...stalled)} ms during its last attempt`);
      }
      return;
    }
    failures -= out.failed;
    out.failed = 0;
    out.lines.length = 0;
    console.log(`::warning::${job.where}: ${why}; retrying`);
  }
}

// A busy run starts many pages at once, and the dev server compiles each
// page's module graph on first request; that cold burst lands inside the
// jobs' own timeouts and one slow page fails its load (seen as a webkit
// `page.goto` timeout with every other job healthy). Warm every page once,
// serially, before the pool, so the burst is paid up front where nothing
// waits on it. The lab's second engine then finds the server warm too.
{
  const [name] = Object.keys(engines);
  if (name) {
    const warmBrowser = await browsers[name].get();
    const warmPage = await warmBrowser.newPage();
    for (const url of Object.values(pages)) await warmPage.goto(url, { waitUntil: "load" }).catch(() => {});
    await warmPage.close();
  }
}

// The longest jobs start first, so none is left running alone at the end; the
// engines take turns.
const seen = {};
const rank = jobs.map((job) => (seen[`${job.engine} ${job.cost}`] = (seen[`${job.engine} ${job.cost}`] ?? -1) + 1));
const order = jobs.map((job, i) => i).sort((a, b) => (jobs[b].cost - jobs[a].cost) || (rank[a] - rank[b]));
const outputs = jobs.map(() => null);
const running = new Map();
let started = 0;
let printed = 0;
// A run killed or crashing midway still prints what it found so far.
const flushAll = () => {
  for (let i = printed; i < jobs.length; i++) for (const line of outputs[i] ?? running.get(i) ?? []) print(line);
  printed = jobs.length;
};
process.once("SIGTERM", () => { flushAll(); process.exit(1); });
process.once("SIGINT", () => { flushAll(); process.exit(1); });
process.once("uncaughtException", (error) => { flushAll(); print(`FAIL check.mjs: ${error.stack ?? error}`); process.exit(1); });
async function worker() {
  const kept = {};
  while (started < order.length) {
    const i = order[started++];
    const out = { lines: [], failed: 0 };
    running.set(i, out.lines);
    const begun = performance.now();
    await held.run(out, () => runJob(jobs[i], kept));
    jobs[i].seconds = (performance.now() - begun) / 1000;
    running.delete(i);
    outputs[i] = out.lines;
    for (; printed < jobs.length && outputs[printed]; printed++) {
      for (const line of outputs[printed]) print(line);
      outputs[printed] = [];
    }
  }
  for (const page of Object.values(kept)) await page.close().catch(() => {});
}
await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
if (showTimes) {
  for (const job of [...jobs].sort((a, b) => b.seconds - a.seconds).slice(0, 20)) print(`time ${job.seconds.toFixed(1).padStart(6)}s ${job.where}${job.part ? ` ${JSON.stringify(job.part)}` : ""}`);
  print(`time ${jobs.reduce((sum, job) => sum + job.seconds, 0).toFixed(0)}s of jobs over ${jobs.length} jobs, ${concurrency} at a time, ${performance.now() / 1000 | 0}s since start`);
}
// WebKit on Linux CI takes 30s to close after the behavior groups; Playwright
// kills a browser still running when this process exits, so do not wait.
await Promise.race([Promise.all(Object.values(browsers).map((b) => b.close())), new Promise((resolve) => setTimeout(resolve, 2000))]);

// Chart formatting and scale maths, checked without a browser.
{
  const { formatValue } = await import("../src/js/charts/format.js");
  const { scaleBounds, smooth } = await import("../src/js/charts/data.js");
  const { symlogForward, symlogInverse } = await import("../src/js/charts/scales.js");
  const expect = { "1500|Mbps": "1.5 Gbps", "250000|Mbps": "250 Gbps", "0.5|Mbps": "500 Kbps", "1200000|Mbps": "1.20 Tbps", "12.3| ms": "12.3 ms", "0|Mbps": "0 Mbps" };
  for (const [k, want] of Object.entries(expect)) {
    const [v, unit] = k.split("|");
    const got = formatValue(Number(v), unit);
    if (got !== want) fail("format", `formatValue(${v}, "${unit}") = "${got}", want "${want}"`);
  }
  const t = 50;
  for (const v of [-900, 0, 3, 4999]) if (Math.abs(symlogInverse(symlogForward(v, t), t) - v) > 1e-6) fail("symlog", `round trip ${v}`);
  const b = scaleBounds([...Array(99).fill(100), 10000], "clamp");
  if (!(b.max < 10000 && b.ceiling === b.max)) fail("bounds", `clamp did not cut the spike: ${JSON.stringify(b)}`);
  if (smooth([{ x: 0, y: 1 }, { x: 1, y: null }, { x: 2, y: 5 }])[1].y !== null) fail("smooth", "a gap was filled");
}

console.log(failures ? `\n${failures} failure(s)` : "\nall checks passed");
process.exit(failures ? 1 : 0);
