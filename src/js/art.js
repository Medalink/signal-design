import { artSubject, isArtMood, isLiving, MASCOTS } from "./art/catalog.js";
import { readTint } from "./art/style.js";
import { artPose, artSVG, mascotSVG, mountArt } from "./art/draw.js";

export { ART, ART_SETS, MASCOTS, MASCOT_MOODS, IRIS_MOODS, defineArt, defineMascot, artRects } from "./art/catalog.js";
export { artDefaults, artSVG, artDataUri, mascotSVG, irisSVG, mountArt } from "./art/draw.js";

const MASCOT_SELECTOR = "[data-sd-mascot], [data-sd-iris]";
const SELECTOR = `[data-sd-art], ${MASCOT_SELECTOR}`;
const mounted = new WeakMap();
const presses = new WeakMap();
const nameOf = (el) => {
  if (el.hasAttribute("data-sd-mascot")) return MASCOTS[el.dataset.sdMascot] ? el.dataset.sdMascot : "iris";
  return el.dataset.sdArt ?? "iris";
};
const moodOf = (el) => isArtMood(el.dataset.mood) ? el.dataset.mood : "idle";
const still = (el) => el.hasAttribute("data-sd-mascot-still") || el.hasAttribute("data-sd-iris-still");

function release(el) {
  const previous = mounted.get(el);
  if (!previous) return;
  previous.player?.destroy();
  if (!previous.player) el.replaceChildren();
  mounted.delete(el);
  if (!previous.player) el.style.removeProperty("--sd-art-rows");
}

function sync(el) {
  const mascot = el.matches(MASCOT_SELECTOR);
  const name = nameOf(el);
  const subject = mascot ? MASCOTS[name] : artSubject(name);
  const { sdArtId: id, sdArtTint: tint } = el.dataset;
  const mood = moodOf(el);
  const paused = still(el);
  const previous = mounted.get(el);
  const pose = artPose(mood);
  if (previous?.player && previous.subject === subject && previous.id === id && previous.tint === tint &&
      previous.presence === pose.presence && el.firstElementChild) {
    previous.player.setRestingMood(pose.mood);
    previous.player.setPaused(paused);
    return previous.player;
  }
  const living = isLiving(subject);
  if (!previous?.player || !living) release(el);
  if (!subject) return;
  let player;
  if (living) {
    player = mountArt(el, name, { id, tint: readTint(tint), mood, paused });
  } else {
    el.innerHTML = subject.body ? mascotSVG(name, mood) : artSVG(subject);
    if (subject.h) el.style.setProperty("--sd-art-rows", subject.h);
  }
  mounted.set(el, { player, subject, id, tint, presence: pose.presence });
  return player;
}

const tell = (el, reason) =>
  el.dispatchEvent(new CustomEvent("sd:mascot", { bubbles: true, detail: { mascot: nameOf(el), mood: moodOf(el), reason } }));

function cancelPress(el) {
  clearTimeout(presses.get(el)?.timer);
  presses.delete(el);
}

export function setMood(el, mood) {
  cancelPress(el);
  el.dataset.mood = isArtMood(mood) ? mood : "idle";
  sync(el);
  tell(el, "mood");
}

export function setMascot(el, name) {
  el.dataset.sdMascot = MASCOTS[name] ? name : "iris";
  sync(el);
  tell(el, "mascot");
}

export function lookAt(el, x = 0, y = 0) {
  const clamp = (v) => String(Math.max(-1, Math.min(1, Math.round(v))));
  el.style.setProperty("--sd-mascot-x", clamp(x));
  el.style.setProperty("--sd-mascot-y", clamp(y));
}

export function onMascotClick(event) {
  const el = event.target.closest?.(SELECTOR);
  if (!el || el.matches(':disabled, [aria-disabled="true"]') ||
      !(el.matches("button, a[href]") || "sdMascotPress" in el.dataset || el.dataset.sdIris === "press")) return;
  const before = presses.get(el)?.before ?? moodOf(el);
  cancelPress(el);
  el.dataset.mood = "happy";
  sync(el)?.setMood("happy");
  presses.set(el, {
    before,
    timer: setTimeout(() => {
      presses.delete(el);
      if (el.dataset.mood !== "happy") return;
      el.dataset.mood = before;
      if (el.isConnected) sync(el);
    }, 1200),
  });
  tell(el, "press");
}

export const onIrisClick = onMascotClick;

function each(root, fn) {
  if (root.matches?.(SELECTOR)) fn(root);
  for (const el of root.querySelectorAll?.(SELECTOR) ?? []) fn(el);
}

function detach(el) {
  const press = presses.get(el);
  if (press && el.dataset.mood === "happy") el.dataset.mood = press.before;
  cancelPress(el);
  release(el);
}

let observer;

export function initArt(root = document) {
  each(root, sync);
  if (observer) return;
  observer = new MutationObserver((records) => {
    const changed = new Set();
    for (const record of records) {
      if (record.type === "attributes") {
        changed.add(record.target);
        continue;
      }
      for (const node of record.removedNodes) {
        if (node.nodeType === 1 && !node.isConnected && !(node instanceof SVGElement)) each(node, detach);
      }
      for (const node of record.addedNodes) {
        if (node.nodeType === 1 && node.isConnected && !(node instanceof SVGElement)) each(node, (el) => changed.add(el));
      }
    }
    for (const el of changed) {
      if (!el.isConnected || !el.matches(SELECTOR)) detach(el);
      else sync(el);
    }
  });
  observer.observe(document.documentElement, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ["data-mood", "data-sd-art", "data-sd-art-id", "data-sd-art-tint", "data-sd-mascot", "data-sd-iris", "data-sd-mascot-still", "data-sd-iris-still"],
  });
}
