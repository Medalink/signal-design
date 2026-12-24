import { fragment, SLOTS } from "./glsl.js";
import { clamp, createPart, finite, nearest, resetFrom } from "./surface.js";

const TAU = Math.PI * 2;
const HEART = 0.16;

const source = fragment(`
void scene(vec2 p, inout vec3 o) {
  float R = uMain[0].w, light = 0.0, shade = 0.0;
  int count = int(uMain[0].z + 0.5);
  float d = length(p) - (0.215 + wobble(p, 1.0, 0.05));
  for (int i = 0; i < ${SLOTS}; i++) {
    if (i >= count) break;
    float reach = uA[i].z;
    vec2 at = uA[i].xy, q = p - at;
    float bud = length(q) - (R * (1.0 + 0.17 * reach) + wobble(q, float(i) + 2.0, 0.04));
    if (reach > 0.02) d = blend(d, length(p - at * (0.18 + 0.62 * reach)) - 0.12 * reach, 0.30 * reach + 0.01);
    d = blend(d, bud, 0.02 + 0.34 * reach);
    light += reach * exp(-dot(q, q) * 9.0);
    shade = max(shade, exp(-sq(dot(q, q) / (R * R)) * 3.0));
  }
  pool(o, p, d, OWN * (1.0 + light * 2.2) * (1.0 - 0.72 * shade), OWN_EDGE, 1.0, 1.0);
  for (int i = 0; i < ${SLOTS}; i++) {
    if (i >= count) break;
    float ripple = uA[i].w;
    o += OWN_EDGE * ripple * exp(-sq((length(p - uA[i].xy) - (1.0 - ripple) * 0.5) * 16.0)) * 0.9;
  }
  o += OWN_EDGE * beat(length(p), 0.21, fract(uTime * 0.6)) * 0.8;
  float r = length(p - uMain[0].xy * 0.12);
  o += vec3(exp(-r * r * 1600.0) + 0.10 * exp(-r * 14.0));
}`);

const pointsFor = (count) => Array.from({ length: count }, (_, i) => {
  const angle = (i / count) * TAU;
  return { x: Math.sin(angle) * 0.7, y: Math.cos(angle) * 0.62 - 0.02 };
});

export function createPoolMenu(canvas, options = {}) {
  const newBud = () => ({ reach: 0, ripple: 0 });
  const buds = Array.from({ length: SLOTS }, newBud);
  const look = { x: 0, y: 0 };
  let points = [];

  const part = createPart(canvas, options, {
    source,
    advance({ count, selected = -1 }, frame, { main, a }) {
      const total = Math.round(clamp(finite(count, 5), 1, SLOTS));
      if (points.length !== total) {
        points = pointsFor(total);
        resetFrom(buds, 0, newBud);
      }
      const to = points[selected];
      look.x = frame.toward(look.x, to ? to.x / 0.7 : 0, 8);
      look.y = frame.toward(look.y, to ? to.y / 0.62 : 0, 8);
      main.set([look.x, look.y, total, total > 5 ? 1.2 / total : 0.235]);
      points.forEach((point, i) => {
        const bud = buds[i];
        bud.reach = frame.toward(bud.reach, i === selected ? 1 : 0, i === selected ? 9 : 7);
        bud.ripple = frame.fade(bud.ripple, 3.4);
        a.set([point.x, point.y, bud.reach, bud.ripple], i * 4);
      });
    },
  });
  if (!part) return null;

  return {
    render: part.render,
    press(index) {
      if (buds[index]) buds[index].ripple = 1;
    },
    indexAt(clientX, clientY) {
      const at = part.unitsAt(clientX, clientY);
      return Math.hypot(at.x, at.y) < HEART ? -1 : nearest(points, at);
    },
    place: (index) => part.fractionOf(points[index] ?? { x: 0, y: 0 }),
    refreshColors: part.refreshColors,
    destroy: part.destroy,
  };
}
