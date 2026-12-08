/**
 * The mark a talker's row wears, drawn into the row's own canvas under the
 * waveform so an attribute mount and a React mount behave the same and the
 * engine writes no style on the host. `r.talker` picks `fill` (a tint across the
 * whole row), `glow` (a 1px edge in the color and a soft falloff that stays
 * inside the row) or `off`; `r.edge` adds a bar on the row's start edge. All of
 * it is scaled by `held`, the talker's eased strength (see talker.js).
 *
 * The color is `r.highlight`: `match` takes the coloring of the waveform
 * (the person's color, the element's, or the custom color; the palette as a
 * gradient across the row for spectrum, sweep and heat, where the glow and the
 * edge take one color, the person's for spectrum and sweep and warning for
 * heat), `person` is always the person's `--who`, and `custom` is
 * `--sd-decor-highlight`. A fill under `front` text tints the text by at most
 * the fill's own strength.
 */
const FILL = 0.14;
const GLOW_DEPTH = 14;
const GLOW_STOPS = [
  [0, 0.4],
  [0.3, 0.18],
  [0.6, 0.05],
  [1, 0],
];
const EDGE_WIDTH = 3;
const SHOWN = 0.004;

function across(c, w, stops) {
  const gradient = c.createLinearGradient(0, 0, w, 0);
  stops.forEach((stop, i) => gradient.addColorStop(i / (stops.length - 1), stop));
  return gradient;
}

function falloff(c, color, x0, y0, x1, y1) {
  const [, red, green, blue] = /(\d+)\D+(\d+)\D+(\d+)/.exec(color);
  const gradient = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, alpha] of GLOW_STOPS) gradient.addColorStop(at, `rgba(${red},${green},${blue},${alpha})`);
  return gradient;
}

function coloring(r, c) {
  const h = r.hues;
  let fill = h.person;
  let solid = h.person;
  if (r.highlight === "custom") fill = solid = h.highlight;
  else if (r.highlight === "match") {
    if (r.cm === "element") fill = solid = h.element;
    else if (r.cm === "custom" || r.cm === "radiance") fill = solid = h.custom;
    else if (r.cm === "spectrum") fill = across(c, r.w, h.spectrum);
    else if (r.cm === "sweep") fill = across(c, r.w, [...h.spectrum, h.spectrum[0]]);
    else if (r.cm === "heat") {
      fill = across(c, r.w, h.heatStops);
      solid = h.warning;
    }
  }
  const d = GLOW_DEPTH;
  return {
    hues: h,
    cm: r.cm,
    highlight: r.highlight,
    w: r.w,
    h: r.h,
    fill,
    solid,
    top: falloff(c, solid, 0, 0, 0, d),
    bottom: falloff(c, solid, 0, r.h, 0, r.h - d),
    start: falloff(c, solid, 0, 0, d, 0),
    end: falloff(c, solid, r.w, 0, r.w - d, 0),
  };
}

/** Draw the highlight of a row whose talker strength is `held` (0 to 1). */
export function paintHighlight(r, c, held) {
  if (held < SHOWN || (r.talker === "off" && !r.edge)) return;
  let tint = r.s.tint;
  if (!tint || tint.hues !== r.hues || tint.cm !== r.cm || tint.highlight !== r.highlight || tint.w !== r.w || tint.h !== r.h) tint = r.s.tint = coloring(r, c);
  const w = r.w;
  const h = r.h;
  if (r.talker === "fill") {
    c.globalAlpha = held * r.strength * FILL;
    c.fillStyle = tint.fill;
    c.fillRect(0, 0, w, h);
  } else if (r.talker === "glow") {
    const a = held * r.strength;
    const d = GLOW_DEPTH;
    c.globalAlpha = a;
    c.fillStyle = tint.top;
    c.fillRect(0, 0, w, d);
    c.fillStyle = tint.bottom;
    c.fillRect(0, h - d, w, d);
    c.fillStyle = tint.start;
    c.fillRect(0, 0, d, h);
    c.fillStyle = tint.end;
    c.fillRect(w - d, 0, d, h);
    c.fillStyle = tint.solid;
    c.fillRect(0, 0, w, 1);
    c.fillRect(0, h - 1, w, 1);
    c.fillRect(0, 1, 1, h - 2);
    c.fillRect(w - 1, 1, 1, h - 2);
  }
  if (r.edge) {
    c.globalAlpha = held;
    c.fillStyle = tint.solid;
    c.fillRect(r.rtl ? w - EDGE_WIDTH : 0, 0, EDGE_WIDTH, h);
  }
  c.globalAlpha = 1;
}
