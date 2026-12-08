export const page = "marks";

/**
 * sd-word: each state draws its own line shape, a low word's fill deepens as
 * --conf falls, the selected word is outlined, the playing word is filled, a
 * hover fills a plain word, and a keyboard-focused word shows a focus ring.
 */
export default async function checkTranscriptWords(page, where, fail) {
  const got = await page.evaluate(async () => {
    const block = document.getElementById("marks-transcript-words");
    block.scrollIntoView();
    const words = [...block.querySelectorAll(".sd-word")];
    const find = (pick) => words.find(pick);
    const state = (name) => find((w) => w.dataset.state === name);
    const settled = () => Promise.all(block.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {})));
    await settled();

    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const alpha = (css) => {
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = "#000";
      probe.fillStyle = css;
      probe.fillRect(0, 0, 1, 1);
      return probe.getImageData(0, 0, 1, 1).data[3];
    };
    const fill = (el) => alpha(getComputedStyle(el).backgroundColor);
    const line = (el) => {
      const s = getComputedStyle(el);
      return { style: s.textDecorationStyle, thickness: s.textDecorationThickness, visible: alpha(s.textDecorationColor) > 0 };
    };

    const plain = find((w) => !w.dataset.state && !w.hasAttribute("data-playing") && !w.hasAttribute("data-match") && !w.hasAttribute("aria-current"));
    const lows = words.filter((w) => w.dataset.state === "low").sort((a, b) => Number(b.style.getPropertyValue("--conf")) - Number(a.style.getPropertyValue("--conf")));
    const selected = find((w) => w.getAttribute("aria-current") === "true");
    const playing = find((w) => w.hasAttribute("data-playing"));
    const match = find((w) => w.hasAttribute("data-match"));
    const note = block.querySelector(".sd-word-note");

    const lines = Object.fromEntries(["low", "alt", "fixed", "verified"].map((name) => [name, line(state(name))]));
    const out = {
      plainHasNoLine: !line(plain).visible && fill(plain) === 0,
      lineShapes: lines.low.style === "dashed" && lines.alt.style === "double" && lines.fixed.style === "dotted" && lines.verified.style === "solid",
      linesVisible: Object.values(lines).every((l) => l.visible),
      verifiedThin: parseFloat(lines.verified.thickness) < parseFloat(lines.alt.thickness),
      confDeepens: lows.length >= 3 && fill(lows[0]) < fill(lows[1]) && fill(lows[1]) < fill(lows[2]),
      selectedOutlined: getComputedStyle(selected).outlineStyle === "solid" && parseFloat(getComputedStyle(selected).outlineWidth) >= 1,
      playingFilled: fill(playing) > 0,
      matchFilled: fill(match) > 0,
      noteMono: getComputedStyle(note).display === "inline-block" && parseFloat(getComputedStyle(note).fontSize) >= 12,
      oneTabStop: block.querySelectorAll('.sd-word[tabindex="0"]').length === 1,
      roleButton: words.every((w) => w.getAttribute("role") === "button"),
      wrapsInOneBlock: new Set(words.map((w) => w.closest(".sd-words"))).size === 1,
    };
    return out;
  });
  for (const [key, passed] of Object.entries(got)) if (!passed) fail(`${where} transcript words`, key);

  const hoverable = await page.evaluate(() => matchMedia("(hover: hover)").matches);
  const plain = page.locator("#demo-words .sd-word:not([data-state]):not([data-playing]):not([data-match]):not([aria-current])").nth(1);
  await plain.scrollIntoViewIfNeeded();
  if (hoverable) {
    await plain.hover();
    const handle = await plain.elementHandle();
    const filled = await page
      .waitForFunction(
        (el) => {
          const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
          probe.clearRect(0, 0, 1, 1);
          probe.fillStyle = getComputedStyle(el).backgroundColor;
          probe.fillRect(0, 0, 1, 1);
          return probe.getImageData(0, 0, 1, 1).data[3] > 0;
        },
        handle,
        { timeout: 2000 },
      )
      .then(() => true, () => false);
    if (!filled) fail(`${where} transcript words`, "a hovered plain word has no fill");
    await page.mouse.move(0, 0);
  }

  const stop = page.locator('#demo-words .sd-word[tabindex="0"]');
  await page.keyboard.press("Shift");
  await stop.focus();
  const ring = await stop.evaluate((el) => ({ visible: el.matches(":focus-visible"), width: parseFloat(getComputedStyle(el).outlineWidth), style: getComputedStyle(el).outlineStyle }));
  if (!ring.visible) fail(`${where} transcript words`, "the focused word does not match :focus-visible after a key press");
  else if (ring.style !== "solid" || ring.width < 2) fail(`${where} transcript words`, `the focus ring is ${ring.width}px ${ring.style}, want a solid 2px or more`);
  await stop.evaluate((el) => el.blur());

  if (page.context().browser()?.browserType().name() === "chromium") {
    await page.emulateMedia({ forcedColors: "active" });
    const forced = await page.evaluate(() => {
      const playing = document.querySelector("#demo-words .sd-word[data-playing]");
      const s = getComputedStyle(playing);
      return { bg: s.backgroundColor, fg: s.color };
    });
    await page.emulateMedia({ forcedColors: "none" });
    if (forced.bg === forced.fg) fail(`${where} transcript words`, `in forced colors the playing word is ${forced.bg} on ${forced.fg}`);
  }
}
