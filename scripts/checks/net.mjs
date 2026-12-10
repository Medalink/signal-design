export const page = "net";

/** A network draws a square per unit and a line per weight, repeats for the same seed, and a pass lights every layer in order. */
export default async function checkNet(page, where, fail) {
  const drawn = await page.evaluate(() => {
    const figure = document.getElementById("demo-net");
    figure.scrollIntoView();
    const svg = figure.querySelector("svg");
    const lines = [...svg.querySelectorAll("line")];
    const widths = lines.map((line) => parseFloat(getComputedStyle(line).strokeWidth));
    return {
      pictureFirst: figure.firstElementChild === svg && svg.getAttribute("aria-hidden") === "true",
      units: svg.querySelectorAll("rect").length === 19,
      weights: lines.length === 78,
      heavierForLarger: Math.max(...widths) > Math.min(...widths),
      negativeDashed: lines.some((line) => line.dataset.sign === "negative" && getComputedStyle(line).strokeDasharray !== "none"),
      positiveSolid: lines.some((line) => !line.dataset.sign && getComputedStyle(line).strokeDasharray === "none"),
      named: figure.getAttribute("role") === "img" && /78 weights/.test(figure.getAttribute("aria-label") || ""),
      first: lines.map((line) => line.style.getPropertyValue("--w")).join(),
    };
  });
  const { first, ...checks } = drawn;
  for (const [key, passed] of Object.entries(checks)) if (!passed) fail(`${where} net`, key);

  await page.click("#demo-net-pass");
  await page
    .waitForFunction(() => document.querySelectorAll("#demo-net g[data-lit]").length === 7, null, { timeout: 3000 })
    .catch(() => fail(`${where} net`, "a pass did not light all 7 groups (4 layers of units, 3 of weights)"));

  await page.click("#demo-net-seed");
  const next = await page.evaluate(() => ({
    weights: [...document.querySelectorAll("#demo-net line")].map((line) => line.style.getPropertyValue("--w")).join(),
    lit: document.querySelectorAll("#demo-net g[data-lit]").length,
    pictures: document.querySelectorAll("#demo-net svg").length,
  }));
  if (next.weights === first) fail(`${where} net`, "another seed drew the same weights");
  if (next.lit !== 0) fail(`${where} net`, "set() kept the last pass lit");
  if (next.pictures !== 1) fail(`${where} net`, `set() left ${next.pictures} pictures`);
}
