import { colours, featurePreview, feetPreview, ghostSvg as draw, svgDataUri } from "./draw.js";
import { DEFAULT_FEET } from "./feet.js";
import { lookParts } from "./look.js";
import { moodContext } from "./moods.js";
import { EYE_KINDS, LOBES, ORIGINAL, PERSONAS, TEMPO, personaOf, resolveGhostTheme, styleKey } from "./style.js";
import { ghostIdText, ghostSeed, ghostTraits, hasArms, rng, round1 } from "./traits.js";

export const ghostAvatarMark = Object.freeze({ "data-ghost": "" });

export function ghostDefaults(id) {
  const seed = ghostSeed(id);
  const { hue, eye, mouth, silhouette, persona } = ghostTraits(seed);
  return {
    hue,
    tone: 1,
    style: {
      ...ORIGINAL,
      eyes: EYE_KINDS.indexOf(eye) + 1,
      mouth: mouth + 1,
      hem: silhouette.lobes - LOBES.min + 1,
      arms: hasArms(seed) ? 2 : 1,
      persona: PERSONAS.indexOf(persona) + 1,
    },
  };
}

export function ghostFeaturePreview(id, field, { theme = "ink", tint, form } = {}) {
  const traits = ghostTraits(ghostSeed(id), false, tint?.style, form);
  return featurePreview(traits, resolveGhostTheme(theme), tint?.hue ?? traits.hue, tint?.tone, field);
}

export function ghostFeetPreview(id, { theme = "ink", tint, animate = false, form } = {}) {
  const { silhouette, hue, style } = ghostTraits(ghostSeed(id), false, tint?.style, form);
  const line = ghostLineColour(theme, tint?.hue ?? hue, tint?.tone);
  return feetPreview(silhouette.body, style.feet ?? DEFAULT_FEET, line, animate);
}

export const ghostLineColour = (theme, hue, tone) => colours(resolveGhostTheme(theme), hue, false, tone).line;

export function driftOf(seed, sleepy, style) {
  const random = rng(seed, 12);
  const duration = (5 + random() * 4) * (sleepy ? 1.6 : style?.energy === 1 ? 1.4 : TEMPO[personaOf(seed, style)]);
  return { "--sd-ghost-duration": `${round1(duration)}s`, "--sd-ghost-delay": `${round1(-random() * duration)}s` };
}

export const ghostDrift = (id, sleepy = false, style) => driftOf(ghostSeed(id), sleepy, style);

export function ghostLookDrift(look, sleepy = false) {
  const parts = lookParts(look);
  return parts && driftOf(parts.seed, sleepy);
}

export const isGhostLook = (look) => lookParts(look) !== null;

function still(traits, { size = "large", presence = "awake", tint, mood }, theme) {
  const hue = tint?.hue;
  const tone = tint?.tone ?? 1;
  const overlay = mood || presence !== "awake" ? { face: moodContext(traits, theme, size, presence, hue, tone, mood).rest } : undefined;
  return draw(traits, { theme, size, hue, tone, presence, overlay });
}

export function ghostSvg(id, options = {}) {
  return still(ghostTraits(ghostSeed(id), options.robot, options.tint?.style, options.form), options, resolveGhostTheme(options.theme));
}

const images = new Map();
const MAX_IMAGES = 1024;

function image(id, options, seed) {
  const { size = "large", presence = "awake", tint, mood, robot = false } = options;
  const theme = resolveGhostTheme(options.theme);
  const key = JSON.stringify([seed ? "look" : "id", ghostIdText(id), options.form?.name, robot, theme, size, tint?.hue, tint?.tone, presence, mood, styleKey(robot ? null : tint?.style)]);
  const cached = images.get(key);
  if (cached) return cached;
  const traits = ghostTraits(seed ?? ghostSeed(id), robot, tint?.style, options.form);
  const uri = svgDataUri(still(traits, options, theme));
  if (images.size >= MAX_IMAGES) images.delete(images.keys().next().value);
  images.set(key, uri);
  return uri;
}

export const ghostDataUri = (id, options = {}) => image(id, options);

export function ghostLookDataUri(look, options = {}) {
  const parts = lookParts(look);
  return parts && image(look, { ...options, tint: parts.tint, robot: false }, parts.seed);
}
