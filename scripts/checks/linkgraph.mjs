export const page = "charts";

/** The link graph's type filter hides its nodes and search dims the rest. */
export default async function checkLinkGraph(page, where, fail) {
  const got = await page.evaluate(async () => {
    const graph = document.getElementById("demo-linkgraph");
    graph.scrollIntoView();
    const news = [...graph.querySelectorAll('.sd-linkgraph-node[data-type="News"]')];
    const box = [...graph.querySelectorAll('.sd-linkgraph-list input')].find((i) => i.closest(".sd-check")?.textContent.includes("News"));
    box.checked = false;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    const hidden = news.every((n) => n.hasAttribute("data-off"));
    box.checked = true;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    const shown = news.every((n) => !n.hasAttribute("data-off"));
    const search = graph.querySelector('.sd-linkgraph-side input[type="search"]');
    search.value = "wiki";
    search.dispatchEvent(new Event("input", { bubbles: true }));
    const dimmed = graph.querySelector('.sd-linkgraph-node[data-k="atlas.press"]').hasAttribute("data-dim");
    const kept = !graph.querySelector('.sd-linkgraph-node[data-k="commons.wiki"]').hasAttribute("data-dim");
    search.value = "";
    search.dispatchEvent(new Event("input", { bubbles: true }));
    return { hidden, shown, dimmed, kept };
  });
  for (const [key, passed] of Object.entries(got)) if (!passed) fail(`${where} link graph`, `${key} (type filter hides and shows, search dims the rest)`);
}