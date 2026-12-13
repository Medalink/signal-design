import { both, form, light, mirror, moving, orbit, repeat, stroke, wash } from "./form.js";

function panel(left, top, bottom, radius = 5) {
  return mirror([
    [left, bottom - radius, 0, -2],
    [left, top + radius, 0, -radius * .55],
    [left + radius, top, radius * .55, 0],
    [32, top, 5, 0],
  ]);
}

const ports = (x, y, n, gap) => repeat(n, (i) => light(x + i * gap, y, 1.3));

export const tech = {
  router: form("router", "Router", {
    id: "orchid",
    profile: panel(8, 24, 49), cy: 32, top: 24, width: 18, base: 22,
    arm: [8, 36], head: { band: 24, side: [44, 24] },
    back: both(stroke("M12 24V10")),
    front: (style) => (style.accessory ? "" : moving("radio", stroke("M23 15Q32 7 41 15M27 19Q32 15 37 19") + light(32, 21, 1.25))) +
      ports(13, 44, 2, 4) + stroke("M46 44h5"),
  }),
  switch: form("switch", "Switch", {
    profile: panel(7, 17, 46, 4), cy: 30, top: 17, width: 18, base: 23, bottom: 46, arm: [7, 31],
    head: { band: 24, side: [47, 16] },
    front: repeat(6, (i) => wash(`M${11 + 7.4 * i} 21h5v4h-5Z`)) +
      both(ports(12, 39, 2, 4)) + stroke("M12 31h3M49 31h3"),
  }),
  server: form("server", "Server", {
    profile: panel(14, 8, 53, 4), cy: 28, top: 8, width: 16, base: 17, bottom: 53, arm: [14, 33],
    head: { band: 18, side: [48, 10] },
    front: repeat(2, (i) => `<g transform="translate(0 ${i * 33})">${light(19, 14)}${stroke("M34 14h10M26 14h2")}</g>`) +
      stroke("M14 20h36M14 42h36"),
  }),
  database: form("database", "Database", {
    profile: mirror([[13, 47, 0, -2], [13, 16, 0, -4], [32, 9, 10, 0]]),
    cy: 28, top: 9, width: 17, base: 18, bottom: 50, arm: [13, 35],
    front: stroke("M13 16C13 24 51 24 51 16M13 40Q14 45 32 45T51 40") +
      stroke("M20 15Q24 12 34 13", .55) + light(44, 47, 1.3),
  }),
  chip: form("chip", "Chip", {
    id: "Logic",
    profile: panel(13, 13, 49, 4), cy: 26, top: 13, width: 16, base: 18, arm: [13, 35],
    head: { side: [49, 12], band: 19 },
    back: (style, body) => {
      const pins = stroke("M20 8v5M26 8v5M32 8v5M38 8v5M44 8v5");
      const sides = body.arm || style.accessory === 7 ? stroke("M20 8v5M26 8v5M44 8v5") : pins;
      return (style.accessory ? "" : pins) + both(`<g transform="rotate(90 32 32)">${sides}</g>`);
    },
    front: stroke("M20 18h24q2 0 2 2v21q0 2-2 2H20q-2 0-2-2V20q0-2 2-2Z", .7) + light(21, 21, 1.25),
  }),
  signal: form("signal", "Signal", {
    profile: [[10, 46], [10, 35, 0, -2], [13, 32], [20, 32, 0, 0], [20, 24, 0, -2], [23, 21],
      [31, 21, 0, 0], [31, 16], [34, 13], [42, 13, 0, 0], [42, 9], [45, 6], [51, 6], [54, 9, 0, 2], [54, 45, 0, 3]],
    cy: 31, top: 16, width: 16, base: 21, bottom: 50, arm: [10, 39],
    head: { center: [47, 6], side: [49, 7], band: 22, ears: [[25, 22], [48, 8]] },
    front: moving("radio", stroke("M20 32v13M31 21v3M42 13v11M43 43v3", .7) + ports(48, 11, 1, 0)),
  }),
  wifi: form("wifi", "Wi-Fi", {
    profile: mirror([[23, 50], [17, 39], [15, 33], [19, 28], [32, 24, 5, 0]]),
    cy: 33, top: 24, width: 14, base: 10, bottom: 52, arm: [17, 40, 20], head: { side: [46, 26] },
    back: (style) => moving("radio", stroke([1, 2, 3, 5].includes(style.accessory)
      ? "M5 15Q32 -8 59 15M11 19Q32 1 53 19"
      : "M5 19Q32 -5 59 19M11 24Q32 5 53 24")),
    front: light(32, 48),
  }),
  mast: form("mast", "Mast", {
    id: "Pulse",
    profile: mirror([[21, 36], [18, 23], [21, 15], [32, 11, 5, 0]]),
    cy: 20, top: 11, width: 14, base: 10, bottom: 38, arm: [18, 26],
    back: (style) => moving("radio", both(stroke("M14 12Q5 23 14 34M9 6Q-5 23 9 40"))) +
      both(stroke("M29 43 22 58H18M28 45 38 50 24 55")) + (style.accessory ? "" : stroke("M32 11V7") + light(32, 5, 2.4)),
  }),
  battery: form("battery", "Battery", {
    profile: panel(7, 17, 46, 5), cy: 27, top: 17, width: 17, base: 23, bottom: 46, arm: [7, 36],
    head: { band: 23, side: [46, 17] },
    back: wash("M57 25h2q3 0 3 3v7q0 3-3 3h-2"),
    front: moving("charge", repeat(2, (i) => wash(`M${11 + i * 4} 22h2v18h-2Z`))) +
      light(50, 23, 1.25) + stroke("M48 34h5M50.5 31.5v5"),
  }),
  globe: form("globe", "Globe", {
    id: "Air",
    profile: mirror([[17, 48], [10, 32, 0, -11], [32, 10, 11, 0]]),
    top: 10, cy: 26, width: 17, base: 14, bottom: 50, arm: [10, 31],
    head: { band: 21 },
    front: both(stroke("M18 45Q12 22 30 10M21 43Q24 47 27 48", .8)) +
      stroke("M14 20Q32 22 50 20M14 44Q32 39 50 44", .75) + light(46, 42),
  }),
  packet: form("packet", "Packet", {
    profile: panel(9, 15, 48, 4), cy: 31, top: 15, width: 16, base: 22, bottom: 48, arm: [9, 34],
    head: { band: 23, side: [50, 15] },
    front: stroke("M11 17 28 26Q32 28 36 26L53 17") + both(stroke("M11 46l8-9", .7)) + light(32, 24),
  }),
  terminal: form("terminal", "Terminal", {
    profile: panel(9, 12, 50, 5), cy: 30, top: 12, width: 16, base: 22, bottom: 50, arm: [9, 33],
    head: { band: 23 },
    front: ports(14, 17, 3, 4) + stroke("M9 22H55M14 37l4 3-4 3") + moving("cursor", stroke("M20 43H24")),
  }),
  laptop: form("laptop", "Laptop", {
    profile: mirror([[14, 49], [6, 46], [6, 44], [12, 43, 0, 0], [12, 18, 0, -4], [17, 13, 3, 0], [32, 13, 5, 0]]),
    cy: 25, top: 13, width: 17, base: 18, bottom: 49, arm: [12, 32],
    front: stroke("M12 43H52M28 46H36M17 23v-5h6") + light(32, 17, 1.25),
  }),
  shield: form("shield", "Shield", {
    id: "Nova",
    profile: mirror([[25, 51], [14, 38], [11, 19], [13, 15], [23, 13], [32, 8]]),
    cy: 25, top: 8, width: 17, base: 7, bottom: 53, arm: [13, 32],
    front: both(stroke("M17 25l-.5-5Q26 18 32 14M19 39Q21 43 25 46", .7)) + light(32, 46, 2),
  }),
  gear: form("gear", "Gear", {
    profile: mirror([[20, 44], [16, 39], [16, 26], [25, 17], [32, 16, 3, 0]]),
    cy: 26, top: 16, width: 15, base: 12, bottom: 46, arm: [15, 34],
    head: { center: [32, 6], side: [48, 13] },
    back: moving("cog", orbit(8, wash("M23.5 11.5 27 11 28 6H36L37 11 40.5 11.5"))),
    front: light(32, 20, 1.2),
  }),
};
