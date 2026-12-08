export const page = "snippet";

export default async function checkSnippet(page, where, fail) {
  const got = await page.evaluate(() => {
    const block = document.getElementById("components-snippet");
    block.scrollIntoView();
    const first = block.querySelector(".sd-snippet");
    const text = first.querySelector(".sd-snippet-text");
    return {
      promptUnselectable: getComputedStyle(first.querySelector(".sd-snippet-prompt")).userSelect === "none",
      textSize: parseFloat(getComputedStyle(text).fontSize),
      copyAttr: first.querySelector(".sd-snippet-copy").dataset.sdCopy,
      scrolls: text.tabIndex === 0,
      square: getComputedStyle(first).borderRadius === "0px",
    };
  });
  if (!got.promptUnselectable) fail(`${where} snippet`, "prompt is selectable");
  if (got.textSize < 14) fail(`${where} snippet`, `text is ${got.textSize}px`);
  if (!got.copyAttr) fail(`${where} snippet`, "copy button has no data-sd-copy");
  if (!got.scrolls) fail(`${where} snippet`, "text is not focusable");
  if (!got.square) fail(`${where} snippet`, "container is rounded");

  const copied = await page.evaluate(async () => {
    const written = [];
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (value) => void written.push(value) } });
    const first = document.querySelector("#components-snippet .sd-snippet");
    first.querySelector(".sd-snippet-copy").click();
    for (let i = 0; i < 40 && !document.querySelector(".sd-toast"); i++) await new Promise((r) => setTimeout(r, 50));
    return { written, toast: document.querySelector(".sd-toast")?.textContent ?? "", expected: first.querySelector(".sd-snippet-text").textContent };
  });
  if (copied.written[0] !== copied.expected) fail(`${where} snippet`, `copied ${JSON.stringify(copied.written[0])}`);
  if (!/Copied/.test(copied.toast)) fail(`${where} snippet`, `no copy feedback, got ${JSON.stringify(copied.toast)}`);

  const touch = await page.context().browser().newContext({ viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true });
  let narrow;
  try {
    const phone = await touch.newPage();
    await phone.goto(page.url(), { waitUntil: "load" });
    await phone.waitForSelector("#components-snippet .sd-snippet");
    narrow = await phone.evaluate(async () => {
      const block = document.getElementById("components-snippet");
      const first = block.querySelector(".sd-snippet");
      const text = first.querySelector(".sd-snippet-text");
      text.textContent = `${text.textContent} --flag-one=value-one --flag-two=value-two --flag-three=value-three --flag-four=value-four`;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const root = document.documentElement;
      return {
        pageOverflow: root.scrollWidth - root.clientWidth,
        scrolls: text.scrollWidth > text.clientWidth,
        textOverflow: getComputedStyle(text).textOverflow,
        button: first.querySelector(".sd-snippet-copy").getBoundingClientRect().height,
        inside: first.getBoundingClientRect().right <= root.clientWidth + 0.5,
      };
    });
  } finally {
    await touch.close();
  }
  if (narrow.pageOverflow > 0) fail(`${where} snippet`, `page overflows by ${narrow.pageOverflow}px at 375px`);
  if (!narrow.scrolls) fail(`${where} snippet`, "a long command does not scroll inside the text");
  if (narrow.textOverflow === "ellipsis") fail(`${where} snippet`, "a long command is truncated");
  if (narrow.button < 43.5) fail(`${where} snippet`, `copy button is ${narrow.button}px tall at 375px`);
  if (!narrow.inside) fail(`${where} snippet`, "snippet leaves the viewport at 375px");
}
