import { fileURLToPath } from "node:url";

export const page = "decor";

const SLICES = 10;
const NEEDED = 8;
const PAINT_TIMEOUT = 15000;
const POLL_TIMEOUT = 4000;
const STILL_MS = 400;

const API = fileURLToPath(new URL("../../src/js/index.js", import.meta.url)).replace(/\\/g, "/");

/** Every kind paints across its row, the engine leaves the host alone, text modes stack right, and a destroyed or reduced-motion decor draws nothing. */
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
    if (covered < NEEDED) fail(at, `${kind} painted ${covered < 0 ? "no canvas" : `${covered} of ${SLICES} slices`} across its row (need ${NEEDED})`);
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

    bogus.removeAttribute("data-sd-decor");
    await new Promise((resolve) => setTimeout(resolve, 300));
    out.removedByAttribute = !bogus.querySelector("canvas");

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
  if (!probe.removedByAttribute) fail(at, "removing data-sd-decor left the canvas");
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

  if (errors.length) fail(at, `page errors: ${errors.slice(0, 3).join("; ")}`);
}
