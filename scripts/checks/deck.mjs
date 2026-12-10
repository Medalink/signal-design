export const page = "deck";

/** A deck shows one slide at a time, and the keys, the buttons and a link to a slide all move the same scroll position. */
export default async function checkDeck(page, where, fail) {
  const read = () =>
    page.evaluate(() => {
      const deck = document.getElementById("demo-deck");
      const strip = deck.querySelector(".sd-deck-slides");
      const slides = [...strip.children];
      const inView = slides.filter((slide) => {
        const box = slide.getBoundingClientRect();
        const frame = strip.getBoundingClientRect();
        return Math.abs(box.left - frame.left) < 1 && Math.abs(box.width - frame.width) < 1;
      });
      const bar = deck.querySelector(".sd-progress");
      return {
        current: slides.filter((slide) => slide.getAttribute("aria-current") === "true").map((slide) => slide.id).join(),
        inView: inView.map((slide) => slide.id).join(),
        count: deck.querySelector("[data-sd-deck-count]").textContent,
        valuetext: bar.getAttribute("aria-valuetext"),
        prevOff: deck.querySelector('[data-sd-deck-go="prev"]').disabled,
        nextOff: deck.querySelector('[data-sd-deck-go="next"]').disabled,
        focus: document.activeElement?.dataset.sdDeckGo ?? "",
      };
    });
  const expect = async (step, want) => {
    await page
      .waitForFunction((id) => document.querySelector("#demo-deck .sd-slide[aria-current='true']")?.id === id, want.current, { timeout: 2000 })
      .catch(() => {});
    const got = await read();
    for (const [key, value] of Object.entries(want)) if (got[key] !== value) fail(`${where} deck`, `${step}: ${key} is ${JSON.stringify(got[key])}, expected ${JSON.stringify(value)}`);
  };

  await page.evaluate(() => document.getElementById("demo-deck").scrollIntoView());
  await expect("on load", { current: "demo-deck-review", inView: "demo-deck-review", count: "1 / 3", valuetext: "Slide 1 of 3", prevOff: true, nextOff: false });

  await page.click('#demo-deck [data-sd-deck-go="next"]');
  await expect("Next button", { current: "demo-deck-shipped", inView: "demo-deck-shipped", count: "2 / 3", prevOff: false });

  await page.keyboard.press("ArrowRight");
  await expect("ArrowRight", { current: "demo-deck-next", inView: "demo-deck-next", count: "3 / 3", nextOff: true, focus: "prev" });

  await page.keyboard.press("Home");
  await expect("Home", { current: "demo-deck-review", inView: "demo-deck-review", prevOff: true });

  await page.evaluate(() => document.querySelector("#demo-deck .sd-deck-slides").scrollTo({ left: 99999, behavior: "instant" }));
  await expect("a scroll of the strip", { current: "demo-deck-next", count: "3 / 3", valuetext: "Slide 3 of 3" });

  await page.evaluate(() => document.getElementById("demo-deck-next").focus());
  await page.keyboard.press("ArrowLeft");
  await expect("ArrowLeft from a focused slide", { current: "demo-deck-shipped", inView: "demo-deck-shipped" });
  const focusedSlide = await page.evaluate(() => document.activeElement?.id);
  if (focusedSlide !== "demo-deck-shipped") fail(`${where} deck`, `the focus stayed on ${JSON.stringify(focusedSlide)} when its slide left`);
  await page.keyboard.press("End");

  const widened = await page.evaluate(() => {
    const before = document.scrollingElement.scrollWidth;
    const label = Object.assign(document.createElement("span"), { className: "sd-sr-only", textContent: "Hidden label" });
    document.getElementById("demo-deck-next").append(label);
    const after = document.scrollingElement.scrollWidth;
    label.remove();
    return after - before;
  });
  if (widened !== 0) fail(`${where} deck`, `a visually hidden label in a slide widened the page by ${widened}px`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("ArrowLeft");
  await expect("a key with the focus outside a deck that is not the page's", { current: "demo-deck-next" });
}
