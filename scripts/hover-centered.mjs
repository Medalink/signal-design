/**
 * Hover a trigger in the middle of the viewport, where a card or tooltip has
 * room on every side, and keep it there. `locator.hover()` retries a failed
 * actionability or hit-target check by scrolling the trigger to the bottom,
 * the middle and then the top of the viewport (Playwright's retry alignments),
 * so on a busy WebKit runner the trigger can end at an edge and the placer
 * rightly flips its layer to the other side. `scroll: "none"` keeps every
 * wait and retry of `hover()` and drops all of its own scrolling.
 */
export async function hoverCentered(trigger) {
  await trigger.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await trigger.hover({ scroll: "none" });
}
