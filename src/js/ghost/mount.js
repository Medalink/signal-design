import { drawingFor, ghostSvg } from "./draw.js";
import { addIdleGhost } from "./idle.js";
import { driftOf, ghostDataUri } from "./images.js";
import { startLiveGhost } from "./live.js";
import { drawsMoods, moodContext, moodForReaction, moodImage } from "./moods.js";
import { reactionFor } from "./reaction-art.js";
import { REACTION_MS } from "./reaction-motion.js";
import { allowedMotion, personaOf } from "./style.js";
import { ghostSeed, ghostTraits } from "./traits.js";

const mounts = new Map();
let intersection;
let themes;
let reduced;
let light;

function refresh() {
  for (const mount of mounts.values()) mount.sync();
}

export function watchGhost(el, mount) {
  if (!mounts.size) {
    reduced = matchMedia("(prefers-reduced-motion: reduce)");
    light = matchMedia("(prefers-color-scheme: light)");
    reduced.addEventListener("change", refresh);
    light.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", refresh);
    themes = new MutationObserver(refresh);
    themes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"], subtree: true });
    if (typeof IntersectionObserver !== "undefined") {
      intersection = new IntersectionObserver((entries) => {
        for (const entry of entries) mounts.get(entry.target)?.sync(entry.isIntersecting);
      }, { rootMargin: "64px" });
    }
  }
  mounts.set(el, mount);
  intersection?.observe(el);
  mount.sync();
}

export function unwatchGhost(el) {
  intersection?.unobserve(el);
  mounts.delete(el);
  if (mounts.size) return;
  intersection?.disconnect();
  themes.disconnect();
  reduced.removeEventListener("change", refresh);
  light.removeEventListener("change", refresh);
  document.removeEventListener("visibilitychange", refresh);
}

export function themeOf(el) {
  const theme = el.closest("[data-theme]")?.dataset.theme;
  return theme === "paper" || theme === "light" || (theme === "auto" && light.matches) ? "paper" : "ink";
}

export function reducedMotion() {
  return reduced.matches;
}

export function clearGhost(el) {
  mounts.get(el)?.destroy();
}

function applyDrift(element, drift) {
  for (const [key, value] of Object.entries(drift)) element.style.setProperty(key, value);
}

function liveFrame(el, context, motion, follow, drift) {
  const { traits, theme, size, hue, tone, presence, rest } = context;
  const markup = ghostSvg(traits, { theme, size, presence, hue, tone, overlay: { face: rest }, live: true });
  const parsed = new DOMParser().parseFromString(markup, "image/svg+xml");
  const svg = document.importNode(parsed.documentElement, true);
  const frame = document.createElement("span");
  frame.className = "sd-ghost-frame";
  frame.setAttribute("aria-hidden", "true");
  applyDrift(frame, drift);
  frame.append(svg);
  el.replaceChildren(frame);
  return startLiveGhost(svg, { motion, follow, context });
}

export function mountGhost(el, id, options = {}) {
  clearGhost(el);
  const { presence = "awake", motion: tier = "full", follow = true, tint, robot = false } = options;
  const imageMode = options.mode === "image";
  const size = options.size ?? drawingFor(el.clientWidth || 48);
  const seed = ghostSeed(id);
  const style = robot ? null : tint?.style;
  const sleepy = presence === "sleepy";
  const drift = driftOf(seed, sleepy, style);
  const marked = el.hasAttribute("data-ghost");
  const image = imageMode ? document.createElement("img") : null;
  if (image) {
    image.alt = "";
    image.draggable = false;
    applyDrift(image, drift);
  }
  el.toggleAttribute("data-ghost", true);
  let visible = true;
  let paused = options.paused ?? false;
  let mood = options.mood ?? null;
  let theme;
  let motion;
  let live;
  let idle;
  let timer;
  let faceUntil;
  let rest;
  let traits;

  function context() {
    traits ??= ghostTraits(seed, robot, style, options.form);
    return moodContext(traits, theme, size, presence, tint?.hue, tint?.tone, mood);
  }

  function stop() {
    clearTimeout(timer);
    timer = undefined;
    idle?.();
    idle = undefined;
    live?.destroy();
    live = undefined;
  }

  function restingImage() {
    return ghostDataUri(id, { theme, size, presence, tint, robot, mood, form: options.form });
  }

  function show() {
    stop();
    if (image) {
      if (image.getAttribute("src") !== rest) image.src = rest;
      if (image.parentNode !== el) el.replaceChildren(image);
      if (motion === "full") idle = addIdleGhost(el, { target: () => image, persona: personaOf(seed, style) });
    } else {
      live = liveFrame(el, context(), motion, follow, drift);
    }
    if (motion === "still") el.removeAttribute("data-drift");
    else el.setAttribute("data-drift", sleepy ? "doze" : "");
  }

  function sync(onScreen = visible) {
    visible = onScreen;
    const nextTheme = options.theme ?? themeOf(el);
    const allowed = allowedMotion(tier, style);
    const still = paused || !visible || document.hidden || reduced.matches || presence === "offline" || allowed === "still";
    const nextMotion = still ? "still" : sleepy ? "bob" : allowed;
    if (nextTheme === theme && nextMotion === motion) return;
    if (nextTheme !== theme) {
      theme = nextTheme;
      if (image) rest = restingImage();
    }
    motion = nextMotion;
    show();
  }

  function setMood(feeling, emoji) {
    if (mounts.get(el) !== mount || motion === "still" || presence !== "awake" || document.hidden) return;
    if (!image) return live.setMood(feeling, emoji);
    if (!drawsMoods(size) || (feeling === "typing" && (robot || live))) return;
    stop();
    if (!robot && motion === "full" && reactionFor(emoji)) {
      live = liveFrame(el, context(), motion, false, drift);
      live.setMood(feeling, emoji);
      timer = setTimeout(show, REACTION_MS + 80);
    } else {
      const play = moodImage(context(), feeling, motion);
      image.src = play.uri;
      if (image.parentNode !== el) el.replaceChildren(image);
      faceUntil = performance.now() + play.faceMs;
      timer = setTimeout(show, play.ms);
    }
  }

  function setRestingMood(next) {
    if (mounts.get(el) !== mount || next === mood) return;
    mood = next;
    if (image) rest = restingImage();
    if (live) live.setRest(context().rest);
    else if (timer === undefined) image.src = rest;
    else {
      clearTimeout(timer);
      timer = setTimeout(show, Math.max(0, faceUntil - performance.now()));
    }
  }

  function destroy() {
    if (mounts.get(el) !== mount) return;
    unwatchGhost(el);
    stop();
    el.replaceChildren();
    el.removeAttribute("data-drift");
    if (!marked) el.removeAttribute("data-ghost");
  }

  const mount = { sync, destroy };
  watchGhost(el, mount);
  return {
    setMood,
    setRestingMood,
    react: (emoji) => setMood(moodForReaction(emoji), emoji),
    setPaused(value) {
      if (mounts.get(el) !== mount) return;
      paused = value;
      sync();
    },
    destroy,
  };
}
