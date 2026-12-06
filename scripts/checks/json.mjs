export const page = "stats";

/** The JSON viewer opens to expandDepth, toggles per node, expands and collapses all, redraws on set(), and never overflows the page. */
export default async function checkJson(page, where, fail) {
  const got = await page.evaluate(async () => {
    const root = document.getElementById("json-demo");
    root.scrollIntoView();
    const nodes = () => [...root.querySelectorAll("details")];
    const open = () => nodes().filter((d) => d.open).length;
    const button = (name) => [...root.querySelectorAll(".sd-json-head button")].find((b) => b.textContent === name);
    const initial = { open: open(), total: nodes().length, deepClosed: !root.querySelector(".sd-json-children .sd-json-children details").open };
    const first = nodes()[2];
    const before = first.open;
    first.querySelector("summary").click();
    const toggled = first.open !== before;
    button("Expand all").click();
    const expanded = open() === nodes().length;
    button("Collapse all").click();
    const collapsed = open() === 0;
    window.jsonDemo.set({ circular: null, list: [1, 2] });
    const next = root.querySelector(".sd-json-body").textContent;
    const redrawn = next.includes('"list"') && !next.includes("run_4821");
    const circle = { a: 1 };
    circle.self = circle;
    window.jsonDemo.set(circle);
    window.jsonDemo.expandAll();
    const safe = root.querySelector(".sd-json-body").textContent.includes("[Circular]");
    window.jsonDemo.set({ id: "run_4821", env: { url: "x".repeat(400) } });
    const body = root.querySelector(".sd-json-body");
    return { initial, toggled, expanded, collapsed, redrawn, safe, scrolls: body.scrollWidth > body.clientWidth, contained: root.scrollWidth <= root.clientWidth + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth };
  });
  if (got.initial.open !== 4 || got.initial.total < 4 || !got.initial.deepClosed) fail(where, `json initial depth ${JSON.stringify(got.initial)}`);
  for (const key of ["toggled", "expanded", "collapsed", "redrawn", "safe", "scrolls", "contained"]) if (!got[key]) fail(where, `json ${key}`);
  await page.setViewportSize({ width: 375, height: 800 });
  const narrow = await page.evaluate(() => {
    const root = document.getElementById("json-demo");
    return document.documentElement.scrollWidth <= document.documentElement.clientWidth && root.getBoundingClientRect().right <= innerWidth;
  });
  if (!narrow) fail(where, "json overflows at 375px");
  await page.setViewportSize({ width: 1280, height: 800 });
}
