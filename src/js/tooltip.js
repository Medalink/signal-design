/**
 * <button data-sd-tip="Approve (a)">…</button>
 * Shows on hover and keyboard focus, hides on leave, blur or Escape. The first
 * tip waits for the mouse to rest; moving to another trigger while one is open,
 * or just after it closed, shows at once. Focus and touch never wait.
 * data-sd-tip-side="top|bottom|left|right" picks the side (default top).
 */
import { setDescribed } from "./described-by.js";
import { place } from "./position.js";
import { leave } from "./leave.js";

const HOVER_WAIT_MS = 400;
const WARM_WINDOW_MS = 300;

let tip;
let owner;
let pending = 0;
let closedAt = -Infinity;

function cancel() {
  clearTimeout(pending);
  pending = 0;
}

function show(el) {
  if (owner === el) return;
  hide();
  const source = el.dataset.sdTipFor && document.getElementById(el.dataset.sdTipFor);
  if (!source && !el.hasAttribute("data-sd-tip")) return;
  owner = el;
  tip = document.createElement("div");
  tip.className = "sd-tooltip";
  tip.id = "sd-tooltip";
  tip.setAttribute("role", "tooltip");
  // A manual popover paints in the top layer, above a modal dialog the trigger may sit in.
  tip.popover = "manual";
  if (source) {
    tip.classList.add("sd-tooltip-rich");
    if (source instanceof HTMLTemplateElement) tip.append(source.content.cloneNode(true));
    else for (const child of source.childNodes) tip.append(child.cloneNode(true));
    for (const node of tip.querySelectorAll("[id]")) node.removeAttribute("id");
  } else {
    tip.textContent = el.dataset.sdTip;
  }
  const repeatsName = tip.textContent === el.getAttribute("aria-label");
  if (repeatsName) tip.setAttribute("aria-hidden", "true");
  const landmark = tip.showPopover && el.closest("dialog, main, nav, aside, [role=dialog], [role=main], [role=navigation]");
  (landmark || document.body).append(tip);
  tip.showPopover?.();
  if (!repeatsName) setDescribed(el, tip.id, true);
  place(tip, el, { side: el.dataset.sdTipSide || "top", align: "center" });
}

function hide() {
  cancel();
  if (tip) {
    setDescribed(owner, tip.id, false);
    closedAt = performance.now();
    tip.removeAttribute("id");
    tip.setAttribute("aria-hidden", "true");
    leave(tip);
  }
  tip = owner = undefined;
}

export function onTipOver(event) {
  const el = event.target.closest?.("[data-sd-tip], [data-sd-tip-for]");
  if (!el) {
    cancel();
    if (owner && !owner.contains(event.target)) hide();
    return;
  }
  if (owner === el) return;
  if (event.type === "focusin") {
    if (!el.matches(":focus-visible")) return;
    cancel();
    pending = setTimeout(() => {
      pending = 0;
      if (el.isConnected && el.matches(":focus-within")) show(el);
    }, 0);
    return;
  }
  const hovered = event.type === "pointerover" && event.pointerType === "mouse";
  const warm = tip || performance.now() - closedAt < WARM_WINDOW_MS;
  if (!hovered || warm) return cancel(), show(el);
  cancel();
  pending = setTimeout(() => ((pending = 0), show(el)), HOVER_WAIT_MS);
}

export function onTipOut(event) {
  if (owner && !owner.contains(event.relatedTarget)) hide();
  else if (!owner) cancel();
}

export function onTipKeydown(event) {
  if (event.key === "Escape") hide();
}

export const hideTooltip = hide;
