export const page = "token-strip";

/** A token strip shows each cut by alternating two fills, keeps a token's own space, prints its number, dashes the token not written yet and fills a weighted token by its weight. */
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
      ...weights(),
    };

    function weights() {
      const strip = document.getElementById("demo-token-weights");
      const alphaOf = (token) => {
        const probe = document.createElement("canvas").getContext("2d");
        probe.fillStyle = getComputedStyle(token).backgroundColor;
        probe.fillRect(0, 0, 1, 1);
        return probe.getImageData(0, 0, 1, 1).data[3] / 255;
      };
      const byWeight = [...strip.querySelectorAll('[data-state="weighted"]')].map((token) => ({ weight: Number(token.style.getPropertyValue("--w")), alpha: alphaOf(token) }));
      byWeight.sort((one, other) => one.weight - other.weight);
      const current = getComputedStyle(strip.querySelector('[aria-current="true"]'));
      const ink = document.createElement("span");
      ink.style.color = "var(--sd-fg)";
      strip.append(ink);
      const fg = getComputedStyle(ink).color;
      ink.remove();
      const heaviest = byWeight.at(-1).alpha;
      return {
        weightFillsGrow: byWeight.every((token, at) => at === 0 || token.alpha >= byWeight[at - 1].alpha) && byWeight[0].alpha < 0.02 && heaviest > 0.3 && heaviest < 0.4,
        currentSolid: current.backgroundColor === fg && current.color !== fg,
      };
    }
  });
  for (const [key, passed] of Object.entries(got)) if (!passed) fail(`${where} token strip`, key);
}
