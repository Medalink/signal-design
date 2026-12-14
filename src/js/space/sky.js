import { XHIP } from "./stars.js";

const rad = Math.PI / 180;
const fixed = (n) => Math.round(n * 10) / 10;
const visible = (x, y, pad = 160) => x > -pad && x < 1920 + pad && y > -pad && y < 1080 + pad;
let catalog;

function projection({ ra, dec, width }) {
  const scale = 960 / Math.tan(width * rad / 2);
  const sin = Math.sin(dec * rad);
  const cos = Math.cos(dec * rad);
  return (longitude, latitude) => {
    const h = (longitude - ra) * rad;
    const z = Math.sin(latitude * rad);
    const r = Math.cos(latitude * rad);
    const forward = sin * z + cos * r * Math.cos(h);
    if (forward <= 0) return null;
    return [
      fixed(960 - scale * r * Math.sin(h) / forward),
      fixed(540 - scale * (cos * z - sin * r * Math.cos(h)) / forward),
    ];
  };
}

function gradient(id, stops, control, start = 0) {
  const parts = stops.map(([offset, alpha]) => {
    const opacity = control && offset >= start ? `calc(${alpha} * var(--sd-space-${control}))` : alpha;
    return `<stop offset="${offset}" stop-color="currentColor" stop-opacity="${opacity}"/>`;
  });
  return `<radialGradient id="${id}">${parts.join("")}</radialGradient>`;
}

function gradients(id) {
  const soft = gradient(id, [[0, 1], [.28, .67], [.6, .2], [1, 0]]);
  const halo = gradient(id + "-halo", [
    [0, 1], [.035, 1], [.057, .91], [.081, .74], [.14, .46],
    [.24, .23], [.38, .105], [.55, .046], [.78, .015], [1, 0],
  ], "glow", .081);
  const ray = gradient(id + "-ray", [[0, 1], [.15, .91], [.3, .51], [.5, .16], [.75, .035], [1, 0]], "rays");
  return `<defs>${soft}${halo}${ray}</defs>`;
}

function ellipse(id, x, y, w, h, angle, opacity) {
  return `<ellipse transform="translate(${fixed(x)} ${fixed(y)}) rotate(${angle})" rx="${fixed(w)}" ry="${fixed(h)}" fill="url(#${id})" opacity="${opacity}"/>`;
}

function galaxies(project, width, id) {
  const objects = [
    [10.685, 41.269, 3.17, .31, 52],
    [10.675, 40.865, .14, .79, 74],
    [10.092, 41.685, .36, .51, -55],
    [23.462, 30.661, 1.18, .64, 67],
  ];
  let out = "";
  for (const [ra, dec, diameter, ratio, angle] of objects) {
    const p = project(ra, dec);
    if (!p || !visible(...p)) continue;
    const r = Math.min(42, 960 * Math.tan(diameter * rad / 2) / Math.tan(width * rad / 2));
    out += ellipse(id, ...p, r, r * ratio, angle, .3);
    out += ellipse(id, ...p, r * .42, r * ratio * .53, angle, .53);
    out += ellipse(id, ...p, r * .13, r * .09, angle, .91);
  }
  return out;
}

function randomSequence(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

function at(x, y, marks) {
  return `<g transform="translate(${fixed(x)} ${fixed(y)})">${marks}</g>`;
}

function light(id, radius, opacity) {
  return `<circle r="${fixed(radius)}" fill="url(#${id})" opacity="${opacity}"/>`;
}

function rays(id, span, angle, burst) {
  const beam = (length, width, turn, opacity) => ellipse(id + "-ray", 0, 0, span * length, width, angle + turn, opacity);
  const strength = burst ? 1 : .34;
  const cross = beam(1, 1.2, 0, strength) + beam(.89, 1.1, 90, strength);
  if (!burst) return cross;
  return cross + beam(.46, .8, 45, .35) + beam(.46, .8, -45, .35);
}

function star(id, m, random, moving) {
  const power = Math.min(1, (5.25 - m) / 4) ** 1.4;
  const size = 8 + power * (10 + 5 * random());
  const halo = id + "-halo";
  const peak = m < 2.7;
  const angle = 9 + fixed(2 * random());
  let marks = light(halo, size, 1);
  if (peak) marks += rays(id, size * 1.25, angle, false);
  if (moving) {
    const duration = (peak ? 5 : 2.5) + random() * (peak ? 5 : 4);
    const timing = phase(duration, random());
    const flash = peak ? rays(id, size * 2.2, angle, true) : "";
    marks += `<g data-pulse="${peak ? "flare" : "spark"}" style="${timing}">${light(halo, size * 1.4, 1)}${flash}</g>`;
  }
  return `<g class="sd-space-star">${marks}</g>`;
}

function phase(duration, offset) {
  return `animation-duration:${fixed(duration)}s;animation-delay:-${fixed(duration * offset)}s`;
}

function drift(dx, dy, duration, offset) {
  return `--dx:${fixed(dx)};--dy:${fixed(dy)};${phase(duration, offset)}`;
}

function quadrant(x, y) {
  return (x < 960 ? 0 : 1) + (y < 540 ? 0 : 2);
}

function tile(index, layer, kind, style, marks) {
  const column = index % 2;
  const row = Math.floor(index / 2);
  return `<svg viewBox="${column * 960} ${row * 540} 960 540" data-layer="${layer}" class="sd-space-${kind}"
    style="left:${column * 50}%;top:${row * 50}%;${style}">${marks}</svg>`;
}

function point(x, y, style, mark) {
  return at(x, y, `<g class="sd-space-track" style="${style}">${mark}</g>`);
}

function foreground(stars) {
  return stars.map((group, i) => {
    const depth = [.93, 1.12, 1.03, .85][i];
    group.sort((a, b) => b.m - a.m);
    return tile(i, "stars", "glide", drift(-360 * depth, 168 * depth, 24 / depth, .42 + i * .025),
      group.map(({ mark }) => mark).join(""));
  }).join("");
}

function dot(groups, size, x, y) {
  const weight = fixed(size);
  groups.set(weight, (groups.get(weight) ?? "") + `M${fixed(x)} ${fixed(y)}h.05`);
}

function dots(groups, id, layer) {
  const point = `${id}-${layer}-point`;
  const halo = `<defs><marker id="${point}" markerWidth="4" markerHeight="4" refX="2" refY="2">
    <circle cx="2" cy="2" r="1.85" fill="url(#${id})"/>
  </marker></defs>`;
  return halo + [...groups].map(([size, path]) =>
    `<path fill="none" stroke="currentColor" stroke-linecap="round" style="--point:url(#${point});--size:${size}px;--alpha:${Math.min(1, fixed(size * .43))}" d="${path}"/>`
  ).join("");
}

function dust(id) {
  const random = randomSequence(712107);
  const specks = new Map();
  let clouds = "";
  for (let i = 0; i < 14; i++) {
    const x = random() * 2200 - 130;
    const y = 120 + .42 * x + (random() - .5) * 420;
    const size = 50 + 160 * random();
    clouds += ellipse(id, x, y, size * 2.2, size * .84, 26, .035 + fixed(.07 * random()));
    for (let j = 0; j < 56; j++) {
      const d = (random() + random() + random() - 1.5) * size * 1.6;
      dot(specks, .5 + random() * 1.06, x + d, y + d * .47 + (random() + random() - 1) * size * .75);
    }
  }
  return clouds + dots(specks, id, "dust");
}

function particles(id) {
  const random = randomSequence(517033);
  const motes = ["", "", "", ""];
  for (let i = 0; i < 80; i++) {
    const x = random() * 2220 - 150;
    const y = random() * 1250 - 85;
    const depth = random();
    const radius = 1.5 + depth ** 4 * 5.3;
    const duration = 18 - depth * 10 + random() * 5;
    const style = drift(-(245 + 110 * random()) * (1 + depth), 120 + 145 * random(), duration, random());
    const mark = light(id, radius * 1.9, depth > .85 ? .27 : 1);
    motes[quadrant(x, y)] += point(x, y, style, mark);
  }
  return motes.map((marks, i) => tile(i, "dust", "mote",
    drift(-410 - i * 63, 184 + i * 27, 16 - i * 1.8, .11 + i * .24), marks)).join("");
}

export function sky(options, id) {
  catalog ??= atob(XHIP);
  const word = (i) => (catalog.charCodeAt(i) | catalog.charCodeAt(i + 1) << 8) << 16 >> 16;
  const project = projection(options);
  const bright = new Map();
  const faint = new Map();
  let lights = "";
  const near = [[], [], [], []];
  for (let i = 0; i < catalog.length; i += 5) {
    const m = catalog.charCodeAt(i + 4) / 20 - 2;
    const p = project(word(i) / 180, word(i + 2) / 360);
    if (!p || !visible(...p)) continue;
    const [x, y] = p;
    const random = randomSequence((i + 1) * 2654435761);
    if (m >= 5.25) {
      dot(m < 6 ? bright : faint, .58 + (8.2 - m) * .38 + .78 * random(), x, y);
      continue;
    }
    const moving = m < 4.35;
    const mark = star(id, m, random, moving);
    if (moving) {
      const depth = .76 + .48 * random();
      const style = drift(-290 * depth, 135 * depth, 36 + 7 * random(), .44 + .07 * random());
      near[quadrant(x, y)].push({ m, mark: point(x, y, style, mark) });
    } else lights += at(x, y, mark);
  }
  const background = `<svg viewBox="0 0 1920 1080">${gradients(id)}
    <g data-layer="dust">${dust(id)}</g>
    <g data-layer="galaxies">${galaxies(project, options.width, id)}</g>
    <g data-layer="faint">${dots(faint, id, "faint")}</g>
    <g data-layer="stars">${dots(bright, id, "stars")}${lights}</g>
  </svg>`;
  return `<div class="sd-space-field">${background}${foreground(near)}${particles(id)}</div>`;
}
