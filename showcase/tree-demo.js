export function mountTreeDemo(demo) {
  const visible = () => [...demo.querySelectorAll('[role="treeitem"]:not([aria-disabled="true"])')].filter((item) => !item.closest("[hidden]"));

  function focusItem(item) {
    for (const other of demo.querySelectorAll('[role="treeitem"]:not([aria-disabled="true"])')) other.tabIndex = other === item ? 0 : -1;
    item.focus();
  }

  function select(item) {
    for (const other of demo.querySelectorAll('[role="treeitem"]:not([aria-disabled="true"])')) other.setAttribute("aria-selected", String(other === item));
    focusItem(item);
  }

  function setExpanded(item, open) {
    item.setAttribute("aria-expanded", String(open));
    item.querySelector(":scope > .sd-tree-group").hidden = !open;
  }

  demo.addEventListener("click", (event) => {
    const item = event.target.closest('[role="treeitem"]');
    if (!item || item.getAttribute("aria-disabled") === "true" || event.target.closest("button, a")) return;
    if (event.target.closest(".sd-tree-toggle") && item.hasAttribute("aria-expanded")) {
      setExpanded(item, item.getAttribute("aria-expanded") !== "true");
      return;
    }
    select(item);
  });

  demo.addEventListener("keydown", (event) => {
    const item = event.target.closest('[role="treeitem"]');
    if (!item || item.getAttribute("aria-disabled") === "true" || event.target !== item) return;
    const open = item.getAttribute("aria-expanded");
    const items = visible();
    const at = items.indexOf(item);
    const key = {
      ArrowDown: () => items[at + 1] && focusItem(items[at + 1]),
      ArrowUp: () => items[at - 1] && focusItem(items[at - 1]),
      Home: () => focusItem(items[0]),
      End: () => focusItem(items.at(-1)),
      ArrowRight: () => (open === "false" ? setExpanded(item, true) : open === "true" && focusItem(item.querySelector('[role="treeitem"]'))),
      ArrowLeft: () => (open === "true" ? setExpanded(item, false) : focusItem(item.parentElement.closest('[role="treeitem"]') ?? item)),
      Enter: () => select(item),
      " ": () => select(item),
    }[event.key];
    if (!key) return;
    event.preventDefault();
    key();
  });
}
