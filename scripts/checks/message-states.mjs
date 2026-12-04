export const page = "messages";

/** Message states: no row draws a start edge; a mentioned, current or selected row takes a fill and an own row takes none. */
export default async function checkMessageStates(page, where, fail) {
  const got = await page.evaluate(() => {
    const block = document.getElementById("conversation-message-edges-and-selection");
    block.scrollIntoView();
    const resolve = (prop, value) => {
      const probe = document.createElement("i");
      probe.style.setProperty(prop, value);
      block.append(probe);
      const v = getComputedStyle(probe).getPropertyValue(prop);
      probe.remove();
      return v;
    };
    const color = (token) => resolve("color", `var(${token})`);
    const make = (attrs) => {
      const m = document.createElement("article");
      m.className = "sd-message";
      for (const [k, v] of Object.entries(attrs)) k.startsWith("--") ? m.style.setProperty(k, v) : m.setAttribute(k, v);
      block.append(m);
      const s = getComputedStyle(m);
      const out = { edge: s.borderInlineStartWidth, fill: s.backgroundColor, inset: s.boxShadow };
      m.remove();
      return out;
    };
    const clear = "rgba(0, 0, 0, 0)";
    const states = [{}, { "data-own": "" }, { "data-mention": "" }, { "data-selected": "" }, { "aria-current": "true" }, { "data-editing": "" }, { "data-failed": "" }, { "data-failed": "", "aria-current": "true" }, { "--edge": "var(--sd-extra)" }];
    return {
      noEdge: states.every((attrs) => make(attrs).edge === "0px" && make(attrs).inset === "none"),
      plainNoFill: make({}).fill === clear,
      ownNoFill: make({ "data-own": "" }).fill === clear,
      mentionFill: make({ "data-mention": "" }).fill !== clear,
      currentFill: make({ "aria-current": "true" }).fill !== clear,
      currentFalse: make({ "aria-current": "false" }).fill === clear,
      selectedFill: make({ "data-own": "", "data-selected": "" }).fill === color("--sd-raised"),
    };
  });
  for (const [key, passed] of Object.entries(got)) if (!passed) fail(`${where} message states`, key);
}
