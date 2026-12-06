export const page = "type";

const NEXT = "Zebra 1111 iiii 0000";

/** The playground types into the specimen and all four faces, and each control restyles them. */
export default async function checkTypePlayground(page, where, fail) {
  await page.fill("#type-play-text", NEXT);
  const typed = await page.evaluate((text) => {
    const targets = [...document.querySelectorAll("#tokens-playground [data-play-text]")];
    return { count: targets.length, all: targets.every((el) => el.textContent === text) };
  }, NEXT);
  if (typed.count !== 5 || !typed.all) fail(where, `typed text reached ${typed.count} of 5 targets, all matching: ${typed.all}`);

  for (const [group, value] of [["face", "system"], ["weight", "semibold"], ["size", "3xl"], ["numerals", "tabular"]]) {
    await page.click(`#tokens-playground [data-play="${group}"] button[value="${value}"]`);
  }
  const got = await page.evaluate(() => {
    const style = getComputedStyle(document.getElementById("type-play-specimen"));
    const cards = [...document.querySelectorAll("#tokens-playground [data-play-compare]")].map((el) => getComputedStyle(el));
    const face = (name) => getComputedStyle(document.querySelector(`#tokens-playground .sd-card[data-font="${name}"] [data-play-compare]`)).fontFamily;
    return {
      family: style.fontFamily,
      weight: style.fontWeight,
      size: style.fontSize,
      numerals: style.fontVariantNumeric,
      cardWeights: cards.map((c) => c.fontWeight),
      cardSizes: cards.map((c) => c.fontSize),
      faces: [face("geist"), face("system"), face("leon-sans"), face("source-code-pro")],
      glyphs: getComputedStyle(document.getElementById("type-play-glyphs")).fontFamily,
    };
  });
  if (!/apple-system/.test(got.family)) fail(where, `specimen family ${got.family}`);
  if (!/apple-system/.test(got.glyphs)) fail(where, `glyph strip family ${got.glyphs}`);
  if (got.weight !== "600") fail(where, `specimen weight ${got.weight}`);
  if (got.size !== "38px") fail(where, `specimen size ${got.size}`);
  if (!/tabular-nums/.test(got.numerals)) fail(where, `specimen numerals ${got.numerals}`);
  if (!got.cardWeights.every((w) => w === "600") || !got.cardSizes.every((s) => s === "38px")) fail(where, `cards ${got.cardWeights} ${got.cardSizes}`);
  if (new Set(got.faces).size !== 4) fail(where, `the four cards share a face: ${got.faces.join(" | ")}`);

  await page.click('#tokens-playground [data-play="face"] button[value="reading"]');
  const reading = await page.evaluate(() => getComputedStyle(document.getElementById("type-play-specimen")).fontFamily);
  if (!/Literata/.test(reading)) fail(where, `reading family ${reading}`);
}
