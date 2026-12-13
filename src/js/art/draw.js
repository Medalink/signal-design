import { drawingSvg, drawingUri, featureImage, feetImage, imageFromCode, styleDefaults } from "./images.js";
import { mountPlayer } from "./mount.js";
import { artSubject, livingSubject, MASCOTS, MASCOT_MOODS } from "./catalog.js";
import { gridMascot, gridSvg } from "./grid.js";

export function artDefaults(name, id) {
  const subject = livingSubject(name);
  return styleDefaults(id ?? subject.id);
}

export function artPose(mood) {
  if (mood === "sleepy" || mood === "offline") return { presence: mood, mood: null };
  return { mood: mood === "idle" ? null : mood === "alert" ? "surprised" : mood };
}

export function drawing(subject, options) {
  const { id, mood, ...rest } = options;
  return [id ?? subject.id, { ...rest, ...artPose(mood), form: subject.form }];
}

export function artSVG(name, options = {}) {
  const subject = typeof name === "string" ? artSubject(name) : name;
  if (!subject) return "";
  if (subject.body) return gridMascot(subject, MASCOT_MOODS.includes(options.mood) ? options.mood : "idle");
  if (!subject.form && subject.layers) return gridSvg(subject);
  return drawingSvg(...drawing(subject, options));
}

export function mascotSVG(name = "iris", mood = "idle", options = {}) {
  return artSVG(MASCOTS[name] ?? MASCOTS.iris, { ...options, mood });
}

export const irisSVG = (mood = "idle", options) => mascotSVG("iris", mood, options);

export function artDataUri(name, options = {}) {
  return drawingUri(...drawing(livingSubject(name), options));
}

export function artCodeDataUri(name, code, options = {}) {
  return imageFromCode(code, { ...options, ...artPose(options.mood), form: livingSubject(name).form });
}

export function artFeaturePreview(name, field, options = {}) {
  const subject = livingSubject(name);
  return featureImage(options.id ?? subject.id, field, { ...options, form: subject.form });
}

export function artFeetPreview(name, options = {}) {
  return feetImage(...drawing(livingSubject(name), options));
}

export function mountArt(el, name, options = {}) {
  return mountPlayer(el, ...drawing(livingSubject(name), options));
}
