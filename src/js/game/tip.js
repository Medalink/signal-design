import { setDescribed } from "../described-by.js";
import { place } from "../position.js";

let activeEl = null;
let activeOwner = null;
let activeMode = null;
let activeOnClose = null;
let dismissWired = false;

function wireDismiss() {
  if (dismissWired || typeof document === "undefined") return;
  dismissWired = true;
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hideTip();
  });
  document.addEventListener("pointerdown", (event) => {
    if (activeOwner && !(event.target instanceof Node && activeOwner.contains(event.target))) {
      hideTip();
    }
  });
  addEventListener("scroll", (event) => {
    if (!activeOwner) return;
    if (
      event.target === document ||
      event.target === document.documentElement ||
      event.target === document.body ||
      (event.target instanceof Node && event.target.contains(activeOwner))
    ) {
      hideTip();
    }
  }, { passive: true, capture: true });
}

export function hideTip(owner) {
  if (!activeEl) return;
  if (owner && activeOwner !== owner) return;
  const el = activeEl;
  const prevOwner = activeOwner;
  const onClose = activeOnClose;
  activeEl = null;
  activeOwner = null;
  activeMode = null;
  activeOnClose = null;
  if (prevOwner) setDescribed(prevOwner, el.id, false);
  el.hidePopover?.();
  el.remove();
  onClose?.();
}

export function getTipElement(owner) {
  if (!activeEl) return null;
  if (owner && activeOwner !== owner) return null;
  return activeEl;
}

export function getTipOwner() {
  return activeOwner;
}

export function getTipMode() {
  return activeMode;
}

export function isTipPinned(owner) {
  return Boolean(activeEl && activeMode === "click" && (!owner || activeOwner === owner));
}

export function showTip(anchor, content, options = {}) {
  if (!anchor || content == null || typeof document === "undefined") return null;
  const mode = options.mode ?? "hover";
  if (activeOwner === anchor && activeEl && !options.force) {
    if (mode === "click") activeMode = "click";
    return activeEl;
  }

  hideTip();
  wireDismiss();

  const el = document.createElement("div");
  el.id = options.id ?? "sd-game-tooltip";
  const classes = [];
  if (!options.bare) classes.push("sd-game-tooltip");
  if (options.className) classes.push(options.className);
  el.className = classes.join(" ");
  el.setAttribute("role", "tooltip");
  el.setAttribute("data-floating", "");
  if (options.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      if (value != null) el.setAttribute(key, value);
    }
  }
  el.popover = "manual";

  if (Array.isArray(content)) el.append(...content);
  else if (typeof content === "string") el.textContent = content;
  else el.append(content);

  document.body.append(el);
  el.showPopover?.();
  setDescribed(anchor, el.id, true);
  const laneWin = anchor.closest?.(".sd-game-window[data-sd-game-lane][open]");
  const lane = laneWin?.getAttribute("data-sd-game-lane");
  if (lane === "start" || lane === "end") {
    const winRect = laneWin.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();
    place(
      el,
      {
        left: winRect.left,
        right: winRect.right,
        top: anchorRect.top,
        bottom: anchorRect.bottom,
      },
      {
        side: lane === "start" ? "right" : "left",
        align: "center",
        offset: options.offset ?? 10,
      },
    );
  } else {
    place(el, anchor, {
      side: options.side ?? "top",
      align: options.align ?? "start",
      offset: options.offset ?? 8,
    });
  }

  activeEl = el;
  activeOwner = anchor;
  activeMode = mode;
  activeOnClose = typeof options.onClose === "function" ? options.onClose : null;
  return el;
}
