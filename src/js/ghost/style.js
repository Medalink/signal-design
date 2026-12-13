import { DEFAULT_FEET, FEET } from "./feet.js";

export const ORIGINAL = {
  eyes: 0,
  mouth: 0,
  hem: 0,
  arms: 0,
  accessory: 0,
  cheeks: 0,
  persona: 0,
  energy: 0,
  feet: null,
};
export const PERSONAS = ["mellow", "playful", "shy", "curious", "cheeky"];
export const EYE_KINDS = Object.freeze(["round", "tall", "sleepy", "content", "curious", "wide"]);
export const LOBES = Object.freeze({ min: 2, count: 5 });

export const features = {
  eyes: EYE_KINDS.map((name) => name === "curious" ? "curiousEyes" : name),
  mouth: ["smile", "open", "flat", "smirk", "cat", "grin"],
  cheeks: ["none", "blush", "freckles", "stars"],
  feet: ["softWaves", "twoFeet", "wisps"],
  accessory: ["none", "sprout", "halo", "ears", "flower", "crown", "bow", "headphones"],
  persona: PERSONAS,
};

export const MOUTH_COUNT = features.mouth.length;
export const feetRanges = {
  depth: [55, 145, 5],
  sway: [0, 150, 5],
  cycleMs: [1200, 4500, 50],
};

export const fields = Object.keys(ORIGINAL).filter((key) => key !== "feet");
const limits = {
  hem: LOBES.count,
  arms: 2,
  accessory: features.accessory.length - 1,
  cheeks: features.cheeks.length - 1,
  energy: 2,
};

const within = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export function ghostStyle(source) {
  if (!source) return ORIGINAL;
  const style = { ...ORIGINAL };
  for (const key of fields) {
    const max = limits[key] ?? features[key]?.length;
    const value = source[key];
    if (within(value, 0, max)) style[key] = value;
  }
  const feet = source.feet;
  if (feet) {
    style.feet = { ...DEFAULT_FEET };
    if (Object.values(FEET).includes(feet.shape)) style.feet.shape = feet.shape;
    for (const [key, [min, max]] of Object.entries(feetRanges)) {
      if (within(feet[key], min, max)) style.feet[key] = feet[key];
    }
  }
  return style;
}

export function readTint(json) {
  if (!json) return null;
  try {
    const tint = typeof json === "string" ? JSON.parse(json) : json;
    if (!within(tint?.hue, 0, 359) || !within(tint.tone, 0, 2)) return null;
    return { hue: tint.hue, tone: tint.tone, style: tint.style ? ghostStyle(tint.style) : null };
  } catch {
    return null;
  }
}

export function resolveGhostTheme(theme, light) {
  if (theme === "auto") return (light ?? globalThis.matchMedia?.("(prefers-color-scheme: light)").matches) ? "paper" : "ink";
  return theme === "paper" || theme === "light" ? "paper" : "ink";
}

export function personaOf(seed, style) {
  return PERSONAS[(style?.persona ?? 0) - 1] ?? PERSONAS[seed[21] % PERSONAS.length];
}
export const styleKey = (style) =>
  style
    ? [
        style.eyes,
        style.mouth,
        style.hem,
        style.arms,
        style.accessory,
        style.cheeks,
        style.persona,
        style.energy,
        style.feet?.shape,
        style.feet?.depth,
        style.feet?.sway,
        style.feet?.cycleMs,
      ].join(",")
    : "";
export function sameTint(a, b) {
  return a === b || (a?.hue === b?.hue && a?.tone === b?.tone && (a?.style === b?.style || styleKey(a?.style) === styleKey(b?.style)));
}
export function allowedMotion(tier, style) {
  if (style?.energy === 2 || tier === "still") return "still";
  return style?.energy === 1 ? "bob" : tier;
}
export const TEMPO = {
  mellow: 1.32,
  playful: 0.78,
  shy: 1.13,
  curious: 1,
  cheeky: 0.88,
};
