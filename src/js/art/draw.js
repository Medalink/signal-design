import { ghostDataUri, ghostDefaults, ghostSvg, mountGhost } from "../ghost/index.js";
import { artSubject, livingSubject, MASCOTS, MASCOT_MOODS } from "./catalog.js";
import { gridMascot, gridSvg } from "./grid.js";

export function artDefaults(name, id) {
  const subject = livingSubject(name);
  return ghostDefaults(id ?? subject.id);
}

export function artPose(mood) {
  if (mood === "sleepy" || mood === "offline") return { presence: mood, mood: null };
  return { mood: mood === "idle" ? null : mood === "alert" ? "surprised" : mood };
}

function drawing(subject, options) {
  const { id, mood, ...rest } = options;
  return [id ?? subject.id, { ...rest, ...artPose(mood), form: subject.form, robot: false }];
}

export function artSVG(name, options = {}) {
  const subject = typeof name === "string" ? artSubject(name) : name;
  if (!subject) return "";
  if (subject.body) return gridMascot(subject, MASCOT_MOODS.includes(options.mood) ? options.mood : "idle");
  if (!subject.form && subject.layers) return gridSvg(subject);
  return ghostSvg(...drawing(subject, options));
}

export function mascotSVG(name = "iris", mood = "idle", options = {}) {
  return artSVG(MASCOTS[name] ?? MASCOTS.iris, { ...options, mood });
}

export const irisSVG = (mood = "idle", options) => mascotSVG("iris", mood, options);

export function artDataUri(name, options = {}) {
  return ghostDataUri(...drawing(livingSubject(name), options));
}

export function mountArt(el, name, options = {}) {
  return mountGhost(el, ...drawing(livingSubject(name), options));
}
