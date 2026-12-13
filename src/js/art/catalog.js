import { mascots } from "./mascots.js";
import { tech } from "./tech.js";
import { nature } from "./nature.js";
import { gridPiece, gridRects, grids } from "./grid.js";
import { isGhostMood } from "../ghost/moods.js";

export const MASCOT_MOODS = ["idle", "calm", "happy", "curious", "focused", "sleepy", "alert", "offline"];
export const IRIS_MOODS = MASCOT_MOODS;
export const isArtMood = (mood) => MASCOT_MOODS.includes(mood) || isGhostMood(mood);
export const ART_SETS = { tech: Object.keys(tech), nature: Object.keys(nature), mascots: Object.keys(mascots) };

const ghost = { id: "studio", label: "Ghost", form: undefined };
const originals = Object.create(null);
originals.ghost = ghost;
export const ART = Object.create(null);
export const MASCOTS = Object.create(null);

for (const form of Object.values({ ...tech, ...nature })) {
  let grid;
  const piece = () => grid ??= gridPiece(grids[form.name]);
  ART[form.name] = originals[form.name] = {
    label: form.label, id: form.id, form,
    get w() { return piece().w; },
    get h() { return piece().h; },
    get layers() { return piece().layers; },
  };
}
for (const form of Object.values(mascots)) {
  MASCOTS[form.name] = originals[form.name] = { label: form.label, id: form.id, form };
}

export function artSubject(name) {
  return ART[name] ?? MASCOTS[name] ?? originals[name];
}

export function isLiving(subject) {
  return subject === ghost || !!subject?.form;
}

export function livingSubject(name) {
  const subject = originals[name];
  if (!subject) throw new RangeError(`Unknown living art "${name}"`);
  return subject;
}

export function defineArt(name, rows) {
  ART[name] = gridPiece(rows);
  return ART[name];
}

export function defineMascot(name, mascot) {
  MASCOTS[name] = mascot;
  return mascot;
}

export function artRects(name) {
  const item = typeof name === "string" ? ART[name] : name;
  return item?.layers ? gridRects(item) : null;
}
