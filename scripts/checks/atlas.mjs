export const page = "atlas";

export default async function checkAtlas(page, where, fail) {
  const canvas = page.locator("#atlas-bible canvas");
  await page.waitForFunction(() => window.sdAtlasDemo);
  await canvas.scrollIntoViewIfNeeded();
  const pixels = () => page.evaluate(() => {
    const c = window.sdAtlasDemo.bibleRoot.querySelector("canvas");
    const ctx = c.getContext("2d");
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    const colors = new Set(new Uint32Array(data.buffer));
    return { colors: colors.size, background: [...data.slice(0, 4)].join(",") };
  });
  await page.waitForFunction(() => window.sdAtlasDemo.bibleRoot.querySelector(".sd-atlas-count").textContent !== "0");
  const initial = await pixels();
  if (initial.colors < 8) fail(where, "Atlas did not paint the corpus");

  await page.locator("#atlas-bible .sd-atlas-preset").selectOption("names");
  await canvas.scrollIntoViewIfNeeded();
  const counter = page.locator("#atlas-bible .sd-atlas-count").first();
  const first = await counter.innerText();
  await page.waitForFunction(() => window.sdAtlasDemo.bible.getState().progress === 1);
  const total = await counter.innerText();
  const reduced = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  if ((!reduced && total === first) || Number(total.replaceAll(",", "")) < 700) fail(where, "Atlas sweep count " + first + " to " + total);

  await page.locator("#atlas-bible .sd-atlas-preset").selectOption("genesis");
  await canvas.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.sdAtlasDemo.bible.getState().camera.zoom === 19);
  const before = await page.evaluate(() => window.sdAtlasDemo.bible.getState().camera);
  const box = await canvas.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 70, y - 80, { steps: 6 });
  await page.mouse.up();
  const after = await page.evaluate(() => window.sdAtlasDemo.bible.getState().camera);
  if (before.x === after.x || before.y === after.y) fail(where, "Atlas did not pan");

  await page.evaluate(() => {
    window.sdAtlasDemo.bibleRoot.addEventListener("sd:atlas-select", event => {
      window.sdAtlasDemo.selected = event.detail.selection;
    }, { once: true });
  });
  await page.mouse.click(x, y);
  const selected = await page.evaluate(() => window.sdAtlasDemo.selected);
  if (!selected?.sectionId) fail(where, "Atlas click did not select a passage");

  await page.evaluate(() => window.sdAtlasDemo.bibleRoot.dataset.theme = "paper");
  await page.waitForFunction(bg => {
    const c = window.sdAtlasDemo.bibleRoot.querySelector("canvas");
    return [...c.getContext("2d").getImageData(0, 0, 1, 1).data].join(",") !== bg;
  }, initial.background);
  await page.evaluate(() => delete window.sdAtlasDemo.bibleRoot.dataset.theme);

  const library = page.locator("#atlas-library canvas");
  await library.scrollIntoViewIfNeeded();
  const stopped = await page.evaluate(async () => {
    const { library, libraryRoot } = window.sdAtlasDemo;
    let views = 0;
    libraryRoot.addEventListener("sd:atlas-view", () => views++);
    library.flyTo({ mode: "read", sectionId: "ch-2" });
    await new Promise(resolve => libraryRoot.addEventListener("sd:atlas-view", resolve, { once: true }));
    library.destroy();
    const count = views;
    const zoom = library.getState().camera.zoom;
    await new Promise(resolve => setTimeout(resolve, 150));
    return views === count && zoom === library.getState().camera.zoom && !libraryRoot.querySelector("canvas");
  });
  if (!stopped) fail(where, "Atlas kept animating after destroy");
}
