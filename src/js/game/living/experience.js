import { fragment } from "./glsl.js";
import { createPart, finite, unit } from "./surface.js";

const MAX_RINGS = 8;

const source = fragment(`
void scene(vec2 p, inout vec3 o) {
  float l = max(length(p), 1e-3), rings = uMain[0].x, progress = uMain[0].y, pulse = uMain[0].z;
  float turnAt = mod(atan(p.x, p.y), TAU) / TAU;
  vec2 n = p / l;
  for (int i = 0; i <= ${MAX_RINGS}; i++) {
    float k = float(i);
    if (k > rings) break;
    bool growing = k >= rings;
    float r = 0.225 + 0.078 * k + (noise(vec3(n * 1.3 + k * 0.35, k * 0.6 + uTime * 0.05)) - 0.5) * 0.055
      + (noise(vec3(n * 4.0, k * 2.0 + uTime * 0.1)) - 0.5) * 0.014;
    float d = l - r, on = growing ? step(turnAt, progress) : 1.0;
    float lit = pulse * exp(-sq((k / 9.0 - (1.0 - pulse) * 1.1) * 6.0));
    float grain = 0.55 + noise(vec3(n * 9.0, l * 22.0 + k));
    o += (growing ? GOLD : OWN) * on * grain * exp(-sq((d + 0.03) * 36.0)) * (0.5 + lit * 3.0);
    if (!growing) {
      line(o, d, mix(OWN_EDGE * 0.62, OWN_EDGE, k / max(rings, 1.0)) * 0.62 * (1.0 + lit * 2.0), 0.0036, 0.12);
      continue;
    }
    vec2 tip = toward(progress * TAU) * r;
    float s = length(p - tip);
    line(o, d, GOLD_EDGE * 0.05, 0.002, 0.02);
    if (progress > 0.0) line(o, on > 0.5 ? d : min(length(p - vec2(0.0, r)), s), GOLD_EDGE * 1.15, 0.0065, 0.5);
    o += mix(GOLD_EDGE, vec3(1.0), 0.4) * (exp(-s * s * 2200.0) * 2.2 + 0.5 * exp(-s * 14.0)) * ramp(0.0, 0.01, progress);
  }
  o += mix(OWN_EDGE, GOLD_EDGE, 0.5) * pulse * (0.5 * exp(-sq((l - (1.0 - pulse) * 1.2) * 9.0)) + 0.35 * exp(-l * 4.0) * pulse);
  o += OWN * inside(l - 0.17) * 0.35;
}`);

export function createExperienceRings(canvas, options = {}) {
  let level = null;
  let shown = 0;
  let pulse = 0;

  const part = createPart(canvas, options, {
    source,
    advance(state, frame, { main }) {
      const next = Math.max(0, Math.floor(finite(state.level)));
      if (level !== null && next !== level) {
        shown = 0;
        if (next > level) pulse = 1;
      }
      level = next;
      shown = frame.toward(shown, unit(state.progress), 5);
      pulse = frame.snap ? 0 : Math.max(0, pulse - frame.dt * 0.8);
      main.set([Math.min(MAX_RINGS, level), shown, pulse]);
    },
  });
  if (!part) return null;

  return { render: part.render, refreshColors: part.refreshColors, destroy: part.destroy };
}
