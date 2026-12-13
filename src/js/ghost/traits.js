import { EYE_KINDS, LOBES, MOUTH_COUNT, ORIGINAL, ghostStyle, personaOf } from "./style.js";
import { DEFAULT_FEET, ghostContour } from "./feet.js";
import { sha256Utf8 } from "./sha256.js";
export function ghostIdText(id) {
  if (typeof id !== "string" && typeof id !== "number" && typeof id !== "bigint") {
    throw new TypeError("Pass a string, number or bigint as the ghost ID");
  }
  return String(id);
}

export function ghostSeed(id) {
  return sha256Utf8(ghostIdText(id));
}
const GHOST_HUES = [7, 22, 37, 50, 65, 82, 99, 115, 130, 143, 155, 169, 187, 205, 223, 238, 251, 265, 281, 296, 310, 324, 339, 353];
export const SEED_AT = { hue: 0, eye: 2, lobes: 7, mouth: 13, arms: 17 };
export const BODY_AT = { w: 4, headRatio: 5, bottom: 6, lean: 15, amp: 16, armAmp: 18, top: 19, belly: 20 };
const ARMS_BELOW_UNIT = 0.3;
const unit16 = (seed, i) => (seed[i] * 256 + seed[i + 1]) / 65536;
const unit8 = (seed, i) => seed[i] / 256;
export const round1 = (v) => Math.round(v * 10) / 10;
export function rng(seed, salt) {
  let x =
    (((seed[salt % 32] << 24) | (seed[(salt + 1) % 32] << 16) | (seed[(salt + 2) % 32] << 8) | seed[(salt + 3) % 32]) ^
      Math.imul(salt, 0x9e3779b9)) |
    1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}
export const hasArms = (seed) => unit8(seed, SEED_AT.arms) < ARMS_BELOW_UNIT;
function silhouette(seed, style, form) {
  const w = 12.5 + unit8(seed, BODY_AT.w) * 6.5;
  const headRatio = 0.85 + unit8(seed, BODY_AT.headRatio) * 0.35;
  const bottom = 48 + unit8(seed, BODY_AT.bottom) * 6;
  const defaultLobes = LOBES.min + Math.floor(unit16(seed, SEED_AT.lobes) * LOBES.count);
  const lobes = style.hem ? LOBES.min + style.hem - 1 : defaultLobes;
  const lean = (unit8(seed, BODY_AT.lean) - 0.5) * 7;
  const arms = style.arms ? style.arms === 2 : hasArms(seed);
  const armAmp = 3.5 + unit8(seed, BODY_AT.armAmp) * 3;
  const top = 8 + unit8(seed, BODY_AT.top) * 4.5;
  const belly = 0.4 + unit8(seed, BODY_AT.belly) * 3;
  const cy = top + w * headRatio;
  const natural = {
    w,
    cy,
    top,
    bottom,
    lean,
    belly,
    lobes,
    customHem: lobes !== defaultLobes,
    arm: arms ? armAmp : 0,
    amplitude: 3.3 + unit8(seed, BODY_AT.amp) * 2.1,
  };
  const body = form ? form.shape(natural) : natural;
  const pts = ghostContour(body, style.feet ?? DEFAULT_FEET);
  return { pts, body, form, cy: body.cy, top: body.top, w: body.w, bottom: body.bottom, lobes, headpiece: !!style.accessory };
}
const corner = (cx, cy, r, from, to) =>
  Array.from({ length: 7 }, (_, i) => {
    const a = from + ((to - from) * i) / 6;
    return [round1(cx + r * Math.cos(a)), round1(cy + r * Math.sin(a))];
  });
function robotSilhouette(seed) {
  const w = 13.5 + unit8(seed, 4) * 3.5;
  const top = 14 + unit8(seed, 19) * 2;
  const cy = top + 10;
  const chin = cy + 15;
  const r = 3 + unit8(seed, 5) * 3.5;
  const neck = chin + 2.5;
  const shoulder = w - 3 + unit8(seed, 20) * 3;
  const bottom = 51 + unit8(seed, 6) * 2;
  const sr = 4;
  const q = Math.PI / 2;
  const head = [
    ...corner(32 - w + r, top + r, r, 2 * q, 3 * q),
    ...corner(32 + w - r, top + r, r, 3 * q, 4 * q),
    ...corner(32 + w - r, chin - r, r, 0, q),
    [35, chin],
    [35, neck],
    ...corner(32 + shoulder - sr, neck + sr, sr, 3 * q, 4 * q),
    [32 + shoulder, bottom],
    [32 - shoulder, bottom],
    ...corner(32 - shoulder + sr, neck + sr, sr, 2 * q, 3 * q),
    [29, neck],
    [29, chin],
    ...corner(32 - w + r, chin - r, r, q, 2 * q),
  ];
  const twin = unit8(seed, 15) < 0.4;
  const lean = (unit8(seed, 16) - 0.5) * 4;
  const antennas = twin
    ? [-1, 1].map((s) => ({ base: [round1(32 + s * w * 0.45), top], tip: [round1(32 + s * (w * 0.45 + 3)), round1(top - 6.5)] }))
    : [{ base: [32, top], tip: [round1(32 + lean), round1(top - 7.5)] }];
  const ears =
    unit8(seed, 17) < 0.65 ? [-1, 1].map((s) => ({ x: round1(s < 0 ? 32 - w - 2.6 : 32 + w - 0.6), y: round1(cy - 1), w: 3.2, h: 8 })) : [];
  const outline = poly(head);
  const pts = [...head, ...antennas.map((a) => a.tip), ...ears.map((e) => [e.x, e.y])];
  return { pts, cy, top, w, bottom, lobes: 0, robot: { outline, antennas, ears } };
}
const poly = (pts) => `M ${pts.map((p) => `${p[0]} ${p[1]}`).join(" L ")} Z`;
export function ghostTraits(seed, robot = false, picked, form) {
  const style = robot ? ORIGINAL : ghostStyle(picked);
  return {
    seed,
    style,
    persona: personaOf(seed, style),
    hue: GHOST_HUES[Math.floor(unit16(seed, SEED_AT.hue) * GHOST_HUES.length)],
    silhouette: robot ? robotSilhouette(seed) : silhouette(seed, style, form),
    eye: EYE_KINDS[style.eyes - 1] ?? EYE_KINDS[Math.floor(unit16(seed, SEED_AT.eye) * EYE_KINDS.length)],
    mouth: style.mouth ? style.mouth - 1 : Math.floor(unit16(seed, SEED_AT.mouth) * MOUTH_COUNT),
  };
}
