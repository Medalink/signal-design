import { XHIP } from "./stars.js";

const rad = Math.PI / 180;
const fixed = (n) => Math.round(n * 10) / 10;
const visible = (x, y, pad = 112) => x > -pad && x < 1920 + pad && y > -pad && y < 1080 + pad;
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

function gradient(id, stops) {
  const parts = stops.map(([offset, opacity]) =>
    `<stop offset="${offset}" stop-color="currentColor" stop-opacity="${opacity}"/>`);
  return `<radialGradient id="${id}">${parts.join("")}</radialGradient>`;
}

export function gradients(id) {
  const soft = gradient(id, [[0, 1], [.28, .67], [.6, .2], [1, 0]]);
  const halo = gradient(id + "-halo", [[0, 1], [.05, .89], [.13, .37], [.25, .11], [.5, .023], [1, 0]]);
  return `<defs>${soft}${halo}</defs>`;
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

function dust(id) {
  let seed = 712107;
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  let out = "";
  const margin = 192;
  for (let i = 0; i < 240; i++) {
    const radius = 1.4 + random() ** 4 * 9;
    const x = random() * (1920 + 2 * margin) - margin;
    const y = random() * (1080 + 2 * margin) - margin;
    out += ellipse(id, x, y, radius, radius, 0, fixed(.08 + random() * .18));
  }
  return out;
}

function dots(groups) {
  return [...groups].map(([size, path]) =>
    `<path fill="none" stroke="currentColor" stroke-width="${size}" stroke-opacity="${Math.min(1, size)}" stroke-linecap="round" d="${path}"/>`
  ).join("");
}

export function sky(options, id) {
  catalog ??= atob(XHIP);
  const word = (i) => (catalog.charCodeAt(i) | catalog.charCodeAt(i + 1) << 8) << 16 >> 16;
  const project = projection(options);
  const bright = new Map();
  const faint = new Map();
  const pulses = ["", "", ""];
  let light = "";
  for (let i = 0; i < catalog.length; i += 5) {
    const p = project(word(i) / 180, word(i + 2) / 360);
    if (!p || !visible(...p)) continue;
    const [x, y] = p;
    const mag = catalog.charCodeAt(i + 4) / 20 - 2;
    const size = fixed(Math.min(6, .52 + 5.9 * .69 ** mag));
    const group = mag < 6 ? bright : faint;
    group.set(size, (group.get(size) ?? "") + `M${x} ${y}h.15`);
    if (mag >= 5.4) continue;
    const r = size * (mag < 2 ? 11 : 6);
    light += ellipse(id + "-halo", x, y, r, r, 0, .86);
    if (mag >= 4.4) continue;
    pulses[i % 3] += ellipse(id, x, y, 4 * size, 4 * size, 0, 1);
    if (mag >= 2.75) continue;
    const length = fixed(size * 5.6);
    light += `<path transform="translate(${x} ${y}) rotate(12)" opacity=".52" d="M-${length} 0L0 -.65 ${length} 0 0 .65Z M0 -${length}L-.65 0 0 ${length} .65 0Z"/>`;
  }
  return {
    galaxies: galaxies(project, options.width, id),
    faint: dots(faint),
    stars: light + dots(bright),
    twinkle: pulses.map((marks) => `<g>${marks}</g>`).join(""),
    dust: dust(id),
  };
}
