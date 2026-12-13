import { colours, featurePreview, feetPreview, renderSvg as draw, svgDataUri } from "./svg.js";
import { DEFAULT_FEET } from "./feet.js";
import { lookParts } from "./look.js";
import { moodContext } from "./moods.js";
import { EYE_KINDS, LOBES, ORIGINAL, PERSONAS, TEMPO, personaOf, resolveArtTheme, styleKey } from "./style.js";
import { artIdText, artSeed, artTraits, hasArms, rng, round1 } from "./traits.js";

export const artAvatarMark = Object.freeze({ "data-art-player": "" });

export function styleDefaults(id) {
  const seed = artSeed(id);
  const { hue, eye, mouth, silhouette, persona } = artTraits(seed);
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

export function featureImage(id, field, { theme = "ink", tint, form } = {}) {
  const traits = artTraits(artSeed(id), false, tint?.style, form);
  return featurePreview(traits, resolveArtTheme(theme), tint?.hue ?? traits.hue, tint?.tone, field);
}

export function feetImage(id, { theme = "ink", tint, animate = false, form } = {}) {
  const { silhouette, hue, style } = artTraits(artSeed(id), false, tint?.style, form);
  const line = artLineColour(theme, tint?.hue ?? hue, tint?.tone);
  return feetPreview(silhouette.body, style.feet ?? DEFAULT_FEET, line, animate);
}

export const artLineColour = (theme, hue, tone) => colours(resolveArtTheme(theme), hue, false, tone).line;

export function driftOf(seed, sleepy, style) {
  const random = rng(seed, 12);
  const duration = (5 + random() * 4) * (sleepy ? 1.6 : style?.energy === 1 ? 1.4 : TEMPO[personaOf(seed, style)]);
  return { "--sd-art-duration": `${round1(duration)}s`, "--sd-art-delay": `${round1(-random() * duration)}s` };
}

export const artDrift = (id, sleepy = false, style) => driftOf(artSeed(id), sleepy, style);

export function artCodeDrift(look, sleepy = false) {
  const parts = lookParts(look);
  return parts && driftOf(parts.seed, sleepy);
}

export const isArtCode = (look) => lookParts(look) !== null;

function still(traits, { size = "large", presence = "awake", tint, mood }, theme) {
  const hue = tint?.hue;
  const tone = tint?.tone ?? 1;
  const overlay = mood || presence !== "awake" ? { face: moodContext(traits, theme, size, presence, hue, tone, mood).rest } : undefined;
  return draw(traits, { theme, size, hue, tone, presence, overlay });
}

export function drawingSvg(id, options = {}) {
  return still(artTraits(artSeed(id), options.robot, options.tint?.style, options.form), options, resolveArtTheme(options.theme));
}

const images = new Map();
const MAX_IMAGES = 1024;

function image(id, options, seed) {
  const { size = "large", presence = "awake", tint, mood, robot = false } = options;
  const theme = resolveArtTheme(options.theme);
  const key = JSON.stringify([seed ? "look" : "id", artIdText(id), options.form?.name, robot, theme, size, tint?.hue, tint?.tone, presence, mood, styleKey(robot ? null : tint?.style)]);
  const cached = images.get(key);
  if (cached) return cached;
  const traits = artTraits(seed ?? artSeed(id), robot, tint?.style, options.form);
  const uri = svgDataUri(still(traits, options, theme));
  if (images.size >= MAX_IMAGES) images.delete(images.keys().next().value);
  images.set(key, uri);
  return uri;
}

export const drawingUri = (id, options = {}) => image(id, options);

export function imageFromCode(look, options = {}) {
  const parts = lookParts(look);
  return parts && image(look, { ...options, tint: parts.tint, robot: false }, parts.seed);
}
