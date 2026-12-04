/**
 * Popovers and menus on the native popover API.
 *
 *   <button popovertarget="more">More</button>
 *   <div popover id="more" class="sd-popover">
 *     <div class="sd-menu" role="menu">
 *       <button role="menuitem">Later today <span class="sd-menu-hint">1</span></button>
 *     </div>
 *   </div>
 *
 * The popover opens next to the button that toggled it (data-sd-side and
 * data-sd-align on the popover pick the side). Inside a role="menu",
 * arrows move, Home/End jump, a letter jumps to the next item starting
 * with it, and choosing an item closes the menu.
 *
 * A menu item with its own `popovertarget` opens a menu beside it
 * (`data-sd-side="end"` on that popover: right of the item, left in a
 * right-to-left page; "start" is the other side). The arrow key that points
 * that way opens it, the opposite one goes back, Escape closes it and returns
 * to the item, and choosing an item in it closes the menus it came from.
 * Items in a `.sd-menu-tiles` row move with the left and right arrows.
 */
import { place } from "./position.js";

const ITEM = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"]';
const invokers = new WeakMap();

function items(menu) {
  return [...menu.querySelectorAll(ITEM)].filter((el) => el.getAttribute("aria-disabled") !== "true" && !el.disabled && !el.closest("[hidden]"));
}

function position(pop) {
  const anchor = invokers.get(pop);
  if (!anchor) return;
  place(pop, anchor, { side: physicalSide(pop.dataset.sdSide || "bottom", anchor), align: pop.dataset.sdAlign || "start" });
}

function physicalSide(side, anchor) {
  if (side !== "start" && side !== "end") return side;
  return (side === "end") === (getComputedStyle(anchor).direction !== "rtl") ? "right" : "left";
}

export function onPopoverClick(event) {
  const invoker = event.target.closest("[popovertarget]");
  if (invoker) {
    const pop = document.getElementById(invoker.getAttribute("popovertarget"));
    if (pop) invokers.set(pop, invoker);
    return;
  }
  const item = event.target.closest(ITEM);
  const pop = item?.closest("[popover]");
  if (pop && !("sdKeepOpen" in item.dataset) && item.getAttribute("role") !== "menuitemcheckbox") {
    const first = outermost(pop);
    first.hidePopover();
    invokers.get(first)?.focus();
  }
}

const parentMenu = (pop) => invokers.get(pop)?.closest(ITEM)?.closest("[popover]") ?? null;

function outermost(pop) {
  let first = pop;
  for (let up = parentMenu(first); up; up = parentMenu(first)) first = up;
  return first;
}

/** Hide the popover until it is positioned, so it never flashes in the wrong place. */
export function onPopoverBeforeToggle(event) {
  const pop = event.target;
  if (event.newState === "open" && invokers.has(pop) && pop.classList.contains("sd-popover")) pop.style.visibility = "hidden";
}

export function onPopoverToggle(event) {
  const pop = event.target;
  if (!(pop instanceof HTMLElement) || !pop.hasAttribute("popover")) return;
  const invoker = invokers.get(pop);
  if (event.newState === "open") {
    // Only .sd-popover is anchored; a plain [popover] keeps the browser's centered placement.
    if (pop.classList.contains("sd-popover")) position(pop);
    pop.style.visibility = "";
    invoker?.setAttribute("aria-expanded", "true");
    const first = pop.querySelector('[role="menu"], [role="listbox"]') && items(pop)[0];
    first?.focus();
  } else {
    invoker?.setAttribute("aria-expanded", "false");
    const lost = document.activeElement === document.body || pop.contains(document.activeElement);
    if (lost && parentMenu(pop)?.matches(":popover-open")) invoker.focus();
  }
}

let typed = "";
let typedAt = 0;

export function onMenuKeydown(event) {
  const menu = event.target.closest('[role="menu"], [role="listbox"]');
  if (!menu) return;
  const list = items(menu);
  const at = document.activeElement;
  const i = list.indexOf(at);
  const row = at?.closest(".sd-menu-tiles");
  const tiles = row ? list.filter((el) => row.contains(el)) : [];
  const pop = menu.closest("[popover]");
  let next = null;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    const forward = (event.key === "ArrowRight") === (getComputedStyle(menu).direction !== "rtl");
    if (row) next = tiles[tiles.indexOf(at) + (forward ? 1 : -1)] ?? null;
    else if (forward && at?.matches("[popovertarget]")) {
      event.preventDefault();
      if (at.getAttribute("aria-expanded") !== "true") at.click();
    } else if (!forward && pop && parentMenu(pop)) {
      event.preventDefault();
      pop.hidePopover();
      invokers.get(pop).focus();
    }
  } else if (event.key === "ArrowDown") next = row ? (list[list.indexOf(tiles.at(-1)) + 1] ?? list[0]) : list[(i + 1) % list.length];
  else if (event.key === "ArrowUp") next = row ? list.at(list.indexOf(tiles[0]) - 1) : list[(i - 1 + list.length) % list.length];
  else if (event.key === "Home") next = list[0];
  else if (event.key === "End") next = list[list.length - 1];
  else if (event.key.length === 1 && /\S/.test(event.key) && !event.ctrlKey && !event.metaKey) {
    typed = event.timeStamp - typedAt < 600 ? typed + event.key.toLowerCase() : event.key.toLowerCase();
    typedAt = event.timeStamp;
    const ordered = [...list.slice(i + 1), ...list.slice(0, i + 1)];
    next = ordered.find((el) => el.textContent.trim().toLowerCase().startsWith(typed));
  }
  if (next) {
    event.preventDefault();
    next.focus();
  }
}

/** Keep open popovers attached to their trigger while the page scrolls or resizes. */
export function repositionOpen() {
  for (const pop of document.querySelectorAll("[popover].sd-popover")) {
    if (pop.matches(":popover-open")) position(pop);
  }
}
