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
  const ringOn = () =>
    page.evaluate(() => {
      const slide = document.activeElement;
      return { id: slide.id, mark: slide.getAttribute("data-focus"), ring: getComputedStyle(slide).outlineStyle, marked: document.querySelectorAll("#demo-deck .sd-slide[data-focus]").length };
    });
  const moved = await ringOn();
  if (moved.mark !== "moved" || moved.ring !== "none") fail(`${where} deck`, `a slide the deck moved the focus to shows a ring (data-focus ${JSON.stringify(moved.mark)}, outline ${moved.ring}): a slide shows a ring when Tab reached it or the focus came from a slide that showed one`);
  await page.keyboard.press("Tab");
  const tabbed = await ringOn();
  if (tabbed.id !== "demo-deck-next" || tabbed.mark !== null || tabbed.ring === "none" || tabbed.marked !== 0) fail(`${where} deck`, `a slide reached with Tab needs its ring: focus on ${JSON.stringify(tabbed.id)}, data-focus ${JSON.stringify(tabbed.mark)}, outline ${tabbed.ring}, ${tabbed.marked} slides still marked`);
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(() => document.activeElement?.id !== "demo-deck-next", null, { timeout: 2000 }).catch(() => {});
  const carried = await ringOn();
  if (carried.id === "demo-deck-next" || !carried.id.startsWith("demo-deck-") || carried.mark !== null || carried.ring === "none") fail(`${where} deck`, `the ring of a slide reached with Tab has to follow the deck's keys: focus on ${JSON.stringify(carried.id)}, data-focus ${JSON.stringify(carried.mark)}, outline ${carried.ring}`);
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

  const scaled = await page.evaluate(async () => {
    const deck = document.getElementById("demo-deck-fill");
    const strip = deck.querySelector(".sd-deck-slides");
    const slide = document.getElementById("demo-deck-fill-load");
    deck.scrollIntoView();
    const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const sizeOf = (host, declaration) => {
      const probe = document.createElement("span");
      probe.style.cssText = `position: absolute; display: block; ${declaration}`;
      host.append(probe);
      const size = `${getComputedStyle(probe).fontSize} ${getComputedStyle(probe).inlineSize}`;
      probe.remove();
      return size;
    };
    const lengths = ["3xs", "2xs", "xs", "sm", "base", "md", "lg", "xl", "2xl", "3xl", "4xl", "5xl"].map((step) => `font-size: var(--text-${step})`);
    lengths.push("inline-size: calc(var(--spacing) * 16)", "inline-size: var(--sd-space-item)", "inline-size: var(--sd-space-block)", "inline-size: var(--sd-space-region)");
    const drifted = lengths.filter((declaration) => sizeOf(slide, declaration) !== sizeOf(document.body, declaration));
    const fill = slide.querySelector(".sd-slide-fill");
    const inner = slide.getBoundingClientRect().bottom - parseFloat(getComputedStyle(slide).paddingBlockEnd);

    const before = deck.getAttribute("style");
    deck.style.setProperty("--deck-h", "90rem");
    deck.style.inlineSize = "160rem";
    await frame();
    const grown = parseFloat(getComputedStyle(strip).getPropertyValue("--deck-scale"));
    const grownTitle = parseFloat(getComputedStyle(slide.querySelector("h3")).fontSize);
    deck.setAttribute("style", before);
    await frame();
    return {
      atRest: getComputedStyle(strip).getPropertyValue("--deck-scale").trim(),
      drifted,
      gapUnderFill: Math.round(Math.abs(fill.getBoundingClientRect().bottom - inner)),
      blockHeight: Math.round(fill.firstElementChild.getBoundingClientRect().height),
      fillHeight: Math.round(fill.getBoundingClientRect().height),
      grown,
      titleRatio: grownTitle / parseFloat(getComputedStyle(slide.querySelector("h3")).fontSize),
    };
  });
  if (scaled.atRest !== "1") fail(`${where} deck`, `data-scale: --deck-scale is ${scaled.atRest} in a deck under 1280 by 720, expected 1`);
  if (scaled.drifted.length) fail(`${where} deck`, `data-scale at 1 changed ${scaled.drifted.join(", ")}: the sizes in deck.css no longer match tokens.css`);
  if (scaled.gapUnderFill > 1) fail(`${where} deck`, `sd-slide-fill stops ${scaled.gapUnderFill}px short of the end of its slide`);
  if (scaled.fillHeight < 192 || Math.abs(scaled.blockHeight - scaled.fillHeight) > 1) fail(`${where} deck`, `what sd-slide-fill holds is ${scaled.blockHeight}px tall in a ${scaled.fillHeight}px block, expected both to be the height left in the slide`);
  if (Math.abs(scaled.grown - 2) > 0.01) fail(`${where} deck`, `data-scale: --deck-scale is ${scaled.grown} in a 160rem by 90rem deck, expected 2`);
  if (Math.abs(scaled.titleRatio - 2) > 0.02) fail(`${where} deck`, `data-scale: a title grew ${scaled.titleRatio} times at a scale of 2`);

  const arrived = () => page.evaluate(() => [...document.querySelectorAll("#demo-deck-fill .sd-slide[data-arrived]")].map((slide) => slide.id).join());
  await page.click('#demo-deck-fill [data-sd-deck-go="next"]');
  await page.waitForFunction(() => document.querySelector("#demo-deck-fill .sd-slide[aria-current='true']")?.id === "demo-deck-fill-plan", null, { timeout: 2000 }).catch(() => {});
  if ((await arrived()) !== "demo-deck-fill-plan") fail(`${where} deck`, `data-enter: after the Next button data-arrived is on ${JSON.stringify(await arrived())}, expected the slide it cut to`);
  await page.evaluate(() => document.querySelector("#demo-deck-fill .sd-deck-slides").scrollTo({ left: 0, behavior: "instant" }));
  await page.waitForFunction(() => document.querySelector("#demo-deck-fill .sd-slide[aria-current='true']")?.id === "demo-deck-fill-load", null, { timeout: 2000 }).catch(() => {});
  if ((await arrived()) !== "") fail(`${where} deck`, `data-enter: after a scroll of the strip data-arrived is still on ${JSON.stringify(await arrived())}`);
}
