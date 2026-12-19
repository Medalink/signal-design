/**
 * Frame rate counter.
 *
 *   <span class="sd-fps" data-sd-fps><b>--</b> FPS</span>
 *
 * Counts requestAnimationFrame callbacks over a 1s sample, then rests 3s
 * before the next one: watching every frame keeps the page awake and costs
 * more than it measures. The value goes in
 * the <b>, and data-tone on the element colors it: success at 58 fps and up
 * (a 60 Hz screen reads 59 to 60), pending from 20, danger below. One loop
 * serves every counter on the page and stops when none are left.
 *
 *   import { fps } from "signal-design/js";
 *   const off = fps.subscribe((value) => console.log(value));
 */
import { getLabel } from "./labels.js";

const WINDOW_MS = 1000;
const REST_MS = 3000;
const listeners = new Set();
const inspecting = new Set();
let rafId = null;
let restId = null;
let lastTime = 0;
let previousFrame = 0;
let longestFrame = 0;
let frameCount = 0;
let current = 0;

export function toneFor(value) {
  return value >= 58 ? "success" : value >= 20 ? "pending" : "danger";
}

function paint(value) {
  const nodes = document.querySelectorAll("[data-sd-fps]");
  for (const el of nodes) {
    const slot = el.querySelector("b") || el;
    slot.textContent = String(value);
    el.dataset.tone = toneFor(value);
    el.setAttribute("aria-label", getLabel("fps.value", { value }));
  }
  return nodes.length;
}

function measure(now) {
  if (previousFrame) longestFrame = Math.max(longestFrame, now - previousFrame);
  previousFrame = now;
  frameCount++;
  if (now - lastTime > 2 * WINDOW_MS) {
    // The page drew nothing for most of the sample (a frame scrolled away, a covered window):
    // that is a pause, not a slow page, so start a fresh sample instead of showing 0.
    lastTime = now;
    frameCount = 0;
    longestFrame = 0;
  } else if (now - lastTime >= WINDOW_MS) {
    current = Math.round((frameCount * 1000) / (now - lastTime));
    frameCount = 0;
    lastTime = now;
    const shown = paint(current);
    const low = longestFrame ? Math.min(current, Math.round(1000 / longestFrame)) : current;
    longestFrame = 0;
    rafId = null;
    for (const fn of listeners) fn(current, low);
    if (rafId !== null || restId !== null) return;
    if (!shown && !listeners.size) return;
    if (inspecting.size) {
      rafId = requestAnimationFrame(measure);
      return;
    }
    // Rest, then take the next sample.
    restId = setTimeout(() => {
      restId = null;
      start();
    }, REST_MS);
    return;
  }
  rafId = requestAnimationFrame(measure);
}

function wanted() {
  return listeners.size > 0 || inspecting.size > 0 || document.querySelector("[data-sd-fps]") !== null;
}

function start() {
  if (rafId !== null || restId !== null || document.hidden || !wanted()) return;
  lastTime = performance.now();
  previousFrame = longestFrame = 0;
  frameCount = 0;
  rafId = requestAnimationFrame(measure);
}

function stop() {
  if (rafId !== null) cancelAnimationFrame(rafId);
  clearTimeout(restId);
  rafId = null;
  restId = null;
}

export function inspectFps(listener, active) {
  if (!active) return inspecting.delete(listener);
  inspecting.add(listener);
  clearTimeout(restId);
  restId = null;
  start();
}

export function subscribeFrames(fn) {
  initFps();
  listeners.add(fn);
  start();
  return () => {
    inspecting.delete(fn);
    listeners.delete(fn);
    if (!wanted()) stop();
  };
}

export const fps = {
  get value() {
    return current;
  },
  subscribe(fn) {
    return subscribeFrames((value) => fn(value));
  },
};

/** Start the loop if the page has a counter; sleep while the tab is hidden. */
let watching = false;
export function initFps(root = document) {
  if (root.querySelector("[data-sd-fps]")) start();
  if (watching) return;
  watching = true;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });
}
