/**
 * Pie: a part-to-whole pie with rounded slices and even gaps, shaded by
 * share, with a linked legend that lifts each slice. The mount draws the SVG
 * and the legend; the CSS owns the colors (series slots 1-6, so a pie follows
 * data-chart-theme like every other chart) and the lift.
 *
 *   import { mountPie } from "signal-design/js";
 *   mountPie(el, [{ label: "Direct", value: 56 }, …]);
 *
 * Slices take the slot of their place in the list, so put the largest first
 * for the darkest-to-lightest shading. A slice too thin to fillet is drawn as
 * a plain wedge. The legend carries the numbers; the slices carry the shape.
 */

const SVG = "http://www.w3.org/2000/svg";
const TAU = Math.PI * 2;
const VIEW = 200;
const CENTER = VIEW / 2;
const RADIUS = 92;
const ROUND = 6;
const GAP = 0.05;

const n = (v) => +v.toFixed(2);
const polar = (angle, radius) => [CENTER + Math.cos(angle) * radius, CENTER + Math.sin(angle) * radius];

/** One rounded wedge: filleted tip, filleted outer corners, an outer arc. */
function wedgePath(a0, a1) {
  const span = a1 - a0;
  if (span < 0.2) {
    const [x0, y0] = polar(a0, RADIUS);
    const [x1, y1] = polar(a1, RADIUS);
    return `M${CENTER} ${CENTER}L${n(x0)} ${n(y0)}A${RADIUS} ${RADIUS} 0 ${span > Math.PI ? 1 : 0} 1 ${n(x1)} ${n(y1)}Z`;
  }
  const offset = Math.min(ROUND / RADIUS, span / 4);
  const tip = ROUND * 1.4;
  const [ax, ay] = polar(a0, tip);
  const [bx, by] = polar(a0, RADIUS - ROUND);
  const [c0x, c0y] = polar(a0, RADIUS);
  const [c1x, c1y] = polar(a0 + offset, RADIUS);
  const [c2x, c2y] = polar(a1 - offset, RADIUS);
  const [c3x, c3y] = polar(a1, RADIUS);
  const [ex, ey] = polar(a1, RADIUS - ROUND);
  const [fx, fy] = polar(a1, tip);
  return [
    `M${n(ax)} ${n(ay)}`,
    `L${n(bx)} ${n(by)}`,
    `Q${n(c0x)} ${n(c0y)} ${n(c1x)} ${n(c1y)}`,
    `A${RADIUS} ${RADIUS} 0 ${span - 2 * offset > Math.PI ? 1 : 0} 1 ${n(c2x)} ${n(c2y)}`,
    `Q${n(c3x)} ${n(c3y)} ${n(ex)} ${n(ey)}`,
    `L${n(fx)} ${n(fy)}`,
    `Q${CENTER} ${CENTER} ${n(ax)} ${n(ay)}`,
    "Z",
  ].join("");
}

export function mountPie(root, slices) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0) || 1;
  const percent = (slice) => Math.round((slice.value / total) * 100);
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "sd-pie-svg");
  svg.setAttribute("viewBox", `0 0 ${VIEW} ${VIEW}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `Pie: ${slices.map((s) => `${s.label} ${percent(s)}%`).join(", ")}`);

  const key = document.createElement("ul");
  key.className = "sd-key sd-pie-key";

  let angle = -Math.PI / 2;
  slices.forEach((slice, i) => {
    const span = (slice.value / total) * TAU;
    const a0 = angle + GAP / 2;
    const a1 = angle + span - GAP / 2;
    angle += span;
    const slot = (i % 6) + 1;

    const group = document.createElementNS(SVG, "g");
    group.setAttribute("class", "sd-pie-slice");
    group.setAttribute("data-k", String(i));
    group.setAttribute("data-s", String(slot));
    const mid = (a0 + a1) / 2;
    group.style.setProperty("--lx", n(Math.cos(mid) * 6));
    group.style.setProperty("--ly", n(Math.sin(mid) * 6));
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", wedgePath(a0, a1));
    group.append(path);
    svg.append(group);

    const row = document.createElement("li");
    row.setAttribute("data-k", String(i));
    const swatch = document.createElement("i");
    swatch.setAttribute("data-s", String(slot));
    const value = document.createElement("b");
    value.textContent = `${percent(slice)}%`;
    row.append(swatch, document.createTextNode(slice.label), value);
    key.append(row);

    const lift = (on) => {
      group.toggleAttribute("data-lift", on);
      row.toggleAttribute("data-lift", on);
    };
    for (const el of [group, row]) {
      el.addEventListener("pointerenter", () => lift(true));
      el.addEventListener("pointerleave", () => lift(false));
    }
  });

  root.replaceChildren(svg, key);

  return { destroy: () => root.replaceChildren() };
}