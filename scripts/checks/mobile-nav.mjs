export const page = "nav-bars";

/** Bottom nav, stepper bar, and picker grid respond cleanly and keep safe-area/touch rules. */
export default async function checkMobileNav(page, where, fail) {
  await page.click('#demo-bottom-nav .sd-bottom-nav-item:nth-child(2)');
  const currentText = await page.evaluate(() => document.querySelector('#demo-bottom-nav [aria-current="page"]')?.textContent?.trim());
  if (currentText !== "Write") fail(where, `bottom nav did not switch current item (got ${JSON.stringify(currentText)})`);

  await page.click('#demo-stepper [data-step="1"]');
  const afterStep = await page.evaluate(() => ({
    title: document.getElementById("demo-stepper-title")?.textContent?.trim(),
    meta: document.getElementById("demo-stepper-meta")?.textContent?.trim(),
    cell: document.querySelector('#demo-picker-grid [aria-current="true"]')?.value,
  }));
  if (afterStep.title !== "Chapter 3" || afterStep.meta !== "3 of 6" || afterStep.cell !== "3") {
    fail(where, `stepper next failed: ${JSON.stringify(afterStep)}`);
  }

  await page.click('#demo-picker-grid .sd-picker-cell[value="1"]');
  const afterPick = await page.evaluate(() => ({
    title: document.getElementById("demo-stepper-title")?.textContent?.trim(),
    prevDisabled: document.querySelector('#demo-stepper [data-step="-1"]')?.disabled,
  }));
  if (afterPick.title !== "Chapter 1" || !afterPick.prevDisabled) {
    fail(where, `picker jump to chapter 1 failed: ${JSON.stringify(afterPick)}`);
  }

  const safeTokens = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return ["--sd-safe-top", "--sd-safe-bottom", "--sd-safe-left", "--sd-safe-right"].map((name) => style.getPropertyValue(name).trim());
  });
  if (safeTokens.some((value) => !value)) fail(where, `missing safe-area tokens: ${JSON.stringify(safeTokens)}`);

  const context = await page.context().browser().newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  try {
    const phone = await context.newPage();
    await phone.goto(page.url(), { waitUntil: "load" });
    await phone.evaluate(() => document.fonts.ready);
    const metrics = await phone.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { w: Math.round(r.width), h: Math.round(r.height), touch: cs.touchAction, font: parseFloat(cs.fontSize) };
      };
      return {
        navItem: box("#demo-bottom-nav .sd-bottom-nav-item"),
        stepBtn: box('#demo-stepper [data-step="-1"]'),
        stepTrigger: box("#demo-stepper-open"),
        cell: box("#demo-picker-grid .sd-picker-cell"),
      };
    });
    for (const [name, m] of Object.entries(metrics)) {
      if (m.w < 44 || m.h < 44) fail(`${where} phone`, `${name} touch target is ${m.w}x${m.h} (< 44x44)`);
      if (m.touch !== "manipulation") fail(`${where} phone`, `${name} touch-action is ${m.touch} (expected manipulation)`);
      if (m.font < 14) fail(`${where} phone`, `${name} font-size is ${m.font}px (< 14px)`);
    }

    const overlaysUrl = new URL("lib-overlays.html", page.url()).href;
    await phone.goto(overlaysUrl, { waitUntil: "load" });
    await phone.click('[data-sd-open="demo-dialog-mobile-full"]');
    const dialogBox = await phone.evaluate(async () => {
      const d = document.getElementById("demo-dialog-mobile-full");
      await Promise.allSettled(d.getAnimations({ subtree: true }).map((a) => a.finished));
      const r = d.getBoundingClientRect();
      return { open: d.open, display: getComputedStyle(d).display, w: Math.round(r.width), h: Math.round(r.height), vw: window.innerWidth, vh: window.innerHeight };
    });
    if (!dialogBox.open || dialogBox.display !== "flex" || dialogBox.w !== dialogBox.vw || dialogBox.h !== dialogBox.vh) {
      fail(`${where} phone`, `mobile-full dialog did not fill viewport: ${JSON.stringify(dialogBox)}`);
    }
    await phone.click("#demo-dialog-mobile-full [data-sd-close]");
  } finally {
    await context.close();
  }
}
