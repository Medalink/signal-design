/**
 * What a consumer app pays for Signal, measured in headless Chromium against a
 * production build (never the dev server).
 *
 *   pnpm build:css && pnpm build:js && pnpm build:showcase
 *   node scripts/perf-lab.mjs bytes   [--out dir]
 *   node scripts/perf-lab.mjs init    [--runs 5] [--throttle 4] [--port 5194]
 *   node scripts/perf-lab.mjs latency [--runs 5] [--reps 30] [--throttle 4]
 *   node scripts/perf-lab.mjs style   [--runs 5] [--throttle 4]
 *   node scripts/perf-lab.mjs trace   [--pages chat,index] [--throttle 4]
 *   node scripts/perf-lab.mjs perf    [--perf-pages index,chat] (scripts/perf.mjs --headless, per page)
 *   node scripts/perf-lab.mjs all
 *
 * It serves .showcase-dist (and dist/ under /dist/) on --port and prints
 * markdown tables of median and min-max over --runs fresh browser contexts.
 * `--out dir` also writes the JSON beside the tables. No window opens.
 */
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, existsSync, rmSync } from "node:fs";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { chromium } from "playwright";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const args = process.argv.slice(2);
const cmd = args[0] && !args[0].startsWith("--") ? args[0] : "all";
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const throttle = Number(opt("throttle", "4"));
const runs = Number(opt("runs", "5"));
const reps = Number(opt("reps", "30"));
const port = Number(opt("port", "5194"));
const outDir = opt("out", "");
const showcase = resolve(root, opt("site", ".showcase-dist"));
const base = `http://127.0.0.1:${port}/`;

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".woff": "font/woff", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

function serve() {
  const server = createServer((req, res) => {
    const url = new URL(req.url, base);
    let path = decodeURIComponent(url.pathname);
    const dir = path.startsWith("/dist/") ? root : showcase;
    if (path.endsWith("/")) path += "index.html";
    const file = resolve(join(dir, path));
    if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(readFileSync(file));
  });
  return new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(port, "127.0.0.1", () => ok(server));
  });
}

const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (a, p) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};
const f1 = (n) => (Number.isFinite(n) ? n.toFixed(1) : "n/a");
const spread = (a) => `${f1(median(a))} (${f1(Math.min(...a))}–${f1(Math.max(...a))})`;
const table = (head, rows) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

const launch = () => chromium.launch({ headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist"] });

async function metrics(cdp) {
  return Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
}
async function delta(cdp, run) {
  const a = await metrics(cdp);
  const out = await run();
  const b = await metrics(cdp);
  const d = (k) => (b[k] - a[k]) * 1000;
  return { total: d("TaskDuration"), script: d("ScriptDuration"), layout: d("LayoutDuration"), style: d("RecalcStyleDuration"), out };
}
async function open(browser, path, { width = 1600, height = 900, wait = 1500 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  await cdp.send("Performance.enable");
  await page.goto(base + path, { waitUntil: "load" });
  await page.waitForTimeout(wait);
  return { ctx, page, cdp };
}

function bytes() {
  const dist = join(root, "dist");
  const files = readdirSync(dist).filter((n) => statSync(join(dist, n)).isFile());
  const sizes = (buf) => ({
    raw: buf.length,
    gzip: gzipSync(buf, { level: 9 }).length,
    br: brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  });
  const kb = (n) => (n / 1024).toFixed(1);
  const rows = files.map((n) => {
    const s = sizes(readFileSync(join(dist, n)));
    return [`dist/${n}`, kb(s.raw), kb(s.gzip), kb(s.br)];
  });
  const fonts = readdirSync(join(dist, "fonts"), { recursive: true }).filter((n) => statSync(join(dist, "fonts", n)).isFile());
  const fontTotal = fonts.reduce((t, n) => t + statSync(join(dist, "fonts", n)).size, 0);
  rows.push([`dist/fonts/ (${fonts.length} files)`, kb(fontTotal), "-", "-"]);
  let out = "### Bytes of each dist file (KB)\n\n" + table(["file", "raw", "gzip -9", "brotli -11"], rows) + "\n";

  const compDir = join(root, "src", "components");
  const comps = readdirSync(compDir).filter((n) => n.endsWith(".css"));
  const built = mkdtempSync(join(tmpdir(), "signal-perf-lab-"));
  try {
  const core = readFileSync(join(root, "src", "core.css"), "utf8");
  const sizeOf = (css, tag) => {
    const input = join(built, `${tag}.css`);
    writeFileSync(input, css);
    const outFile = join(built, `${tag}.out.css`);
    const run = spawnSync(`pnpm exec tailwindcss -i "${input}" -o "${outFile}" --minify`, { cwd: root, shell: true, encoding: "utf8" });
    if (!existsSync(outFile)) throw new Error(run.stderr);
    return sizes(readFileSync(outFile));
  };
  const absolute = (css) => css.replace(/@import "\.\/([^"]+)";/g, (_, p) => `@import "${join(root, "src", p).replaceAll("\\", "/")}";`);
  const prelude = `@import "tailwindcss" source(none);\n`;
  const full = sizeOf(prelude + absolute(core), "full");
  const rowsC = [];
  for (const n of comps) {
    const without = sizeOf(prelude + absolute(core).replace(new RegExp(`@import "[^"]*/components/${n.replace(".", "\\.")}";\\n?`), ""), `minus-${n}`);
    rowsC.push([n, full.raw - without.raw, full.gzip - without.gzip, full.br - without.br]);
  }
  for (const base of ["tokens.css", "base.css"]) {
    const without = sizeOf(prelude + absolute(core).replace(new RegExp(`@import "[^"]*/${base.replace(".", "\\.")}";\\n?`), ""), `minus-${base}`);
    rowsC.push([base, full.raw - without.raw, full.gzip - without.gzip, full.br - without.br]);
  }
  rowsC.sort((a, b) => b[1] - a[1]);
  const sum = rowsC.reduce((t, r) => [t[0] + r[1], t[1] + r[2], t[2] + r[3]], [0, 0, 0]);
  out +=
    `\n### Bytes each source file adds to a core build (KB, full build minus the build without that file)\n\nFull core build: raw ${kb(full.raw)}, gzip ${kb(full.gzip)}, brotli ${kb(full.br)}. Rows sum to ${kb(sum[0])} raw (gzip does not sum exactly; each file's gzip is the marginal cost).\n\n` +
    table(["file", "raw", "gzip", "brotli"], rowsC.map((r) => [r[0], kb(r[1]), kb(r[2]), kb(r[3])])) +
    "\n";
  return { out, json: { files: rows, components: rowsC } };
  } finally {
    rmSync(built, { recursive: true, force: true });
  }
}

const INIT_PAGES = ["index", "shell", "chat"];
async function initCost(browser) {
  const results = {};
  for (const key of INIT_PAGES) {
    const per = [];
    for (let i = 0; i < runs; i++) {
      const { ctx, page, cdp } = await open(browser, `${key}.html`, { wait: 2500 });
      const r = await page.evaluate(async () => {
        const m = await import("/dist/signal.js");
        const t0 = performance.now();
        m.init();
        const t1 = performance.now();
        m.init();
        const t2 = performance.now();
        return { first: t1 - t0, again: t2 - t1, nodes: document.getElementsByTagName("*").length };
      });
      const listeners = {};
      for (const target of ["document", "window"]) {
        const { result } = await cdp.send("Runtime.evaluate", { expression: target });
        const { listeners: ls } = await cdp.send("DOMDebugger.getEventListeners", { objectId: result.objectId });
        listeners[target] = ls.length;
      }
      per.push({ ...r, listeners });
      await ctx.close();
    }
    results[key] = per;
  }
  const rows = INIT_PAGES.map((k) => {
    const p = results[k];
    return [k, p[0].nodes, spread(p.map((x) => x.first)), spread(p.map((x) => x.again)), p[0].listeners.document, p[0].listeners.window];
  });
  return {
    out:
      `### init() main-thread time at ${throttle}x CPU throttle, ${runs} fresh loads (ms, median and min–max)\n\n` +
      "First call of a second copy of dist/signal.js on a page that already ran its own init(): the full wiring cost on a settled DOM. \"2nd call\" is init() again in the same copy (the started path). Listener counts are document and window listeners after both inits.\n\n" +
      table(["page", "DOM nodes", "init() first", "init() 2nd call", "document listeners", "window listeners"], rows) +
      "\n",
    json: results,
  };
}

const ARM = `
window.__arm = (type) => {
  window.__r = new Promise((res) => {
    let tc = 0;
    const cap = (e) => {
      window.removeEventListener(type, cap, true);
      tc = performance.now();
      let t0 = e.timeStamp;
      if (!(t0 > 0 && t0 <= tc && tc - t0 < 1000)) t0 = tc;
      const bub = () => {
        window.removeEventListener(type, bub);
        const th = performance.now();
        requestAnimationFrame(() => requestAnimationFrame(() => res({ frame: performance.now() - t0, lead: tc - t0, handle: th - tc })));
      };
      window.addEventListener(type, bub);
    };
    window.addEventListener(type, cap, true);
  });
};`;

const ACTIONS = [
  { name: "button press (pointerdown)", page: "lib-buttons", type: "pointerdown", sel: ".sd-btn:not([data-sd-open]):not([popovertarget]):not([disabled])", mode: "press" },
  { name: "popover open", page: "lib-menus", type: "click", sel: '[popovertarget="info-pop"]', after: "Escape" },
  { name: "dialog open", page: "lib-overlays", type: "click", sel: '[data-sd-open="demo-dialog"]', after: "Escape" },
  { name: "tab switch", page: "lib-nav-bars", type: "click", sels: ["#t-checks", "#t-proof"] },
  { name: "expand toggle (data-sd-toggle)", page: "lib-rows", type: "click", sel: "[data-sd-toggle]" },
  { name: "sidebar collapse/pin", page: "chat", type: "click", sel: '[data-sd-shell="sidebar"]', visible: true },
  { name: "theme switch", page: "shell", type: "click", sel: "[data-sd-theme-cycle]" },
];

async function latency(browser) {
  const results = {};
  for (const a of ACTIONS) {
    const all = { frame: [], handle: [], lead: [] };
    const perRun = [];
    for (let run = 0; run < runs; run++) {
      const { ctx, page } = await open(browser, `${a.page}.html`, { wait: 1800 });
      await page.evaluate(ARM);
      const frames = [];
      for (let i = 0; i < reps; i++) {
        const sel = a.sels ? a.sels[i % a.sels.length] : a.sel;
        const loc = page.locator(`${sel}:visible`).first();
        await loc.scrollIntoViewIfNeeded({ timeout: 5000 }).catch((e) => {
          throw new Error(`${a.name}: ${sel} not visible on ${a.page}: ${e.message.split("\n")[0]}`);
        });
        const box = await loc.boundingBox();
        if (!box) throw new Error(`${a.name}: ${sel} has no box on ${a.page}`);
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        await page.mouse.move(x, y);
        await page.waitForTimeout(60);
        await page.evaluate((t) => window.__arm(t), a.type);
        if (a.mode === "press") {
          await page.mouse.down();
          await page.waitForTimeout(90);
          await page.mouse.up();
        } else {
          await page.mouse.down();
          await page.mouse.up();
        }
        const r = await page.evaluate(() => window.__r);
        frames.push(r.frame);
        all.frame.push(r.frame);
        all.handle.push(r.handle);
        all.lead.push(r.lead);
        if (a.after) await page.keyboard.press(a.after);
        await page.waitForTimeout(260);
      }
      perRun.push({ median: median(frames), p95: pct(frames, 0.95) });
      await ctx.close();
    }
    results[a.name] = { all, perRun };
  }
  const rows = ACTIONS.map((a) => {
    const r = results[a.name];
    return [a.name, `${f1(median(r.all.frame))}`, `${f1(pct(r.all.frame, 0.95))}`, spread(r.perRun.map((x) => x.median)), spread(r.perRun.map((x) => x.p95)), f1(median(r.all.handle)), f1(median(r.all.lead)), r.all.frame.length];
  });
  return {
    out:
      `### Interaction latency, input event to the second animation frame after it, ${throttle}x CPU throttle (ms)\n\nFrame = event timestamp to the second requestAnimationFrame callback after it, which runs just before that frame paints. Handle = capture-phase to window bubble-phase listener (all document handlers). Lead = the driver's dispatch of the event to the first listener; the events are synthetic, so it is not hardware input delay. ${runs} runs of ${reps} reps; per-run columns show median (min–max) across runs.\n\n` +
      table(["interaction", "median", "p95", "median per run", "p95 per run", "handle median", "lead median", "n"], rows) +
      "\n",
    json: results,
  };
}

async function sweep(page, cdp) {
  const { width, height } = page.viewportSize();
  const points = [];
  const cols = 20;
  const rowsN = 10;
  for (let r = 0; r < rowsN; r++) for (let c = 0; c < cols; c++) points.push([60 + (c * (width - 120)) / (cols - 1), 60 + (r * (height - 120)) / (rowsN - 1)]);
  return delta(cdp, async () => {
    for (const [x, y] of points) await page.mouse.move(x, y);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  });
}

const STYLE_PAGES = ["index", "chat", "shell", "lib-rows"];
async function styleCost(browser) {
  const results = {};
  for (const key of STYLE_PAGES) {
    const per = [];
    for (let i = 0; i < runs; i++) {
      const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
      await cdp.send("Performance.enable");
      const load = await delta(cdp, async () => {
        await page.goto(base + `${key}.html`, { waitUntil: "load" });
        await page.waitForTimeout(1500);
      });
      await page.waitForTimeout(500);
      const hover = await sweep(page, cdp);
      per.push({ load, hover });
      await ctx.close();
    }
    results[key] = per;
  }
  const rows = STYLE_PAGES.map((k) => {
    const p = results[k];
    return [k, spread(p.map((x) => x.load.style)), spread(p.map((x) => x.load.layout)), spread(p.map((x) => x.load.script)), spread(p.map((x) => x.hover.style)), spread(p.map((x) => x.hover.layout)), spread(p.map((x) => x.hover.total))];
  });
  return {
    out:
      `### Style and layout cost at ${throttle}x CPU throttle, ${runs} runs (ms, median and min–max)\n\nLoad = navigation until 1.5 s after load. Hover sweep = 200 mouse moves on a 20×10 grid over the viewport.\n\n` +
      table(["page", "load style", "load layout", "load script", "hover style", "hover layout", "hover total"], rows) +
      "\n",
    json: results,
  };
}

async function selectorTrace(browser) {
  const only = opt("pages", "chat,index").split(",");
  let out = `### Selector stats (Chrome trace, ${throttle}x throttle): rules that cost most over a page load plus a hover sweep\n\n`;
  const json = {};
  for (const key of only) {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
    await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-blink.debug", "blink"] });
    await page.goto(base + `${key}.html`, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    const { width, height } = page.viewportSize();
    for (let i = 0; i < 200; i++) await page.mouse.move(60 + ((i % 20) * (width - 120)) / 19, 60 + (Math.floor(i / 20) * (height - 120)) / 9);
    const buf = await browser.stopTracing();
    const events = JSON.parse(buf.toString("utf8")).traceEvents;
    const agg = new Map();
    let seen = 0;
    let recalc = 0;
    for (const e of events) {
      if (e.name === "UpdateLayoutTree" && e.dur) recalc += e.dur;
      const st = e.args?.selector_stats?.selector_timings;
      if (!st) continue;
      seen++;
      for (const t of st) {
        const cur = agg.get(t.selector) || { elapsed: 0, attempts: 0, matches: 0, reject: 0 };
        cur.elapsed += t.elapsed ?? t["elapsed (us)"] ?? 0;
        cur.attempts += t.match_attempts ?? 0;
        cur.matches += t.match_count ?? 0;
        cur.reject += t.fast_reject_count ?? 0;
        agg.set(t.selector, cur);
      }
    }
    const top = [...agg.entries()].sort((a, b) => b[1].elapsed - a[1].elapsed).slice(0, 15);
    const totalSel = [...agg.values()].reduce((t, v) => t + v.elapsed, 0);
    json[key] = { recalcUs: recalc, statsEvents: seen, top };
    out += `**${key}**: UpdateLayoutTree total ${(recalc / 1000).toFixed(1)} ms; ${seen} events with selector stats; selector time ${(totalSel / 1000).toFixed(1)} ms.\n\n`;
    if (top.length) out += table(["selector", "elapsed µs", "match attempts", "matches", "fast rejects"], top.map(([s, v]) => ["`" + s.replaceAll("|", "\\|").slice(0, 110) + "`", v.elapsed.toFixed(0), v.attempts, v.matches, v.reject])) + "\n\n";
    await ctx.close();
  }
  return { out, json };
}

const PERF_PAGES = opt("perf-pages", "index,chat,shell,lib-rows,lib-overlays");
async function perfPass() {
  const cols = ["load", "script", "layout", "style", "idle/3s", "scroll fps", "scroll p95", "scroll max", "theme", "themeWork", "heap MB"];
  const per = {};
  const failed = [];
  for (const pageKey of PERF_PAGES.split(",")) for (let i = 0; i < runs; i++) {
    const run = await new Promise((ok) => {
      const child = spawn(process.execPath, [join(root, "scripts", "perf.mjs"), base, "--headless", "--jobs", "1", "--throttle", String(throttle), "--pages", pageKey]);
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (d) => (stdout += d));
      child.stderr.on("data", (d) => (stderr += d));
      child.on("close", (status) => ok({ status, stdout, stderr }));
    });
    if (run.status !== 0) {
      failed.push(pageKey);
      continue;
    }
    const lines = run.stdout.split("\n");
    const at = lines.findIndex((l) => l.startsWith("page "));
    for (const l of lines.slice(at + 1).filter((x) => x.trim())) {
      const [page, ...nums] = l.trim().split(/\s+/);
      (per[page] ||= []).push(nums.map(Number));
    }
  }
  const out = Object.entries(per).map(([page, rs]) => [page, ...cols.map((_, c) => spread(rs.map((r) => r[c])))]);
  if (failed.length) process.exitCode = 1;
  const missing = failed.length ? `\nNo result for: ${failed.join(", ")} (scripts/perf.mjs exited non-zero).\n` : "";
  return {
    out: `### scripts/perf.mjs --headless, ${runs} runs, ${throttle}x throttle (ms of main-thread work unless noted; median and min–max)\n\n` + table(["page", ...cols], out) + "\n" + missing,
    json: per,
  };
}

const server = await serve();
let browser;
try {
  const parts = [];
  const json = {};
  const want = (n) => cmd === "all" || cmd === n;
  const emit = (name, r) => {
    parts.push(r.out);
    json[name] = r.json;
    console.log(r.out);
    if (outDir) {
      mkdirSync(outDir, { recursive: true });
      writeFileSync(join(outDir, `${name}.md`), r.out);
      writeFileSync(join(outDir, `${name}.json`), JSON.stringify(r.json));
    }
  };
  if (want("bytes")) emit("bytes", bytes());
  if (["init", "latency", "style", "trace"].some(want)) browser = await launch();
  if (want("init")) emit("init", await initCost(browser));
  if (want("style")) emit("style", await styleCost(browser));
  if (want("latency")) emit("latency", await latency(browser));
  if (want("trace")) emit("trace", await selectorTrace(browser));
  if (want("perf")) emit("perf", await perfPass());
  if (outDir && cmd === "all") writeFileSync(join(outDir, "all.md"), parts.join("\n"));
} finally {
  await browser?.close();
  server.close();
}
