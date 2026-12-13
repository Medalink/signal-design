import { mascots } from "./mascots.js";
import { tech } from "./tech.js";
import { nature } from "./nature.js";
import { gridPiece, gridRects, grids } from "./grid.js";
import { customForm } from "./form.js";
import { isExpression } from "./moods.js";

export const MASCOT_MOODS = ["idle", "calm", "happy", "curious", "focused", "sleepy", "alert", "offline"];
export const IRIS_MOODS = MASCOT_MOODS;
export const isArtMood = (mood) => MASCOT_MOODS.includes(mood) || isExpression(mood);
export const ART_SETS = { mascots: Object.keys(mascots), tech: Object.keys(tech), nature: Object.keys(nature), custom: [] };

export const ART = Object.create(null);
export const MASCOTS = Object.create(null);
const subjects = Object.create(null);

function register(form) {
  const { name, label, id } = form;
  return subjects[name] = { name, label, id, form };
}

for (const form of Object.values({ ...tech, ...nature })) {
  let grid;
  const piece = () => grid ??= gridPiece(grids[form.name]);
  ART[form.name] = Object.defineProperties(register(form), {
    w: { enumerable: true, get: () => piece().w },
    h: { enumerable: true, get: () => piece().h },
    layers: { enumerable: true, get: () => piece().layers },
  });
}
for (const form of Object.values(mascots)) MASCOTS[form.name] = register(form);

export function artSubject(name) {
  return ART[name] ?? MASCOTS[name] ?? subjects[name];
}

export function isLiving(subject) {
  return !!subject?.form;
}

export function livingSubject(name) {
  const subject = subjects[name];
  if (!subject) throw new RangeError(`Unknown living art "${name}"`);
  return subject;
}

function checkName(name) {
  if (artSubject(name)) throw new RangeError(`Art "${name}" is already registered. Choose a unique name.`);
}

export function defineArt(name, source) {
  if (typeof source?.label === "string" && Array.isArray(source.profile)) {
    checkName(name);
    const subject = register(customForm(name, source));
    ART_SETS.custom.push(name);
    return subject;
  }
  if (subjects[name]) checkName(name);
  ART[name] = gridPiece(source);
  return ART[name];
}

export function defineMascot(name, mascot) {
  if (subjects[name]) checkName(name);
  MASCOTS[name] = mascot;
  return mascot;
}

export function artRects(name) {
  const item = typeof name === "string" ? ART[name] : name;
  return item?.layers ? gridRects(item) : null;
}
