import { TECH, NATURE } from "../art-pieces.js";

const OPACITY = { "#": 1, "+": 0.55, ":": 0.28, o: 1 };

const piece = (layers) => {
  const rows = Object.values(layers).flat();
  return { w: Math.max(...rows.map((r) => r.length)), h: Object.values(layers)[0].length, layers };
};

export function gridPiece(rows) {
  return piece(Array.isArray(rows) ? { body: rows } : rows);
}

export const grids = { ...TECH, ...NATURE };

function runs(rows, dx = 0, dy = 0, only = null) {
  const out = [];
  rows.forEach((row, y) => {
    const at = (x) => (only ? (only.includes(row[x]) ? "#" : ".") : row[x]);
    for (let x = 0; x < row.length; ) {
      const ch = at(x);
      if (!Object.hasOwn(OPACITY, ch)) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < row.length && at(x + run) === ch) run++;
      out.push({ x: x + dx, y: y + dy, width: run, signal: ch === "o", opacity: OPACITY[ch] });
      x += run;
    }
  });
  return out;
}

function cells(rows, dx = 0, dy = 0, only = null) {
  return runs(rows, dx, dy, only)
    .map(({ x, y, width, signal, opacity }) => {
      const fill = signal ? ' class="sd-art-signal"' : opacity < 1 ? ` fill-opacity="${opacity}"` : "";
      return `<rect x="${x}" y="${y}" width="${width}" height="1"${fill}/>`;
    })
    .join("");
}

const dots = (list) => list.map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="1"/>`).join("");

const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${body}</svg>`;

export function gridSvg(p) {
  if (!p) return "";
  return svg(p.w, p.h, Object.entries(p.layers).map(([layer, rows]) => `<g class="sd-art-${layer.replace(/[^a-zA-Z0-9_-]/g, "")}">${cells(rows)}</g>`).join(""));
}

export function gridRects(p) {
  return { w: p.w, h: p.h, layers: Object.entries(p.layers).map(([layer, rows]) => ({ layer, rects: runs(rows) })) };
}

const EYES = {
  idle: [[0, 0], [0, 1]],
  calm: [[-1, 0], [1, 0], [0, 1]],
  happy: [[0, 0], [-1, 1], [1, 1]],
  curious: { left: [[0, 0], [0, 1]], right: [[0, -1], [0, 0]] },
  focused: [[-1, 0], [0, 1]],
  sleepy: [[-1, 1], [0, 1], [1, 1]],
  alert: [[0, -1], [0, 0], [0, 1]],
  offline: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
};

const MOUTHS = {
  idle: [[0, 0]],
  calm: [[0, 0]],
  happy: [[-1, 0], [1, 0], [0, 1]],
  curious: [[0, 1]],
  focused: [[-1, 0], [0, 0], [1, 0]],
  sleepy: [[0, 0]],
  alert: [[-1, 0], [0, 0], [1, 0], [-1, 1], [1, 1]],
  offline: [[-1, 0], [0, 0], [1, 0]],
};

const MARKS = {
  happy: ["...............", "..+.........+..", "..............."],
  curious: ["...........+++.", ".............+.", "............+.."],
  sleepy: ["..........+++..", "...........+...", "..........+++.."],
  alert: [".o...........o.", "..o.........o..", "..............."],
};

function animalFace(m, mood) {
  const shape = EYES[mood] ?? EYES.idle;
  const [left, right] = Array.isArray(shape) ? [shape, shape.map(([dx, dy]) => [-dx, dy])] : [shape.left, shape.right];
  const pairs = m.eyes.length === 1 ? [[m.eyes[0], right]] : [[m.eyes[0], left], [m.eyes[1], right]];
  const eyes = pairs.flatMap(([[x, y], shape]) => shape.map(([dx, dy]) => [x + dx, y + dy]));
  const mouth = m.mouth ? (MOUTHS[mood] ?? MOUTHS.idle).map(([dx, dy]) => [m.mouth[0] + dx, m.mouth[1] + dy]) : [];
  return { eyes: dots(eyes), mouth: dots(mouth) };
}

export function gridMascot(m, mood) {
  let face;
  if (m.faces) {
    const grid = m.faces[mood] ?? m.faces.idle;
    face = { eyes: cells(grid, m.face[0], m.face[1], "e"), mouth: cells(grid, m.face[0], m.face[1], "m") };
  } else face = animalFace(m, mood);
  let marks = MARKS[mood];
  if (marks && m.flipMarks) marks = marks.map((r) => [...r].reverse().join(""));
  const body =
    `<g class="sd-mascot-body">` +
    cells(m.body) +
    (m.busy === "scan" ? `<g class="sd-mascot-scan"><rect x="2" y="4" width="11" height="1" fill-opacity="0.28"/></g>` : "") +
    (m.alt ? `<g class="sd-mascot-alt">${cells(m.alt)}</g>` : "") +
    `<g class="sd-mascot-look"><g class="sd-mascot-eyes">${face.eyes}</g></g>` +
    `<g class="sd-mascot-mouth">${face.mouth}</g>` +
    `</g>` +
    (marks ? `<g class="sd-mascot-marks">${cells(marks)}</g>` : "") +
    `<g class="sd-mascot-ground">${cells(m.ground ?? [], 0, 14)}</g>`;
  return svg(15, 15, body);
}
