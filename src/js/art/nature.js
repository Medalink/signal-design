import { both, form, light, mirror, moving, orbit, repeat, solid, stroke, wash } from "./form.js";

const trunk = both(stroke("M29 48Q30 53 26 56L22 57")) + stroke("M32 50v5", .55);
const stem = stroke("M32 40V58") + both(wash("M32 54Q21 56 19 47Q28 46 32 54Z"));
const spark = (x, y) => solid(`M${x} ${y - 4}q.6 3.4 4 4-3.4.6-4 4-.6-3.4-4-4 3.4-.6 4-4Z`);

export const nature = {
  pine: form("pine", "Pine", {
    id: "Spruce",
    profile: mirror([[14, 46], [9, 44], [17, 33, 0, 0], [13, 32], [22, 21, 0, 0], [18, 21], [32, 5, 2, 0]]),
    top: 6, cy: 28, width: 15, base: 16, bottom: 46, arm: [13, 38, 10],
    head: { side: [40, 13], ears: [[24, 15], [40, 15]] },
    back: trunk,
    front: stroke("M27 18 32 13M20 29l2-2M43 39l3 2", .7) + light(35, 20),
  }),
  oak: form("oak", "Oak", {
    id: "Grove",
    profile: mirror([[21, 44], [12, 43], [7, 34], [11, 27], [11, 20], [16, 15], [22, 15], [25, 10], [32, 8, 4, 0]]),
    top: 8, cy: 23, width: 18, base: 12, bottom: 43, arm: [7, 32, 8],
    head: { band: 22, ears: [[20, 15], [44, 15]] },
    back: both(stroke("M29 45Q30 53 26 56L22 57M29 51 21 44")) + stroke("M32 49v6", .55),
    front: stroke("M15 23Q15 19 20 19M27 16Q29 12 34 13M45 36q4-1 4-4", .65) + light(17, 36),
  }),
  sprout: form("sprout", "Sprout", {
    profile: mirror([[17, 47], [16, 33, 0, -2], [13, 31], [14, 26], [32, 25, 6, 0]]),
    top: 25, cy: 33, width: 15, base: 15, bottom: 50, arm: [16, 38],
    head: { center: [32, 9], side: [48, 10] },
    back: (style) => moving("bud", style.accessory === 1 ? stroke("M32 25V9") :
      stroke("M32 25Q32 13 42 11M32 22 21 15") + wash("M33 17Q32 4 50 6Q50 18 33 17ZM32 21Q16 24 14 11Q28 9 32 21Z")),
    front: both(stroke("M16 31H21")) + light(18, 28, 1.2),
  }),
  mountain: form("mountain", "Mountain", {
    profile: [[8, 49], [5, 45], [14, 28], [25, 9], [30, 8], [41, 26, 0, 0], [47, 19], [50, 20], [60, 45], [56, 49]],
    top: 9, cy: 32, width: 17, base: 22, bottom: 49, arm: [9, 37, 6],
    head: { center: [28, 8], side: [47, 20], band: 22, ears: [[23, 16], [49, 22]] },
    front: stroke("M18 21 23 23 28 18 32 22 36 20M40 27l2 3M44 24l5 4 4-2M11 43l4-7") + light(27, 14, 1.25),
  }),
  sun: form("sun", "Sun", {
    profile: mirror([[20, 44], [15, 32, 0, -9], [32, 15, 9, 0]]),
    top: 15, cy: 26, width: 15, base: 12, bottom: 46, arm: [15, 35],
    back: (style) => moving("rays", (style.accessory ? "" : stroke("M32 4v6")) +
      repeat(5, (i) => `<g transform="rotate(${(i + 1) * 60} 32 32)">${stroke("M32 4v6")}</g>`) +
      orbit(6, light(43.5, 12, 1.75))),
    front: stroke("M21 25q2-4 6-5", .6),
  }),
  moon: form("moon", "Moon", {
    id: "Puddle",
    profile: [[20, 48], [12, 40], [10, 29], [16, 16], [26, 10], [37, 9], [39, 11], [38, 16], [40, 25], [46, 31], [55, 33], [55, 37], [46, 48]],
    top: 9, cy: 30, width: 15, base: 13, bottom: 49, arm: [11, 37, 14], head: { side: [36, 10] },
    front: stroke("M17 24Q20 17 28 15", .6) + moving("glint", spark(51, 14) + spark(57, 24) + light(46, 21, 1.3)),
  }),
  cloud: form("cloud", "Cloud", {
    id: "sora",
    profile: [[16, 48], [6, 43], [5, 34], [14, 27, 0, 0], [17, 18], [26, 17], [30, 12], [41, 11], [50, 18], [51, 26, 0, 0], [59, 33], [58, 42], [49, 48]],
    top: 12, cy: 28, width: 17, base: 16, bottom: 48, arm: [5, 38, 7], head: { side: [47, 15], band: 22 },
    back: moving("rain", stroke("M17 55l-2 4M30 57l-2 4M46 55l-2 4")),
    front: stroke("M19 25Q19 21 24 21M34 18Q43 12 46 21", .7),
  }),
  birds: form("birds", "Birds", {
    profile: mirror([[19, 45], [16, 37], [17, 26], [23, 19], [32, 17, 4, 0]]),
    top: 17, cy: 27, width: 15, base: 13, bottom: 47, arm: [17, 40, 19], head: { side: [44, 18] },
    back: (style) => both(moving("wing", wash("M17 33Q10 32 4 25Q2 38 17 40") + stroke("M9 34l5 3", .6))) +
      stroke(style.accessory ? "M4 11q4-1 7 4 1-6 7-7M46 5q5-1 7 4 3-4 7-3" : "M9 13q4-1 7 4 1-6 7-7M39 9q6-1 8 4 3-4 8-3"),
    front: solid("M29 32 32 30 35 32 32 34Z") + both(stroke("M26 51l-2 4m0 0h3")),
  }),
  rock: form("rock", "Rock", {
    profile: [[12, 47], [7, 40], [12, 26], [22, 14], [37, 13], [49, 20], [57, 39], [53, 47]],
    top: 14, cy: 29, width: 16, base: 19, bottom: 48, arm: [7, 38, 9], head: { band: 22, side: [46, 17] },
    front: stroke("M13 25 25 22 33 14M25 22 41 23 49 20 46 32M9 42 16 41 19 36", .65) + moving("glint", spark(40, 19)),
  }),
  grass: form("grass", "Grass", {
    id: "Wave",
    profile: mirror([[16, 49], [11, 41], [5, 25], [17, 33, 0, 0], [14, 14], [25, 24, 0, 0], [32, 8, 1, 0]]),
    top: 9, cy: 32, width: 16, base: 15, bottom: 49, arm: [12, 40],
    front: both(stroke("M15 43l-2-6M22 27l-2-4", .65)) + stroke("M32 17v6"),
  }),
  flower: form("flower", "Flower", {
    profile: mirror([[22, 39], [18, 29, 0, -8], [32, 15, 8, 0]]),
    top: 15, cy: 23, width: 14, base: 10, bottom: 41, arm: [18, 33, 21], head: { center: [32, 6], side: [49, 13] },
    back: stem + moving("petals", `<g transform="translate(0 -3)">${orbit(6, wash("M24 18C17 3 47 3 40 18"))}</g>`),
    front: light(32, 19, 1.4),
  }),
  mushroom: form("mushroom", "Mushroom", {
    profile: mirror([[18, 48], [18, 33, 1, -3], [9, 32], [7, 26], [12, 17], [20, 11], [32, 8, 5, 0]]),
    top: 8, cy: 33, width: 15, base: 14, bottom: 51, arm: [17, 39, 17], head: { side: [49, 14], band: 18 },
    front: stroke("M11 32Q32 24 53 32") +
      both(wash("M16 21q3-5 7-3t-2 6q-7 3-5-3Z")) + light(32, 16, 3.5),
  }),
  acorn: form("acorn", "Acorn", {
    id: "Twig",
    profile: mirror([[23, 50], [15, 42], [14, 25, 0, -3], [11, 23], [14, 16], [21, 13], [32, 12, 5, 0]]),
    top: 12, cy: 30, width: 16, base: 9, bottom: 51, arm: [14, 35],
    back: (style) => style.accessory ? "" : stroke("M32 12Q32 7 37 5"),
    front: stroke("M13 24Q32 20 51 24") + both(stroke("M18 19l3-2M24 19l3-2", .7)) + light(32, 18, 1.5),
  }),
  leaf: form("leaf", "Leaf", {
    profile: [[18, 49], [13, 39], [14, 26], [24, 17], [40, 14], [53, 7], [54, 28], [50, 42], [42, 48]],
    top: 14, cy: 28, width: 17, base: 12, bottom: 48, arm: [13, 35], head: { center: [32, 15], side: [52, 12], band: 20 },
    front: stroke("M38 24 47 16M43 19V14M43 20H50M24 43 9 57M21 46H15") + stroke("M20 26l4-4", .65),
  }),
  waves: form("waves", "Waves", {
    id: "Rain",
    profile: [[13, 49], [6, 45], [7, 41], [15, 35], [20, 21], [31, 12], [44, 12], [55, 22], [48, 20], [44, 25], [48, 33], [59, 39], [55, 47], [50, 49]],
    top: 11, cy: 29, width: 15, base: 18, bottom: 49, arm: [14, 38],
    front: stroke("M22 25Q26 17 35 17M48 40q5 1 9-1", .75) + moving("rain", light(52, 28, 2) + light(58, 32, 1.25)),
  }),
  signpost: form("signpost", "Signpost", {
    profile: [[12, 40], [10, 17, 0, -2], [13, 14], [44, 14, 4, 0], [58, 27, 0, 2], [46, 41]],
    top: 14, cy: 22, width: 15, base: 13, bottom: 41, arm: [10, 28], head: { side: [45, 14], band: 21 },
    back: (style) => wash((style.accessory ? "" : "M29 14V8H35V14") + "M29 43V57H35V43") + stroke("M24 57h16"),
    front: stroke("M46 23l4 4-4 4M14 20h5M14 35h3", .75) + light(15, 27, 1.5),
  }),
};
