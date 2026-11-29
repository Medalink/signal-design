export const page = "globe";

/** The routes globe draws, turns, selects, and a destroyed globe stops firing views. */
export default async function checkGlobe(page, where, fail) {
  const routes = page.locator("#globe-routes-canvas");
  await routes.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.sdGlobeDemo && window.sdGlobeDemo.canvas.width > 0, null, { timeout: 5000 });

  const pixels = await page.evaluate(() => {
    const canvas = window.sdGlobeDemo.canvas;
    const ctx = canvas.getContext("2d");
    const read = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
    return { mid: read(canvas.width >> 1, canvas.height >> 1), corner: read(2, 2) };
  });
  if (pixels.mid[3] !== 255 || pixels.corner[3] !== 0) fail(`${where} routes globe`, `disc pixels (mid ${pixels.mid}, corner ${pixels.corner})`);

  const lonBefore = await page.evaluate(() => window.sdGlobeDemo.globe.view.lon);
  let box = await routes.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  const lonAfter = await page.evaluate(() => window.sdGlobeDemo.globe.view.lon);
  if (lonAfter === lonBefore) fail(`${where} routes globe`, `drag (lon ${lonBefore} -> ${lonAfter})`);

  await page.evaluate(() => window.sdGlobeDemo.globe.flyTo({ lat: 51.5, lon: -0.1 }));
  await page.waitForFunction(
    () => {
      const v = window.sdGlobeDemo.globe.view;
      return Math.abs(v.lat - 51.5) < 0.5 && Math.abs((((v.lon + 0.1) % 360) + 540) % 360 - 180) < 0.5;
    },
    null,
    { timeout: 3000 },
  );
  const selected = await Promise.all([
    page.evaluate(() => new Promise((resolve) => {
      window.sdGlobeDemo.canvas.addEventListener("sd:globe-select", (event) => resolve(event.detail.id), { once: true });
      setTimeout(() => resolve(null), 3000);
    })),
    (async () => {
      box = await routes.boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    })(),
  ]).then(([id]) => id);
  if (selected !== "london") fail(`${where} routes globe`, `select (got ${JSON.stringify(selected)})`);
  const pressed = await page.evaluate(() => document.querySelector('[data-globe-point="london"]').getAttribute("aria-pressed"));
  if (pressed !== "true") fail(`${where} routes globe`, `list button aria-pressed (got ${pressed})`);

  const spinCanvas = page.locator('canvas[data-sd-globe="spin"]');
  await spinCanvas.scrollIntoViewIfNeeded();
  const views = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas[data-sd-globe="spin"]');
    const globe = window.sdGlobeDemo.spin;
    let count = 0;
    canvas.addEventListener("sd:globe-view", () => count++);
    globe.update({ spin: true });
    const start = performance.now();
    await new Promise((resolve) => {
      const poll = () => (count > 0 || performance.now() - start > 3000 ? resolve() : requestAnimationFrame(poll));
      poll();
    });
    const before = count;
    globe.destroy();
    await new Promise((resolve) => setTimeout(resolve, 400));
    return { before, after: count };
  });
  if (views.before === 0 || views.after !== views.before) fail(`${where} spin globe`, `destroy stops sd:globe-view (${views.before} -> ${views.after})`);
}
