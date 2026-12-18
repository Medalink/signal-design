export const page = "pinmap";

export default async function checkPinmap(page, where, fail) {
  const map = page.locator("#pinmap-map");
  const processor = map.locator('[data-pin-id="processor"]');
  const memory = map.locator('[data-pin-id="memory"]');
  const toggle = page.locator("#pinmap-calibrate");
  const selected = map.locator('[aria-pressed="true"]');
  const events = await page.evaluateHandle(() => {
    const log = [];
    for (const type of ["select", "move", "change"]) {
      document.addEventListener("sd:pinmap-" + type, ({ detail: { spot, ...detail } }) => {
        log.push({ type, ...detail, matches: spot.dataset.pinId === detail.id });
      });
    }
    return log;
  });
  const take = () => events.evaluate((log) => log.splice(0));
  const check = (ok, message) => {
    if (!ok) fail(where + " pin map", message);
  };

  await map.locator("img").evaluate((img) => img.decode());
  await memory.click();
  const clicks = await take();
  check(await selected.count() === 1 && await selected.getAttribute("data-pin-id") === "memory", "single selection");
  check(clicks.length === 1 && clicks[0].type === "select" && clicks[0].matches && clicks[0].id === "memory", "selection event");
  await toggle.focus();
  await page.keyboard.press("Tab");
  check(await processor.evaluate((spot) => spot.matches(":focus-visible")), "keyboard focus");
  await page.keyboard.press("Enter");
  check(await processor.getAttribute("aria-pressed") === "true", "keyboard selection");
  await take();
  await processor.press("ArrowRight");
  check(!(await take()).length, "arrows outside calibration changed the map");

  await toggle.check();
  await processor.press("ArrowRight");
  await processor.press("Shift+ArrowDown");
  const keys = await take();
  check(keys.map((e) => e.type).join() === "move,change,move,change" && keys[1].x === 24.5 && keys[3].y === 19, "nudge steps and commits");
  check((await page.locator("#pinmap-coordinates").textContent()).includes("24.5%"), "live position");

  await map.scrollIntoViewIfNeeded();
  const box = await map.boundingBox();
  async function drag(target, dx, dy) {
    const rect = await target.boundingBox();
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx * box.width, y + dy * box.height, { steps: 5 });
    await page.mouse.up();
    const log = (await take()).filter((e) => e.type !== "select");
    check(log[0]?.type === "move" && log.at(-1)?.type === "change" && log.filter((e) => e.type === "change").length === 1 && log.every((e) => e.matches), "drag events");
    return log.at(-1) ?? {};
  }
  const moved = await drag(processor, -0.4, 0.08);
  check(moved.x === 0 && Math.abs(moved.y - 27) < 1 && moved.w === 24, "captured drag clamps at the left edge");
  const resized = await drag(processor.locator(".sd-pinmap-handle"), 0.1, 0.1);
  check(resized.x === 0 && Math.abs(resized.w - 34) < 1 && Math.abs(resized.h - 46) < 1, "corner resize");
  await processor.press("Alt+ArrowLeft");
  const smaller = (await take()).at(-1);
  check(smaller?.type === "change" && Math.abs(smaller.w - resized.w + 0.5) < 0.001, "keyboard resize");
  await toggle.uncheck();
  await map.evaluate((root) => root.dataset.sdPinmap = "calibrate");
  const point = map.locator('[data-pin-id="usb"]');
  await point.press("Shift+ArrowUp");
  const pin = (await take()).at(-1);
  check(pin?.id === "usb" && pin.y === 25 && pin.w === 0 && pin.h === 0, "point calibration");
  await map.evaluate((root) => root.dataset.sdPinmap = "manual");
  await memory.click();
  check(await memory.getAttribute("aria-pressed") === "false" && (await take()).at(-1)?.id === "memory", "manual selection");
  await events.dispose();
}
