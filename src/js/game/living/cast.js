import { fragment } from "./glsl.js";
import { createPart, unit } from "./surface.js";

const source = fragment(`
vec2 corner(float k) { return toward(k * 3.0 * TAU / 8.0) * 0.70; }

void scene(vec2 p, inout vec3 o) {
  float progress = uMain[0].x, flash = uMain[0].y, broken = uMain[0].z, shown = uMain[0].w;
  float drawn = progress * 8.0, l = length(p);
  bool whole = broken <= 0.001;
  vec3 edge = whole ? GOLD_EDGE : BAD_EDGE;
  if (shown > 0.01 && whole) {
    float core = l - (0.05 + 0.13 * progress * shown + wobble(p, 1.0, 0.04) + flash * 0.25);
    pool(o, p, core, GOLD * 1.3, GOLD_EDGE, 2.0, (0.4 + progress * 0.8) * shown + flash);
  }

  for (int i = 0; i < 8; i++) {
    float k = float(i), part = clamp(drawn - k, 0.0, 1.0);
    vec2 a = corner(k), b = corner(k + 1.0), middle = (a + b) * 0.5;
    line(o, segment(p, a, b), GOLD_EDGE * 0.045 * (1.0 - flash), 0.0025, 0.05);
    if (part <= 0.0 || shown <= 0.01) continue;
    vec2 away = normalize(middle + vec2(0.01 * k, 0.02)) * broken * (0.25 + 0.25 * hash(vec3(k, 2.0, 3.0)));
    vec2 q = turn(broken * (hash(vec3(k, 5.0, 1.0)) - 0.5) * 2.4) * (p - middle - away) + middle;
    float d = segment(q, a, mix(a, b, part));
    o += edge * (1.0 - broken) * shown * (inside(d - 0.006 - noise(vec3(q * 7.0, uTime * 1.4)) * 0.006) * 1.3
      + 0.42 * exp(-d * 36.0) + 0.07 * exp(-d * 9.0) + 0.35 * flash * exp(-d * 5.0));
  }

  if (progress > 0.0 && progress < 1.0 && whole && shown > 0.01) {
    float k = min(floor(drawn), 7.0);
    vec2 q = p - mix(corner(k), corner(k + 1.0), drawn - k);
    float d = length(q);
    o += mix(GOLD_EDGE, vec3(1.0), 0.5) * shown * (exp(-d * d * 2600.0) * 3.0 + 0.7 * exp(-d * 13.0));
    o += GOLD_EDGE * shown * exp(-d * 10.0) * pow(noise(vec3(toward(atan(q.y, q.x)) * 3.0, uTime * 9.0)), 4.0) * 3.0;
  }
  o += GOLD_EDGE * flash * (exp(-sq((l - (1.0 - flash) * 1.5) * 18.0)) * 1.3 + 0.55 * exp(-l * 4.0) * flash);
}`);

export function createCastStar(canvas, options = {}) {
  let shown = 0;
  let progress = 0;
  let flash = 0;
  let broken = 0;
  let casting = false;

  const part = createPart(canvas, options, {
    source,
    advance(state, frame, { main }) {
      const next = Number.isFinite(state.progress) ? unit(state.progress) : null;
      if (next !== null && (!casting || next < progress)) broken = 0;
      casting = next !== null;
      if (casting && !broken) progress = next;
      if (broken) broken = frame.snap ? 1 : Math.min(1, broken + frame.dt * 1.25);
      if (broken) shown = broken < 1 ? 1 : 0;
      else if (casting) shown = 1;
      else if (flash < 0.5) shown = frame.toward(shown, 0, 5);
      flash = frame.fade(flash, 2.6);
      main.set([progress, flash, broken, shown]);
    },
  });
  if (!part) return null;

  return {
    render: part.render,
    finish() {
      progress = 1;
      broken = 0;
      flash = 1;
      shown = 1;
    },
    interrupt() {
      if (casting) broken = 0.002;
    },
    refreshColors: part.refreshColors,
    destroy: part.destroy,
  };
}
