/**
 * How long a tooltip took to show after the pointer reached its trigger, timed
 * in the page. A check that waits in Node and then looks for a tip can be
 * stalled past the delay by a busy runner and see a tip that waited its full
 * delay as one that came early; in the page a delay only ever runs late.
 *
 *   const shownAfter = await armTipClock(trigger);
 *   await page.mouse.move(x, y);          // or locator.click(), .hover()
 *   const ms = await shownAfter(4000);    // null when no tip showed in time
 */
export async function armTipClock(trigger) {
  await trigger.evaluate((el) => {
    const shownNow = () => document.querySelector("body > [role=tooltip]:not([data-leaving])");
    const clock = (window.__sdTipClock = { entered: null, shown: null });
    el.addEventListener("pointerenter", () => (clock.entered = performance.now()), { once: true });
    const watch = new MutationObserver(() => {
      if (clock.entered === null || !shownNow()) return;
      clock.shown = performance.now();
      watch.disconnect();
    });
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-leaving"] });
  });
  const page = trigger.page();
  return async (timeout) => {
    const shown = await page.waitForFunction(() => window.__sdTipClock.shown !== null, null, { timeout }).then(() => true, () => false);
    return shown ? page.evaluate(() => window.__sdTipClock.shown - window.__sdTipClock.entered) : null;
  };
}
