import { DEFAULT_FEET, FEET } from "./feet.js";
import { EYE_KINDS, LOBES, MOUTH_COUNT } from "./traits.js";
import { ORIGINAL, PERSONAS } from "./style.js";

export const features = {
  eyes: EYE_KINDS.map((name) => name === "curious" ? "curiousEyes" : name),
  mouth: ["smile", "open", "flat", "smirk", "cat", "grin"],
  cheeks: ["none", "blush", "freckles", "stars"],
  feet: ["softWaves", "twoFeet", "wisps"],
  accessory: ["none", "sprout", "halo", "ears", "flower", "crown", "bow", "headphones"],
  persona: PERSONAS,
};

export const feetRanges = {
  depth: [55, 145, 5],
  sway: [0, 150, 5],
  cycleMs: [1200, 4500, 50],
};

const fields = Object.keys(ORIGINAL).filter((key) => key !== "feet");
const limits = {
  hem: LOBES.count,
  arms: 2,
  accessory: features.accessory.length - 1,
  cheeks: features.cheeks.length - 1,
  energy: 2,
};

const within = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export function readTint(json) {
  if (!json) return null;
  try {
    const tint = typeof json === "string" ? JSON.parse(json) : json;
    if (!within(tint?.hue, 0, 359) || !within(tint.tone, 0, 2)) return null;
    if (!tint.style) return { hue: tint.hue, tone: tint.tone, style: null };
    const style = { ...ORIGINAL };
    for (const key of fields) {
      const max = limits[key] ?? features[key]?.length;
      const value = tint.style[key];
      if (within(value, 0, max)) style[key] = value;
    }
    const feet = tint.style.feet;
    if (feet) {
      style.feet = { ...DEFAULT_FEET };
      if (Object.values(FEET).includes(feet.shape)) style.feet.shape = feet.shape;
      for (const [key, [min, max]] of Object.entries(feetRanges)) {
        if (within(feet[key], min, max)) style.feet[key] = feet[key];
      }
    }
    return { hue: tint.hue, tone: tint.tone, style };
  } catch {
    return null;
  }
}

export function editorLook(defaults, tint) {
  const style = { feet: tint?.style?.feet ?? DEFAULT_FEET };
  for (const field of fields) style[field] = tint?.style?.[field] || defaults.style[field];
  return { hue: tint?.hue ?? defaults.hue, tone: tint?.tone ?? defaults.tone, style };
}

export function compactTint(defaults, { hue, tone, style }) {
  const feet = Object.keys(DEFAULT_FEET).every((key) => style.feet[key] === DEFAULT_FEET[key]) ? null : { ...style.feet };
  const values = { feet };
  for (const field of fields) values[field] = style[field] === defaults.style[field] ? 0 : style[field];
  const custom = feet || fields.some((field) => values[field] !== 0);
  if (!custom && hue === defaults.hue && tone === defaults.tone) return null;
  return { hue, tone, style: custom ? values : null };
}

const pick = (count) => Math.floor(Math.random() * count);

export function shuffleLook({ tone, style }) {
  return {
    hue: pick(360),
    tone,
    style: {
      ...style,
      eyes: pick(EYE_KINDS.length) + 1,
      mouth: pick(MOUTH_COUNT) + 1,
      cheeks: pick(features.cheeks.length),
      hem: pick(LOBES.count) + 1,
      feet: { ...style.feet, shape: pick(Object.keys(FEET).length) },
      arms: pick(2) + 1,
      accessory: pick(features.accessory.length),
    },
  };
}
