/**
 * Edge glow behavior. The glow is CSS (`<span class="sd-glow" aria-hidden="true">`
 * as the last child of a part); this adds the modes that need the pointer or
 * the keyboard, set as words in `data-sd-glow`:
 *
 *   follow  the light tracks the pointer and lights the edge nearest it,
 *           from outside the part too, while the pointer is within reach
 *   keys    each keystroke inside the part flashes the edge
 *   press   a pointer press, Enter or Space on the part flashes the edge
 *
 * `data-sd-glow-key="k"` on the span flashes it when that key is pressed
 * anywhere, typing included. A part with `data-sd-key` flashes when its
 * hotkey fires. `flashGlow(target)` flashes from your own code.
 *
 * Every listener is delegated. This writes only custom properties and an
 * animation on the span, never ARIA, so it never fights a framework.
 * `init()` calls initGlow(); call it yourself on pages that skip init().
 */
import { keyOf, normalize, typing } from "./hotkeys.js";

const SPAN = ".sd-glow";
const MODIFIERS = ["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "Dead", "Process"];

const words = (span) => span.getAttribute("data-sd-glow")?.split(/\s+/) ?? [];

function spanOf(target) {
  if (!(target instanceof Element)) return null;
  if (target.matches(SPAN)) return target;
  for (const child of target.children) if (child.matches(SPAN)) return child;
  return null;
}

function nearest(el, mode) {
  for (let node = el instanceof Element ? el : null; node; node = node.parentElement) {
    for (const child of node.children) if (child.matches(SPAN) && words(child).includes(mode)) return child;
  }
  return null;
}

/**
 * Flash an edge: it jumps to bright and fades out. `target` is the glow span
 * or the part that holds it. Repeats restart the flash.
 */
export function flashGlow(target) {
  const span = spanOf(target);
  if (!span || typeof span.animate !== "function") return;
  const style = getComputedStyle(span);
  const duration = parseFloat(style.getPropertyValue("--sd-motion-glow-flash")) || 420;
  const easing = style.getPropertyValue("--ease-out").trim() || "ease-out";
  for (const animation of span.getAnimations()) if (animation.id === "sd-glow-flash") animation.cancel();
  span.animate({ "--_glow-flash": [1, 0] }, { duration, easing }).id = "sd-glow-flash";
}


let pointer = null;
let frame = 0;

function follow() {
  frame = 0;
  const spans = [...document.querySelectorAll(`${SPAN}[data-sd-glow~="follow"]`)];
  const reads = spans.map((span) => [span, span.getBoundingClientRect(), parseFloat(getComputedStyle(span).getPropertyValue("--glow-reach")) || 96]);
  for (const [span, rect, reach] of reads) {
    const lit = span.style.getPropertyValue("--_glow-on") === "1";
    if (!pointer || !rect.width || rect.bottom < -reach || rect.top > innerHeight + reach) {
      if (lit) span.style.removeProperty("--_glow-on");
      continue;
    }
    const dx = Math.max(rect.left - pointer.x, 0, pointer.x - rect.right);
    const dy = Math.max(rect.top - pointer.y, 0, pointer.y - rect.bottom);
    if (Math.hypot(dx, dy) > reach) {
      if (lit) span.style.removeProperty("--_glow-on");
      continue;
    }
    span.style.setProperty("--glow-x", `${pointer.x - rect.left}px`);
    span.style.setProperty("--glow-y", `${pointer.y - rect.top}px`);
    if (!lit) span.style.setProperty("--_glow-on", "1");
  }
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(follow);
}

function onMove(event) {
  if (event.pointerType === "touch") return;
  pointer = { x: event.clientX, y: event.clientY };
  schedule();
}

function onLeave(event) {
  if (event.relatedTarget) return;
  pointer = null;
  schedule();
}


function onKeydown(event) {
  if (event.isComposing) return;
  const combo = keyOf(event);
  if (!MODIFIERS.includes(event.key)) {
    const keys = nearest(event.target, "keys");
    if (keys) flashGlow(keys);
    if (!event.repeat && (event.key === "Enter" || event.key === " ")) {
      const part = event.target instanceof Element ? spanOf(event.target) : null;
      if (part && words(part).includes("press")) flashGlow(part);
    }
  }
  if (event.repeat) return;
  for (const span of document.querySelectorAll(`${SPAN}[data-sd-glow-key]`)) {
    if (normalize(span.getAttribute("data-sd-glow-key")) === combo) flashGlow(span);
  }
  if (typing(event.target) && !combo.startsWith("mod+")) return;
  for (const part of document.querySelectorAll("[data-sd-key]")) {
    if (normalize(part.dataset.sdKey) !== combo || part.disabled || part.closest("[hidden], [inert]") || !part.getClientRects().length) continue;
    flashGlow(part);
    return;
  }
}

function onPointerdown(event) {
  if (event.button) return;
  const span = nearest(event.target, "press");
  if (span) flashGlow(span);
}

let started = false;

/** Wire follow, keys, press and hotkey flashes. Safe to call twice. */
export function initGlow() {
  if (started || typeof document === "undefined") return;
  started = true;
  document.addEventListener("keydown", onKeydown, true);
  document.addEventListener("pointerdown", onPointerdown, { passive: true });
  if (matchMedia("(pointer: coarse)").matches) return;
  document.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerout", onLeave, { passive: true });
  addEventListener("scroll", () => pointer && schedule(), { passive: true, capture: true });
  addEventListener("blur", () => ((pointer = null), schedule()));
}
