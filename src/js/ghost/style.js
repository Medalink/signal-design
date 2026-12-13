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
