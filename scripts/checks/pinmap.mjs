import { sep } from "node:path";
import { fileURLToPath } from "node:url";

export const page = "pinmap";
const api = fileURLToPath(new URL("../../src/js/index.js", import.meta.url)).split(sep).join("/");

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
  check(await page.locator(".sd-pinmap-aside").evaluate((aside) => {
    const style = getComputedStyle(aside);
    return style.position === "sticky" && style.top !== "auto" && style.maxHeight !== "none" && style.overflowY === "auto"
      && getComputedStyle(aside.parentElement).gridTemplateColumns.split(" ").length === 2;
  }), "sticky two-column inspector");
  const tip = page.locator("#sd-tooltip.sd-tooltip-rich:popover-open");
  await processor.hover();
  await tip.locator(".sd-tip-media").waitFor({ timeout: 3000 });
  check(await tip.locator(".sd-tip-title").textContent() === "Processor" && await processor.getAttribute("aria-describedby") === "sd-tooltip", "template tooltip");
  await memory.hover();
  await tip.locator(".sd-tip-title", { hasText: "Memory" }).waitFor({ timeout: 3000 });
  check(await page.locator("#memory-title").count() === 1 && await tip.locator("[id]").count() === 0, "hidden tooltip keeps IDs unique");
  await page.keyboard.press("Escape");
  check(!await tip.count() && !await memory.getAttribute("aria-describedby"), "Escape dismisses a rich tooltip");
  await memory.click();
  const clicks = await take();
  check(await selected.count() === 1 && await selected.getAttribute("data-pin-id") === "memory", "single selection");
  check(clicks.length === 1 && clicks[0].type === "select" && clicks[0].matches && clicks[0].id === "memory", "selection event");
  await toggle.focus();
  await page.keyboard.press("Tab");
  check(await processor.evaluate((spot) => spot.matches(":focus-visible")), "keyboard focus");
  await tip.locator(".sd-tip-title", { hasText: "Processor" }).waitFor({ timeout: 3000 });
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
  const image = map.locator(".sd-pinmap-img");
  const box = await map.boundingBox();
  const before = await processor.boundingBox();
  const x = before.x + before.width / 2;
  const y = before.y + before.height / 2;
  await page.mouse.move(x, y);
  await tip.waitFor({ timeout: 3000 });
  const zoomed = page.evaluate(() => new Promise((resolve) => {
    document.addEventListener("sd:pinmap-zoom", (event) => resolve(event.detail), { once: true });
    setTimeout(() => resolve(null), 3000);
  }));
  await page.mouse.wheel(0, -120);
  const view = await zoomed;
  const scaled = await image.boundingBox();
  check(view?.scale > 1 && view.min === 0.5 && view.max === 4 && Math.abs(scaled.width - box.width * view.scale) < 1, "wheel scales image and emits zoom");
  check(!await tip.count(), "wheel dismisses a rich tooltip");
  const after = await processor.boundingBox();
  check(Math.abs(after.x + after.width / 2 - x) < 2 && Math.abs(after.y + after.height / 2 - y) < 2
    && Math.abs(after.width - before.width * view?.scale) < 2, "wheel anchors spot and image at the cursor");
  check(Math.abs((await map.boundingBox()).y - box.y) < 1, "wheel scrolled the page");
  let bounds = scaled;
  async function drag(target, dx, dy) {
    const rect = await target.boundingBox();
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx * bounds.width, y + dy * bounds.height, { steps: 5 });
    await page.mouse.up();
    const log = (await take()).filter((e) => e.type !== "select");
    check(log[0]?.type === "move" && log.at(-1)?.type === "change" && log.filter((e) => e.type === "change").length === 1 && log.every((e) => e.matches), "drag events");
    return log.at(-1) ?? {};
  }
  const zoomMove = await drag(processor, 0.1, 0.1);
  check(Math.abs(zoomMove.x - 34.5) < 1 && Math.abs(zoomMove.y - 29) < 1, "calibration uses scaled dimensions");
  const zoomSize = await drag(processor.locator(".sd-pinmap-handle"), -0.06, -0.1);
  check(Math.abs(zoomSize.w - 18) < 1 && Math.abs(zoomSize.h - 26) < 1, "resize uses scaled dimensions");
  await page.locator("[data-sd-pinmap-zoom-reset]").click();
  bounds = await image.boundingBox();
  check(Math.abs(bounds.x - box.x) < 1 && Math.abs(bounds.width - box.width) < 1, "reset button restores original view");
  const moved = await drag(processor, -0.5, 0.08);
  check(moved.x === 0 && Math.abs(moved.y - zoomMove.y - 8) < 1 && moved.w === zoomSize.w, "captured drag clamps at the left edge");
  const resized = await drag(processor.locator(".sd-pinmap-handle"), 0.1, 0.1);
  check(resized.x === 0 && Math.abs(resized.w - zoomSize.w - 10) < 1 && Math.abs(resized.h - zoomSize.h - 10) < 1, "corner resize");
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
  await memory.press("=");
  const enlarged = await image.boundingBox();
  check(enlarged.width > box.width, "keyboard zoom");
  const corner = { x: box.x + 10, y: box.y + 10 };
  await page.mouse.move(corner.x, corner.y);
  await page.mouse.down();
  await page.mouse.move(corner.x + 120, corner.y + 60, { steps: 5 });
  await page.mouse.up();
  const panned = await image.boundingBox();
  check(panned.x > enlarged.x && panned.x <= box.x + 1, "pan clamps at the image edge");
  await page.mouse.dblclick(corner.x, corner.y);
  check(Math.abs((await image.boundingBox()).width - box.width) < 1, "double click resets zoom");
  await map.evaluate((root) => root.replaceChildren(...root.querySelector(".sd-pinmap-canvas").children));
  await page.locator("[data-sd-pinmap-zoom-in]").click();
  const bare = await image.boundingBox();
  const layer = await map.locator(".sd-pinmap-layer").boundingBox();
  check(bare.width > box.width && Math.abs(layer.width - bare.width) < 1 && Math.abs(layer.x - bare.x) < 1, "zoom without wrappers");
  await page.locator("[data-sd-pinmap-zoom-out]").click();
  check(Math.abs((await image.boundingBox()).width - box.width) < 1, "zoom out button");
  check(await map.evaluate(async (root, path) => {
    const { mountPinmap } = await import(`/@fs/${path}`);
    const mounted = mountPinmap(root);
    const img = root.querySelector(".sd-pinmap-img");
    const number = root.querySelector(".sd-pinmap-pin");
    const width = img.getBoundingClientRect().width;
    const height = number.getBoundingClientRect().height;
    const matches = (scale) => Math.abs(img.getBoundingClientRect().width - width * scale) < 1
      && Math.abs(number.getBoundingClientRect().height - height) < 1;
    mounted.setZoom(8);
    const maximum = matches(4);
    mounted.setZoom(0.1);
    const minimum = matches(0.5);
    mounted.resetZoom();
    const reset = matches(1);
    mounted.destroy();
    return maximum && minimum && reset;
  }, api), "mounted zoom limits, pin readability and reset");
  await events.dispose();
}
