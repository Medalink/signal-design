import { fileURLToPath } from "node:url";

export const page = "decor";

const SLICES = 10;
const NEEDED = 8;
const PAINT_TIMEOUT = 15000;
const POLL_TIMEOUT = 4000;
const STILL_MS = 400;

const API = fileURLToPath(new URL("../../src/js/index.js", import.meta.url)).replace(/\\/g, "/");

/** Every kind paints across its row, the engine leaves the host alone, text modes stack right, a row whose attribute is removed falls out before its canvas goes (and keeps the one canvas if the attribute returns), and a destroyed or reduced-motion decor draws nothing. */
export default async function checkDecor(page, where, fail) {
  const at = `${where} decor`;
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const until = (fn, arg, timeout = POLL_TIMEOUT) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
  const api = `${new URL(page.url()).origin}/@fs/${API}`;

  const kinds = await page.evaluate(() => [...document.querySelectorAll("#decor-grid [data-decor-kind]")].map((nav) => nav.dataset.decorKind));
  if (kinds.length !== 10) fail(at, `expected the ten kinds in the grid, found ${kinds.length}`);

  for (const kind of kinds) {
    const row = page.locator(`#decor-grid [data-decor-kind="${kind}"] [data-sd-decor]`);
    await row.scrollIntoViewIfNeeded();
    const covered = await page.evaluate(
      ({ kind, slices, needed, timeout }) =>
        new Promise((resolve) => {
          const canvas = document.querySelector(`#decor-grid [data-decor-kind="${kind}"] [data-sd-decor] > canvas.sd-decor`);
          if (!canvas) return resolve(-1);
          const ctx = canvas.getContext("2d");
          const seen = new Array(slices).fill(false);
          const start = performance.now();
          const poll = () => {
            if (canvas.width > 0) {
              const width = Math.floor(canvas.width / slices);
              for (let i = 0; i < slices; i++) {
                if (seen[i]) continue;
                const data = ctx.getImageData(i * width, 0, width, canvas.height).data;
                for (let p = 3; p < data.length; p += 4) {
                  if (data[p] > 0) {
                    seen[i] = true;
                    break;
                  }
                }
              }
            }
            const count = seen.filter(Boolean).length;
            if (count >= needed || performance.now() - start > timeout) return resolve(count);
            requestAnimationFrame(poll);
          };
          poll();
        }),
      { kind, slices: SLICES, needed: NEEDED, timeout: PAINT_TIMEOUT },
    );
    if (covered < NEEDED) fail(at, `${kind} painted ${covered < 0 ? "no canvas" : `${covered} of ${SLICES} slices`} across its row (need ${NEEDED})${covered < 0 ? "" : " (busy host; the job re-runs on a fresh page)"}`);
  }

  await page.locator("#decor-text-grid").scrollIntoViewIfNeeded();
  const stacking = await page.evaluate(() =>
    [...document.querySelectorAll("#decor-text-grid [data-sd-decor]")].map((host) => {
      const canvas = host.querySelector(":scope > canvas.sd-decor");
      const style = canvas && getComputedStyle(canvas);
      return { mode: host.dataset.sdDecorText, data: canvas?.dataset.text, z: style?.zIndex, position: style?.position, events: style?.pointerEvents, hostPosition: getComputedStyle(host).position, isolation: getComputedStyle(host).isolation, hidden: canvas?.getAttribute("aria-hidden") };
    }),
  );
  for (const row of stacking) {
    const want = row.mode === "front" ? "1" : "-1";
    if (row.data !== row.mode || row.z !== want) fail(at, `text ${row.mode}: canvas data-text ${row.data}, z-index ${row.z} (want ${row.mode}, ${want})`);
    if (row.position !== "absolute" || row.events !== "none" || row.hostPosition !== "relative" || row.isolation !== "isolate" || row.hidden !== "true") fail(at, `text ${row.mode}: canvas ${row.position}, pointer-events ${row.events}, aria-hidden ${row.hidden}; host ${row.hostPosition}, ${row.isolation}`);
  }
  const defaults = await page.evaluate(() => {
    const host = document.querySelector('#decor-grid [data-decor-kind="embers"] [data-sd-decor]');
    const canvas = host.querySelector(":scope > canvas.sd-decor");
    return { data: canvas.dataset.text, z: getComputedStyle(canvas).zIndex };
  });
  if (defaults.data !== "behind" || defaults.z !== "-1") fail(at, `a default decor is data-text ${defaults.data}, z-index ${defaults.z} (want behind, -1)`);

  const probe = await page.evaluate(async ({ api }) => {
    const { mountDecor, initDecor } = await import(api);
    const errors = [];
    const stage = document.createElement("div");
    stage.style.cssText = "position:fixed;inset:auto 0 0 0;z-index:9999;background:var(--sd-tone-1)";
    document.body.append(stage);
    const make = (attrs) => {
      const host = document.createElement("a");
      host.className = "sd-sidebar-link";
      host.setAttribute("href", "#decor-probe");
      host.setAttribute("aria-current", "page");
      host.innerHTML = "<span>probe text</span>";
      for (const [name, value] of Object.entries(attrs)) host.setAttribute(name, value);
      stage.append(host);
      return host;
    };
    const snapshot = (host) => JSON.stringify({ text: host.textContent, attrs: host.getAttributeNames().map((name) => [name, host.getAttribute(name)]), kids: [...host.children].filter((child) => !child.matches("canvas.sd-decor")).map((child) => child.outerHTML) });
    const out = {};

    const bogus = make({ "data-sd-decor": "bogus", "data-sd-decor-color": "nope", "data-sd-decor-text": "sideways", "data-sd-decor-tempo": "x", "data-sd-decor-density": "99" });
    const before = snapshot(bogus);
    initDecor();
    await new Promise((resolve) => setTimeout(resolve, 600));
    out.fallbackCanvas = bogus.querySelectorAll(":scope > canvas.sd-decor").length;
    out.fallbackText = bogus.querySelector(":scope > canvas.sd-decor")?.dataset.text;
    out.unchanged = snapshot(bogus) === before;
    out.hostStyle = bogus.getAttribute("style");

    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    bogus.removeAttribute("data-sd-decor");
    await wait(50);
    out.fallingCanvas = bogus.querySelectorAll(":scope > canvas.sd-decor").length;
    for (let waited = 0; waited < 3000 && bogus.querySelector("canvas"); waited += 50) await wait(50);
    out.removedByAttribute = !bogus.querySelector("canvas");

    const again = make({ "data-sd-decor": "" });
    await wait(300);
    const first = again.querySelector(":scope > canvas.sd-decor");
    again.removeAttribute("data-sd-decor");
    await wait(100);
    again.setAttribute("data-sd-decor", "");
    await wait(800);
    out.resumedSameCanvas = !!first && again.querySelector(":scope > canvas.sd-decor") === first && again.querySelectorAll("canvas").length === 1;

    const mounted = make({});
    const own = mountDecor(mounted, { kind: "snow" });
    out.created = mounted.querySelectorAll(":scope > canvas.sd-decor").length;
    own.destroy();
    out.destroyed = mounted.querySelectorAll("canvas").length;
    out.after = snapshot(mounted);

    const given = make({});
    const canvas = document.createElement("canvas");
    canvas.className = "sd-decor";
    given.append(canvas);
    const attrsBefore = canvas.getAttributeNames().join();
    const mine = mountDecor(given, { kind: "march", canvas });
    mine.update({ tempo: 2, text: "front" });
    out.givenAttrs = canvas.getAttributeNames().filter((name) => name !== "width" && name !== "height").join() === attrsBefore;
    mine.destroy();
    out.givenKept = canvas.isConnected;

    stage.remove();
    return out;
  }, { api });
  if (probe.fallbackCanvas !== 1 || probe.fallbackText !== "behind") fail(at, `an unknown kind, color, text, tempo and density did not fall back to one canvas (canvases ${probe.fallbackCanvas}, data-text ${probe.fallbackText})`);
  if (!probe.unchanged || probe.hostStyle !== null) fail(at, `the engine changed the host's text, attributes or children (style ${probe.hostStyle})`);
  if (probe.fallingCanvas !== 1) fail(at, `removing data-sd-decor left ${probe.fallingCanvas} canvases 50 ms later (want the one canvas still falling out)`);
  if (!probe.removedByAttribute) fail(at, "removing data-sd-decor left the canvas after its exit");
  if (!probe.resumedSameCanvas) fail(at, "setting data-sd-decor again during the exit did not keep the same single canvas");
  if (probe.created !== 1 || probe.destroyed !== 0) fail(at, `mountDecor made ${probe.created} canvas(es), and ${probe.destroyed} remain after destroy()`);
  if (!probe.givenAttrs || !probe.givenKept) fail(at, `a given canvas was ${probe.givenAttrs ? "" : "given attributes and "}${probe.givenKept ? "kept" : "removed"} (want untouched and kept)`);

  const frozen = (selector) => page.evaluate((selector) => document.querySelector(selector).toDataURL(), selector);
  const row = '#decor-grid [data-decor-kind="embers"] [data-sd-decor] > canvas.sd-decor';
  await page.locator('#decor-grid [data-decor-kind="embers"]').scrollIntoViewIfNeeded();
  const first = await frozen(row);
  const moving = await until((first) => document.querySelector("#decor-grid [data-decor-kind=embers] [data-sd-decor] > canvas.sd-decor").toDataURL() !== first, first);
  if (!moving) fail(at, "the embers row did not animate");

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(100);
  const hiddenAt = await frozen(row);
  await page.waitForTimeout(STILL_MS);
  if ((await frozen(row)) !== hiddenAt) fail(at, "the embers row kept animating while the page was hidden");
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const resumed = await until((hiddenAt) => document.querySelector("#decor-grid [data-decor-kind=embers] [data-sd-decor] > canvas.sd-decor").toDataURL() !== hiddenAt, hiddenAt);
  if (!resumed) fail(at, "the embers row did not resume when the page was shown again");

  const fills = () =>
    page.evaluate(() => {
      const raised = document.createElement("div");
      raised.style.background = "var(--sd-raised)";
      document.body.append(raised);
      const want = getComputedStyle(raised).backgroundColor;
      raised.remove();
      return [...document.querySelectorAll("#decor-grid [data-sd-decor]")].map((host) => {
        const canvas = host.querySelector(":scope > canvas.sd-decor");
        const ctx = canvas.getContext("2d");
        const painted = ctx.getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) => index % 4 === 3 && value > 0);
        return { fill: getComputedStyle(host).backgroundColor, want, display: getComputedStyle(canvas).display, painted };
      });
    });
  const live = await fills();
  if (live.some((row) => row.fill === row.want || row.display === "none")) fail(at, `with motion allowed a decorated row keeps its raised fill or hides its canvas: ${JSON.stringify(live[0])}`);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await until(() => [...document.querySelectorAll("#decor-grid [data-sd-decor] > canvas.sd-decor")].every((canvas) => getComputedStyle(canvas).display === "none"));
  await page.waitForTimeout(STILL_MS);
  const reduced = await fills();
  if (reduced.some((row) => row.fill !== row.want || row.display !== "none" || row.painted)) fail(at, `under reduced motion the raised fill must show with no canvas painted: ${JSON.stringify(reduced.find((row) => row.fill !== row.want || row.display !== "none" || row.painted))}`);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const back = await until(() => {
    const canvas = document.querySelector("#decor-grid [data-decor-kind=embers] [data-sd-decor] > canvas.sd-decor");
    return getComputedStyle(canvas).display !== "none" && canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) => index % 4 === 3 && value > 0);
  });
  if (!back) fail(at, "the embers row did not draw again after reduced motion ended");

  await checkLeavesPile(page, at, fail, until);
  await checkConfettiAvoid(page, at, fail, until);
  await checkMeshColor(page, at, fail, until);
  await checkPrediction(page, at, fail, until, api);

  if (errors.length) fail(at, `page errors: ${errors.slice(0, 3).join("; ")}`);
}

const LEAVES = '#decor-grid [data-decor-kind="leaves"] [data-sd-decor]';
const CONFETTI = '#decor-grid [data-decor-kind="confetti"] [data-sd-decor]';
const MESH = '#decor-grid [data-decor-kind="mesh"] [data-sd-decor]';

const setAttribute = (page, selector, name, value) =>
  page.evaluate(([selector, name, value]) => {
    const host = document.querySelector(selector);
    if (value === null) host.removeAttribute(name);
    else host.setAttribute(name, value);
  }, [selector, name, value]);

const painted = (page, selector, from, frames, floor) =>
  page.evaluate(
    ({ selector, from, frames, floor }) =>
      new Promise((resolve) => {
        const host = document.querySelector(selector);
        const canvas = host.querySelector(":scope > canvas.sd-decor");
        const css = canvas.getBoundingClientRect();
        const scale = canvas.width / css.width;
        let box = { x: 0, y: 0, w: canvas.width, h: canvas.height };
        if (from === "bottom") box = { x: 0, y: Math.floor(canvas.height * 0.8), w: canvas.width, h: canvas.height - Math.floor(canvas.height * 0.8) };
        if (from === "label") {
          const range = document.createRange();
          range.selectNodeContents([...host.childNodes].find((node) => node.nodeType === 3 && node.nodeValue.trim()));
          const text = range.getBoundingClientRect();
          const icon = host.querySelector("svg").getBoundingClientRect();
          const inset = (text.bottom - text.top) * 0.15;
          box = { x: Math.round((icon.left - css.left) * scale), y: Math.round((text.top + inset - css.top) * scale), w: Math.round((text.right - icon.left) * scale), h: Math.round((text.bottom - text.top - 2 * inset) * scale) };
        }
        const ctx = canvas.getContext("2d");
        let total = 0;
        let seen = 0;
        const step = () => {
          const data = ctx.getImageData(box.x, box.y, box.w, box.h).data;
          for (let p = 3; p < data.length; p += 4) if (data[p] > floor) total++;
          if (++seen >= frames) return resolve(total / seen);
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    { selector, from, frames, floor },
  );

async function checkLeavesPile(page, at, fail, until) {
  await page.locator(LEAVES).scrollIntoViewIfNeeded();
  await setAttribute(page, LEAVES, "data-sd-decor-pile", null);
  let held = 0;
  let prev = 0;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const now = await painted(page, LEAVES, "bottom", 20, 64);
    held = Math.max(held, now);
    if (held >= 250 && now - prev < 25) break;
    prev = now;
  }
  if (held < 250) fail(at, `leaves at the default pile held ${Math.round(held)} painted pixels in the bottom fifth after 15 s (need 250)`);
  await setAttribute(page, LEAVES, "data-sd-decor-pile", "0");
  await page.waitForTimeout(3000);
  let bare = Infinity;
  for (let i = 0; i < 5; i++) {
    bare = Math.min(bare, await painted(page, LEAVES, "bottom", 20, 64));
    await page.waitForTimeout(500);
  }
  if (bare > held * 0.5) fail(at, `leaves at pile 0 held ${Math.round(bare)} painted pixels in the bottom fifth against ${Math.round(held)} at the default (want under half)`);
  await setAttribute(page, LEAVES, "data-sd-decor-pile", null);
}

async function checkConfettiAvoid(page, at, fail, until) {
  await page.locator(CONFETTI).scrollIntoViewIfNeeded();
  await setAttribute(page, CONFETTI, "data-sd-decor-avoid", "0");
  let across = 0;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    across = await painted(page, CONFETTI, "label", 60, 24);
    if (across >= 8) break;
  }
  if (across < 8) fail(at, `confetti at avoid 0 painted ${across.toFixed(1)} pixels per frame inside the label (need 8)`);
  await setAttribute(page, CONFETTI, "data-sd-decor-avoid", "3");
  await page.waitForTimeout(4000);
  const kept = await painted(page, CONFETTI, "label", 120, 24);
  if (kept > across * 0.1) fail(at, `confetti at avoid 3 painted ${kept.toFixed(1)} pixels per frame inside the label against ${across.toFixed(1)} at avoid 0 (want under a tenth)`);
  await setAttribute(page, CONFETTI, "data-sd-decor-avoid", null);
}

async function checkMeshColor(page, at, fail, until) {
  await page.locator(MESH).scrollIntoViewIfNeeded();
  const share = (selector, rule) =>
    page.evaluate(
      ({ selector, rule }) => {
        const host = document.querySelector(selector);
        const canvas = host.querySelector(":scope > canvas.sd-decor");
        const [r, g, b] = getComputedStyle(host).color.match(/[\d.]+/g).map(Number);
        const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
        let seen = 0;
        let match = 0;
        for (let p = 0; p < data.length; p += 4) {
          if (data[p + 3] < 40) continue;
          seen++;
          const same = Math.abs(data[p] - r) < 12 && Math.abs(data[p + 1] - g) < 12 && Math.abs(data[p + 2] - b) < 12;
          const tinted = data[p] - data[p + 2] > 40;
          if (rule === "element" ? same : tinted) match++;
        }
        return seen < 20 ? -1 : match / seen;
      },
      { selector, rule },
    );
  await setAttribute(page, MESH, "data-sd-decor-color", null);
  const settled = await until(
    (selector) => {
      const canvas = document.querySelector(`${selector} > canvas.sd-decor`);
      return canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) => index % 4 === 3 && value > 40);
    },
    MESH,
    10000,
  );
  if (!settled) fail(at, "mesh with no color named painted nothing");
  const own = await share(MESH, "element");
  if (own < 0.8) fail(at, `mesh with no color named painted ${own < 0 ? "almost nothing" : `${Math.round(own * 100)}% of its pixels`} in the host's text color (want 80%)`);
  await setAttribute(page, MESH, "data-sd-decor-color", "radiance");
  await page.waitForTimeout(1500);
  const glow = await share(MESH, "tinted");
  if (glow < 0.05) fail(at, `mesh with data-sd-decor-color="radiance" painted ${glow < 0 ? "almost nothing" : `${Math.round(glow * 100)}% orange-tinted pixels`} (want at least 5%)`);
  await setAttribute(page, MESH, "data-sd-decor-color", null);
}

async function checkPrediction(page, at, fail, until, api) {
  const embers = '#decor-grid [data-decor-kind="embers"]';
  const host = `${embers} [data-sd-decor]`;
  await page.locator(embers).scrollIntoViewIfNeeded();
  const box = await page.locator(host).boundingBox();
  const aside = { x: 4, y: 4 };
  await page.mouse.move(aside.x, aside.y);
  for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + (box.width * i) / 9, box.y + box.height / 2);
  const marked = await until((selector) => document.querySelector(selector).hasAttribute("data-sd-predicted"), host);
  if (!marked) fail(at, "hovering a decorated host did not mark it data-sd-predicted");
  await page.mouse.move(aside.x, aside.y);
  const cleared = await until((selector) => !document.querySelector(selector).hasAttribute("data-sd-predicted"), host);
  if (!cleared) fail(at, "moving off a decorated host left data-sd-predicted on it");
  await page.evaluate((selector) => document.querySelector(selector).closest("nav").setAttribute("data-sd-predict", "off"), host);
  for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + (box.width * i) / 9, box.y + box.height / 2);
  await page.waitForTimeout(700);
  if (await page.evaluate((selector) => document.querySelector(selector).hasAttribute("data-sd-predicted"), host)) fail(at, 'a decorated host under data-sd-predict="off" was predicted');
  await page.evaluate((selector) => document.querySelector(selector).closest("nav").removeAttribute("data-sd-predict"), host);
  await page.mouse.move(aside.x, aside.y);

  const out = await page.evaluate(async ({ api }) => {
    const { mountDecor } = await import(api);
    const stage = document.createElement("div");
    stage.style.cssText = "position:fixed;left:0;bottom:0;width:300px;z-index:9999;background:var(--sd-tone-1)";
    document.body.append(stage);
    const make = (given) => {
      const row = document.createElement("a");
      row.className = "sd-sidebar-link";
      row.setAttribute("href", "#decor-probe");
      row.setAttribute("aria-current", "page");
      row.innerHTML = "<span>probe text</span>";
      stage.append(row);
      const options = { kind: "march", color: "element", text: "behind" };
      if (given) {
        row.setAttribute("data-probe", "canvas-only");
        const canvas = document.createElement("canvas");
        canvas.className = "sd-decor";
        row.append(canvas);
        options.canvas = canvas;
      }
      handles.push(mountDecor(row, options));
      return row;
    };
    const handles = [];
    window.__decorProbe = { stage, handles };
    const lit = make(false);
    const plain = make(false);
    make(true);
    const canvasOf = (row) => row.querySelector(":scope > canvas.sd-decor");
    const names = (row) => row.getAttributeNames().join();
    const before = [names(lit), names(plain)];
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    for (let waited = 0; waited < 200 && !(canvasOf(lit).getContext("2d").getImageData(0, 0, canvasOf(lit).width, canvasOf(lit).height).data.some((v, i) => i % 4 === 3 && v > 8)); waited++) await frame();
    const probe = (row) => {
      const canvas = canvasOf(row);
      const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      let first = -1;
      for (let y = 0; first < 0 && y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) if (data[(y * canvas.width + x) * 4 + 3] > 8) first = y;
      let cos = 0;
      let sin = 0;
      const peaks = [];
      let peak = 0;
      const period = 14 * (canvas.width / canvas.getBoundingClientRect().width);
      for (let x = 0; x < canvas.width; x++) {
        const a = data[(first * canvas.width + x) * 4 + 3];
        cos += a * Math.cos((2 * Math.PI * x) / period);
        sin += a * Math.sin((2 * Math.PI * x) / period);
        if (a > 8) peak = Math.max(peak, a);
        else if (peak) {
          peaks.push(peak);
          peak = 0;
        }
      }
      peaks.sort((p, q) => p - q);
      return { phase: Math.atan2(sin, cos), mass: peaks[Math.floor(peaks.length / 4)] ?? 0 };
    };
    const run = async (ms) => {
      const start = performance.now();
      const state = [lit, plain].map((row) => ({ row, turns: 0, last: probe(row).phase, first: null, masses: [] }));
      state.forEach((s) => (s.first = s.last));
      let t1 = start;
      while (performance.now() - start < ms) {
        await frame();
        t1 = performance.now();
        for (const s of state) {
          const now = probe(s.row);
          let step = now.phase - s.last;
          if (step > Math.PI) step -= 2 * Math.PI;
          if (step < -Math.PI) step += 2 * Math.PI;
          s.turns += step;
          s.last = now.phase;
          s.masses.push(now.mass);
        }
      }
      const seconds = (t1 - start) / 1000;
      const [a, b] = state.map((s) => ({ speed: Math.abs(s.turns) / seconds, mass: s.masses.reduce((x, y) => x + y, 0) / s.masses.length }));
      return { speedRatio: a.speed / b.speed, massRatio: a.mass / b.mass };
    };
    const out = {};
    out.rest = await run(800);
    lit.setAttribute("data-sd-predicted", "");
    lit.dispatchEvent(new CustomEvent("sd:predict", { bubbles: true, detail: { via: "path", eta: 120 } }));
    await new Promise((resolve) => setTimeout(resolve, 400));
    out.held = await run(800);
    lit.removeAttribute("data-sd-predicted");
    await new Promise((resolve) => setTimeout(resolve, 1000));
    out.after = await run(800);
    out.written = [names(lit), names(plain)].join("|") !== before.join("|");
    return out;
  }, { api });
  if (out.rest.speedRatio < 0.8 || out.rest.speedRatio > 1.25) fail(at, `two identical marches ran at different paces before any prediction (ratio ${out.rest.speedRatio.toFixed(2)})`);
  if (out.held.speedRatio < 1.35) fail(at, `a predicted decorated host ran ${out.held.speedRatio.toFixed(2)} times as fast as its twin (want at least 1.35)`);
  if (out.held.massRatio < 1.2) fail(at, `a predicted decorated host drew its baseline dots ${out.held.massRatio.toFixed(2)} times as bright as its twin (want at least 1.2)`);
  if (out.after.speedRatio < 0.8 || out.after.speedRatio > 1.25 || out.after.massRatio < 0.8 || out.after.massRatio > 1.25) fail(at, `a decorated host did not settle back after data-sd-predicted left (pace ${out.after.speedRatio.toFixed(2)}, ink ${out.after.massRatio.toFixed(2)})`);
  if (out.written) fail(at, "the engine changed a host's attributes while it sped up for a prediction");

  const spot = await page.locator('[data-probe="canvas-only"]').boundingBox();
  await page.mouse.move(aside.x, aside.y);
  for (let i = 1; i <= 8; i++) await page.mouse.move(spot.x + (spot.width * i) / 9, spot.y + spot.height / 2);
  const reactMarked = await until(() => document.querySelector('[data-probe="canvas-only"]').hasAttribute("data-sd-predicted"), null);
  if (!reactMarked) fail(at, "hovering a host that only holds a canvas.sd-decor did not mark it data-sd-predicted");
  await page.mouse.move(aside.x, aside.y);
  await page.evaluate(() => {
    for (const handle of window.__decorProbe.handles) handle.destroy();
    window.__decorProbe.stage.remove();
    delete window.__decorProbe;
  });
}
