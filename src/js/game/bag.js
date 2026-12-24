import { renderItem } from "./item-slot.js";

import { RARITY_ORDER, reconcileList, reducedMotion } from "./item-shared.js";

export function sortBagItems(items) {
  const filled = items.filter(Boolean).slice();
  filled.sort((a, b) => {
    const rDiff = (RARITY_ORDER[b.rarity] ?? 0) - (RARITY_ORDER[a.rarity] ?? 0);
    if (rDiff !== 0) return rDiff;
    const sDiff = String(a.slot || "").localeCompare(String(b.slot || ""));
    if (sDiff !== 0) return sDiff;
    const lDiff = (b.level || 0) - (a.level || 0);
    if (lDiff !== 0) return lDiff;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });
  const out = new Array(items.length).fill(null);
  for (let i = 0; i < filled.length; i++) out[i] = filled[i];
  return out;
}

export function captureBagPositions(grid) {
  const map = new Map();
  if (!grid) return map;
  for (const cell of grid.children) {
    const id = cell.dataset.itemId;
    if (id) map.set(id, cell.getBoundingClientRect());
  }
  return map;
}

export function animateBagSort(grid, before) {
  if (!grid || !before || before.size === 0 || reducedMotion()) return;
  const style = getComputedStyle(grid);
  const duration = parseFloat(style.getPropertyValue("--sd-motion-move")) || 200;
  const easing = style.getPropertyValue("--sd-ease-move").trim() || "cubic-bezier(0.4, 0, 0.2, 1)";
  const moves = [];
  for (const cell of grid.children) {
    const id = cell.dataset.itemId;
    if (!id) continue;
    const prev = before.get(id);
    if (!prev) continue;
    const next = cell.getBoundingClientRect();
    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    moves.push([cell, dx, dy]);
  }
  for (let i = 0; i < moves.length; i++) {
    const [cell, dx, dy] = moves[i];
    cell.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
      { duration, easing },
    );
  }
}

export function renderBag(host, input, now = 0) {
  if (!host) return;
  const state = Array.isArray(input) ? { items: input } : input;
  const capacity = state.capacity ?? state.items.length;
  const query = (state.query || "").trim().toLowerCase();
  const grid = host.querySelector(".sd-game-bag-grid") || host;
  const tpl = host.querySelector("template[data-bag-slot]") || grid.querySelector("template");
  const slots = [];
  for (let i = 0; i < capacity; i++) slots.push(state.items[i] ?? null);

  reconcileList(
    grid,
    tpl,
    slots,
    (_, i) => `slot-${i}`,
    (cell, item, i) => {
      cell.dataset.index = String(i);
      cell.dataset.itemId = item ? item.id : "";
      renderItem(cell, item, now);
      const match = !query || !item ? true : `${item.name} ${item.rarity} ${item.slot} ${item.type || ""} ${item.text || ""}`.toLowerCase().includes(query);
      if (query && (!item || !match)) cell.setAttribute("data-dimmed", "");
      else cell.removeAttribute("data-dimmed");

      if (state.selectedIndex === i) cell.setAttribute("data-selected", "");
      else cell.removeAttribute("data-selected");

      if (state.liftedIndex === i) cell.setAttribute("data-lifted", "");
      else cell.removeAttribute("data-lifted");

      if (state.dropIndex === i && state.dropAction) cell.dataset.dropAction = state.dropAction;
      else cell.removeAttribute("data-drop-action");

      cell.tabIndex = (state.selectedIndex ?? 0) === i ? 0 : -1;
    },
  );

  const countEl = host.querySelector(".sd-game-bag-count");
  if (countEl) {
    const free = slots.filter((it) => !it).length;
    const text = `${free} of ${capacity} free`;
    if (countEl.textContent !== text) countEl.textContent = text;
  }
}
