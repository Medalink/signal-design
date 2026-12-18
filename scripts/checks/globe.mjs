export const page = "globe";

/** The routes globe draws, turns and selects; the command globe projects, measures and sweeps; a destroyed globe stops firing views. */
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

  const command = page.locator("#globe-command-canvas");
  await command.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.sdGlobeDemo.commandCanvas.width > 0, null, { timeout: 5000 });
  const measured = await page.evaluate(async () => {
    const { command, commandCanvas: canvas } = window.sdGlobeDemo;
    const ctx = canvas.getContext("2d");
    const read = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
    const geometry = command.geometry();
    const view = command.view;
    const centre = command.projectLatLon(view.lat, view.lon);
    const threat = command.project("node-0842");
    const far = command.projectLatLon(-view.lat, view.lon + 180);
    const swept = await new Promise((resolve) => {
      const start = performance.now();
      command.sweep({ lat: -9, lon: -62, duration: 300, onComplete: () => resolve(performance.now() - start) });
      setTimeout(() => resolve(null), 3000);
    });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return {
      geometry,
      expected: (Math.min(canvas.clientWidth, canvas.clientHeight) / 2) * 0.92 * view.zoom,
      size: [canvas.clientWidth, canvas.clientHeight],
      centre,
      threat,
      far,
      unknown: command.project("nope"),
      swept,
      mid: read(canvas.width >> 1, canvas.height >> 1),
      corner: read(2, 2),
    };
  });
  const near = (a, b) => Math.abs(a - b) < 1;
  const { geometry, centre, threat, far } = measured;
  if (!near(geometry.radius, measured.expected) || geometry.width !== measured.size[0] || !near(geometry.cx, measured.size[0] / 2)) {
    fail(`${where} command globe`, `geometry() ${JSON.stringify(geometry)} for a ${measured.size} canvas (radius ${measured.expected})`);
  }
  if (!centre.visible || !near(centre.x, geometry.cx) || !near(centre.y, geometry.cy)) fail(`${where} command globe`, `projectLatLon(view centre) ${JSON.stringify(centre)}`);
  if (far.visible) fail(`${where} command globe`, `projectLatLon(antipode) visible ${JSON.stringify(far)}`);
  if (!threat?.visible || Math.hypot(threat.x - geometry.cx, threat.y - geometry.cy) > geometry.radius) fail(`${where} command globe`, `project("node-0842") ${JSON.stringify(threat)}`);
  if (measured.unknown !== null) fail(`${where} command globe`, `project(unknown id) ${JSON.stringify(measured.unknown)}`);
  if (measured.swept === null) fail(`${where} command globe`, "sweep() onComplete never ran");
  if (measured.mid[3] !== 255 || measured.corner[3] !== 0) fail(`${where} command globe`, `atmosphere disc pixels (mid ${measured.mid}, corner ${measured.corner})`);

  const motion = await page.evaluate(async () => {
    const { command, commandCanvas: canvas } = window.sdGlobeDemo;
    const ctx = canvas.getContext("2d");
    const snapshot = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const view = command.view;
    const before = snapshot();
    await new Promise((resolve) => setTimeout(resolve, 500));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = snapshot();
    let changed = 0;
    for (let i = 0; i < before.length; i += 4) if (before[i] !== after[i] || before[i + 1] !== after[i + 1] || before[i + 2] !== after[i + 2] || before[i + 3] !== after[i + 3]) changed++;
    const still = command.view;
    return { changed, still: still.lat === view.lat && still.lon === view.lon && still.zoom === view.zoom };
  });
  if (!motion.still || motion.changed < 20) fail(`${where} command globe`, `streams and ring ripple advance on a still view (${motion.changed} pixels changed, view still ${motion.still})`);

  const spinCanvas = page.locator('canvas[data-sd-globe="spin"]');
  await spinCanvas.scrollIntoViewIfNeeded();
  const views = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas[data-sd-globe="spin"]');
    const globe = window.sdGlobeDemo.spin;
    let count = 0;
    canvas.addEventListener("sd:globe-view", () => count++);
    globe.update({ spin: true });
    const lonStart = globe.view.lon;
    const start = performance.now();
    await new Promise((resolve) => {
      const poll = () => (Math.abs(globe.view.lon - lonStart) > 1 || performance.now() - start > 3000 ? resolve() : requestAnimationFrame(poll));
      poll();
    });
    const turned = Math.abs(globe.view.lon - lonStart);
    const before = count;
    globe.destroy();
    await new Promise((resolve) => setTimeout(resolve, 400));
    return { turned, before, after: count };
  });
  if (views.turned <= 1) fail(`${where} spin globe`, `spin turns view.lon (moved ${views.turned.toFixed(3)} degrees in 3 s)`);
  if (views.before === 0 || views.after !== views.before) fail(`${where} spin globe`, `destroy stops sd:globe-view (${views.before} -> ${views.after})`);
}
