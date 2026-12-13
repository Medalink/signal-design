import { DEFAULT_FEET } from "./feet.js";
import { ORIGINAL } from "./style.js";
import { BODY_AT, EYE_KINDS, LOBES, MOUTH_COUNT, SEED_AT, ghostSeed, ghostTraits, hasArms } from "./traits.js";
const BODY_KEYS = ["w", "headRatio", "bottom", "lean", "amp", "armAmp", "top", "belly"];
const DETAIL_KEYS = ["amp", "armAmp", "belly"];
const LAYOUT_MOST_SIGNIFICANT_FIRST = [
  ["hue", 9],
  ["tone", 2],
  ["eye", 3],
  ["mouth", 3],
  ["lobes", 3],
  ["arms", 1],
  ...BODY_KEYS.map((key) => [key, 3]),
  ["details", 3],
];
const LOOK_CHARS = 12;
const LOOK_BITS = LOOK_CHARS * 4;
const BODY_STEP = 32;
const LOOK_FORMAT = new RegExp(`^[0-9a-f]{${LOOK_CHARS}}$`);
const pack = (fields) => {
  const bits = LAYOUT_MOST_SIGNIFICANT_FIRST.map(([field, width]) => fields[field].toString(2).padStart(width, "0"))
    .join("")
    .padEnd(LOOK_BITS, "0");
  return Array.from({ length: LOOK_CHARS }, (_, i) => parseInt(bits.slice(i * 4, i * 4 + 4), 2).toString(16)).join("");
};
const unpack = (look) => {
  const bits = Array.from(look, (char) => parseInt(char, 16).toString(2).padStart(4, "0")).join("");
  let at = 0;
  const fields = {};
  for (const [field, width] of LAYOUT_MOST_SIGNIFICANT_FIRST) {
    fields[field] = parseInt(bits.slice(at, at + width), 2);
    at += width;
  }
  return fields;
};
const midpoint16 = (index, count) => Math.floor(((index + 0.5) / count) * 65536);
export function ghostLook(id, tint) {
  const seed = ghostSeed(id);
  const traits = ghostTraits(seed, false, tint?.style);
  const { arms, accessory, cheeks, feet } = traits.style;
  const details = accessory || cheeks ? cheeks + 1 : 0;
  const fields = {
    hue: ((Math.round(tint?.hue ?? traits.hue) % 360) + 360) % 360,
    tone: tint?.tone ?? 1,
    eye: EYE_KINDS.indexOf(traits.eye),
    mouth: traits.mouth,
    lobes: feet?.shape ? LOBES.count + feet.shape - 1 : traits.silhouette.lobes - LOBES.min,
    arms: arms ? arms - 1 : Number(hasArms(seed)),
    details,
  };
  for (const key of BODY_KEYS) fields[key] = seed[BODY_AT[key]] >> 5;
  if (details)
    DETAIL_KEYS.forEach((key, i) => {
      fields[key] = (fields[key] & 6) | ((accessory >> i) & 1);
    });
  return pack(fields);
}
export function lookParts(look) {
  if (!LOOK_FORMAT.test(look)) return null;
  const fields = unpack(look);
  if (
    fields.hue > 359 ||
    fields.tone > 2 ||
    fields.eye >= EYE_KINDS.length ||
    fields.mouth >= MOUTH_COUNT ||
    fields.lobes > LOBES.count + 1 ||
    fields.details > 4
  )
    return null;
  const seed = new Uint8Array(32);
  const put16 = (at, value) => {
    seed[at] = value >> 8;
    seed[at + 1] = value & 255;
  };
  put16(SEED_AT.eye, midpoint16(fields.eye, EYE_KINDS.length));
  put16(SEED_AT.mouth, midpoint16(fields.mouth, MOUTH_COUNT));
  const shape = Math.max(0, fields.lobes - LOBES.count + 1);
  put16(SEED_AT.lobes, midpoint16(shape ? 0 : fields.lobes, LOBES.count));
  seed[SEED_AT.arms] = fields.arms ? 0 : 255;
  for (const key of BODY_KEYS) seed[BODY_AT[key]] = fields[key] * BODY_STEP + BODY_STEP / 2;
  const tint = { hue: fields.hue, tone: fields.tone };
  if (fields.details) {
    const accessory = DETAIL_KEYS.reduce((bits, key, i) => {
      seed[BODY_AT[key]] = ((fields[key] & 6) + 1) * BODY_STEP;
      return bits | ((fields[key] & 1) << i);
    }, 0);
    tint.style = { ...ORIGINAL, accessory, cheeks: fields.details - 1 };
  }
  if (shape) tint.style = { ...ORIGINAL, ...tint.style, feet: { ...DEFAULT_FEET, shape } };
  return { tint, seed };
}
