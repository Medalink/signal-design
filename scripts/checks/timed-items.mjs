export const page = "people";

/**
 * A timed item (sd-item with data-wrap and sd-item-time): the title wraps whole
 * instead of ending in an ellipsis, the times line the titles up, the time sits
 * on the title's first line, the row fills its container, the current row is
 * marked, and an ordinary item still cuts its title with an ellipsis.
 */
export default async function checkTimedItems(page, where, fail) {
  const got = await page.evaluate(() => {
    const list = document.getElementById("demo-timed-items");
    list.scrollIntoView();
    const rows = [...list.querySelectorAll(".sd-item")];
    const close = (a, b) => Math.abs(a - b) <= 1.5;
    const inner = list.getBoundingClientRect();
    const titles = rows.map((row) => row.querySelector(".sd-item-title"));
    const times = rows.map((row) => row.querySelector(".sd-item-time"));
    const lineHeight = (el) => parseFloat(getComputedStyle(el).lineHeight);
    const longTitle = titles[0];
    const current = rows.find((row) => row.getAttribute("aria-current") === "true");
    const plain = document.querySelector("#conversation-items-presence-counts .sd-item-title");
    const sub = list.querySelector(".sd-item-sub");

    return {
      titleWraps: longTitle.getBoundingClientRect().height > lineHeight(longTitle) * 1.5,
      titleWhole: titles.every((t) => t.scrollWidth <= t.clientWidth + 1 && getComputedStyle(t).textOverflow !== "ellipsis" && getComputedStyle(t).whiteSpace === "normal"),
      subWraps: getComputedStyle(sub).whiteSpace === "normal" && getComputedStyle(sub).overflow === "visible",
      titlesAligned: titles.every((t) => close(t.getBoundingClientRect().left, titles[0].getBoundingClientRect().left)),
      timesAligned: times.every((t) => close(t.getBoundingClientRect().left, times[0].getBoundingClientRect().left)),
      timeOnFirstLine: rows.every((row, i) => {
        const t = times[i].getBoundingClientRect();
        const title = titles[i].getBoundingClientRect();
        const mid = t.top + t.height / 2;
        return mid >= title.top - 1 && mid <= title.top + lineHeight(titles[i]) + 1;
      }),
      timeMono: times.every((t) => getComputedStyle(t).fontFamily === getComputedStyle(document.documentElement).getPropertyValue("--sd-font-mono").trim() || /mono|Source Code/i.test(getComputedStyle(t).fontFamily)),
      timeSize: times.every((t) => parseFloat(getComputedStyle(t).fontSize) >= 12),
      fillsContainer: rows.every((row) => close(row.getBoundingClientRect().width, inner.width - 2)),
      currentMarked: !!current && getComputedStyle(current).borderInlineStartColor !== "rgba(0, 0, 0, 0)" && getComputedStyle(current).backgroundColor !== "rgba(0, 0, 0, 0)",
      onlyOneCurrent: rows.filter((row) => row.getAttribute("aria-current") === "true").length === 1,
      ordinaryItemStillEllipsizes: getComputedStyle(plain).textOverflow === "ellipsis" && getComputedStyle(plain).whiteSpace === "nowrap",
      noPageOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    };
  });
  for (const [key, passed] of Object.entries(got)) if (!passed) fail(`${where} timed items`, key);
}
