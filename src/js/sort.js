/**
 * Reorder: the items of a list move while an ancestor carries
 * `data-sd-sorting`. The page sets and removes that attribute to turn the
 * mode on and off, and saves the order it reads back.
 *
 *   <nav data-sd-sorting>
 *     <div data-sd-sort="channels"><a href="#plans">plans</a><a href="#recipes">recipes</a></div>
 *     <div data-sd-sort="channels"><a href="#committee">committee</a></div>
 *   </nav>
 *
 * The direct children of a `[data-sd-sort]` are its items; a `summary` and a
 * child with `data-sd-sort-fixed` stay where they are. An item moves inside
 * its list and into any other list of the same name under the same
 * `data-sd-sorting`. Three ways to move one:
 *   - drag it with a mouse or a pen;
 *   - click or tap it, then click the item it should sit beside (or an empty
 *     list), so nobody has to drag;
 *   - focus it, press Space or Enter, move it with the up and down arrows and
 *     press Space or Enter again. Escape puts it back.
 * While the mode is on, a click on an item does not follow its link.
 * Lists are vertical. An item needs something focusable (a link, a button or
 * a `tabindex`) to move by keyboard. The script moves the nodes itself, so it
 * is for markup no framework renders.
 *
 * Each move that ends somewhere new fires `sd:sort` on the list the item
 * landed in. It bubbles, and `detail` is `{ item, from, to, index }`.
 *
 * An ancestor with `data-sd-sort-drag` needs no separate switch for mouse
 * and pen: dragging one of its items sets `data-sd-sorting` on it and fires
 * `sd:sortstart` there (bubbling, `detail` is `{ item }`), so the page can
 * offer save and undo. The page still removes `data-sd-sorting` when done.
 */
import { getLabel } from "./labels.js";

const ITEM = "[data-sd-sort] > :not(summary, [data-sd-sort-fixed], [hidden])";
const DRAG_START = 4;

let drag = null;
let picked = null;
let dragEnded = false;
let keyed = null;
let region = null;

const itemOf = (target) => {
  const item = target instanceof Element ? target.closest(ITEM) : null;
  return item?.closest("[data-sd-sorting]") ? item : null;
};
const unlockable = (target) => {
  const item = target instanceof Element ? target.closest(ITEM) : null;
  const root = item?.closest("[data-sd-sort-drag]");
  return root && !item.closest("[data-sd-sorting]") ? { item, root } : null;
};
const shown = (el) => (el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0);
const itemsOf = (list) => [...list.children].filter((el) => el.matches(":not(summary, [data-sd-sort-fixed], [hidden])"));
const placeOf = (item) => ({ list: item.parentElement, next: item.nextElementSibling });
const listsFor = (item) =>
  [...item.closest("[data-sd-sorting]").querySelectorAll("[data-sd-sort]")].filter(
    (list) => list.dataset.sdSort === item.parentElement.dataset.sdSort && !item.contains(list) && shown(list),
  );
const nameOf = (item) => item.getAttribute("aria-label") ?? (item.querySelector(":scope > :is(summary, h1, h2, h3, h4, h5, h6)") ?? item).textContent.replace(/\s+/g, " ").trim().slice(0, 60);

function say(key, item) {
  const items = itemsOf(item.parentElement);
  const text = getLabel(key, { name: nameOf(item), index: items.indexOf(item) + 1, count: items.length });
  if (region) {
    region.textContent = text;
    return;
  }
  region = document.createElement("div");
  region.className = "sd-sr-only";
  region.setAttribute("aria-live", "polite");
  document.body.append(region);
  setTimeout(() => (region.textContent = text), 150);
}

function moveItem(item, list, before) {
  if (before === item || (item.parentElement === list && item.nextElementSibling === before)) return;
  const others = new Set([...itemsOf(item.parentElement), ...itemsOf(list)]);
  others.delete(item);
  const tops = [...others].map((el) => [el, el.getBoundingClientRect().top]);
  const focused = item.contains(document.activeElement) ? document.activeElement : null;
  list.insertBefore(item, before);
  focused?.focus({ preventScroll: true });
  for (const [el, top] of tops) {
    const shift = top - el.getBoundingClientRect().top;
    if (!shift) continue;
    el.style.transition = "none";
    el.style.transform = `translateY(${shift}px)`;
    el.getBoundingClientRect();
    el.style.transition = "";
    el.style.transform = "";
  }
}

function finish(item, origin, key) {
  const { list } = placeOf(item);
  const moved = origin.list !== list || origin.next !== item.nextElementSibling;
  say(moved ? key : "sort.back", item);
  if (!moved) return;
  list.dispatchEvent(new CustomEvent("sd:sort", { bubbles: true, detail: { item, from: origin.list, to: list, index: itemsOf(list).indexOf(item) } }));
}

function pick(item) {
  picked = { item, origin: placeOf(item) };
  item.dataset.sdPicked = "";
  say("sort.picked", item);
}

function drop(restore) {
  if (!picked) return;
  const { item, origin } = picked;
  picked = null;
  delete item.dataset.sdPicked;
  if (restore) moveItem(item, origin.list, origin.next);
  finish(item, origin, "sort.dropped");
}

function step(item, down) {
  const list = item.parentElement;
  const items = itemsOf(list);
  const index = items.indexOf(item);
  const lists = listsFor(item);
  const other = lists[lists.indexOf(list) + (down ? 1 : -1)];
  if (down && index < items.length - 1) moveItem(item, list, items[index + 1].nextElementSibling);
  else if (!down && index > 0) moveItem(item, list, items[index - 1]);
  else if (other) moveItem(item, other, down ? (itemsOf(other)[0] ?? null) : null);
  say("sort.moved", item);
}

function follow(event) {
  const { item } = drag;
  const lists = listsFor(item);
  const distance = (list) => {
    const box = list.getBoundingClientRect();
    return Math.max(box.top - event.clientY, event.clientY - box.bottom, 0);
  };
  const list = lists.reduce((best, next) => (distance(next) < distance(best) ? next : best), item.parentElement);
  const slot = itemsOf(list).find((el) => {
    if (el === item) return false;
    const box = el.getBoundingClientRect();
    return event.clientY < box.top + box.height / 2;
  });
  moveItem(item, list, slot ?? null);
  item.style.transform = "";
  item.style.transform = `translateY(${event.clientY - drag.grab - item.getBoundingClientRect().top}px)`;
}

function release() {
  const { item } = drag;
  drag = null;
  delete item.dataset.sdDragging;
  item.style.transform = "";
}

export function onSortPointerdown(event) {
  keyed = null;
  if (event.button !== 0 || !event.isPrimary || event.pointerType === "touch") return;
  const locked = itemOf(event.target) ? null : unlockable(event.target);
  const item = locked?.item ?? itemOf(event.target);
  if (item) drag = { item, unlock: locked?.root ?? null, id: event.pointerId, y: event.clientY, grab: event.clientY - item.getBoundingClientRect().top, origin: placeOf(item), moving: false };
}

export function onSortPointermove(event) {
  if (!drag || event.pointerId !== drag.id) return;
  if (!drag.unlock && !drag.item.closest("[data-sd-sorting]")) return release();
  if (!drag.moving) {
    if (Math.abs(event.clientY - drag.y) < DRAG_START) return;
    if (drag.unlock) {
      drag.unlock.setAttribute("data-sd-sorting", "");
      drag.unlock.dispatchEvent(new CustomEvent("sd:sortstart", { bubbles: true, detail: { item: drag.item } }));
      drag.unlock = null;
    }
    drop(false);
    drag.origin = placeOf(drag.item);
    drag.moving = true;
    drag.item.dataset.sdDragging = "";
  }
  follow(event);
}

export function onSortPointerup(event) {
  if (!drag || event.pointerId !== drag.id) return;
  const { item, origin, moving } = drag;
  release();
  if (!moving || !item.closest("[data-sd-sorting]")) return;
  if (event.type === "pointercancel") moveItem(item, origin.list, origin.next);
  finish(item, origin, "sort.dropped");
  dragEnded = true;
  setTimeout(() => (dragEnded = false));
}

export function onSortDragstart(event) {
  if (itemOf(event.target) || unlockable(event.target)) event.preventDefault();
}

function forget() {
  if (!picked || picked.item.closest("[data-sd-sorting]")) return;
  delete picked.item.dataset.sdPicked;
  picked = null;
}

export function onSortClick(event) {
  forget();
  const item = itemOf(event.target);
  const near = !item && picked && event.target instanceof Element ? event.target.closest("[data-sd-sort]") : null;
  const list = item ? item.parentElement : near && near.closest("[data-sd-sorting]") === picked.item.closest("[data-sd-sorting]") ? near : null;
  if (!item && !list) return;
  event.preventDefault();
  const fromKey = event.detail === 0 && keyed === item;
  keyed = null;
  if (dragEnded || fromKey) return;
  if (!item) {
    if (list.dataset.sdSort === picked.item.parentElement.dataset.sdSort && !picked.item.contains(list)) moveItem(picked.item, list, null);
    drop(false);
    return;
  }
  if (!picked) return pick(item);
  if (picked.item === item) return drop(false);
  if (item.parentElement.dataset.sdSort !== picked.item.parentElement.dataset.sdSort || picked.item.contains(item)) {
    drop(false);
    return pick(item);
  }
  const box = item.getBoundingClientRect();
  const after =
    picked.item.parentElement === list
      ? picked.item.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING
      : event.detail > 0 && event.clientY > box.top + box.height / 2;
  moveItem(picked.item, list, after ? item.nextElementSibling : item);
  drop(false);
}

export function onSortKeydown(event) {
  forget();
  if (picked && event.key === "Escape") {
    event.preventDefault();
    drop(true);
    return;
  }
  const item = itemOf(event.target);
  if (!item || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    if (event.repeat) return;
    keyed = item;
    if (picked?.item === item) return drop(false);
    drop(false);
    return pick(item);
  }
  if (picked?.item === item && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
    event.preventDefault();
    step(item, event.key === "ArrowDown");
  }
}
