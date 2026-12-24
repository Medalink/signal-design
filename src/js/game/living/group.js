import { fragment, SLOTS } from "./glsl.js";
import { createPart, nearest, resetFrom, unit } from "./surface.js";

const TAU = Math.PI * 2;
const RADIUS = 0.26;
const CROWDED = 5;

const source = fragment(`
void scene(vec2 p, inout vec3 o) {
  float scale = uMain[0].w;
  int count = int(uMain[0].z + 0.5);
  for (int i = 0; i < ${SLOTS}; i++) {
    if (i >= count) break;
    vec2 to = uA[i].xy;
    float healing = uA[i].w, reach = length(to);
    if (healing <= 0.002) continue;
    float t = clamp(dot(p, to) / (reach * reach), 0.0, 1.0);
    vec2 at = to * t + vec2(-to.y, to.x) / reach * sin(t * 3.1416) * 0.13 * sin(uTime * 0.7 + float(i));
    float d = length(p - at);
    float width = 0.010 + 0.012 * noise(vec3(t * 9.0 - uTime * 3.0, float(i), 1.0));
    float bead = exp(-sq((fract(t * 4.0 - uTime * 1.5) - 0.5) * 5.0));
    o += GOOD_EDGE * healing * (inside(d - width * 0.55) * 0.5 + 0.16 * exp(-d * 22.0)
      + bead * (inside(d - 0.021) * 1.1 + 0.5 * exp(-d * 26.0)));
  }

  for (int i = 0; i < ${SLOTS}; i++) {
    if (i >= count) break;
    vec2 q = (p - uA[i].xy) / scale;
    float health = uA[i].z, healing = uA[i].w, l = length(q), low = ramp(0.45, 0.18, health);
    float R = (0.075 + 0.185 * health) * ramp(0.0, 0.03, health);
    line(o, l - ${RADIUS}, mix(OWN_EDGE, LOW, low) * 0.075, 0.0025, 0.08);
    if (health <= 0.0) continue;
    vec3 edge = mix(mix(mix(OWN_EDGE, PLAIN * 1.7, 0.45), LOW, low), GOOD_EDGE, healing * 0.75);
    vec3 fill = mix(mix(mix(OWN, PLAIN * 0.22, 0.35), BAD * 0.6, low), GOOD * 1.6, healing * 0.7);
    pool(o, q, l - (R + wobble(q, float(i) + 1.0, 0.055)), fill, edge, float(i) * 2.0, 1.0);
    o += edge * beat(l, R, uB[i].x) * (0.7 + low) * inside(l - R);
  }

  float health = uMain[0].x, low = ramp(0.35, 0.12, health), l = length(p);
  float R = (0.09 + 0.18 * health) * ramp(0.0, 0.03, health);
  vec3 edge = mix(OWN_EDGE, LOW, low);
  if (health > 0.0) {
    pool(o, p, l - (R + wobble(p, 9.0, 0.075 * (0.4 + 0.6 * health))), OWN * 1.25, edge, 4.0, 1.0);
    o += edge * beat(l, R, uMain[0].y) * inside(l - R);
  }
}`);

const pointsFor = (count) => Array.from({ length: count }, (_, i) => {
  const angle = (i / count) * TAU + (count % 2 ? 0 : Math.PI / count);
  return { x: Math.sin(angle) * 1.08, y: Math.cos(angle) * 0.62 };
});

export function createGroupPools(canvas, options = {}) {
  const pulse = () => ({ health: null, healing: 0, phase: Math.random() });
  const members = Array.from({ length: SLOTS }, pulse);
  const own = pulse();
  let points = [];

  const settle = (shown, { health, healing }, frame) => {
    const target = unit(health, 1);
    shown.health = frame.toward(shown.health ?? target, target, 7);
    if (target === 0 && shown.health < 0.004) shown.health = 0;
    shown.healing = frame.toward(shown.healing, healing ? 1 : 0, 6);
    shown.phase = (shown.phase + frame.dt * (0.55 + (1 - shown.health) * 1.3)) % 1;
  };

  const part = createPart(canvas, options, {
    source,
    advance({ health, members: list = [] }, frame, { main, a, b }) {
      const count = Math.min(SLOTS, list.length);
      if (points.length !== count) {
        points = pointsFor(count);
        resetFrom(members, 0, pulse);
      }
      settle(own, { health }, frame);
      main.set([own.health, own.phase, count, count > CROWDED ? 0.8 : 1]);
      for (let i = 0; i < count; i++) {
        const shown = members[i];
        settle(shown, list[i], frame);
        a.set([points[i].x, points[i].y, shown.health, shown.healing], i * 4);
        b[i * 4] = shown.phase;
      }
    },
  });
  if (!part) return null;

  return {
    render: part.render,
    indexAt: (clientX, clientY) => nearest(points, part.unitsAt(clientX, clientY), RADIUS * 1.25),
    place: (index) => part.fractionOf(points[index] ?? { x: 0, y: 0 }),
    refreshColors: part.refreshColors,
    destroy: part.destroy,
  };
}
