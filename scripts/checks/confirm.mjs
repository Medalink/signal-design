export const page = "overlays";

/** data-sd-confirm keeps its action disabled until the phrase matches exactly, and locks again after close. */
export default async function checkConfirm(page, where, fail) {
  const state = () =>
    page.evaluate(() => {
      const d = document.getElementById("demo-confirm");
      return {
        open: d.open,
        disabled: d.querySelector("[data-sd-confirm-action]").disabled,
        matched: d.dataset.matched,
        value: d.querySelector("[data-sd-confirm-input]").value,
      };
    });
  await page.click('[data-sd-open="demo-confirm"]');
  let s = await state();
  if (!s.open) return fail(where, "confirm dialog did not open");
  if (!s.disabled || s.matched !== "false") fail(where, "confirm action should start disabled");
  const layout = await page.evaluate(() => {
    const label = document.querySelector("#demo-confirm .sd-field-label");
    const phrase = document.querySelector("#demo-confirm .sd-confirm-phrase");
    return {
      labelDisplay: getComputedStyle(label).display,
      phraseSize: parseFloat(getComputedStyle(phrase).fontSize),
    };
  });
  if (layout.labelDisplay !== "block") fail(where, `confirm label display is ${layout.labelDisplay}, expected block`);
  if (layout.phraseSize < 14) fail(where, `confirm phrase font-size is ${layout.phraseSize}px, under 14px floor`);
  for (const text of ["prod", "prod-cluster ", "Prod-Cluster"]) {
    await page.fill("#demo-confirm [data-sd-confirm-input]", text);
    s = await state();
    if (!s.disabled || s.matched !== "false") fail(where, `confirm action unlocked for "${text}"`);
  }
  await page.fill("#demo-confirm [data-sd-confirm-input]", "prod-cluster");
  s = await state();
  if (s.disabled || s.matched !== "true") fail(where, "confirm action stayed locked for the exact phrase");
  await page.click("#demo-confirm [data-sd-confirm-action]");
  await page.waitForFunction(() => {
    const d = document.getElementById("demo-confirm");
    return !d.open && d.querySelector("[data-sd-confirm-input]").value === "" && d.dataset.matched === "false";
  }, null, { timeout: 2000 });
  s = await state();
  if (s.value !== "" || !s.disabled || s.matched !== "false") fail(where, "confirm did not lock and clear after close");
}
