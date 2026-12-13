import { drawingFor, renderSvg } from "./svg.js";
import { addIdleArt } from "./idle.js";
import { driftOf, drawingUri } from "./images.js";
import { startLiveArt } from "./live.js";
import { drawsMoods, isExpression, moodContext, moodForReaction, moodImage } from "./moods.js";
import { reactionFor } from "./reaction-art.js";
import { REACTION_MS } from "./reaction-motion.js";
import { allowedMotion, personaOf, resolveArtTheme } from "./style.js";
import { artSeed, artTraits } from "./traits.js";

const mounts = new Map();
let intersection;
let themes;
let reduced;
let light;

function refresh() {
  for (const mount of mounts.values()) mount.sync?.();
}

export function watchArt(el, mount) {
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
        for (const entry of entries) mounts.get(entry.target)?.sync?.(entry.isIntersecting);
      }, { rootMargin: "64px" });
    }
  }
  mounts.set(el, mount);
  if (mount.sync) {
    intersection?.observe(el);
    mount.sync();
  }
}

export function unwatchArt(el) {
  intersection?.unobserve(el);
  mounts.delete(el);
  if (mounts.size) return;
  intersection?.disconnect();
  themes.disconnect();
  reduced.removeEventListener("change", refresh);
  light.removeEventListener("change", refresh);
  document.removeEventListener("visibilitychange", refresh);
}

export function themeOf(el, theme) {
  return resolveArtTheme(theme ?? el.closest("[data-theme]")?.dataset.theme, light.matches);
}

export function reducedMotion() {
  return reduced.matches;
}

export function clearArt(el) {
  mounts.get(el)?.destroy();
}

function applyDrift(element, drift) {
  for (const [key, value] of Object.entries(drift)) element.style.setProperty(key, value);
}

function liveFrame(el, context, drift) {
  const { traits, theme, size, hue, tone, presence, rest } = context;
  const markup = renderSvg(traits, { theme, size, presence, hue, tone, overlay: { face: rest }, live: true });
  const parsed = new DOMParser().parseFromString(markup, "image/svg+xml");
  const svg = document.importNode(parsed.documentElement, true);
  const frame = document.createElement("span");
  frame.className = "sd-art-frame";
  frame.setAttribute("aria-hidden", "true");
  applyDrift(frame, drift);
  frame.append(svg);
  el.replaceChildren(frame);
  return svg;
}

export function mountPlayer(el, id, options = {}) {
  const seed = artSeed(id);
  const mount = {
    sync, destroy,
    visible: mounts.get(el)?.visible ?? (typeof IntersectionObserver === "undefined" ? true : null),
  };
  clearArt(el);
  const { presence = "awake", motion: tier = "full", follow = true, tint, robot = false } = options;
  const imageMode = options.mode === "image";
  const size = options.size ?? drawingFor(el.clientWidth || 48);
  const style = robot ? null : tint?.style;
  const sleepy = presence === "sleepy";
  const drift = driftOf(seed, sleepy, style);
  const marked = el.hasAttribute("data-art-player");
  const image = imageMode ? document.createElement("img") : null;
  if (image) {
    image.alt = "";
    image.draggable = false;
    applyDrift(image, drift);
  }
  el.toggleAttribute("data-art-player", true);
  let pendingCue;
  let paused = options.paused ?? false;
  let mood = options.mood ?? null;
  let theme;
  let motion;
  let live;
  let svg;
  let idle;
  let timer;
  let playing;
  let rest;
  let traits;

  function context() {
    traits ??= artTraits(seed, robot, style, options.form);
    return moodContext(traits, theme, size, presence, tint?.hue, tint?.tone, mood);
  }

  function stop(restore = false) {
    clearTimeout(timer);
    timer = undefined;
    playing = undefined;
    idle?.();
    idle = undefined;
    live?.destroy(restore);
    live = undefined;
  }

  function restingImage() {
    return drawingUri(id, { theme, size, presence, tint, robot, mood, form: options.form });
  }

  function show() {
    stop(!!svg);
    if (image) {
      if (image.getAttribute("src") !== rest) image.src = rest;
      if (image.parentNode !== el) el.replaceChildren(image);
      if (motion === "full") idle = addIdleArt(el, { target: () => image, persona: personaOf(seed, style) });
    } else {
      const current = context();
      svg ??= liveFrame(el, current, drift);
      live = startLiveArt(svg, { motion, follow, context: current });
    }
    if (motion === "still") el.removeAttribute("data-drift");
    else el.setAttribute("data-drift", sleepy ? "doze" : "");
  }

  function sync(visible = mount.visible) {
    mount.visible = visible;
    const nextTheme = themeOf(el, options.theme);
    const allowed = allowedMotion(tier, style);
    const still = !visible || reduced.matches || presence === "offline" || allowed === "still";
    const holding = !still && (paused || document.hidden);
    if (holding) el.setAttribute("data-paused-drift", sleepy ? "doze" : "");
    else el.removeAttribute("data-paused-drift");
    const nextMotion = still || holding ? "still" : sleepy ? "bob" : allowed;
    const cue = visible ? pendingCue : null;
    if (visible !== null || paused || document.hidden || reduced.matches) pendingCue = undefined;
    if (nextTheme === theme && nextMotion === motion) return;
    if (nextTheme !== theme) {
      theme = nextTheme;
      svg = undefined;
      if (image) rest = restingImage();
    }
    motion = nextMotion;
    show();
    if (cue) setMood(...cue);
  }

  function setMood(feeling, emoji) {
    if (mounts.get(el) !== mount || !isExpression(feeling) || presence !== "awake" || paused || document.hidden || reduced.matches) return;
    if (mount.visible === null) {
      if (feeling !== "typing" || !pendingCue) pendingCue = [feeling, emoji];
      return;
    }
    if (motion === "still") return;
    if (!image) return live.setMood(feeling, emoji);
    if (!drawsMoods(size) || (feeling === "typing" && (robot || live))) return;
    stop();
    if (!robot && motion === "full" && reactionFor(emoji)) {
      const current = context();
      live = startLiveArt(liveFrame(el, current, drift), { motion, follow: false, context: current });
      live.setMood(feeling, emoji);
      timer = setTimeout(show, REACTION_MS + 80);
    } else {
      playing = moodImage(context(), feeling, motion);
      image.src = playing.frame();
      if (image.parentNode !== el) el.replaceChildren(image);
      timer = setTimeout(show, playing.ms);
    }
  }

  function setRestingMood(next) {
    if (mounts.get(el) !== mount || next === mood) return;
    mood = next;
    if (image) rest = restingImage();
    if (live) live.setRest(context().rest);
    else image.src = playing ? playing.frame(context().rest) : rest;
  }

  function destroy() {
    if (mounts.get(el) !== mount) return;
    unwatchArt(el);
    stop();
    el.replaceChildren();
    el.removeAttribute("data-drift");
    el.removeAttribute("data-paused-drift");
    if (!marked) el.removeAttribute("data-art-player");
  }

  watchArt(el, mount);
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
