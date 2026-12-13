import { pageOfHash } from "../pages.js";
import { mountLibrary } from "../library.js";
import { mountWave } from "./home-wave.js";
import { mountWall } from "./home-wall.js";
import { mountScrollers } from "./home-scrollers.js";

function mountCatalog() {
  const wall = document.querySelector(".home-wall");
  const buttons = wall.querySelectorAll("[data-wall-group]");
  const groups = wall.querySelector(".wall-select select");
  const grid = wall.querySelector(".wall-grid");
  const tiles = [...grid.querySelectorAll(".wall-tile")];
  const byName = [...tiles].sort((a, b) => a.querySelector("h3").textContent.localeCompare(b.querySelector("h3").textContent, "en"));
  const views = wall.querySelectorAll(".wall-view input");
  const count = wall.querySelector(".wall-count");
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  let arrival;
  motion.addEventListener("change", () => arrival?.cancel());
  const apply = (group, view) => {
    groups.value = group;
    wall.dataset.group = group;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.wallGroup === group));
    let visible = 0;
    for (const tile of tiles) {
      tile.hidden = group !== "All" && tile.dataset.group !== group;
      if (!tile.hidden) visible++;
    }
    count.textContent = `${visible} ${visible === 1 ? "component" : "components"} in ${view} view`;
    for (const input of views) input.checked = input.value === view;
    if (view !== (wall.dataset.view ?? "grid")) grid.append(...(view === "list" ? byName : tiles));
    wall.dataset.view = view;
  };
  const update = () => {
    const view = wall.querySelector(".wall-view :checked").value;
    const changed = wall.dataset.group !== groups.value || wall.dataset.view !== view;
    const pinned = wall.getBoundingClientRect().top < document.querySelector(".doc-topbar").offsetHeight;
    const next = new URL(location.href);
    if (next.hash && next.hash !== "#home-components") next.hash = "home-components";
    if (groups.value === "All") next.searchParams.delete("group");
    else next.searchParams.set("group", groups.value);
    if (view === "grid") next.searchParams.delete("view");
    else next.searchParams.set("view", view);
    history.replaceState(history.state, "", next);
    apply(groups.value, view);
    if (pinned) wall.scrollIntoView();
    if (changed && motion.matches) {
      arrival?.cancel();
      const style = getComputedStyle(grid);
      const time = style.getPropertyValue("--sd-motion-enter").trim();
      arrival = grid.animate([{ translate: "0 5px" }, { translate: "none" }], {
        duration: parseFloat(time) * (time.endsWith("ms") ? 1 : 1000),
        easing: style.getPropertyValue("--sd-ease-enter"),
      });
    }
  };
  const restore = () => {
    const params = new URLSearchParams(location.search);
    const group = params.get("group");
    const known = [...groups.options].some((option) => option.value === group);
    apply(known ? group : "All", params.get("view") === "list" ? "list" : "grid");
  };
  restore();
  addEventListener("popstate", restore);
  for (const button of buttons) button.addEventListener("click", () => {
    groups.value = button.dataset.wallGroup;
    update();
  });
  groups.addEventListener("change", update);
  for (const view of views) view.addEventListener("change", update);
}

// Links to the old single page (#tokens, #components-buttons) land on the page that holds them now.
function followOldLink() {
  const target = pageOfHash(location.hash);
  const anchor = ["#ghosts", "#ghost-editor"].includes(location.hash) ? "?subject=ghost#art-editor" : location.hash;
  if (target) location.replace(`./${target.file}${anchor}`);
  return !!target;
}

// The rest loads only when this is the overview, so a redirect leaves nothing in flight.
if (!followOldLink()) {
  // An old link followed while the overview is already open changes only the hash.
  addEventListener("hashchange", followOldLink);
  mountCatalog();
  mountLibrary();
  document.getElementById("home-shell").removeAttribute("data-sidebar");
  mountWave();
  mountWall();
  mountScrollers();
  const examples = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    examples.disconnect();
    import("./home-stage.js").then((stage) => stage.mountHome());
  }, { rootMargin: "600px 0px" });
  examples.observe(document.getElementById("home-examples"));
}
