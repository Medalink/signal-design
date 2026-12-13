import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium, webkit } from "playwright";
import { createServer } from "vite";

const { values, positionals } = parseArgs({ options: { engine: { type: "string" }, out: { type: "string" } }, allowPositionals: true });
if (values.out) await mkdir(values.out, { recursive: true });
const engines = [chromium, webkit].filter((engine) => !values.engine || values.engine === engine.name());
if (!engines.length) throw new Error("Use --engine chromium or --engine webkit");

async function exercise(engine, base) {
  const url = new URL("lib-art.html#art-editor", base);
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1040 }, reducedMotion: "no-preference" });
    const errors = [];
    page.on("pageerror", (error) => {
      errors.push(error.message);
      console.error(error.message);
    });
    page.setDefaultTimeout(12000);
    const editor = page.locator("#living-art");
    const picker = editor.getByRole("combobox", { name: "Subject" });
    const id = editor.getByRole("textbox", { name: "ID", exact: true });
    const preview = editor.locator(".sd-art-greet");
    const skin = preview.locator(".g-skin");
    const button = (name) => editor.getByRole("button", { name, exact: true });
    const press = (name) => button(name).click();
    const slider = (name) => editor.getByRole("slider", { name, exact: true });
    const saved = (name) => page.evaluate((key) => JSON.parse(localStorage.getItem("sd-art:" + key)), name);
    const subject = (name) => page.locator(`[data-gallery] [data-sd-art="${name}"]`);
    const active = (name) => page.locator(`[data-gallery] [aria-current="true"] [data-sd-art="${name}"]`);
    const go = async (name) => {
      await subject(name).locator("..").click();
      await active(name).waitFor();
      assert.equal(await picker.inputValue(), name);
      assert.equal(new URL(page.url()).searchParams.get("subject"), name);
      assert.equal(new URL(page.url()).hash, "#art-editor");
    };
    const fits = async () => {
      const overflow = await editor.evaluate((el) => {
        const bounds = el.getBoundingClientRect();
        return [...el.querySelectorAll("a, button, input, select")].filter((node) => {
          const rect = node.getBoundingClientRect();
          return rect.width && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1);
        }).map((node) => node.getAttribute("aria-label") || node.textContent);
      });
      assert.deepEqual(overflow, []);
    };

    const response = await page.goto(url.href);
    assert.ok(response.ok(), `${response.status()} ${url}`);
    assert.deepEqual(errors, []);
    assert.equal(await editor.locator("select").count(), 1, `Art editor missing on ${page.url()}`);
    await picker.waitFor();
    const names = await picker.locator("option").evaluateAll((items) => items.map((item) => item.value));
    assert.ok(names.length >= 37, "Keep all 36 built-in subjects and the custom example in the Art picker");
    assert.equal(new Set(names).size, names.length);
    assert.ok(names.includes("ghost"), "Register Ghost with Signal Art so every app can choose it");
    assert.ok(names.includes("cabin"), "Register the page’s custom outline with defineArt before mounting the editor");
    assert.deepEqual(await page.locator("[data-gallery] [data-sd-art]").evaluateAll((items) => items.map((item) => item.dataset.sdArt)), names);
    const outlines = new Set();
    for (const name of names) {
      await go(name);
      const label = await picker.locator("option:checked").textContent();
      assert.equal(await page.locator("#art-player").getAttribute("aria-label"), label, `Use the shared Art label for ${name}`);
      const outline = await skin.getAttribute("d");
      assert.equal(outline, await subject(name).locator(".g-skin").getAttribute("d"), name);
      assert.ok(outline.includes("C") && !outline.includes("NaN"), name);
      await press("Heart");
      await preview.locator('[data-reaction="❤"]').waitFor({ state: "attached" });
      if (name === "iris") {
        await preview.locator("[data-reaction]").waitFor({ state: "detached" });
        assert.equal(await skin.getAttribute("d"), outline);
      }
      await id.fill("shared appearance");
      const profile = await skin.getAttribute("d");
      assert.ok(!outlines.has(profile), `${name} needs its own outline`);
      outlines.add(profile);
      await press("Body");
      await press("Crown");
      assert.ok(await preview.locator(".g-accessory").count(), name);
      const sample = editor.locator('[data-feature="accessory"] [aria-pressed="true"] img');
      const source = decodeURIComponent(await sample.getAttribute("src"));
      assert.ok(source.includes(await skin.getAttribute("d")), `${name} accessory preview`);
      await press("Revert");
    }
    assert.equal(outlines.size, names.length);
    console.log(engine.name(), names.length, "subjects open, react and keep distinct outlines with the same ID");

    await go("cabin");
    await id.fill("Hilltop");
    await press("Body");
    await press("Crown");
    await press("Save");
    await editor.getByText("Saved", { exact: true }).waitFor();
    const custom = await skin.getAttribute("d");
    await page.reload();
    await active("cabin").waitFor();
    assert.equal(await skin.getAttribute("d"), custom);
    assert.ok(await preview.locator(".g-accessory").count());
    const customSvg = await subject("cabin").locator("svg").evaluate((svg) => svg.outerHTML);
    assert.ok(customSvg.includes("M40 13V8h7v10"), "The page’s custom chimney stays on the saved drawing");
    if (values.out) {
      await page.evaluate(() => document.fonts.ready);
      await page.mouse.move(1, 1);
      for (const part of ["art-editor", "art-characters", "art-tech", "art-nature"]) {
        await page.locator("#" + part).screenshot({ path: join(values.out, engine.name() + "-" + part + ".png") });
      }
    }
    await go("squirrel");
    const identity = "Hazel / はしばみ 🌱";
    await id.fill(identity);
    assert.ok(await button("Save").isEnabled());
    await press("Face");
    await press("Wide");
    await press("Cat");
    await press("Freckles");
    await press("Body");
    await press("Wisps");
    await press("Adjust");
    await slider("Depth").press("End");
    await slider("Sway").press("Home");
    assert.ok(await slider("Cycle").isDisabled());
    await slider("Sway").press("End");
    await slider("Cycle").press("Home");
    await press("With arms");
    await press("Headphones");
    await press("Color");
    await press("155°");
    await slider("Hue").press("ArrowRight");
    await press("Deep");
    await press("Persona");
    await press("Playful");
    await press("Gentle");
    await press("Lively");
    const drawn = await skin.getAttribute("d");
    await press("Pause preview");
    assert.ok(await button("Fire").isDisabled());
    await press("Small size");
    await picker.selectOption("router");
    assert.equal(await button("Persona").getAttribute("aria-pressed"), "true");
    assert.ok(await button("Fire").isDisabled());
    assert.equal(Math.round((await preview.locator(".sd-avatar").boundingBox()).width), 28);
    await press("Full size");
    await press("Play preview");
    await id.fill("Office");
    await press("Save");
    await editor.getByText("Saved", { exact: true }).waitFor();
    assert.deepEqual(await saved("router"), { name: "router", id: "Office", tint: null });
    await picker.selectOption("squirrel");
    assert.equal(await id.inputValue(), identity);
    assert.equal(await skin.getAttribute("d"), drawn);
    assert.equal(await saved("squirrel"), null);
    await press("Body");
    assert.equal(await button("Adjust").getAttribute("aria-expanded"), "true");
    assert.equal(await slider("Depth").inputValue(), "145");
    await press("Save");
    await editor.getByText("Saved", { exact: true }).waitFor();
    const look = await saved("squirrel");
    assert.equal(look.id, identity);
    assert.equal(look.tint.hue, 156);
    assert.equal(look.tint.tone, 2);
    assert.deepEqual(look.tint.style.feet, { depth: 145, sway: 150, cycleMs: 1200, shape: 2 });
    assert.equal(look.tint.style.accessory, 7);
    await page.reload();
    await active("squirrel").waitFor();
    assert.equal(await id.inputValue(), identity);
    assert.equal(await skin.getAttribute("d"), drawn);
    assert.equal(await subject("squirrel").locator(".g-skin").getAttribute("d"), drawn);
    assert.equal(await page.locator('#scenes [data-sd-mascot="squirrel"] .g-skin').getAttribute("d"), drawn);
    await press("Reset");
    assert.equal(await id.inputValue(), identity, "Reset only changes this ID’s appearance");
    assert.notEqual(await skin.getAttribute("d"), drawn);
    await press("Revert");
    assert.equal(await id.inputValue(), identity);
    assert.equal(await skin.getAttribute("d"), drawn);
    const pending = page.waitForEvent("download");
    await editor.getByRole("link", { name: "Download SVG" }).click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), "squirrel.svg");
    const svg = await readFile(await download.path(), "utf8");
    assert.ok(svg.includes(drawn) && !svg.includes(identity));
    await download.delete();
    await press("Shuffle look");
    assert.ok(await button("Revert").isEnabled());
    await press("Revert");

    const mascot = page.locator("#mascot-demo");
    await page.locator('#mascot-pick [value="elephant"]').click();
    await page.locator('#mascot-moods [value="curious"]').click();
    await mascot.click();
    await page.locator('#mascot-demo[data-mood="happy"]').waitFor();
    await page.locator('#mascot-demo[data-mood="curious"]').waitFor();
    await page.locator('#scene-pick [value="eagle"]').click();
    assert.equal(await page.locator('#scenes [data-sd-mascot="eagle"]').count(), 6);
    await page.locator('#scene-pick [value=""]').click();
    assert.equal(await page.locator('#scenes [data-sd-mascot="squirrel"]').count(), 1);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 375, height: 812 });
    await go("pine");
    assert.ok(await button("Heart").isHidden());
    assert.equal(await page.locator("#living-art [data-drift], [data-gallery] [data-drift]").count(), 0);
    await fits();
    for (const part of ["Body", "Color", "Persona", "Face"]) {
      await press(part);
      await fits();
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await press("Star");
    await preview.locator("[data-reaction]").waitFor({ state: "attached" });
    assert.deepEqual(errors, []);
    console.log(engine.name(), "drafts, save, reload, revert, SVG, mascots, six scenes and reduced motion passed");
  } finally {
    await browser.close();
  }
}

const server = positionals.length ? null : await createServer({
  root: "showcase", server: { host: "127.0.0.1", strictPort: false, open: false }, logLevel: "error",
});
try {
  await server?.listen();
  for (const engine of engines) await exercise(engine, positionals[0] ?? server.resolvedUrls.local[0]);
} finally {
  await server?.close();
}
