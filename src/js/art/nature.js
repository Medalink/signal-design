import { both, form, light, mirror, moving, orbit, repeat, solid, stroke, wash } from "./form.js";

const trunk = both(stroke("M29 48Q30 53 26 56L22 57")) + stroke("M32 50v5", .55);
const spark = (x, y) => solid(`M${x} ${y - 4}q.6 3.4 4 4-3.4.6-4 4-.6-3.4-4-4 3.4-.6 4-4Z`);

function disk(y, radius) {
  const step = Math.PI / 8;
  const handle = 4 / 3 * Math.tan(step / 4);
  const profile = Array.from({ length: 13 }, (_, i) => {
    const angle = (i - 6) * step;
    const x = radius * Math.sin(angle);
    const dy = radius * Math.cos(angle);
    return [32 + x, y - dy, dy * handle, x * handle];
  });
  return { profile, top: y - radius, bottom: y + radius, base: radius * Math.SQRT1_2, radius };
}

const ray = solid("M29.6 10Q31 6 31.6 2.8Q32 1.6 32.4 2.8Q33 6 34.4 10Q32 11 29.6 10Z");

function sunRays({ accessory }, body) {
  return moving("rays", repeat(12, (i) => {
    if (i === 0 && [1, 2, 5].includes(accessory)) return "";
    if (body.arm && (i === 4 || i === 8)) return "";
    return `<g transform="rotate(${i * 30} 32 32)">${ray}</g>`;
  }));
}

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
    ...disk(32, 17.5), cy: 27, width: 16, arm: [15, 35, 17],
    head: { band: 17, side: [44.5, 19] },
    back: sunRays,
    front: stroke("M20 25Q23 20 29 19", .65) + light(18.5, 29, 1.2),
  }),
  moon: form("moon", "Moon", {
    id: "Puddle",
    profile: [
      [14.32, 49.68, -2.32, -2.32], [8.9, 41.57, -1.26, -3.03], [7, 32, 0, -3.28],
      [8.9, 22.43, 1.26, -3.03], [14.32, 14.32, 2.32, -2.32],
      [25, 8, 3.7, -1.08], [34.5, 7.1, 0, 0], [30.4, 13, -1.1, 2.4], [29, 20, 0, 4.77],
      [34.27, 32.73, 3.38, 3.38], [47, 38, 3, 0], [52, 37.3, 1.7, -.5], [56.8, 35.1, 0, 0],
      [54, 44, -1.4, 2.5], [49.68, 49.68, -2, 2],
    ],
    top: 8, cy: 30, width: 14.5, base: 17.68, bottom: 57, radius: 25,
    arm: wash("M7 35C1 31 0 43 9 41M56 38C63 34 63 43 54 44"),
    head: { face: [21.5, .81], center: [24, 8], side: [32, 8], band: 13, ears: [[16, 13], [30, 8]] },
    front: stroke("M13 24Q15 18 21 15M35 51q5 0 8-3", .6) + light(16, 43, 1.6) +
      moving("glint", spark(47, 15) + spark(40, 25) + light(55, 24, 1.5)),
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
    profile: [
      [14, 54], [9, 43], [2, 36, 0, 0], [17, 43, 0, 0], [14, 29, -1.8, -5], [5, 16, 0, 0],
      [17, 22], [24, 34, 0, 0], [24, 18], [20, 7, 0, 0], [29, 18], [31, 29, 0, 0],
      [37, 13], [49, 5, 0, 0], [40, 20], [38, 32, 0, 0], [48, 21], [61, 18, 0, 0],
      [52, 25], [46, 40, 0, 0], [54, 34], [62, 33, 0, 0], [53, 43], [50, 54],
    ],
    top: 9, cy: 39, width: 15, base: 18, bottom: 57, radius: 55, arm: [11, 45, 13],
    head: { face: [32, .89], center: [34, 15], side: [49, 21], ears: [[23, 17], [44, 18]], band: 17 },
    front: stroke("M19 55Q18 49 14 46M26 54Q24 51 23 46M43 55Q43 49 49 43M35 30Q35 23 38 17", .65),
  }),
  flower: form("flower", "Flower", {
    ...disk(26, 11.7), cy: 22, width: 14, arm: [20.5, 28, 23],
    head: { face: [32, .78], center: [32, 4], side: [48, 11], band: 12 },
    back: stroke("M32 50Q33 55 31 62") +
      wash("M32 59Q20 61 15 51Q27 50 32 59ZM32 56Q37 48 50 49Q43 58 32 56Z") +
      moving("petals", `<g transform="translate(0 -6)">${orbit(8, wash("M27.6 21C23 12 27 7 32 7S41 12 36.4 21") + stroke("M32 20v-4", .48))}</g>`),
    front: light(32, 18, 1.05),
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
    profile: [
      [9, 49], [2, 45, 0, 0], [14, 35, 3.4, -5.2], [23, 20], [31, 13], [37, 12],
      [44, 9.5], [49, 11], [55, 13], [57, 17], [61, 22], [59, 29, -.5, 0],
      [55, 25], [48, 23], [41, 31, 0, 4.5], [49, 39], [62, 36, 0, 0], [57, 46], [55, 49],
    ],
    top: 10, cy: 32.5, width: 14.5, base: 23, bottom: 49,
    arm: wash("M11 38.5C6 34 -1 41 4.5 44M60 40C67 38 66 48 57 46"),
    head: { face: [28.5, .87], center: [40, 11], side: [53, 13], band: 15, ears: [[29, 15], [51, 14]] },
    front: stroke("M16 32Q21 28 23 24Q25 21 30 21Q33 17 38 19Q43 14 49 18Q55 17 59 25") +
      stroke("M7 45Q13 45 17 41M40 45Q45 42 50 43Q54 44 58 42", .7) +
      moving("rain", light(51, 31, 1.8) + light(56, 34, 1.1) + light(15, 21, 1.6) + light(21, 13, 1.2)),
  }),
  signpost: form("signpost", "Signpost", {
    profile: [[12, 40], [10, 17, 0, -2], [13, 14], [44, 14, 4, 0], [58, 27, 0, 2], [46, 41]],
    top: 14, cy: 22, width: 15, base: 13, bottom: 41, arm: [10, 28], head: { side: [45, 14], band: 21 },
    back: (style) => wash((style.accessory ? "" : "M29 14V8H35V14") + "M29 43V57H35V43") + stroke("M24 57h16"),
    front: stroke("M46 23l4 4-4 4M14 20h5M14 35h3", .75) + light(15, 27, 1.5),
  }),
};
