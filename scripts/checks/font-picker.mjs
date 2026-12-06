export const page = "type";

/** The font picker swaps the text face only, loads it first, and the last pick wins. */
export default async function checkFontPicker(page, where, fail) {
  const got = await page.evaluate(async () => {
    const root = document.documentElement;
    // WebKit drops the quotes around family names; compare without them.
    const family = (el) => getComputedStyle(el).fontFamily.replaceAll("\"", "");
    const code = document.querySelector("main code, .sd-shell-content code");
    const button = (name) => document.querySelector(`[data-sd-font="${name}"]`);
    const settled = () => new Promise((r) => setTimeout(r, 600));

    const defaultFamily = family(document.body);
    const geistCard = document.querySelector('.sd-card[data-font="geist"]');
    const geistSubtree = family(geistCard.querySelector(".font-semibold"));
    button("geist").click();
    await new Promise((r) => document.addEventListener("sd:font", r, { once: true }));
    await document.fonts.ready;
    const geist = {
      body: family(document.body),
      loaded: ["400", "500", "600"].every((weight) => document.fonts.check(`${weight} 1em Geist`)),
      pressed: button("geist").getAttribute("aria-pressed"),
      saved: localStorage.getItem("sd-font"),
    };
    const codeBefore = family(code);
    const card = document.querySelector('.sd-card[data-font="leon-sans"]');
    const subtree = family(card.querySelector(".font-semibold"));
    const probe = document.createElement("code");
    probe.dataset.font = "leon-sans";
    card.append(probe);
    const utilityWins = family(probe) === family(code);
    probe.remove();

    button("leon-sans").click();
    await new Promise((r) => document.addEventListener("sd:font", r, { once: true }));
    await document.fonts.ready;
    const picked = {
      body: family(document.body),
      code: family(code),
      loaded: document.fonts.check('500 1em "Leon Sans"'),
      pressed: button("leon-sans").getAttribute("aria-pressed"),
      saved: localStorage.getItem("sd-font"),
    };

    button("source-code-pro").click();
    button("system").click();
    await settled();
    const raced = root.dataset.font;
    localStorage.removeItem("sd-font");

    return { geistSubtree, geist, defaultFamily, codeBefore, subtree, utilityWins, picked, raced };
  });

  const { geistSubtree, geist, defaultFamily, codeBefore, subtree, utilityWins, picked, raced } = got;
  if (!defaultFamily.startsWith("-apple-system")) fail(`${where} font picker`, `default text face is ${defaultFamily}`);
  if (!geistSubtree.startsWith("Geist")) fail(`${where} font picker`, `data-font geist subtree is ${geistSubtree}`);
  if (!geist.body.startsWith("Geist")) fail(`${where} font picker`, `picked geist, body is ${geist.body}`);
  if (!geist.loaded) fail(`${where} font picker`, "Geist 400, 500 or 600 did not load");
  if (geist.pressed !== "true" || geist.saved !== "geist") fail(`${where} font picker`, `geist pressed ${geist.pressed}, saved ${geist.saved}`);
  if (!subtree.startsWith("Leon Sans")) fail(`${where} font picker`, `data-font subtree is ${subtree}`);
  if (!utilityWins) fail(`${where} font picker`, "data-font on <code> replaced the code face");
  if (!picked.body.startsWith("Leon Sans")) fail(`${where} font picker`, `picked leon-sans, body is ${picked.body}`);
  if (!picked.loaded) fail(`${where} font picker`, "Leon Sans 500 did not load");
  if (picked.code !== codeBefore) fail(`${where} font picker`, `code face changed to ${picked.code}`);
  if (picked.pressed !== "true" || picked.saved !== "leon-sans") fail(`${where} font picker`, `pressed ${picked.pressed}, saved ${picked.saved}`);
  if (raced !== "system") fail(`${where} font picker`, `last pick was system, page is ${raced}`);
}
