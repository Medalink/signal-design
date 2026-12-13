import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium, webkit } from "playwright";
import { createServer } from "vite";

const { values, positionals } = parseArgs({ options: { engine: { type: "string" }, out: { type: "string" } }, allowPositionals: true });
const [url, out = values.out] = positionals;
const engines = [chromium, webkit].filter((engine) => !values.engine || engine.name() === values.engine);
if (!engines.length) throw new Error("Use --engine chromium or --engine webkit");
if (out) await mkdir(out, { recursive: true });

async function exercise(engine, base) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, reducedMotion: "no-preference" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(12000);
    const editor = page.locator("#art-editor");
    const button = (name) => editor.getByRole("button", { name, exact: true });
    const press = (name) => button(name).click();
    const slider = (name) => editor.getByRole("slider", { name, exact: true });
    const settings = async () => JSON.parse(await button("Copy settings").getAttribute("data-settings"));
    const selected = async (name) => assert.equal(await button(name).getAttribute("aria-pressed"), "true", name);
    async function capture(name) {
      await page.evaluate(() => document.fonts.ready);
      await editor.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.mouse.move(1, 1);
      await page.waitForFunction(() => [...document.querySelectorAll("#art-editor img")].every((img) => img.complete && img.naturalWidth));
      const clipped = await editor.evaluate((el) => {
        const bounds = el.getBoundingClientRect();
        return [...el.querySelectorAll("button, input, a, .sd-art-value")].filter((control) => {
          const rect = control.getBoundingClientRect();
          return rect.width && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1 || control.scrollWidth > control.clientWidth + 1);
        }).map((control) => control.getAttribute("aria-label") || control.textContent);
      });
      assert.deepEqual(clipped, [], name);
      if (!out) return;
      const file = join(out, engine.name() + "-" + name);
      const viewport = page.viewportSize();
      const needed = Math.ceil((await editor.boundingBox()).height) + 280;
      if (needed > viewport.height) {
        await editor.evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
        await page.screenshot({ path: file + "-viewport.png" });
        await page.setViewportSize({ ...viewport, height: needed });
        await editor.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      }
      await editor.screenshot({ path: file + ".png" });
      if (needed > viewport.height) await page.setViewportSize(viewport);
    }

    for (const link of ["index.html#ghosts", "lib-ghosts.html#ghost-editor"]) {
      await page.goto(new URL(link, base).href);
      await page.waitForURL(new URL("lib-art.html?subject=ghost#art-editor", base).href);
      await editor.locator(".sd-art-editor").waitFor();
      assert.equal(await editor.getByLabel("Subject").inputValue(), "ghost", link);
    }
    assert.equal(await page.locator(".sd-art-editor").count(), 1, "Send old Ghost links to the shared Art editor");
    await button("Shuffle look").waitFor();
    const field = editor.getByLabel("ID", { exact: true });
    const previous = { hue: 155, tone: 2, style: null };
    await page.evaluate((tint) => localStorage.setItem("sd:ghost:fern", JSON.stringify(tint)), previous);
    await field.fill("fern");
    assert.deepEqual(await settings(), { name: "ghost", id: "fern", tint: previous }, "Restore appearances saved under the original Ghost key");
    await press("Revert");
    const id = "project:42 / 🌱";
    await field.fill(id);
    assert.deepEqual(await settings(), { name: "ghost", id, tint: null });
    await press("Happy");
    await press("Cat");
    await press("Stars");
    await capture("face");
    await press("Body");
    await press("Adjust");
    const controlled = await button("Adjust").evaluate((trigger) =>
      trigger.getAttribute("aria-controls").split(" ").flatMap((id) =>
        [...document.getElementById(id).querySelectorAll("input")].map((input) => input.labels[0].textContent)));
    assert.deepEqual(controlled, ["Depth", "Sway", "Cycle"], "Adjust must identify all the fields it reveals for waves");
    await slider("Depth").press("End");
    await slider("Sway").press("Home");
    assert.ok(await slider("Cycle").isDisabled());
    await slider("Sway").press("End");
    await slider("Cycle").press("Home");
    await press("6 waves");
    await press("Wisps");
    await press("With arms");
    await press("Sprout");
    await capture("body");
    await press("Color");
    await press("155°");
    await slider("Hue").press("ArrowRight");
    await press("Deep");
    await capture("color");
    await press("Persona");
    await press("Playful");
    await press("Still");
    assert.equal(await button("Heart").isVisible(), false);
    await press("Lively");
    const drift = await editor.locator("[data-drift] > .sd-art-frame").evaluateHandle((frame) =>
      frame.getAnimations().find((run) => run.animationName === "sd-art-drift"));
    await press("Pause preview");
    assert.equal(await drift.evaluate((run) => run.playState), "paused", "Hold the ghost where it was paused");
    assert.ok(await button("Fire").isDisabled());
    assert.ok(await button("Fire").evaluate((el) => Number(getComputedStyle(el).opacity) < 1), "Dim paused reaction buttons");
    await press("Play preview");
    assert.equal(await drift.evaluate((run) => run.playState), "running", "Resume the same drift");
    await drift.dispose();
    await press("Heart");
    await editor.locator('[data-reaction="❤"]').waitFor({ state: "attached" });
    await press("Small size");
    assert.equal(Math.round((await editor.locator(".sd-avatar").boundingBox()).width), 28);
    await press("Full size");
    await capture("persona");
    const saved = await settings();
    assert.equal(saved.tint.hue, 156);
    assert.equal(saved.tint.tone, 2);
    assert.equal(saved.tint.style.cheeks, 3);
    assert.equal(saved.tint.style.accessory, 1);
    assert.deepEqual(saved.tint.style.feet, { shape: 2, depth: 145, sway: 150, cycleMs: 1200 });
    await press("Save");
    await editor.getByText("Saved", { exact: true }).waitFor();
    await press("Shuffle look");
    await selected("Playful");
    await press("Revert");
    assert.deepEqual(await settings(), saved);
    await press("Next ID");
    const second = await settings();
    assert.notEqual(second.id, id);
    assert.equal(second.tint, null);
    await press("Save");
    await editor.getByText("Saved", { exact: true }).waitFor();
    await page.reload();
    await button("Shuffle look").waitFor();
    assert.deepEqual(await settings(), second);
    await field.fill(id);
    await selected("Happy");
    await selected("Cat");
    await selected("Stars");
    assert.deepEqual(await settings(), saved);
    const downloading = page.waitForEvent("download");
    await editor.getByRole("link", { name: "Download SVG" }).click();
    const download = await downloading;
    assert.equal(download.suggestedFilename(), "ghost.svg");
    const svg = await readFile(await download.path(), "utf8");
    assert.match(svg, /<svg /);
    assert.ok(!svg.includes(id));
    const expressions = page.locator("#art-by-id");
    const mood = expressions.getByLabel("Resting expression");
    const face = expressions.locator(".g-face");
    await expressions.scrollIntoViewIfNeeded();
    await expressions.locator("#art-player[data-drift]").waitFor();
    await mood.selectOption("sad");
    const sad = await face.innerHTML();
    await mood.selectOption("happy");
    await expressions.getByRole("button", { name: "Heart", exact: true }).click();
    await expressions.locator("[data-reaction]").waitFor({ state: "attached" });
    await mood.selectOption("sad");
    assert.equal(await face.innerHTML(), sad, "Reveal the new expression as the heart changes back into a ghost");
    await expressions.locator("[data-reaction]").waitFor({ state: "detached" });
    assert.equal(await face.innerHTML(), sad);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await editor.getByText("Motion is off on this device.").waitFor();
    await press("Body");
    await selected("Wisps");
    await press("Adjust");
    assert.equal(await editor.locator('img[src*="animate"]').count(), 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await button("Heart").waitFor();
    await page.setViewportSize({ width: 375, height: 980 });
    await capture("phone-body");
    await press("Color");
    await capture("phone-color");
    await press("Persona");
    await capture("phone-persona");
    await press("Face");
    await capture("phone-face");
    await press("Save");
    await editor.getByText("Saved", { exact: true }).waitFor();
    await press("Reset");
    assert.deepEqual(await settings(), { name: "ghost", id, tint: null });
    await press("Revert");
    assert.deepEqual(await settings(), saved);
    await press("Reset");
    await press("Save");
    await editor.getByText("Saved", { exact: true }).waitFor();
    await press("Next ID");
    await field.fill(id);
    assert.equal((await settings()).tint, null);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "passed face, body, color, persona, preview, save per ID, export, motion, phone and reset");
  } finally {
    await browser.close();
  }
}
const server = url ? null : await createServer({
  root: "showcase", server: { host: "127.0.0.1", strictPort: false, open: false }, logLevel: "error",
});
try {
  await server?.listen();
  for (const engine of engines) await exercise(engine, url ?? server.resolvedUrls.local[0]);
} finally {
  await server?.close();
}
