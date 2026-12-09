/**
 * What a call link feels like, as two numbers a style can use.
 *
 * `linkQuality` folds the four vitals of a link into one place on a scale from 0
 * (Excellent) to 4 (Emergency). Each vital is placed on its own five cuts,
 * linearly between them and carried on past the last one, so the number never
 * jumps and a worse link is always a larger one. The vitals combine as a soft
 * maximum: the worst one leads, and several middling ones add up to a little
 * worse than any of them alone. A vital that is not measured adds nothing.
 *
 * `linkLoad` folds the traffic into 0 (silent) to 1 (a full mesh) on a log scale,
 * because a call goes from 6 to 12 kbps as visibly as from 48 to 96.
 *
 * `linkEase` moves a shown value toward its goal: quickly when the link gets worse,
 * slowly when it recovers, so a bad moment is seen at once and a good one is
 * believed only after it lasts.
 */
export const LINK_TIERS = ["Excellent", "Good", "Constrained", "Degraded", "Emergency"];

const VITALS = [
  [(link) => link.rttP95, [50, 100, 200, 350, 600]],
  [(link) => link.jitterP95, [8, 20, 40, 80, 150]],
  [(link) => link.loss, [0.5, 1.5, 3, 6, 12]],
  [(link) => (Number.isFinite(link.delivery) ? 100 - link.delivery : null), [0.5, 2, 5, 10, 20]],
];
const SHARP = 6;
const QUIET = 4;
const FULL = 96;
const WORSEN = 0.6;
const RECOVER = 2.5;
const HOLD = 0.65;

function place(value, cuts) {
  let at = 0;
  while (at < cuts.length - 2 && value > cuts[at + 1]) at++;
  return Math.max(0, at + (value - cuts[at]) / (cuts[at + 1] - cuts[at]));
}

export function linkQuality(link) {
  const measured = VITALS.map(([read, cuts]) => [read(link), cuts]).filter(([value]) => Number.isFinite(value));
  if (!measured.length) return null;
  const sum = measured.reduce((total, [value, cuts]) => total + place(value, cuts) ** SHARP, 0);
  return Math.min(LINK_TIERS.length - 1, sum ** (1 / SHARP));
}

export const linkLoad = (kbps) => Math.min(1, Math.max(0, Math.log2(kbps / QUIET) / Math.log2(FULL / QUIET)));

export const linkEase = (shown, goal, seconds) => shown + (goal - shown) * (1 - Math.exp(-seconds / (goal > shown ? WORSEN : RECOVER)));

export const linkTier = (shown, held = null) => (held !== null && Math.abs(shown - held) <= HOLD ? held : Math.round(shown));
