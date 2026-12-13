export const page = "art";

export default async function checkMascot(page, where, fail) {
  const bad = (key, detail = "") => fail(`${where} mascot`, detail ? `${key} (${detail})` : key);
  const stage = page.locator("#mascot-demo");
  await stage.scrollIntoViewIfNeeded();

  const drawn = await page.evaluate(() => {
    const el = document.getElementById("mascot-demo");
    const view = el.querySelector("svg")?.viewBox.baseVal;
    const box = el.getBoundingClientRect();
    return {
      svg: view?.width === 64 && view?.height === 64,
      outline: !!el.querySelector(".g-skin")?.getTotalLength(),
      face: !!el.querySelector(".g-face")?.childElementCount,
      square: box.width === box.height,
      pieces: [...document.querySelectorAll("[data-sd-art]")].every((a) => a.querySelector("svg .g-skin")),
      circuit: [...document.querySelectorAll('[data-sd-ornaments-style="circuit"]')].every((o) => o.style.backgroundImage.includes("data:image/svg")),
    };
  });
  for (const [key, ok] of Object.entries(drawn)) if (!ok) bad(key);

  const scenes = await page.evaluate(() =>
    [...document.querySelectorAll(".sd-art-scene")].every((scene) => {
      const mascot = scene.querySelector("[data-sd-mascot]");
      const w = mascot.getBoundingClientRect().width;
      const span = Number(mascot.style.getPropertyValue("--span") || 15);
      const cols = Number(scene.style.getPropertyValue("--cols"));
      return w >= 30 && Math.abs(w - scene.clientWidth * span / cols) < 1;
    }),
  );
  if (!scenes) bad("scenes scale with the grid");

  // A mood redraws the face; a new mascot keeps the mood.
  const swap = await page.evaluate(async () => {
    const wait = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const el = document.getElementById("mascot-demo");
    const face = () => el.querySelector(".g-face").innerHTML;
    const before = face();
    el.dataset.mood = "happy";
    await wait();
    const changed = face() !== before;
    const smile = face();
    const body = el.querySelector(".g-skin").getAttribute("d");
    el.dataset.sdMascot = "elephant";
    await wait();
    const swapped = el.querySelector(".g-skin").getAttribute("d") !== body && el.dataset.mood === "happy";
    const ears = !!el.querySelector(".sd-art-ear");
    el.dataset.sdMascot = "iris";
    el.dataset.mood = "idle";
    await wait();
    return { changed, swapped, ears, reset: face() !== smile && face() === before };
  });
  for (const [key, ok] of Object.entries(swap)) if (!ok) bad(`swap ${key}`);

  const box = await stage.boundingBox();
  await page.mouse.move(box.x + box.width / 2 + 110, box.y + box.height / 2 + 80);
  const look = await page
    .waitForFunction(() => {
      const transform = document.querySelector("#mascot-demo .g-look").style.transform;
      return !!transform && !transform.startsWith("translate(0px");
    }, null, { timeout: 2000 })
    .then(() => true, () => false);
  if (!look) bad("eyes follow the pointer");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const centered = await page
    .waitForFunction(() => {
      const transform = document.querySelector("#mascot-demo .g-look").style.transform;
      return !transform || transform.startsWith("translate(0px");
    }, null, { timeout: 2000 })
    .then(() => true, () => false);
  if (!centered) bad("eyes look out when the pointer is over the mascot");

  // A press smiles, then returns to the mood it had. The smile is awaited like
  // the return: a busy runner can delay the click's handler past a read taken
  // the moment the click resolves, and the 2026-11-19 WebKit sweep failed on
  // exactly that while every other engine and viewport passed. A press that
  // never smiles still fails, with the mood it kept.
  await stage.click();
  const smiled = await page
    .waitForFunction(() => document.getElementById("mascot-demo").dataset.mood === "happy", null, { timeout: 2000 })
    .then(() => true, () => false);
  if (!smiled) bad("press smiles", await page.evaluate(() => document.getElementById("mascot-demo").dataset.mood));
  const back = await page
    .waitForFunction(() => document.getElementById("mascot-demo").dataset.mood === "idle", null, { timeout: 3000 })
    .then(() => true, () => false);
  if (!back) bad("press returns to the mood");

  const busy = await page.evaluate(() => {
    const el = document.getElementById("mascot-demo");
    const running = (sel) => getComputedStyle(el.querySelector(sel)).animationName !== "none";
    const idle = running(".sd-art-scan");
    el.setAttribute("aria-busy", "true");
    const scan = running(".sd-art-scan");
    el.removeAttribute("aria-busy");
    const off = !running(".sd-art-scan");
    return { idle: !idle, scan, off };
  });
  for (const [key, ok] of Object.entries(busy)) if (!ok) bad(`busy ${key}`);
  const flap = await page.evaluate(async () => {
    const wait = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const el = document.getElementById("mascot-demo");
    el.dataset.sdMascot = "eagle";
    await wait();
    el.setAttribute("aria-busy", "true");
    const on = getComputedStyle(el.querySelector(".sd-art-wing")).animationName !== "none";
    el.removeAttribute("aria-busy");
    el.dataset.sdMascot = "iris";
    await wait();
    return on;
  });
  if (!flap) bad("busy animal moves");
}
