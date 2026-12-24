import {
  animateBagSort,
  captureBagPositions,
  clearItemLink,
  compareStats,
  flyItem,
  hideItemTooltip,
  renderBag,
  renderCurrency,
  renderEquipPreview,
  showItemLink,
  showItemTooltip,
  sortBagItems,
} from "../../src/js/game/item.js";
import {
  BAG_CAPACITY,
  canStack,
  cloneItem,
  computeCharacterSheet,
  computeDropAction,
  isEquippable,
} from "./windows-data.js";

export function createItemWindows(root, { manager, store, encounter, onEquipChanged, onLootTaken, onSell }) {
  const bagsWin = root.querySelector("#win-bags");
  const bagHost = root.querySelector("#win-bag-host");
  const bagGrid = root.querySelector("#win-bag-grid");
  const bagSearch = root.querySelector("#win-bag-search");
  const bagPurse = root.querySelector("#win-bag-purse");
  const bagStatus = root.querySelector("#win-bag-status");
  const charWin = root.querySelector("#win-character");
  const equipHost = root.querySelector("#win-equip-host");
  const sheetHost = root.querySelector("#win-char-sheet");
  const mqCompact = matchMedia("(max-width: 48rem)");

  const splitDlg = root.querySelector("#dlg-split");
  const splitSummary = root.querySelector("#split-item-summary");
  const splitInput = root.querySelector("#split-amount");
  const splitForm = root.querySelector("#form-split");

  const destroyDlg = root.querySelector("#dlg-destroy");
  const destroyName = root.querySelector("#destroy-item-name");
  const destroyPhrase = root.querySelector("#destroy-phrase");
  const destroyInput = root.querySelector("#destroy-confirm-input");
  const destroySubmit = root.querySelector("#btn-destroy-submit");
  const destroyForm = root.querySelector("#form-destroy");

  let bagQuery = "";
  let selectedIndex = 0;
  let liftedIndex = -1;
  let dropIndex = -1;
  let dropAction = null;
  let draggingFrom = -1;
  let dragGhost = null;
  let splitSourceIdx = -1;
  let destroyTargetIdx = -1;
  let expectedPhrase = "";
  let lastBagTick = -1;

  function setStatus(text) {
    if (bagStatus && bagStatus.textContent !== text) bagStatus.textContent = text;
  }

  function getCompare(item) {
    return item && isEquippable(item) ? store.equipped[item.slot] : null;
  }

  function isDesktopCharOpen() {
    return Boolean(!mqCompact.matches && charWin?.open && manager.isOpen("character"));
  }

  function isDesktopBothOpen() {
    return Boolean(isDesktopCharOpen() && bagsWin?.open && manager.isOpen("bags"));
  }

  function computeSheetDeltas(item) {
    if (!item || !isEquippable(item)) return {};
    const cur = computeCharacterSheet(store.equipped, store.purse);
    const next = computeCharacterSheet({ ...store.equipped, [item.slot]: item }, store.purse);
    const deltas = {};
    for (let i = 0; i < cur.primary.length; i++) {
      const k = cur.primary[i].id;
      const d = next.primary[i].value - cur.primary[i].value;
      if (d) deltas[k] = d;
    }
    for (let i = 0; i < cur.secondary.length; i++) {
      const k = cur.secondary[i].id;
      const d = next.secondary[i].rating - cur.secondary[i].rating;
      if (d) deltas[k] = d;
    }
    return deltas;
  }

  function formatCompareSummary(item, worn) {
    const diffs = compareStats(item, worn).filter((s) => s.delta !== 0);
    if (!diffs.length) return "";
    return diffs
      .map((s) => `${s.name} ${s.delta > 0 ? `+${s.delta}` : `\u2212${Math.abs(s.delta)}`}`)
      .join(" · ");
  }

  function getReplacesLabel(item, worn) {
    if (!item || !isEquippable(item)) return "";
    if (worn) return `${item.name} replaces ${worn.name}`;
    const slotName = item.slot[0].toUpperCase() + item.slot.slice(1);
    return `${item.name} fills ${slotName}`;
  }

  function clearPreview() {
    clearItemLink(root);
    if (charWin) renderEquipPreview(charWin, null, { equipHost, sheetHost });
  }

  function showPreviewForCell(cell, idx, mode = "hover") {
    const item = store.bag[idx];
    if (!item) {
      clearPreview();
      hideItemTooltip();
      return;
    }
    const worn = getCompare(item);
    const equippable = isEquippable(item);
    const replacesText = equippable ? getReplacesLabel(item, worn) : "";
    const diffText = equippable ? formatCompareSummary(item, worn) : "";
    if (equippable) {
      setStatus(diffText ? `${replacesText}. ${diffText}` : replacesText);
    }

    if (equippable && isDesktopCharOpen() && charWin && equipHost) {
      hideItemTooltip();
      const deltas = computeSheetDeltas(item);
      renderEquipPreview(charWin, item, {
        equipped: store.equipped,
        equipHost,
        sheetHost,
        deltas,
        replaceText: replacesText,
      });
      const equipSlotEl = equipHost.querySelector(`.sd-game-item[data-equip-slot="${item.slot}"]`);
      if (equipSlotEl) showItemLink(cell, equipSlotEl, { root });
      else clearItemLink(root);
      return;
    }

    clearPreview();
    if (mqCompact.matches) {
      hideItemTooltip();
      return;
    }
    showItemTooltip(cell, item, {
      mode,
      compare: worn,
      replacesText,
      hint: equippable ? "Click or Enter to equip · Space to lift" : "Space to lift · Drag to move",
    });
  }

  function syncPurse() {
    if (bagPurse) renderCurrency(bagPurse, store.purse, { showZero: true, label: "Purse" });
  }

  function syncBag(now = encounter.state.time) {
    if (!bagHost) return;
    renderBag(bagHost, {
      items: store.bag,
      capacity: BAG_CAPACITY,
      query: bagQuery,
      selectedIndex,
      liftedIndex,
      dropIndex,
      dropAction,
    }, now);
    syncPurse();
  }

  function bagColumns() {
    if (!bagGrid) return 6;
    const cols = getComputedStyle(bagGrid).gridTemplateColumns.split(" ").filter(Boolean).length;
    return Math.max(1, cols || 6);
  }

  function announce(idx) {
    const item = store.bag[idx];
    if (liftedIndex >= 0) {
      const lifted = store.bag[liftedIndex];
      if (!lifted) return;
      if (idx === liftedIndex) setStatus(`Lifted ${lifted.name}. Arrows to move, Space to place, Escape to cancel.`);
      else if (!item) setStatus(`Move ${lifted.name} to empty slot ${idx + 1}. Space to drop.`);
      else if (canStack(lifted, item)) setStatus(`Stack ${lifted.name} onto ${item.name}. Space to merge.`);
      else setStatus(`Swap ${lifted.name} with ${item.name}. Space to swap.`);
      return;
    }
    if (!item) {
      setStatus(`Empty slot ${idx + 1}.`);
      return;
    }
    const hints = ["Space to lift"];
    if (isEquippable(item)) hints.push("E to equip");
    if (item.count > 1) hints.push("S to split");
    hints.push("Delete to destroy");
    setStatus(`${item.name} (${item.rarity}, Lv ${item.level}). ${hints.join(" · ")}.`);
  }

  function addToBag(item, { announceToast = false } = {}) {
    if (!item) return -1;
    let incoming = cloneItem(item, { isNew: true });
    const existingIdx = store.bag.findIndex((it) => it && canStack(incoming, it));
    if (existingIdx >= 0) {
      const slot = store.bag[existingIdx];
      const max = slot.maxStack ?? 20;
      const move = Math.min(max - slot.count, incoming.count || 1);
      slot.count += move;
      incoming.count = (incoming.count || 1) - move;
      if (incoming.count <= 0) {
        if (manager.isOpen("bags")) syncBag();
        if (announceToast) onLootTaken?.(slot);
        return existingIdx;
      }
    }
    const emptyIdx = store.bag.findIndex((it) => !it);
    if (emptyIdx < 0) {
      setStatus("Bag is full. Sell or destroy an item first.");
      return -1;
    }
    store.bag[emptyIdx] = incoming;
    if (manager.isOpen("bags")) {
      syncBag();
      const cell = bagGrid?.querySelector(`[data-index="${emptyIdx}"]`);
      cell?.animate?.(
        [{ transform: "scale(0.86)" }, { transform: "scale(1.08)", offset: 0.45 }, { transform: "scale(1)" }],
        { duration: 240, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
      );
    }
    if (announceToast) onLootTaken?.(incoming);
    return emptyIdx;
  }

  function performPlace(fromIdx, toIdx) {
    const action = computeDropAction(store.bag, fromIdx, toIdx);
    if (!action) return;
    const src = store.bag[fromIdx];
    const dst = store.bag[toIdx];
    if (action === "move") {
      store.bag[toIdx] = src;
      store.bag[fromIdx] = null;
      setStatus(`Moved ${src.name} to slot ${toIdx + 1}.`);
    } else if (action === "stack") {
      const max = dst.maxStack ?? 20;
      const move = Math.min(max - dst.count, src.count);
      dst.count += move;
      src.count -= move;
      if (src.count <= 0) store.bag[fromIdx] = null;
      setStatus(`Stacked ${dst.name} (${dst.count}).`);
    } else {
      store.bag[toIdx] = src;
      store.bag[fromIdx] = dst;
      setStatus(`Swapped ${src.name} with ${dst.name}.`);
    }
    selectedIndex = toIdx;
    liftedIndex = -1;
    dropIndex = -1;
    dropAction = null;
    syncBag();
    bagGrid?.querySelector(`[data-index="${selectedIndex}"]`)?.focus({ preventScroll: true });
  }

  function equipFromBag(idx) {
    const item = store.bag[idx];
    if (!isEquippable(item)) {
      setStatus(item ? `${item.name} cannot be equipped.` : "Select an equippable item first.");
      return;
    }
    const slotId = item.slot;
    const prevWorn = store.equipped[slotId];
    const shouldFly = isDesktopCharOpen() && Boolean(equipHost);
    const fromEl = bagGrid?.querySelector(`[data-index="${idx}"]`);
    const equipEl = equipHost?.querySelector(`.sd-game-item[data-equip-slot="${slotId}"]`);
    const fromRect = shouldFly && fromEl ? fromEl.getBoundingClientRect() : null;
    const equipRect = shouldFly && equipEl ? equipEl.getBoundingClientRect() : null;

    store.equipped[slotId] = { ...item, equipped: true, isNew: false, upgrade: false };
    store.bag[idx] = prevWorn ? { ...prevWorn, equipped: false, isNew: false } : null;
    liftedIndex = -1;
    dropIndex = -1;
    dropAction = null;
    clearPreview();
    hideItemTooltip();
    setStatus(prevWorn ? `Equipped ${item.name}, replaced ${prevWorn.name}.` : `Equipped ${item.name}.`);
    syncBag();
    onEquipChanged?.();

    if (shouldFly && equipEl && fromRect && equipRect) {
      const nextBagEl = bagGrid?.querySelector(`[data-index="${idx}"]`);
      flyItem(fromEl, equipEl, store.equipped[slotId], {
        root,
        startRect: fromRect,
        targetRect: equipRect,
      });
      if (prevWorn && nextBagEl) {
        flyItem(equipEl, nextBagEl, store.bag[idx], {
          root,
          startRect: equipRect,
          targetRect: fromRect,
        });
      }
    }
  }

  function unequipToBag(slotId) {
    const item = store.equipped[slotId];
    if (!item) return;
    const emptyIdx = store.bag.findIndex((it) => !it);
    if (emptyIdx < 0) {
      setStatus("No free bag slot to unequip into.");
      return;
    }
    const shouldFly = isDesktopBothOpen() && Boolean(equipHost);
    const equipEl = equipHost?.querySelector(`.sd-game-item[data-equip-slot="${slotId}"]`);
    const startRect = shouldFly && equipEl ? equipEl.getBoundingClientRect() : null;

    store.bag[emptyIdx] = { ...item, equipped: false, isNew: false };
    store.equipped[slotId] = null;
    clearPreview();
    hideItemTooltip();
    setStatus(`Unequipped ${item.name} to slot ${emptyIdx + 1}.`);
    if (manager.isOpen("bags")) syncBag();
    onEquipChanged?.();

    if (shouldFly && startRect) {
      const toEl = bagGrid?.querySelector(`[data-index="${emptyIdx}"]`);
      if (toEl) {
        flyItem(equipEl, toEl, store.bag[emptyIdx], {
          root,
          startRect,
        });
      }
    }
  }

  function sellFromBag(idx) {
    const item = store.bag[idx];
    if (!item) return;
    const value = item.price * Math.max(1, item.count || 1);
    store.purse = Math.round((store.purse + value) * 100) / 100;
    store.bag[idx] = null;
    liftedIndex = -1;
    dropIndex = -1;
    dropAction = null;
    setStatus(`Sold ${item.name}.`);
    syncBag();
    onSell?.(item, value);
    onEquipChanged?.();
  }

  function openSplit(idx) {
    const item = store.bag[idx];
    if (!item || item.count <= 1 || !splitDlg || !splitInput || !splitSummary) {
      setStatus("Only stacks of 2 or more can be split.");
      return;
    }
    splitSourceIdx = idx;
    splitSummary.textContent = `${item.name} (${item.count} in stack).`;
    splitInput.max = String(item.count - 1);
    splitInput.value = String(Math.floor(item.count / 2));
    splitDlg.showModal();
    splitInput.focus();
    splitInput.select();
  }

  function openDestroy(idx) {
    const item = store.bag[idx];
    if (!item || !destroyDlg || !destroyName || !destroyPhrase || !destroyInput || !destroySubmit) return;
    destroyTargetIdx = idx;
    expectedPhrase = item.name;
    destroyName.textContent = item.name;
    destroyPhrase.textContent = expectedPhrase;
    destroyInput.value = "";
    destroySubmit.disabled = true;
    destroyDlg.showModal();
    destroyInput.focus();
  }

  bagSearch?.addEventListener("input", () => {
    bagQuery = bagSearch.value;
    syncBag();
  });

  root.querySelector("#win-bag-sort")?.addEventListener("click", () => {
    const before = captureBagPositions(bagGrid);
    const sorted = sortBagItems(store.bag);
    for (let i = 0; i < BAG_CAPACITY; i++) store.bag[i] = sorted[i];
    liftedIndex = -1;
    dropIndex = -1;
    dropAction = null;
    syncBag();
    animateBagSort(bagGrid, before);
    setStatus("Bag sorted by rarity, slot and level.");
  });

  root.querySelector("#win-bag-equip")?.addEventListener("click", () => equipFromBag(selectedIndex));
  root.querySelector("#win-bag-split")?.addEventListener("click", () => openSplit(selectedIndex));
  root.querySelector("#win-bag-sell")?.addEventListener("click", () => sellFromBag(selectedIndex));
  root.querySelector("#win-bag-destroy")?.addEventListener("click", () => openDestroy(selectedIndex));

  splitForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const src = store.bag[splitSourceIdx];
    const amount = Math.max(1, Math.min((src?.count ?? 1) - 1, Number(splitInput?.value) || 1));
    const emptyIdx = store.bag.findIndex((it) => !it);
    if (!src || emptyIdx < 0) {
      setStatus("Need a free slot to split this stack.");
      splitDlg?.close();
      return;
    }
    src.count -= amount;
    store.bag[emptyIdx] = cloneItem(src, { count: amount, isNew: true });
    setStatus(`Split ${amount} ${src.name} to slot ${emptyIdx + 1}.`);
    splitDlg?.close();
    syncBag();
  });

  destroyInput?.addEventListener("input", () => {
    if (destroySubmit) destroySubmit.disabled = destroyInput.value.trim() !== expectedPhrase;
  });

  destroyForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (destroyInput?.value.trim() !== expectedPhrase) return;
    const item = store.bag[destroyTargetIdx];
    store.bag[destroyTargetIdx] = null;
    liftedIndex = -1;
    dropIndex = -1;
    dropAction = null;
    setStatus(`Destroyed ${item?.name ?? "item"}.`);
    destroyDlg?.close();
    syncBag();
  });

  bagGrid?.addEventListener("keydown", (e) => {
    const cell = e.target.closest?.(".sd-game-item");
    if (!cell) return;
    const idx = Number(cell.dataset.index);
    const cols = bagColumns();
    let next = idx;
    if (e.key === "ArrowRight") next = Math.min(BAG_CAPACITY - 1, idx + 1);
    else if (e.key === "ArrowLeft") next = Math.max(0, idx - 1);
    else if (e.key === "ArrowDown") next = Math.min(BAG_CAPACITY - 1, idx + cols);
    else if (e.key === "ArrowUp") next = Math.max(0, idx - cols);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = BAG_CAPACITY - 1;
    else if (e.key === "Enter") {
      e.preventDefault();
      hideItemTooltip();
      if (liftedIndex >= 0) {
        performPlace(liftedIndex, idx);
      } else if (store.bag[idx] && isEquippable(store.bag[idx])) {
        equipFromBag(idx);
      } else if (store.bag[idx]) {
        setStatus(`${store.bag[idx].name} cannot be equipped. Space to lift.`);
      }
      return;
    } else if (e.key === " ") {
      e.preventDefault();
      hideItemTooltip();
      clearPreview();
      if (liftedIndex < 0 && store.bag[idx]) {
        liftedIndex = idx;
        selectedIndex = idx;
        dropIndex = -1;
        dropAction = null;
        announce(idx);
        syncBag();
      } else if (liftedIndex === idx) {
        liftedIndex = -1;
        dropIndex = -1;
        dropAction = null;
        setStatus("Item put back.");
        syncBag();
      } else if (liftedIndex >= 0) {
        performPlace(liftedIndex, idx);
      }
      return;
    } else if (e.key === "Escape" && liftedIndex >= 0) {
      e.preventDefault();
      e.stopPropagation();
      const origin = liftedIndex;
      liftedIndex = -1;
      dropIndex = -1;
      dropAction = null;
      selectedIndex = origin;
      setStatus("Cancelled move.");
      syncBag();
      bagGrid.querySelector(`[data-index="${origin}"]`)?.focus({ preventScroll: true });
      return;
    } else if (e.key.toLowerCase() === "e") {
      e.preventDefault();
      e.stopPropagation();
      equipFromBag(idx);
      return;
    } else if (e.key.toLowerCase() === "s") {
      e.preventDefault();
      e.stopPropagation();
      openSplit(idx);
      return;
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      e.stopPropagation();
      openDestroy(idx);
      return;
    } else {
      return;
    }
    e.preventDefault();
    selectedIndex = next;
    if (liftedIndex >= 0) {
      dropIndex = next;
      dropAction = computeDropAction(store.bag, liftedIndex, next);
    }
    syncBag();
    announce(next);
    bagGrid.querySelector(`[data-index="${next}"]`)?.focus({ preventScroll: true });
  });

  bagGrid?.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const cell = e.target.closest?.(".sd-game-item");
    if (!cell) return;
    const idx = Number(cell.dataset.index);
    selectedIndex = idx;
    if (!store.bag[idx]) {
      syncBag();
      announce(idx);
      return;
    }
    draggingFrom = idx;
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;

    const onMove = (ev) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
      if (!moved) {
        moved = true;
        clearPreview();
        hideItemTooltip();
        liftedIndex = idx;
        dragGhost = cell.cloneNode(true);
        dragGhost.classList.add("sd-game-item-drag");
        dragGhost.removeAttribute("data-lifted");
        document.body.append(dragGhost);
      }
      dragGhost.style.left = `${ev.clientX}px`;
      dragGhost.style.top = `${ev.clientY}px`;
      const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.("#win-bag-grid .sd-game-item");
      if (under) {
        const targetIdx = Number(under.dataset.index);
        dropIndex = targetIdx;
        dropAction = computeDropAction(store.bag, draggingFrom, targetIdx);
        announce(targetIdx);
      } else {
        dropIndex = -1;
        dropAction = null;
      }
      syncBag();
    };

    const onUp = (ev) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      dragGhost?.remove();
      dragGhost = null;
      if (moved) {
        const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.("#win-bag-grid .sd-game-item");
        const targetIdx = under ? Number(under.dataset.index) : -1;
        if (targetIdx >= 0 && targetIdx !== draggingFrom) performPlace(draggingFrom, targetIdx);
        else {
          liftedIndex = -1;
          dropIndex = -1;
          dropAction = null;
          setStatus("Move cancelled.");
          syncBag();
        }
      } else if (isEquippable(store.bag[idx])) {
        equipFromBag(idx);
      } else {
        announce(idx);
        syncBag();
      }
      draggingFrom = -1;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  });

  bagGrid?.addEventListener("contextmenu", (e) => {
    const cell = e.target.closest?.(".sd-game-item");
    if (!cell) return;
    const idx = Number(cell.dataset.index);
    const item = store.bag[idx];
    if (!item || !isEquippable(item)) return;
    e.preventDefault();
    equipFromBag(idx);
  });

  bagGrid?.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse" || draggingFrom >= 0 || liftedIndex >= 0) return;
    const cell = e.target.closest?.(".sd-game-item");
    if (!cell) {
      clearPreview();
      hideItemTooltip();
      return;
    }
    showPreviewForCell(cell, Number(cell.dataset.index), "hover");
  });
  bagGrid?.addEventListener("pointerout", (e) => {
    if (!e.relatedTarget || !bagGrid.contains(e.relatedTarget)) {
      clearPreview();
      hideItemTooltip();
    }
  });
  bagGrid?.addEventListener("focusin", (e) => {
    const cell = e.target.closest?.(".sd-game-item");
    if (!cell) return;
    const idx = Number(cell.dataset.index);
    selectedIndex = idx;
    if (liftedIndex < 0) showPreviewForCell(cell, idx, "focus");
  });
  bagGrid?.addEventListener("focusout", (e) => {
    if (!e.relatedTarget || !bagGrid.contains(e.relatedTarget)) {
      clearPreview();
      hideItemTooltip();
    }
  });

  manager.register("bags", bagsWin, {
    title: "Bags",
    onOpen: () => syncBag(),
    onClose: () => {
      clearPreview();
      hideItemTooltip();
    },
  });

  syncBag(0);

  return {
    addToBag,
    unequipToBag,
    handleEvent(e) {
      if (e.type === "loot" && e.item) addToBag(e.item, { announceToast: false });
    },
    renderFast(state, time) {
      if (!manager.isOpen("bags")) return;
      const hasCd = store.bag.some((it) => it?.cooldown && it.cooldown.end > time);
      if (hasCd && (lastBagTick < 0 || time - lastBagTick >= 0.25)) {
        lastBagTick = time;
        syncBag(time);
      }
    },
    reset() {
      liftedIndex = -1;
      dropIndex = -1;
      dropAction = null;
      lastBagTick = -1;
      syncBag(0);
    },
  };
}
