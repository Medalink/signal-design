import { closeWindow, initWindows, openWindow } from "../../src/js/game/window.js";
import { hideTip } from "../../src/js/game/tip.js";
import { WINDOW_TITLES } from "./windows-data.js";

const NESTED_CONTROL = "button, a, input, select, textarea, [role='button'], [role='tab']";

export function createWindowsManager(root, { sheets }) {
  initWindows();

  const mqCompact = matchMedia("(max-width: 48rem)");
  const registry = new Map();
  const menuButtons = [...root.querySelectorAll("[data-game-window]")];
  const playerHome = root.querySelector("#hud-player");
  const minimapHome = root.querySelector("#hud-minimap");
  const asideTargets = [
    ".hud-player-slot",
    ".hud-target-stack",
    "#hud-group-panel",
    "#hud-minimap-panel",
    "#hud-tracker",
    "#hud-feed",
    "#hud-chat",
    "#hud-meters-panel",
  ]
    .map((sel) => root.querySelector(sel))
    .filter(Boolean);
  const buttonByKey = new Map();
  let laneSyncQueued = false;
  for (const btn of menuButtons) {
    const key = btn.dataset.gameWindow;
    if (!buttonByKey.has(key) || btn.classList.contains("hud-menu-btn")) {
      buttonByKey.set(key, btn);
    }
  }

  function isCompact() {
    return mqCompact.matches;
  }

  function isDesktopOpen(entry) {
    return Boolean(entry?.el?.open && entry.el.dataset.sdGameState !== "closing");
  }

  function syncButtons() {
    const activeSheet = sheets.getActiveKey();
    for (const btn of menuButtons) {
      const key = btn.dataset.gameWindow;
      const entry = registry.get(key);
      const open = Boolean(isDesktopOpen(entry) || activeSheet === `win:${key}`);
      if (btn.classList.contains("hud-menu-btn")) {
        btn.setAttribute("aria-pressed", String(open));
      } else {
        btn.setAttribute("aria-expanded", String(open));
      }
    }
  }

  function getOpenDesktopEntries() {
    const open = [];
    for (const entry of registry.values()) {
      if (isDesktopOpen(entry)) open.push(entry);
    }
    return open;
  }

  function hasOpenInLane(lane) {
    for (const entry of registry.values()) {
      if (entry.el.getAttribute("data-sd-game-lane") === lane && isDesktopOpen(entry)) {
        return true;
      }
    }
    return false;
  }

  function closeOtherInLane(entry) {
    const lane = entry.el.getAttribute("data-sd-game-lane");
    if (!lane) return;
    for (const other of registry.values()) {
      if (other === entry) continue;
      if (other.el.getAttribute("data-sd-game-lane") === lane && isDesktopOpen(other)) {
        other.opener = null;
        closeWindow(other.el, { restoreFocus: false });
      }
    }
  }

  function syncLaneLayout() {
    laneSyncQueued = false;
    const compact = isCompact();
    const active = compact ? [] : getOpenDesktopEntries();
    const rootRect = root.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(root).getPropertyValue("--hud-gap")) || 12;
    const edge = parseFloat(getComputedStyle(root).getPropertyValue("--hud-edge")) || 16;

    const winRects = active.map((entry) => ({
      lane: entry.el.getAttribute("data-sd-game-lane"),
      rect: entry.el.getBoundingClientRect(),
    })).filter((item) => item.rect.width > 0 && item.rect.height > 0);

    for (const block of asideTargets) {
      const b = block.getBoundingClientRect();
      let occluded = false;
      if (b.width > 0 && b.height > 0) {
        for (const item of winRects) {
          const ix = Math.min(item.rect.right, b.right) - Math.max(item.rect.left, b.left);
          const iy = Math.min(item.rect.bottom, b.bottom) - Math.max(item.rect.top, b.top);
          if (ix > 0 && iy > 0) {
            occluded = true;
            break;
          }
        }
      }
      if (occluded) block.setAttribute("data-hud-aside", "");
      else block.removeAttribute("data-hud-aside");
    }

    const startWin = winRects.find((item) => item.lane === "start");
    const endWin = winRects.find((item) => item.lane === "end");
    if (!startWin && !endWin) {
      root.style.removeProperty("--hud-toast-start");
      root.style.removeProperty("--hud-toast-max-w");
      root.style.removeProperty("--hud-alerts-center");
      root.style.removeProperty("--hud-alerts-max-w");
      return;
    }

    const minLeft = startWin ? Math.round(startWin.rect.right - rootRect.left + gap) : edge;
    const maxRight = endWin ? Math.round(endWin.rect.left - rootRect.left - gap) : Math.round(rootRect.width - edge);
    const half = rootRect.width * 0.5;
    const halfClear = Math.max(60, Math.min(half - minLeft, maxRight - half));
    const alertsMaxW = Math.round(halfClear * 2);
    const freeW = Math.max(120, maxRight - minLeft);

    root.style.setProperty("--hud-alerts-center", "50%");
    root.style.setProperty("--hud-alerts-max-w", `${alertsMaxW}px`);

    const toastEl = root.querySelector("#hud-toast-layer");
    const defaultLeft = rootRect.width >= 1440 ? edge + 572 + gap : edge + 280 + gap;
    const toastStart = Math.max(minLeft, defaultLeft);
    const toastMaxW = Math.max(120, maxRight - toastStart);
    if (startWin || (endWin && toastEl && toastStart + 280 > maxRight)) {
      const clampedStart = startWin ? minLeft : Math.max(edge, Math.min(defaultLeft, maxRight - Math.min(280, freeW)));
      root.style.setProperty("--hud-toast-start", `${clampedStart}px`);
      root.style.setProperty("--hud-toast-max-w", `${Math.max(120, maxRight - clampedStart)}px`);
    } else {
      root.style.removeProperty("--hud-toast-start");
      root.style.setProperty("--hud-toast-max-w", `${toastMaxW}px`);
    }
  }

  function scheduleLaneLayout() {
    if (laneSyncQueued) return;
    laneSyncQueued = true;
    requestAnimationFrame(syncLaneLayout);
  }

  const laneMo = typeof MutationObserver === "function"
    ? new MutationObserver(syncLaneLayout)
    : null;
  const laneRo = typeof ResizeObserver === "function"
    ? new ResizeObserver(scheduleLaneLayout)
    : null;
  if (laneRo) {
    laneRo.observe(root);
    for (const block of asideTargets) laneRo.observe(block);
  }
  window.addEventListener("resize", scheduleLaneLayout, { passive: true });

  function register(key, el, callbacks = {}) {
    if (!el) return;
    const title = callbacks.title ?? WINDOW_TITLES[key] ?? key;
    const body = el.querySelector(".sd-game-window-body") ?? el.firstElementChild;
    const entry = {
      key,
      el,
      body,
      title,
      opener: null,
      onOpen: callbacks.onOpen ?? null,
      onClose: callbacks.onClose ?? null,
    };
    registry.set(key, entry);
    laneMo?.observe(el, { attributes: true, attributeFilter: ["open", "data-sd-game-state"] });
    laneRo?.observe(el);

    if (body) {
      sheets.registerWindow(key, title, body, {
        onOpen: () => {
          syncButtons();
          entry.onOpen?.(true);
        },
        onClose: () => {
          hideTip();
          syncButtons();
          entry.onClose?.(true);
        },
      });
    }

    el.addEventListener("close", () => {
      hideTip();
      entry.opener = null;
      syncButtons();
      syncLaneLayout();
      entry.onClose?.(false);
    });
  }

  function open(key, trigger) {
    const entry = registry.get(key);
    if (!entry) return false;
    const opener = trigger instanceof Element ? trigger : buttonByKey.get(key) ?? null;

    if (isCompact()) {
      const mobileOpener = opener?.closest?.("#hud-sheet")
        ? root.querySelector('[data-hud-sheet="menu"]')
        : opener;
      sheets.openWindowSheet(key, mobileOpener);
      syncButtons();
      return true;
    }

    if (isDesktopOpen(entry)) {
      openWindow(entry.el, opener);
      syncButtons();
      return true;
    }

    if (key === "bags" && !hasOpenInLane("start")) {
      const charEntry = registry.get("character");
      if (charEntry) {
        charEntry.opener = null;
        openWindow(charEntry.el, playerHome);
        charEntry.onOpen?.(false);
      }
    }

    closeOtherInLane(entry);
    entry.opener = opener;
    openWindow(entry.el, opener);
    syncButtons();
    syncLaneLayout();
    entry.onOpen?.(false);
    return true;
  }

  function close(key) {
    const entry = registry.get(key);
    if (!entry) return false;
    if (sheets.getActiveKey() === `win:${key}`) {
      sheets.closeTop();
      syncButtons();
      return true;
    }
    if (!isDesktopOpen(entry)) return false;
    closeWindow(entry.el);
    syncButtons();
    syncLaneLayout();
    return true;
  }

  function toggle(key, trigger) {
    const entry = registry.get(key);
    if (!entry) return false;
    if (isCompact()) {
      if (sheets.getActiveKey() === `win:${key}`) {
        sheets.closeTop();
        syncButtons();
        return false;
      }
      open(key, trigger);
      return true;
    }
    if (isDesktopOpen(entry)) {
      close(key);
      return false;
    }
    open(key, trigger);
    return true;
  }

  function isOpen(key) {
    const entry = registry.get(key);
    if (!entry) return false;
    return Boolean(isDesktopOpen(entry) || sheets.getActiveKey() === `win:${key}`);
  }

  function closeTop() {
    const openEntries = getOpenDesktopEntries();
    if (!openEntries.length) return false;
    openEntries.sort((a, b) => {
      const za = Number(a.el.style.getPropertyValue("--_game-z")) || 40;
      const zb = Number(b.el.style.getPropertyValue("--_game-z")) || 40;
      return zb - za;
    });
    closeWindow(openEntries[0].el);
    syncButtons();
    return true;
  }

  function closeAll() {
    let closed = false;
    if (sheets.getActiveKey()?.startsWith("win:")) {
      sheets.closeTop();
      closed = true;
    }
    const openEntries = getOpenDesktopEntries();
    if (openEntries.length) {
      closed = true;
      const focusedEntry = openEntries.find((entry) => entry.el.contains(document.activeElement)) ?? null;
      for (const entry of openEntries) {
        entry.opener = null;
        closeWindow(entry.el, { restoreFocus: entry === focusedEntry });
      }
    }
    syncButtons();
    return closed;
  }

  function onMenuClick(e) {
    const btn = e.target.closest?.("[data-game-window]");
    if (!btn) return;
    e.preventDefault();
    toggle(btn.dataset.gameWindow, btn);
  }

  function onPlayerClick(e) {
    if (e.target.closest?.(`.sd-game-aura, ${NESTED_CONTROL}`)) return;
    toggle("character", playerHome);
  }

  function onMinimapClick(e) {
    if (e.target.closest?.(`.sd-game-minimap-controls, ${NESTED_CONTROL}`)) return;
    toggle("map", minimapHome);
  }

  root.addEventListener("click", onMenuClick);
  playerHome?.addEventListener("click", onPlayerClick);
  minimapHome?.addEventListener("click", onMinimapClick);

  function onViewportChange() {
    if (isCompact()) {
      const openEntries = getOpenDesktopEntries();
      if (openEntries.length) {
        openEntries.sort((a, b) => {
          const za = Number(a.el.style.getPropertyValue("--_game-z")) || 40;
          const zb = Number(b.el.style.getPropertyValue("--_game-z")) || 40;
          return zb - za;
        });
        const top = openEntries[0];
        for (const entry of openEntries) {
          entry.opener = null;
          closeWindow(entry.el, { restoreFocus: false, instant: true });
        }
        sheets.openWindowSheet(top.key, root.querySelector('[data-hud-sheet="menu"]'));
      }
    } else if (sheets.getActiveKey()?.startsWith("win:")) {
      const key = sheets.getActiveKey().slice(4);
      sheets.closeTop();
      open(key);
    }
    syncButtons();
    syncLaneLayout();
  }
  mqCompact.addEventListener("change", onViewportChange);

  return {
    register,
    open,
    close,
    toggle,
    isOpen,
    hasOpen: () => getOpenDesktopEntries().length > 0,
    closeTop,
    closeAll,
    syncButtons,
    syncLaneLayout,
    destroy() {
      laneMo?.disconnect();
      laneRo?.disconnect();
      window.removeEventListener("resize", scheduleLaneLayout);
      root.removeEventListener("click", onMenuClick);
      playerHome?.removeEventListener("click", onPlayerClick);
      minimapHome?.removeEventListener("click", onMinimapClick);
      mqCompact.removeEventListener("change", onViewportChange);
    },
  };
}
