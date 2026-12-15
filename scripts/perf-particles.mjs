import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import { chromium } from "playwright";
import { preview } from "vite";
import { takeTurn } from "../bin/share.mjs";
import { particleMotions, particleRanges } from "../src/js/particles/settings.js";

await takeTurn("perf-particles.mjs");

const density = String(particleRanges.density[2]);
const uncapped = process.argv.includes("--uncapped");
const sustained = process.argv.includes("--sustain");
const example = !process.argv.includes("--catalog");
const route = example ? "particles.html" : "lib-particles.html";
if (!existsSync(`.showcase-dist/${route}`)) throw new Error("Run pnpm build:showcase first.");
const profile = process.argv.includes("--profile");
const size = process.argv.find((arg) => arg.startsWith("--viewport=")) ?? "--viewport=1440x960";
const dimensions = /^--viewport=([1-9][0-9]*)x([1-9][0-9]*)$/.exec(size);
if (!dimensions) throw new Error("Use --viewport=1440x960");
const viewport = { width: Number(dimensions[1]), height: Number(dimensions[2]) };
const target = 175;
const art = {
  arc: "#particle-arc", text: "#particle-letters", shape: "#particle-symbol",
  silhouette: "[data-preview=mark]", image: "#particle-image",
};
const scenarios = sustained || profile ? [] : ["trail", "wave", "scatter", "loading", "trail-density-4",
  ...(example ? ["data-change", "assemble", ...Object.keys(art), "flare", "loose"] : []), ...(uncapped ? [] : ["paused"]), "button"];
const runs = Object.fromEntries(scenarios.map((name) => [name, []]));
const errors = [];

async function sample({ name, duration, target, trace, subject }) {
  const playground = document.querySelector("#particle-target");
  const preview = playground ? "#particle-line canvas" : ".particle-instrument canvas";
  const [selector, count] = {
    "data-change": ["#particle-line canvas, #particle-average canvas", 2],
    loading: [".particle-jobs [data-state]:not([data-state=done]) canvas, #particle-export canvas, #particle-progress canvas", 5],
    paused: playground ? ["#particle-line canvas, #particle-average canvas", 2] : [preview, 3],
    button: ["#particle-shape canvas", 1],
  }[name] ?? (playground ? [subject + " canvas", 1] : [preview + ", #particle-shape canvas", 4]);
  const elements = [...document.querySelectorAll(selector)];
  if (elements.length !== count) throw new Error("Missing particle layer");
  const probe = document.createElement("canvas");
  const context = probe.getContext("2d", { willReadFrequently: true });
  function pixels(canvas) {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height || box.top >= innerHeight || box.bottom <= 0) throw new Error("Hidden particle layer");
    probe.width = canvas.width;
    probe.height = canvas.height;
    context.drawImage(canvas, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let hash = 0;
    for (let i = 3; i < data.length; i += 4) hash = (Math.imul(hash, 31) + data[i]) | 0;
    if (!hash) throw new Error("Empty particle layer in " + name + " on " + canvas.parentElement.id);
    return hash;
  }
  const before = elements.map(pixels);
  const change = name === "data-change" && document.querySelector("#particle-shape");
  let changes = 0;
  const frame = () => new Promise(requestAnimationFrame);
  await frame();
  const intervals = [];
  const start = trace ? performance.mark("particle-start").startTime : performance.now();
  let last = start;
  while (last - start < duration) {
    if (change && last - start >= changes * 1500) {
      change.click();
      changes++;
    }
    await frame();
    const now = performance.now();
    intervals.push(now - last);
    last = now;
  }
  if (trace) performance.mark("particle-end");
  if (elements.some((el, i) => (pixels(el) === before[i]) !== (name === "paused"))) {
    throw new Error(`Unexpected animation state for ${name}`);
  }
  intervals.sort((a, b) => a - b);
  return {
    ...(change && { changes }),
    frames: intervals.length,
    fps: Math.round(intervals.length * 1000 / (last - start)),
    p95ms: +intervals[Math.ceil(intervals.length * 0.95) - 1].toFixed(2),
    withinBudget: Math.round(100 * intervals.filter((ms) => ms <= 1000 / target).length / intervals.length),
  };
}

async function traceMotion(page, name, duration) {
  const session = await page.context().newCDPSession(page);
  const frames = [];
  const marks = {};
  session.on("Tracing.dataCollected", ({ value }) => {
    for (const event of value) {
      if (event.name === "DrawFrame" || event.name === "DroppedFrame") frames.push(event);
      if (event.name === "particle-start" || event.name === "particle-end") marks[event.name] = event;
    }
  });
  const complete = new Promise((resolve) => session.once("Tracing.tracingComplete", resolve));
  await session.send("Tracing.start", { categories: "-*,disabled-by-default-devtools.timeline.frame,blink.user_timing" });
  const measured = await page.evaluate(sample, { name, target, duration, trace: true, subject: art[name] ?? "#particle-line" });
  console.log(name, "trace sample", measured);
  await session.send("Tracing.end");
  await complete;
  await session.detach();
  const start = marks["particle-start"];
  const end = marks["particle-end"];
  if (!start || !end) throw new Error("Missing timing marks in Chromium trace");
  const events = frames.filter((f) => f.pid === start.pid && f.ts >= start.ts && f.ts < end.ts);
  const draws = events.filter((f) => f.name === "DrawFrame");
  if (!draws.length) throw new Error("Missing compositor draw events in Chromium trace");
  const seconds = (end.ts - start.ts) / 1e6;
  return { seconds, frames: draws.length, dropped: events.length - draws.length };
}

function reportTrace(label, runs) {
  const total = (key) => runs.reduce((sum, run) => sum + run[key], 0);
  console.log(`${label} compositor trace: ${total("frames")} DrawFrame events in ${total("seconds").toFixed(3)} s (${(total("frames") / total("seconds")).toFixed(2)}/s), ${total("dropped")} DroppedFrame events`);
}

async function loading(page) {
  await page.locator("#particles-loading").evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.locator("#particle-export").click();
  await page.locator('#particle-export[aria-busy="true"]').waitFor();
}

async function showMotion(page, name, amount = density) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  const motion = particleMotions.includes(name) ? name : "trail";
  await page.locator(`#particle-motion [value=${motion}]`).click();
  const light = ["flare", "loose"].includes(name) ? name : "steady";
  if (await page.locator("#particle-lighting").inputValue() !== light) {
    await page.locator("#particle-group [value=light]").click();
    const lighting = page.locator("#particle-lighting");
    await lighting.selectOption(light);
    if (await lighting.inputValue() !== light) throw new Error(`Lighting did not switch to ${light}`);
    await page.locator("#particle-group [value=appearance]").click();
  }
  await page.locator("#particle-density").fill(amount);
  if (!example) return page.locator("#particle-shape").hover();
  const shape = name === "image" || name === "silhouette" ? "shape" : name in art ? name : "line";
  const button = page.locator(`#particle-target [value=${shape}]`);
  if (await button.getAttribute("aria-pressed") !== "true") await button.click();
  if (name === "shape" || name === "silhouette") {
    for (let i = 0; i < 5 && !await page.locator(art[name]).isVisible(); i++) {
      await page.locator("#particle-shape").click();
    }
  }
  if (name === "image") {
    await page.locator("#particle-file-picker").setInputFiles("examples/tauri/src-tauri/icons/android/mipmap-mdpi/ic_launcher_round.png");
    await page.locator("#particle-image:visible canvas").waitFor();
  }
  const node = page.locator(art[name] ?? "#particle-line");
  const bounds = await node.boundingBox();
  const y = name === "arc" ? 0.16 : name === "shape" ? 0.1 : name === "image" ? 0.08 : 0.5;
  await node.hover({ position: { x: bounds.width / 2, y: bounds.height * y } });
}

async function profileMotion(page) {
  const session = await page.context().newCDPSession(page);
  await session.send("Profiler.enable");
  for (const name of ["trail", "loading", "trail-density-4", ...(example ? ["data-change", "arc"] : [])]) {
    await showMotion(page, name, name === "trail-density-4" ? "4" : density);
    if (name === "loading") await loading(page);
    await page.waitForTimeout(850);
    await session.send("Profiler.start");
    const value = await page.evaluate(sample, { name, duration: 2500, target, subject: art[name] ?? "#particle-line" });
    console.log(name, value);
    const { profile: result } = await session.send("Profiler.stop");
    const top = result.nodes.toSorted((a, b) => b.hitCount - a.hitCount).slice(0, 10);
    if (name === "loading") await page.locator("#particle-stop").click();
    console.log(name, result.samples.length, top.map((n) => n.callFrame.functionName + " " + n.hitCount).join(", "));
  }
  await session.detach();
}

const server = await preview({
  configFile: false, build: { outDir: ".showcase-dist" }, preview: { host: "127.0.0.1", port: 0 },
});
let browser;
try {
  browser = await chromium.launch({
    headless: true, channel: "chromium",
    args: ["--enable-gpu", ...(uncapped ? ["--disable-frame-rate-limit", "--disable-gpu-vsync"] : [])],
  });
  const { gpu } = await (await browser.newBrowserCDPSession()).send("SystemInfo.getInfo");
  console.log({ uncapped, chromium: browser.version(), viewport, cores: availableParallelism(), renderer: gpu.auxAttributes.glRenderer, route });
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, reducedMotion: "no-preference" });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`${m.location().url} ${m.text()}`); });
  page.on("requestfailed", (r) => errors.push(`${r.url()} ${r.failure()?.errorText}`));
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.url()} HTTP ${r.status()}`); });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/${route}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  if (errors.length) throw new Error(errors.join("\n"));
  if (await page.locator('#particle-motion [aria-pressed="true"]').getAttribute("value") !== "trail"
    || await page.locator("#particle-lighting").inputValue() !== "steady") {
    throw new Error("Start the playground with Trail motion and Steady lighting.");
  }
  if (profile) await profileMotion(page);
  for (let round = 0; round < 5; round++) {
    for (const name of scenarios) {
      if (name === "loading") {
        await showMotion(page, "trail");
        await loading(page);
      } else if (name === "paused" || name === "button") {
        const pause = page.locator("#particle-pause");
        if (await pause.getAttribute("aria-pressed") !== "true") {
          await showMotion(page, "trail");
          await pause.click();
          await page.locator('#particle-pause[aria-pressed="true"]').waitFor();
        }
        if (name === "button") await page.locator("#particle-shape").hover();
        else await page.mouse.move(0, 0);
      } else {
        const dense = name === "trail-density-4";
        await showMotion(page, name, dense ? "4" : density);
      }
      await page.waitForTimeout(name === "loading" ? 900 : 1500);
      if (name === "assemble") await page.locator("#particle-burst").click();
      const duration = name === "assemble" || name === "data-change" ? 1200 : 2000;
      const value = await page.evaluate(sample, { name, duration, target, subject: art[name] ?? "#particle-line" });
      runs[name].push(value);
      console.log(round + 1, name, value);
      if (name === "loading") await page.locator("#particle-stop").click();
      if (name === "button") await page.locator("#particle-pause").click();
    }
  }
  for (const [name, values] of Object.entries(runs)) {
    const fps = values.map((v) => v.fps).sort((a, b) => a - b);
    const p95 = values.map((v) => v.p95ms).sort((a, b) => a - b);
    console.log(`${name}: median ${fps[2]} rAF/s (${fps[0]}–${fps[4]}), median p95 interval ${p95[2]} ms`);
  }
  if (!profile && !uncapped) {
    await showMotion(page, "trail");
    await page.waitForTimeout(900);
    reportTrace("Trail", [await traceMotion(page, "trail", sustained ? 60000 : 2000)]);
    if (example) {
      await page.locator("#particle-shape").hover();
      reportTrace("Data changes", [await traceMotion(page, "data-change", sustained ? 60000 : 3000)]);
    }
    const exports = [];
    const count = sustained ? 15 : 1;
    for (let i = 0; i < count; i++) {
      await loading(page);
      await page.waitForTimeout(500);
      exports.push(await traceMotion(page, "loading", sustained ? 4000 : 2000));
      if (sustained) await page.locator('#particle-progress[aria-valuenow="100"]').waitFor();
      else await page.locator("#particle-stop").click();
    }
    reportTrace(`Loading (${count} exports)`, exports);
    if (sustained) {
      await showMotion(page, "trail", "4");
      await page.waitForTimeout(900);
      reportTrace("Maximum density", [await traceMotion(page, "trail-density-4", 60000)]);
      if (example) {
        await showMotion(page, "arc");
        await page.waitForTimeout(900);
        reportTrace("Arc", [await traceMotion(page, "arc", 60000)]);
      }
    }
  }
  console.log(`${errors.length} page or network errors`);
  if (errors.length) throw new Error(errors.join("\n"));
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
