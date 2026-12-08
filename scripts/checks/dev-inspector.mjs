export const page = "dev-inspector";

/** The inspector toggles, switches theme and font live, finds a planted violation, and dispose leaves nothing behind. */
export default async function checkDevInspector(page, where, fail) {
  const got = await page.evaluate(async () => {
    const url = performance.getEntriesByType("resource").find((entry) => /\/dev\.js(\?|$)/.test(entry.name))?.name;
    if (!url) return { missing: true };
    const { mountInspector } = await import(url);
    const { setTheme } = await import(new URL("theme.js", url).href);
    const root = document.documentElement;
    const panel = () => document.querySelector(".sd-inspector");
    const leftovers = () => document.querySelectorAll(".sd-inspector, [data-sd-inspector-style], [data-sd-inspector-hit]").length;
    const wait = (test) =>
      new Promise((resolve) => {
        const start = performance.now();
        const poll = () => (test() || performance.now() - start > 2000 ? resolve(test()) : setTimeout(poll, 20));
        poll();
      });

    const before = { theme: root.dataset.theme, font: root.dataset.font };
    const closedAtStart = !panel();
    const inspector = mountInspector();
    const again = mountInspector();
    const unique = inspector === again && document.querySelectorAll(".sd-inspector").length === 1;
    const hiddenAfterMount = panel().hidden;
    const attrs = {
      role: panel().getAttribute("role"),
      label: panel().getAttribute("aria-label"),
      ignore: panel().getAttribute("data-sd-check-ignore"),
      close: panel().querySelector("[data-inspector-close]").getAttribute("aria-label"),
    };

    inspector.open();
    const opened = !panel().hidden;
    inspector.toggle();
    const toggledClosed = panel().hidden;
    inspector.toggle();

    panel().querySelector('[data-inspector-theme="paper"]').click();
    const paper = { theme: root.dataset.theme, pressed: panel().querySelector('[data-inspector-theme="paper"]').getAttribute("aria-pressed") };
    setTheme("graphite");
    const synced = panel().querySelector('[data-inspector-theme="graphite"]').getAttribute("aria-pressed");

    panel().querySelector('[data-inspector-font="system"]').click();
    const fontApplied = await wait(() => root.dataset.font === "system");
    const fontPressed = await wait(() => panel().querySelector('[data-inspector-font="system"]').getAttribute("aria-pressed") === "true");

    const clean = inspector.scan().filter((f) => f.element.closest(".sd-inspector")).length;

    const bad = document.createElement("div");
    bad.id = "inspector-probe";
    bad.textContent = "probe";
    bad.style.cssText = "border-radius: 13px; width: 120px; height: 40px; background: var(--sd-field-fill)";
    document.querySelector("main, .sd-shell-content, body").append(bad);
    const found = inspector.scan();
    const hit = found.find((f) => f.rule === "corners" && f.element === bad);
    const outlined = bad.hasAttribute("data-sd-inspector-hit");
    const listed = panel().querySelectorAll("ul button").length > 0;
    inspector.clear();
    const cleared = !document.querySelector("[data-sd-inspector-hit]") && panel().querySelectorAll("ul button").length === 0;

    inspector.scan();
    inspector.close();
    const closedClears = !document.querySelector("[data-sd-inspector-hit]");
    bad.remove();
    inspector.scan();
    inspector.dispose();
    const left = leftovers();
    const reopened = mountInspector();
    const fresh = reopened !== inspector;
    reopened.dispose();

    root.dataset.theme = before.theme;
    if (before.font) root.dataset.font = before.font;
    else delete root.dataset.font;
    localStorage.removeItem("sd-theme");
    localStorage.removeItem("sd-font");
    return { closedAtStart, unique, hiddenAfterMount, attrs, opened, toggledClosed, paper, synced, fontApplied, fontPressed, clean, hit: !!hit, outlined, listed, cleared, closedClears, left, fresh, after: leftovers() };
  });

  const here = `${where} dev inspector`;
  if (got.missing) return fail(here, "the page never loaded src/js/dev.js");
  if (!got.closedAtStart) fail(here, "the panel exists before mountInspector");
  if (!got.unique) fail(here, "a second mountInspector did not return the same panel");
  if (!got.hiddenAfterMount) fail(here, "the panel is open after mount without open: true");
  if (got.attrs.role !== "region" || got.attrs.label !== "Signal inspector" || got.attrs.close !== "Close inspector") fail(here, `panel semantics ${JSON.stringify(got.attrs)}`);
  if (!got.attrs.ignore?.includes("corners") || !got.attrs.ignore.includes("target")) fail(here, `data-sd-check-ignore is ${got.attrs.ignore}`);
  if (!got.opened || !got.toggledClosed) fail(here, `open ${got.opened}, toggled closed ${got.toggledClosed}`);
  if (got.paper.theme !== "paper" || got.paper.pressed !== "true") fail(here, `theme button gave ${JSON.stringify(got.paper)}`);
  if (got.synced !== "true") fail(here, "the theme buttons did not follow sd:theme");
  if (!got.fontApplied || !got.fontPressed) fail(here, `font button applied ${got.fontApplied}, pressed ${got.fontPressed}`);
  if (got.clean) fail(here, "the scan flagged the inspector itself");
  if (!got.hit) fail(here, "the scan missed a 13px radius planted in the page");
  if (!got.outlined || !got.listed) fail(here, `outlined ${got.outlined}, listed ${got.listed}`);
  if (!got.cleared) fail(here, "Clear left highlights or findings behind");
  if (!got.closedClears) fail(here, "closing left highlights behind");
  if (got.left || got.after) fail(here, `dispose left ${got.left} nodes behind (${got.after} at the end)`);
  if (!got.fresh) fail(here, "mounting after dispose returned the disposed inspector");
}
