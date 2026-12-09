export const page = "charts";

/** The pie's legend lifts its slice, and drops it again on leave. */
export default async function checkPie(page, where, fail) {
  const got = await page.evaluate(async () => {
    const pie = document.getElementById("traffic-pie");
    pie.scrollIntoView();
    const slice = pie.querySelector(".sd-pie-slice");
    const row = pie.querySelector(".sd-pie-key > li");
    const settle = async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await Promise.all(pie.getAnimations({ subtree: true }).map((a) => a.finished));
    };
    row.dispatchEvent(new PointerEvent("pointerenter"));
    await settle();
    const lifted = slice.hasAttribute("data-lift") && getComputedStyle(slice).transform !== "none";
    row.dispatchEvent(new PointerEvent("pointerleave"));
    await settle();
    return { lifted, dropped: !slice.hasAttribute("data-lift") };
  });
  for (const [key, passed] of Object.entries(got)) if (!passed) fail(`${where} pie`, `${key} (lift on hover, drop on leave)`);
}