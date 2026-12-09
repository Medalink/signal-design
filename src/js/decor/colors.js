/**
 * The colors a decor mount paints with, read from the canvas's computed style so
 * both adapters get the same answer: the host's `color` ("element"), the custom
 * color `--sd-decor-color` (default `--sd-warning`), a person's `--who`
 * ("person"; the host's `color` without one), Signal's six palette roles
 * in the order cyan, green, amber, orange, pink, violet ("spectrum", "sweep"),
 * and `--sd-fg` as the white-hot end of "radiance" and "heat". Every color is
 * resolved to `rgb()` once per change, and each ramp is a lookup table, so no
 * frame parses a color.
 */

const SPECTRUM = ["--sd-accent", "--sd-success", "--sd-pending", "--sd-warning", "--sd-danger", "--sd-extra"];
const HEAT = ["--sd-fg", "--sd-pending", "--sd-warning", "--sd-danger", "--sd-extra"];
const SWEEP_STEPS = 60;
const HEAT_STEPS = 40;
const RADIANCE_STEPS = 32;
const CACHE_LIMIT = 64;
const LIGHT_GAIN = 2;

const resolved = new Map();
let probe = null;

function probePixel(css) {
  if (!probe) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    probe = canvas.getContext("2d", { willReadFrequently: true });
  }
  probe.fillStyle = "#000000";
  probe.fillStyle = css;
  const overBlack = probe.fillStyle;
  probe.fillStyle = "#ffffff";
  probe.fillStyle = css;
  if (probe.fillStyle !== overBlack) return null;
  probe.clearRect(0, 0, 1, 1);
  probe.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = probe.getImageData(0, 0, 1, 1).data;
  return alpha ? [red, green, blue] : null;
}

function parse(css) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(css);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  const fn = /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/i.exec(css);
  if (fn) return [fn[1], fn[2], fn[3]].map((v) => Math.round(Number(v)));
  return probePixel(css);
}

/** A CSS color as [r, g, b], or null when it is empty or not a color. Cached by text. */
export function rgbOf(css) {
  const key = css.trim();
  if (!key) return null;
  let value = resolved.get(key);
  if (value === undefined) {
    value = parse(key);
    if (resolved.size >= CACHE_LIMIT) resolved.clear();
    resolved.set(key, value);
  }
  return value;
}

const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
const mix = (a, b, share) => a.map((v, k) => Math.round(v + (b[k] - v) * share));
const GOOD_TOWARD_PENDING = 0.45;
const WORST_TOWARD_WARNING = 0.3;

function ramp(stops, steps) {
  const out = [];
  for (let i = 0; i < steps; i++) {
    const f = (i / (steps - 1)) * (stops.length - 1);
    const a = Math.min(stops.length - 2, f | 0);
    const t = f - a;
    const A = stops[a];
    const B = stops[a + 1];
    out.push(`rgb(${A.map((v, k) => Math.round(v + (B[k] - v) * t)).join(",")})`);
  }
  return out;
}

/**
 * The paints for one mount: `element`, `custom` and `person` (the host's `--who`,
 * else its own color) as colors, `spectrum` (six), the `sweep`, `heat` and `radiance`
 * lookup tables, `gain`, the brightness multiplier that keeps particles readable on a
 * light theme (the kinds are tuned on ink, where `--sd-fg` is light; 1 there), and for
 * the talker highlight `highlight` (`--sd-decor-highlight`, default `--sd-accent`),
 * `warning` and `heatStops` (the four colors `heat` runs through after the foreground),
 * and for a voice row that is fed its link `tiers` (five colors from `--sd-success` through
 * `--sd-pending` and `--sd-warning` to a red, best first), `muted` (`--sd-fg-muted`) and `fg`.
 * Returns `previous` itself when nothing it is made from has changed, so a periodic read costs no tables.
 */
export function readHues(style, previous) {
  const element = rgbOf(style.color) ?? [0, 0, 0];
  const token = (name) => rgbOf(style.getPropertyValue(name)) ?? element;
  const custom = rgbOf(style.getPropertyValue("--sd-decor-color")) ?? token("--sd-warning");
  const person = rgbOf(style.getPropertyValue("--who")) ?? element;
  const highlight = rgbOf(style.getPropertyValue("--sd-decor-highlight")) ?? token("--sd-accent");
  const spectrum = SPECTRUM.map(token);
  const heat = HEAT.map(token);
  const muted = token("--sd-fg-muted");
  const key = [element, custom, person, highlight, muted, ...spectrum, ...heat].join("|");
  if (previous && previous.key === key) return previous;
  const [red, green, blue] = heat[0];
  const lightTheme = 0.2126 * red + 0.7152 * green + 0.0722 * blue < 128;
  return {
    key,
    gain: lightTheme ? LIGHT_GAIN : 1,
    element: css(element),
    custom: css(custom),
    person: css(person),
    highlight: css(highlight),
    warning: css(heat[2]),
    heatStops: heat.slice(1).map(css),
    spectrum: spectrum.map(css),
    sweep: ramp([...spectrum, spectrum[0]], SWEEP_STEPS),
    heat: ramp(heat, HEAT_STEPS),
    radiance: ramp([heat[0], custom, custom], RADIANCE_STEPS),
    tiers: [spectrum[1], mix(spectrum[1], spectrum[2], GOOD_TOWARD_PENDING), spectrum[2], spectrum[3], mix(spectrum[4], spectrum[3], WORST_TOWARD_WARNING)].map(css),
    muted: css(muted),
    fg: css(heat[0]),
  };
}
