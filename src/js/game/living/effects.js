import { fragment } from "./glsl.js";
import { createPart, unit } from "./surface.js";

const PER_KIND = 4;
const THORN_ANGLES = [0.9, 3.4, 5.0, 2.2];

const source = fragment(`
void scene(vec2 p, inout vec3 o) {
  float l = max(length(p), 1e-3), a = atan(p.x, p.y), bad = 0.0, dent = 0.0;
  for (int i = 0; i < ${PER_KIND}; i++) {
    float r = 0.46 + float(i) * 0.135, left = uA[i].x, head = uA[i].y, pop = uA[i].z;
    vec2 q = p - toward(head) * r;
    if (left > 0.002) {
      line(o, l - r, GOOD_EDGE * 0.035, 0.002, 0.03);
      float len = left * 5.4, d = arc(p, r, head - len, len);
      float u = clamp(mod(head - a, TAU) / len, 0.0, 1.0);
      o += GOOD_EDGE * (inside(d - 0.004 - 0.008 * (1.0 - u)) * (0.3 + 1.1 * (1.0 - u))
        + (exp(-d * 34.0) * 0.35 + exp(-d * 10.0) * 0.06) * (1.0 - u * 0.8));
      pool(o, q, length(q) - (0.05 + 0.012 * sin(uTime * 3.0 + float(i)) + wobble(q, float(i), 0.02)), GOOD * 2.2, GOOD_EDGE, float(i), 1.2);
    }
    o += GOOD_EDGE * pop * exp(-sq((length(q) - (1.0 - pop) * 0.3) * 30.0));
  }

  for (int i = ${PER_KIND}; i < ${PER_KIND * 2}; i++) {
    float left = uA[i].x, angle = uA[i].y, pop = uA[i].z;
    vec2 dir = toward(angle);
    if (left > 0.002) {
      float along = dot(p, dir), across = abs(dot(p, vec2(-dir.y, dir.x)));
      float tip = 0.17 + 0.02 * sin(uTime * 5.0 + angle), len = 0.20 + 0.60 * left, u = (along - tip) / len;
      float width = 0.1275 * pow(clamp(u, 0.0, 1.0), 0.8) * sqrt(max(1.0 - u, 0.0))
        + 0.010 * (noise(vec3(along * 13.0 - uTime * 1.6, angle, 1.0)) - 0.5) * step(u, 1.0);
      float d = max(max(across - width, tip - along), along - tip - len);
      float grown = ramp(0.0, 0.2, left);
      bad = max(bad, grown);
      dent += grown * 0.075 * exp(-sq(length(p / l - dir) * 2.8));
      paint(o, water(p * 1.5, BAD * 2.4, angle) * max(1.2 - 0.6 * u, 0.0), inside(d));
      line(o, d, BAD_EDGE * 0.9, 0.004, 0.22);
    }
    o += BAD_EDGE * pop * exp(-length(p - dir * 0.4) * 9.0);
  }

  float R = 0.225;
  vec3 edge = mix(OWN_EDGE, LOW, bad * 0.45);
  pool(o, p, l - (R - dent + wobble(p, 3.0, 0.05)), OWN * 1.25, edge, 1.0, 1.0);
  o += edge * beat(l, R, uMain[0].x) * inside(l - R);
}`);

export function createEffectOrbits(canvas, options = {}) {
  const slots = Array.from({ length: PER_KIND * 2 }, (_, i) => ({
    id: null,
    left: 0,
    shown: 0,
    pop: 0,
    angle: i < PER_KIND ? 0.3 + i * 2.1 : THORN_ANGLES[i - PER_KIND],
  }));
  let phase = 0;

  const firstSlot = ({ kind }) => (kind === "bad" ? PER_KIND : 0);

  function releaseEnded(live) {
    slots.forEach((slot, i) => {
      slot.left = 0;
      const from = i < PER_KIND ? 0 : PER_KIND;
      if (slot.id === null || live.some((effect) => effect.id === slot.id && firstSlot(effect) === from)) return;
      slot.id = null;
      slot.pop = 1;
    });
  }

  function claim(effect) {
    const { id } = effect;
    const from = firstSlot(effect);
    const group = slots.slice(from, from + PER_KIND);
    const known = group.find((slot) => slot.id === id);
    if (known) return known;
    const free = group.find((slot) => slot.id === null && slot.shown === 0) ?? group.find((slot) => slot.id === null);
    if (!free) return null;
    free.id = id;
    free.pop = 1;
    return free;
  }

  const part = createPart(canvas, options, {
    source,
    advance({ effects = [] }, frame, { main, a }) {
      const live = effects.filter((effect) => effect?.remaining > 0);
      releaseEnded(live);
      for (const effect of live) {
        const slot = claim(effect);
        if (slot) slot.left = unit(effect.remaining);
      }
      let hurting = 0;
      slots.forEach((slot, i) => {
        slot.shown = frame.toward(slot.shown, slot.left, 9);
        if (slot.left === 0 && slot.shown < 0.004) slot.shown = 0;
        slot.pop = frame.fade(slot.pop, 4);
        if (i < PER_KIND) slot.angle = (slot.angle + frame.dt * (0.75 - i * 0.12)) % (Math.PI * 2);
        else hurting = Math.max(hurting, Math.min(1, slot.shown * 5));
        a.set([slot.shown, slot.angle, slot.pop], i * 4);
      });
      phase = (phase + frame.dt * (0.6 + hurting * 0.5)) % 1;
      main[0] = phase;
    },
  });
  if (!part) return null;

  return { render: part.render, refreshColors: part.refreshColors, destroy: part.destroy };
}
