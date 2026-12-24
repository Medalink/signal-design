import { fragment, SLOTS } from "./glsl.js";
import { createPart, nearest, resetFrom, rowOf } from "./surface.js";

const SPACING = 0.575;
const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
const RISE = 0.06;

const source = fragment(`
void scene(vec2 p, inout vec3 o) {
  vec2 bag = vec2(0.0, -0.86);
  for (int i = 0; i < ${SLOTS}; i++) {
    if (float(i) >= uMain[0].x) break;
    float taken = uA[i].x, hover = uA[i].y, shown = uA[i].z, tier = uA[i].w, k = float(i);
    if (shown <= 0.002) continue;
    vec2 at = vec2((k - (uMain[0].x - 1.0) * 0.5) * uMain[0].y, ${RISE} + 0.028 * sin(uTime * 1.3 + k * 1.7));
    float scale = max((1.0 - taken * 0.85) * shown * (1.0 + hover * 0.12) * uMain[0].z, 0.03);
    vec2 q = turn(sin(uTime * (0.10 + tier * 0.07) + k) * 0.35) * (p - mix(at, bag, taken * taken)) / scale;
    float sides = tier < 3.5 ? tier + 3.0 : 8.0;
    vec3 edge = tier < 0.5 ? PLAIN : tier < 1.5 ? GOOD_EDGE : tier < 2.5 ? OWN_EDGE : tier < 3.5 ? EPIC : LEGEND;

    float r = 0.150 + tier * 0.017, l = length(q), wedge = TAU / sides, a = atan(q.x, q.y);
    float side = mod(a + wedge * 0.5, wedge) - wedge * 0.5;
    float d = l * cos(wedge * 0.5 - abs(side)) - r * cos(wedge * 0.5);
    if (tier > 3.5) d -= 0.030 * sq(1.0 - abs(side) / (wedge * 0.5));
    float within = inside(d), inner = l - r * 0.46;
    float light = sq(0.5 + 0.5 * sin(floor((a + wedge * 0.5) / wedge) * 2.4 + sign(side) * 0.9 + uTime * 0.9 + k));
    vec3 facet = edge * (0.05 + 0.34 * light) * (0.45 + tier * 0.17);
    facet = mix(facet, edge * (0.20 + 0.35 * light) + tier * 0.03, inside(inner));
    facet += pow(max(0.0, sin(dot(q, vec2(9.0, 7.0)) + uTime * 1.4 + k)), 24.0) * 0.22 * (0.25 + tier * 0.22);
    paint(o, facet * (1.0 + taken * 2.0 + hover * 0.6), within * 0.98);
    line(o, d * scale, edge * (0.55 + tier * 0.12 + hover * 0.5), 0.0045, 0.06 + tier * 0.075);
    o += edge * within * (inside(abs(sin(side)) * l - 0.0022) + inside(abs(inner) - 0.0022)) * 0.22 * (0.6 + tier * 0.12);

    if (tier > 2.5) {
      float ray = pow(noise(vec3(toward(a) * (1.5 + tier * 0.5), uTime * 0.35 + tier)), 3.0);
      o += edge * ray * exp(-max(d, 0.0) * 6.5) * (tier - 2.0) * 0.55 * (1.0 - within) * shown;
    }
    for (int j = 0; j < 8; j++) {
      float m = float(j), phase = fract(uTime * 0.28 + m * 0.31 + k * 0.2);
      if (m >= tier * 2.0) break;
      vec2 mote = vec2(sin(m * 2.4 + k), cos(m * 1.7) * 0.4) * r * 1.15 + vec2(0.0, phase * 0.34 - 0.08);
      o += edge * exp(-dot(q - mote, q - mote) * 7000.0) * (1.0 - phase) * 1.6 * shown * (1.0 - taken);
    }
  }
  float d = segment(p, bag - vec2(0.16, 0.0), bag + vec2(0.16, 0.0)), glow = uMain[0].w;
  o += OWN_EDGE * (inside(d - 0.004) * (0.2 + glow) + glow * 0.7 * exp(-length(p - bag) * 7.0));
}`);

export function createItemCrystals(canvas, options = {}) {
  const empty = () => ({ tier: null, there: false, taken: 0, hover: 0, shown: 0 });
  const slots = Array.from({ length: SLOTS }, empty);
  let row = rowOf(0, SPACING);
  let glow = 0;

  const part = createPart(canvas, options, {
    source,
    advance({ items = [], hover = -1 }, frame, { main, a }) {
      const count = Math.min(SLOTS, items.length);
      if (row.points.length !== count) {
        row = rowOf(count, SPACING);
        resetFrom(slots, count, empty);
      }
      for (let i = 0; i < count; i++) {
        const slot = slots[i];
        const item = items[i];
        slot.there = Boolean(item);
        if (item) {
          const tier = item.rarity === "mythic" ? 4 : Math.max(0, RARITIES.indexOf(item.rarity));
          if (slot.taken > 0 || slot.tier !== tier) Object.assign(slot, { tier, taken: 0, shown: 0 });
          slot.shown = frame.toward(slot.shown, 1, 6);
        } else if (slot.shown > 0) {
          slot.taken = frame.snap ? 1 : Math.min(1, slot.taken + frame.dt * 2.1);
          if (slot.taken === 1) {
            slot.shown = 0;
            glow = 1;
          }
        }
        slot.hover = frame.toward(slot.hover, item && i === hover ? 1 : 0, 12);
        a.set([slot.taken, slot.hover, slot.shown, slot.tier ?? 0], i * 4);
      }
      glow = frame.fade(glow, 4);
      main.set([count, row.step, row.scale, glow]);
    },
  });
  if (!part) return null;

  const at = (point) => ({ x: point.x, y: RISE });
  const taken = { x: Infinity, y: 0 };
  return {
    render: part.render,
    indexAt: (clientX, clientY) => nearest(row.points.map((point, i) => (slots[i].there ? at(point) : taken)), part.unitsAt(clientX, clientY), SPACING * 0.5 * row.scale),
    place: (index) => part.fractionOf(at(row.points[index] ?? { x: 0 })),
    refreshColors: part.refreshColors,
    destroy: part.destroy,
  };
}
