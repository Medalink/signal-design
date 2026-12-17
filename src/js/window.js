/**
 * Window controls for frameless desktop apps (Tauri, or anything else).
 *
 *   <header class="sd-titlebar" data-tauri-drag-region>
 *     …<div class="sd-window-controls">
 *       <button data-sd-window="minimize">…</button>
 *       <button data-sd-window="maximize">…</button>
 *       <button data-sd-window="close">…</button>
 *
 * In Tauri (with app.withGlobalTauri, or window.__TAURI__ otherwise set) the
 * buttons call the window API, and the title bar tracks maximized state.
 * Elsewhere they fire "sd:window" with detail.action so the app can act.
 * The title bar gets data-platform = mac | windows | linux; on macOS the
 * custom buttons hide and the native traffic lights are used.
 */
import { getLabel } from "./labels.js";

const interactive = "button, a, input, select, textarea, summary, [role='button'], [role='menuitem'], [role='tab'], [popover], [data-sd-window], [data-no-drag]";

export function windowPlatform() {
  const p = (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent).toLowerCase();
  if (p.includes("mac")) return "mac";
  if (p.includes("win")) return "windows";
  return "linux";
}

export function tauriWindow() {
  const api = window.__TAURI__?.window;
  return api?.getCurrentWindow?.() ?? null;
}

export async function readMaximized() {
  return tauriWindow()?.isMaximized().catch(() => undefined);
}

async function syncMaximized(bar) {
  const max = await readMaximized();
  if (max === undefined) return;
  bar.toggleAttribute("data-maximized", max);
  bar.querySelector('[data-sd-window="maximize"]')?.setAttribute("aria-label", getLabel(max ? "window.restore" : "window.maximize"));
}

export async function windowAction(action, bar = document.querySelector(".sd-titlebar"), sync = syncMaximized) {
  const win = tauriWindow();
  if (win) {
    if (action === "minimize") await win.minimize();
    else if (action === "maximize") await win.toggleMaximize();
    else if (action === "close") await win.close();
    if (bar) await sync(bar);
    return;
  }
  (bar ?? document).dispatchEvent(new CustomEvent("sd:window", { bubbles: true, detail: { action } }));
}

export function onWindowClick({ target }) {
  if (!(target instanceof Element)) return;
  const button = target.closest("[data-sd-window]");
  if (button) windowAction(button.dataset.sdWindow, button.closest(".sd-titlebar"));
}

export async function onWindowMouseDown({ button, detail, target }) {
  if (!(target instanceof Element)) return;
  if (button !== 0 || detail !== 1 || target.hasAttribute("data-tauri-drag-region")) return;
  if (!target.closest(".sd-titlebar[data-tauri-drag-region]") || target.closest(interactive)) return;
  try {
    await tauriWindow()?.startDragging();
  } catch (error) {
    console.warn("Could not drag the Tauri window", error);
  }
}

export function onWindowDblClick({ target }, action = windowAction) {
  if (!(target instanceof Element)) return;
  if (target.hasAttribute("data-tauri-drag-region") && tauriWindow()) return;
  const bar = target.closest(".sd-titlebar");
  if (bar && !target.closest(interactive)) action("maximize", bar);
}

function onWindowResize() {
  for (const bar of document.querySelectorAll(".sd-titlebar")) syncMaximized(bar);
}

export function initWindow(root = document) {
  const bars = root.querySelectorAll(".sd-titlebar");
  if (!bars.length) return;
  for (const bar of bars) {
    if (bar.hasAttribute("data-desktop-only")) bar.hidden = !tauriWindow();
    if (!bar.dataset.platform) bar.dataset.platform = windowPlatform();
    syncMaximized(bar);
  }
  if (window.__TAURI__) window.addEventListener("resize", onWindowResize);
}
