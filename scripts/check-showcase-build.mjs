/**
 * The production showcase build, as GitHub Pages serves it.
 *
 *   node scripts/check-showcase-build.mjs
 *
 * The dev server keeps every import, so only a build shows what a bundler
 * drops (the package marks only CSS as side-effect free). This builds the
 * showcase with SHOWCASE_BASE=/signal-design/ into a temp dir, serves it under
 * that subpath, and opens every page in Chromium. Example pages must have the
 * showcase bar with the Mock badge, the overview and library pages the doc
 * topbar with its Theme popover and no bar, and nothing may log a console
 * error or fail to load. Each page opens with and without its .html.
 *
 * It also fails a page that can load, statically or through a dynamic import,
 * a chunk holding a script another page loads from its HTML. The package
 * marks its JS side-effect free, so the bundler is free to place a page's own
 * script in a chunk other pages share; the home page once loaded the Stream
 * example's script that way and ran a second init().
 */
import { createReadStream, existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build } from "vite";
import { ALL, EXAMPLES, HOME, keyOf } from "../showcase/pages.js";
import { TRANSIENT_ATTEMPTS, transient } from "./transient.mjs";

const BASE = "/signal-design/";
const showcase = fileURLToPath(new URL("../showcase/", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".woff": "font/woff", ".svg": "image/svg+xml", ".json": "application/json" };

let failures = 0;
const fail = (where, message) => {
  failures++;
  console.log(`FAIL ${where}: ${message}`);
};

const out = mkdtempSync(join(tmpdir(), "signal-showcase-"));
let server;
let browser;
try {
  const started = Date.now();
  process.env.SHOWCASE_BASE = BASE;
  const chunks = new Map();
  const pageScripts = new Map();
  const slash = (id) => id.replaceAll("\\", "/");
  const collect = {
    name: "collect-chunks",
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        chunks.set(chunk.fileName, chunk);
        if (!chunk.facadeModuleId?.endsWith(".html")) continue;
        const info = this.getModuleInfo(chunk.facadeModuleId);
        const scripts = [...info.importedIds, ...info.dynamicallyImportedIds].map(slash).filter((id) => id.endsWith(".js"));
        pageScripts.set(slash(chunk.facadeModuleId).split("/showcase/").pop(), new Set(scripts));
      }
    },
  };
  await build({ root: showcase, configFile: resolve(showcase, "vite.config.js"), logLevel: "warn", plugins: [collect], build: { outDir: out, emptyOutDir: true } });
  console.log(`ok   built the showcase under ${BASE} in ${((Date.now() - started) / 1000).toFixed(1)}s`);

  for (const chunk of chunks.values()) {
    if (!chunk.facadeModuleId?.endsWith(".html")) continue;
    const page = slash(chunk.facadeModuleId).split("/showcase/").pop();
    const own = pageScripts.get(page);
    const foreign = new Set([...pageScripts].filter(([other]) => other !== page).flatMap(([, ids]) => [...ids]).filter((id) => !own.has(id)));
    const reached = new Set();
    const reach = (file) => {
      if (reached.has(file)) return;
      reached.add(file);
      for (const next of [...chunks.get(file).imports, ...chunks.get(file).dynamicImports]) reach(next);
    };
    reach(chunk.fileName);
    for (const file of reached) {
      const strays = chunks.get(file).moduleIds.map(slash).filter((id) => foreign.has(id));
      if (strays.length) fail(page, `can load ${file}, which holds another page's script: ${strays.map((id) => id.split("/showcase/").pop()).join(", ")}`);
    }
  }

  // GitHub Pages: files as they are, a missing .html added, a directory to its index.html.
  const resolveFile = (pathname) => {
    if (!pathname.startsWith(BASE)) return null;
    const rel = normalize(decodeURIComponent(pathname.slice(BASE.length)));
    if (rel.startsWith("..")) return null;
    const file = join(out, rel);
    for (const candidate of [file, `${file}.html`, join(file, "index.html")]) {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
    }
    return null;
  };
  server = createServer((req, res) => {
    const file = resolveFile(new URL(req.url, "http://localhost").pathname);
    if (!file) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const origin = `http://127.0.0.1:${server.address().port}`;

  browser = await chromium.launch();
  const visit = async (path, check, attempt = 1) => {
    const where = `${BASE}${path}`;
    const page = await browser.newPage();
    const problems = [];
    page.on("console", (m) => m.type() === "error" && problems.push(`console error: ${m.text()}`));
    page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
    page.on("requestfailed", (r) => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText ?? "unknown error"})`));
    try {
      await page.goto(`${origin}${BASE}${path}`, { waitUntil: "networkidle" });
      problems.push(...(await check(page)));
    } catch (error) {
      problems.push(error.message.split("\n")[0]);
    } finally {
      await page.close();
    }
    if (attempt < TRANSIENT_ATTEMPTS && problems.length && problems.every((problem) => transient.test(problem))) {
      console.warn(`Retrying ${where} after ${problems[0]} (attempt ${attempt + 1}/${TRANSIENT_ATTEMPTS})`);
      return visit(path, check, attempt + 1);
    }
    for (const problem of problems) fail(where, problem);
    if (!problems.length) console.log(`ok   ${where}`);
  };

  // Example pages carry the showcase bar; the overview and library pages carry the doc topbar with its Theme popover and no bar.
  const barOf = (entry) => async (page) => {
    const example = EXAMPLES.includes(entry);
    await page.waitForSelector(example ? ".vp-bar" : "#doc-appearance [data-sd-theme]", { state: "attached", timeout: 3000 }).catch(() => {});
    const bar = await page.evaluate(() => ({
      bars: document.querySelectorAll(".vp-bar").length,
      kind: document.querySelector(".vp-bar")?.dataset.kind,
      badge: document.querySelector(".vp-bar .sd-badge")?.textContent,
      title: document.querySelector(".vp-title")?.textContent,
      current: document.querySelector('#vp-pages [aria-current="page"]')?.getAttribute("href"),
      topbar: document.querySelectorAll(".doc-topbar").length,
      themes: document.querySelectorAll("#doc-appearance [data-sd-theme]").length,
      palette: !!document.getElementById("nav-palette"),
    }));
    const problems = [];
    if (example) {
      if (bar.kind !== "mock") problems.push(`bar kind ${bar.kind}`);
      if (bar.badge !== "Mock") problems.push(`Mock badge reads ${JSON.stringify(bar.badge)}`);
      if (bar.title !== entry.title) problems.push(`bar title ${JSON.stringify(bar.title)}, want ${entry.title}`);
      if (bar.current !== `./${entry.file}`) problems.push(`pages menu marks ${bar.current} as current, want ./${entry.file}`);
      if (bar.topbar) problems.push("example page has a doc topbar");
    } else {
      if (bar.bars) problems.push("library page mounts the showcase bar");
      if (bar.topbar !== 1) problems.push(`${bar.topbar} doc topbars, want 1`);
      if (bar.themes !== 4) problems.push(`Theme popover has ${bar.themes} theme buttons, want 4`);
      if (!bar.palette) problems.push("no #nav-palette");
    }
    return problems;
  };
  for (const entry of ALL) {
    await visit(entry.file, barOf(entry));
    // GitHub Pages also serves a page without its .html, and the folder root as the overview.
    await visit(entry === HOME ? "" : keyOf(entry), barOf(entry));
  }
} finally {
  await browser?.close();
  await new Promise((done) => (server ? server.close(done) : done()));
  rmSync(out, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} failure(s)` : "\nall checks passed");
process.exit(failures ? 1 : 0);
