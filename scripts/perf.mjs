/**
 * Performance pass over the showcase pages, in a real (headed) Chromium with
 * the GPU on and the CPU slowed down to stand in for a modest laptop.
 *
 *   node scripts/perf.mjs [baseUrl] [--throttle 4] [--pages index,lib-color,chat] [--jobs 4] [--headless]
 *
 * --headless runs the same pass in a headless browser (no window opens); the
 * default stays headed so the lab ring's numbers stay comparable.
 *
 * Pages run in --jobs separate browsers side by side (default: one per 8 CPUs,
 * at most 4, and either one lowered to what the available memory holds; see
 * bin/share.mjs). Where `fleet` is on the PATH, the pass first waits for a slot
 * in the machine's build queue. The CPU slowdown is per page, so a browser with its own cores
 * measures what a serial run does; on a machine with fewer cores pass --jobs 1.
 * Per page it reports:
 *   load     main-thread time until the page settles, and the longest task
 *   idle     main-thread time over 3s of doing nothing (should be near 0)
 *   scroll   frames per second and p95 frame time while wheel-scrolling
 *   theme    time from a theme switch to the next painted frame
 *   heap     JS heap after load
 */
import { availableParallelism } from "node:os";
import { chromium } from "playwright";
import { ALL, keyOf } from "../showcase/pages.js";
import { GB, MB, pagesAtOnce, takeTurn } from "../bin/share.mjs";

await takeTurn("perf.mjs");

const args = process.argv.slice(2);
const base = (args.find((a) => a.startsWith("http")) || "http://localhost:5178/").replace(/\/?$/, "/");
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const throttle = Number(opt("throttle", "4"));
const PAGES = Object.fromEntries(ALL.map((p) => [keyOf(p), p.file]));
const only = opt("pages", Object.keys(PAGES).join(",")).split(",");
const askedJobs = opt("jobs");
if (askedJobs !== undefined && !(Number.isInteger(Number(askedJobs)) && Number(askedJobs) >= 1)) {
  console.log(`FAIL --jobs ${askedJobs}: use a whole number of 1 or more`);
  process.exit(1);
}
const jobs = Math.min(only.length, pagesAtOnce("perf.mjs", { asked: askedJobs && Number(askedJobs), preset: Math.max(1, Math.min(4, Math.floor(availableParallelism() / 8))), fixed: 1.5 * GB, perPage: 300 * MB }));

const headless = args.includes("--headless");
const launch = () => chromium.launch({ headless, args: ["--enable-gpu", "--ignore-gpu-blocklist"] });

/** Main-thread time spent while `run` happens, from Chrome's counters. */
async function mainThread(cdp, run) {
  const read = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const a = await read();
  await run();
  const b = await read();
  const d = (k) => (b[k] - a[k]) * 1000;
  return { total: d("TaskDuration"), script: d("ScriptDuration"), layout: d("LayoutDuration"), style: d("RecalcStyleDuration") };
}

// A refused or hung page retries past a blip: the lab's dev server has died
// mid-run on a busy, swapping machine (the ring at c4db5c4 and 395eff0), and
// one failed goto used to fail the whole perf pass. The counters skip the
// waits between attempts, so a retried page's numbers stay honest; a page
// that never loads still fails with the last error.
async function settle(page, url) {
  let error;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(url, { waitUntil: "load" });
      return;
    } catch (cause) {
      error = cause;
      await page.waitForTimeout(5000).catch(() => {});
    }
  }
  throw error;
}
async function measure(browser, key) {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  await cdp.send("Performance.enable");

  const load = await mainThread(cdp, async () => {
    await settle(page, base + PAGES[key]);
    await page.waitForTimeout(2500);
  });

  const idle = await mainThread(cdp, () => page.waitForTimeout(3000));

  // Scroll the page's real scroller: the shell content box, else the page.
  const box = await page.evaluate(() => {
    const el = [...document.querySelectorAll(".sd-shell-content, main, body")].find((e) => e.scrollHeight > e.clientHeight + 200) || document.body;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: Math.min(r.top + 300, innerHeight - 100) };
  });
  await page.mouse.move(box.x, box.y);
  await page.evaluate(() => {
    window.__gaps = [];
    let last = performance.now();
    const tick = (t) => {
      window.__gaps.push(t - last);
      last = t;
      if (!window.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  for (let i = 0; i < 90; i++) {
    await page.mouse.wheel(0, i < 60 ? 140 : -140);
    await page.waitForTimeout(16);
  }
  const scroll = await page.evaluate(() => {
    window.__stop = true;
    const g = window.__gaps.slice(3).sort((a, b) => a - b);
    const sum = g.reduce((a, b) => a + b, 0);
    return { fps: (g.length / sum) * 1000, p95: g[Math.floor(g.length * 0.95)], max: g.at(-1) };
  });

  const themeWorkM = await mainThread(cdp, async () => {
    await page.evaluate(async () => {
      document.documentElement.dataset.theme = "graphite";
      document.dispatchEvent(new CustomEvent("sd:theme", { detail: { theme: "graphite" } }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });
    await page.waitForTimeout(300);
  });
  const theme = await page.evaluate(async () => {
    const t0 = performance.now();
    document.documentElement.dataset.theme = "paper";
    document.dispatchEvent(new CustomEvent("sd:theme", { detail: { theme: "paper" } }));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const ms = performance.now() - t0;
    document.documentElement.dataset.theme = "ink";
    document.dispatchEvent(new CustomEvent("sd:theme", { detail: { theme: "ink" } }));
    return ms;
  });

  const { usedSize } = await cdp.send("Runtime.getHeapUsage");
  await ctx.close();
  return { page: key, load, idle, scroll, theme, themeWork: themeWorkM.total, heap: usedSize / 1e6 };
}

// Each worker owns a browser and takes the next unmeasured page, so a slow page
// does not hold the others back. Rows keep the order of `only`.
const rows = new Array(only.length);
let next = 0;
async function worker() {
  const browser = await launch();
  try {
    while (next < only.length) {
      const i = next++;
      rows[i] = await measure(browser, only[i]);
    }
  } finally {
    await browser.close();
  }
}
await Promise.all(Array.from({ length: jobs }, worker));

const f = (n, d = 0) => n.toFixed(d).padStart(6);
console.log(`CPU slowed ${throttle}x. Times in ms of main-thread work.`);
console.log(`${jobs === 1 ? "One browser" : `${jobs} browsers side by side`}.\n`);
console.log("page        load  script  layout  style  idle/3s  scroll-fps  p95   max   theme  themeWork  heap MB");
for (const r of rows) {
  console.log(
    `${r.page.padEnd(9)} ${f(r.load.total)} ${f(r.load.script)} ${f(r.load.layout)} ${f(r.load.style)}  ${f(r.idle.total)}   ${f(r.scroll.fps)}   ${f(r.scroll.p95, 1)} ${f(r.scroll.max)}  ${f(r.theme)}  ${f(r.themeWork)}     ${f(r.heap, 1)}`,
  );
}
