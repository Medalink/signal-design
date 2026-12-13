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
    profile: mirror([[17, 46], [12, 41], [12, 34], [16, 28], [15, 18], [17, 11], [23, 14], [26, 17], [32, 16, 2, 0]]),
    top: 16, cy: 25, width: 16, base: 14, bottom: 49, arm: [13, 41, 18], head: { center: [32, 13], side: [45, 14] },
    back: moving("tail", wash("M16 48C-3 49-3 18 8 18C16 18 15 30 9 29Q6 28 8 25C3 33 8 37 12 37") +
      stroke("M5 37Q7 41 10 41", .65)),
    front: (style) => both(stroke((style.accessory === 3 ? "" : "M19 21 18 16 22 20") + "M16.5 36l-5-1M17 39l-4 1")) +
      solid("M29.5 30Q32 28 34.5 30L32 32Z") +
      wash("M28.5 42Q32 40 35.5 42Q35.5 46 32 47Q28.5 46 28.5 42Z") + stroke("M29 43H35") + light(32, 41, 1.25),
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
};
