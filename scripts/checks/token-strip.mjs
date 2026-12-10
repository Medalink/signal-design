export const page = "token-strip";

/** A token strip shows each cut by alternating two fills, keeps a token's own space, prints its number and dashes the token not written yet. */
export default async function checkTokenStrip(page, where, fail) {
  const got = await page.evaluate(() => {
    const strip = document.getElementById("demo-token-strip");
    strip.scrollIntoView();
    const tokens = [...strip.children];
    const fills = tokens.map((token) => getComputedStyle(token).backgroundColor);
    const ids = document.getElementById("demo-token-ids");
    const next = getComputedStyle(ids.querySelector('[data-state="next"]'));
    const number = getComputedStyle(ids.firstElementChild, "::after");
    return {
      twoFills: new Set(fills).size === 2,
      alternate: fills.every((fill, i) => i === 0 || fill !== fills[i - 1]),
      keepsSpaces: getComputedStyle(tokens[1]).whiteSpaceCollapse === "preserve" && tokens[1].getBoundingClientRect().width > tokens[0].getBoundingClientRect().width,
      mono: getComputedStyle(strip).fontFamily === getComputedStyle(document.documentElement).getPropertyValue("--sd-font-mono").trim() || /Source Code Pro/.test(getComputedStyle(strip).fontFamily),
      number: /791/.test(number.content) && parseFloat(number.fontSize) >= 12,
      nextDashed: next.outlineStyle === "dashed" && next.backgroundColor === "rgba(0, 0, 0, 0)",
    };
  });
  for (const [key, passed] of Object.entries(got)) if (!passed) fail(`${where} token strip`, key);
}
