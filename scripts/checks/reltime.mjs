import { formatExactTimestamp, formatRelativeTime } from "../../src/js/reltime.js";

export const page = "timeline";
/** <time data-sd-reltime> reads as relative text, and hover and focus show the exact local and UTC time. */
export default async function checkReltime(page, where, fail) {
  await page.evaluate(() => {
    const block = document.getElementById("components-reltime");
    block.scrollIntoView();
    const list = block.querySelector("ul");
    const make = (id, offsetMs) => {
      const li = document.createElement("li");
      li.innerHTML = `<time id="${id}" class="sd-reltime" data-sd-reltime datetime="${new Date(Date.now() + offsetMs).toISOString()}" tabindex="0"></time>`;
      list.append(li);
    };
    make("reltime-past", -3 * 60000 - 5000);
    make("reltime-future", 2 * 3600000 + 60000);
    make("reltime-now", 1000);
  });
  await page.waitForFunction(() => Boolean(document.getElementById("reltime-past")?.textContent), null, { timeout: 2000 });

  const got = await page.evaluate(() => {
    const text = (id) => document.getElementById(id).textContent;
    return {
      past: text("reltime-past"),
      future: text("reltime-future"),
      now: text("reltime-now"),
      tip: document.getElementById("reltime-past").dataset.sdTip,
      underline: getComputedStyle(document.getElementById("reltime-past")).textDecorationStyle,
    };
  });
  if (!/3\s?m/.test(got.past) || !/ago/.test(got.past)) fail(where, `past time reads "${got.past}"`);
  if (!/^in 2\s?h/.test(got.future)) fail(where, `future time reads "${got.future}"`);
  if (!/^now$/i.test(got.now)) fail(where, `a time within seconds reads "${got.now}"`);
  if (!/^Local: .+ · UTC: .+UTC/.test(got.tip ?? "")) fail(where, `exact time tip is "${got.tip}"`);
  const now = Date.parse("2026-12-06T12:00:00Z");
  const exact = formatExactTimestamp("2026-12-06T17:30:00Z", { locale: "en" });
  const fn = [formatRelativeTime(now - 180000, { now, locale: "en" }), formatRelativeTime(now + 7200000, { now, locale: "en" }), formatRelativeTime(now, { now, locale: "en" }), formatRelativeTime("nope")];
  if (!/ago/.test(fn[0]) || !/^in 2\s?h/.test(fn[1]) || !/^now$/i.test(fn[2]) || fn[3] !== "") {
    fail(where, `formatRelativeTime past/future/now/invalid: ${JSON.stringify(fn)}`);
  }
  if (!/UTC/.test(exact.utc) || exact.iso !== "2026-12-06T17:30:00.000Z" || !exact.local) fail(where, "formatExactTimestamp lacks local, UTC or ISO");
  if (got.underline !== "dotted") fail(where, `sd-reltime underline is ${got.underline}`);

  await page.locator("#reltime-past").hover();
  const hovered = await page
    .waitForFunction(() => /^Local: .+UTC: /.test(document.querySelector(".sd-tooltip[role=tooltip]")?.textContent ?? ""), null, { timeout: 2000 })
    .then(() => true, () => false);
  if (!hovered) fail(where, "hover on a relative time does not show local and UTC");
  await page.mouse.move(0, 0);
  await page.waitForFunction(() => !document.querySelector(".sd-tooltip:not([data-leaving])"), null, { timeout: 2000 }).catch(() => {});

  await page.locator("#reltime-future").focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  const focused = await page
    .waitForFunction(() => /^Local: .+UTC: /.test(document.querySelector(".sd-tooltip:not([data-leaving])")?.textContent ?? ""), null, { timeout: 2000 })
    .then(() => true, () => false);
  if (!focused) fail(where, "keyboard focus on a relative time does not show local and UTC");
}
