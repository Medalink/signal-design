import { both, form, light, mirror, moving, solid, stroke, wash } from "./form.js";

export const mascots = {
  iris: form("iris", "IRIS", {
    id: "Sky",
    profile: mirror([[13, 45, 0, -2], [13, 24, 0, -4], [15, 17], [22, 15, 4, 0], [32, 15, 5, 0]]),
    top: 15, cy: 27, width: 19, base: 18, bottom: 48, arm: [13, 38],
    back: (style) => (style.accessory === 7 ? "" : both(wash("M13 25H11Q8 25 8 28V34Q8 37 11 37H13"))) +
      (style.accessory ? "" : stroke("M32 15V9") + light(32, 7, 2.8)),
    front: stroke("M18 24Q18 20 23 20M42 44h3", .7) + light(19, 43, 1.6) +
      '<path class="sd-art-scan" d="M16 22H48" opacity="0"/>',
  }),
  eagle: form("eagle", "Eagle", {
    id: "Aerie",
    profile: [[16, 46], [14, 37], [16, 27], [12, 23], [17, 21], [13, 17], [20, 16], [26, 11], [36, 10], [46, 16], [49, 27], [50, 38], [48, 46]],
    top: 10, cy: 23, width: 17, base: 15, bottom: 49, arm: [14, 40, 16],
    back: both(moving("wing", wash("M16 31Q9 29 3 17Q1 28 6 33L2 31Q3 39 10 41L6 42Q10 47 17 44") +
      stroke("M8 33l5 4M9 39l4 2", .65))),
    front: solid("M28 29Q32 25 35 28Q37 29 35 31Q34 29 31 31Z") +
      both(stroke("M15 34L21 39L22 37L26 42L28 40L32 44")) + stroke("M21 19Q24 16 28 16", .65) + light(32, 44, 1.6),
  }),
  squirrel: form("squirrel", "Squirrel", {
    id: "Maple",
    profile: [
      [26, 54], [21, 48], [22, 42], [28, 36, 0, 0], [24, 30], [28, 21, 0, 0],
      [27, 15], [30, 10], [35, 11], [37, 15, 0, 0], [42, 14], [47, 15, 0, 0],
      [52, 10], [57, 13], [55, 22, 0, 0], [59, 30], [53, 37, 0, 0], [56, 47], [52, 54],
    ],
    top: 14, cy: 23, width: 16.5, base: 13, baseX: 39, bottom: 57, radius: 29,
    arm: stroke("M31 41Q37 42 36 46Q35 48 32 47M51 41Q45 42 46 46Q47 48 50 47"),
    marks: solid("M29.2 26Q32 24.3 34.8 26Q32 30.5 29.2 26Z"),
    head: { face: [41.5, .88], center: [42, 14], side: [53, 13], band: 16, ears: [[32, 14], [52, 14]] },
    back: moving("tail", wash("M23 51C12 53 5 44 6.5 34L3.5 36Q2.5 29 6 22L3.5 24C2 12 10 3 17 5C26 7 23 21 15 19Q11 18 13 13C6 20 14 28 19 31Q25 35 24 39") +
      stroke("M10.5 34Q12 43 18 45", .65)),
    front: (style) => (style.accessory === 3 ? "" : stroke("M31 18Q30 11 34 17M49 17Q54 11 52 18")) +
      stroke("M28 36Q41 40 53 36M33 55C34 47 30 42 25 45M50 55Q48 45 53 45", .75) +
      wash("M36 45Q35 41 41 41Q47 41 46 45Q46 50 41 53Q36 50 36 45Z") +
      stroke("M36 45H46M41 41l1-2") + light(40, 48, 1),
  }),
  elephant: form("elephant", "Elephant", {
    id: "Elephant",
    profile: mirror([[16, 46], [13, 37], [14, 26], [17, 19], [23, 14], [32, 12, 3, 0]]),
    top: 12, cy: 22, width: 19, base: 15, bottom: 49, arm: [14, 42, 17], head: { band: 17 },
    back: both(moving("ear", wash("M17 21C8 13 0 20 1 30C2 44 10 46 14 40") +
      stroke("M6 31Q5 23 11 23", .65))),
    front: wash("M28 36Q28 49 38 47C45 46 44 38 40 39Q35 44 36 36") +
      stroke("M29 39l2 .4M30 43l1 .2M23 18l4-1") + light(41, 40, 1.25),
  }),
  ghost: {
    name: "ghost",
    label: "Ghost",
    id: "studio",
    shape: (body) => body,
    draw: () => null,
  },
};
