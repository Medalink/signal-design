import { fragment, SLOTS } from "./glsl.js";
import { createPart, nearest, resetFrom, rowOf, unit } from "./surface.js";

const SPACING = 0.71;
const RADIUS = 0.265;
const ICONS = ["slash", "bolt", "shield", "star"];

const source = fragment(`
float icon(int kind, vec2 q) {
  if (kind == 1) return max(length(q + 0.05) - 0.135, 0.125 - length(q + 0.085));
  if (kind == 2) {
    float top = segment(q, vec2(0.035, 0.125), vec2(-0.05, 0.005));
    float middle = segment(q, vec2(-0.05, 0.005), vec2(0.05, -0.005));
    return min(min(top, middle), segment(q, vec2(0.05, -0.005), vec2(-0.035, -0.125))) - 0.012;
  }
  if (kind == 3) {
    q.x = abs(q.x);
    float d = min(segment(q, vec2(0.0, 0.115), vec2(0.09, 0.075)), segment(q, vec2(0.09, 0.075), vec2(0.085, -0.02)));
    return min(d, segment(q, vec2(0.085, -0.02), vec2(0.0, -0.12))) - 0.011;
  }
  float k = TAU / 8.0;
  float a = abs(mod(atan(q.x, q.y) + k * 0.5, k) - k * 0.5);
  return length(q) * cos(a) - 0.035 - 0.07 * pow(max(1.0 - a / (k * 0.5), 0.0), 3.0);
}

void scene(vec2 p, inout vec3 o) {
  float scale = uMain[0].z, R = ${RADIUS};
  for (int i = 0; i < ${SLOTS}; i++) {
    if (float(i) >= uMain[0].x) break;
    float seed = float(i), fill = uA[i].x, burst = uA[i].y, flash = uA[i].z, hover = uA[i].w;
    vec2 q = (p - vec2((seed - (uMain[0].x - 1.0) * 0.5) * uMain[0].y, 0.0)) / scale;
    float l = max(length(q), 1e-3);
    bool ultimate = uB[i].y > 0.5;
    vec3 body = ultimate ? GOLD : OWN, edge = ultimate ? GOLD_EDGE : OWN_EDGE;
    float ready = ramp(0.985, 1.0, fill);
    float drop = l - (R + wobble(q, seed, 0.085 * ready) + hover * 0.022 + flash * 0.03);
    line(o, l - R, edge * 0.16 * (1.0 - ready), 0.003, 0.12);

    float wave = (sin(q.x * 17.0 + uTime * 3.4 + seed) * 0.013 + sin(q.x * 9.0 - uTime * 2.3) * 0.016) * (1.0 - ready) * (3.0 - 2.0 * fill);
    float level = mix(-R * 1.03, R * 1.15, fill) + wave;
    if (fill > 0.01) pool(o, q, max(drop, q.y - level), body, edge, seed * 3.0, mix(0.55, 1.0, ready) + flash * 0.9);
    o += edge * beat(l, R, fract(uTime * 0.42 + seed * 0.23)) * ready * 0.55 * inside(drop);

    float spread = R + (1.0 - pow(burst, 3.0)) * 0.4;
    float lump = ramp(0.42, 0.72, noise(vec3(q / l * 4.4, seed * 9.0)));
    float spray = abs(l - spread) - burst * burst * 0.05 * lump;
    o += edge * burst * (inside(spray) * step(0.05, lump) * 1.3 + 0.35 * lump * exp(-max(spray, 0.0) * 30.0));
    o += edge * flash * 0.7 * exp(-sq(l - R - (1.0 - flash) * 0.2) * 600.0);

    int kind = int(uB[i].x + 0.5);
    if (kind > 0) {
      float mark = icon(kind, q / 1.02);
      paint(o, mix(edge * 0.22, vec3(1.0), ready), inside(mark) * mix(0.85, 1.0, ready));
      o += edge * ready * 0.22 * exp(-max(mark, 0.0) * 40.0);
    }
  }
}`);

export function createAbilityDrops(canvas, options = {}) {
  const newDrop = () => ({ ready: null, burst: 0, flash: 0, hover: 0 });
  const drops = Array.from({ length: SLOTS }, newDrop);
  let row = rowOf(0, SPACING);

  const part = createPart(canvas, options, {
    source,
    advance({ abilities = [], hover = -1 }, frame, { main, a, b }) {
      const count = Math.min(SLOTS, abilities.length);
      if (row.points.length !== count) {
        row = rowOf(count, SPACING);
        resetFrom(drops, 0, newDrop);
      }
      main.set([count, row.step, row.scale]);
      for (let i = 0; i < count; i++) {
        const drop = drops[i];
        const ready = unit(abilities[i].ready, 1);
        if (!frame.snap && drop.ready !== null) {
          if (drop.ready >= 1 && ready < 1) drop.burst = 1;
          if (drop.ready < 1 && ready >= 1) drop.flash = 1;
        }
        drop.ready = ready;
        drop.burst = frame.snap ? 0 : Math.max(0, drop.burst - frame.dt * 1.7);
        drop.flash = frame.fade(drop.flash, 4);
        drop.hover = frame.toward(drop.hover, i === hover ? 1 : 0, 12);
        a.set([ready, drop.burst, drop.flash, drop.hover], i * 4);
        b.set([ICONS.indexOf(abilities[i].icon) + 1, abilities[i].ultimate ? 1 : 0], i * 4);
      }
    },
  });
  if (!part) return null;

  return {
    render: part.render,
    deny(index) {
      if (drops[index]) drops[index].flash = 0.35;
    },
    indexAt: (clientX, clientY) => nearest(row.points, part.unitsAt(clientX, clientY), RADIUS * 1.35 * row.scale),
    place: (index) => part.fractionOf(row.points[index] ?? { x: 0, y: 0 }),
    refreshColors: part.refreshColors,
    destroy: part.destroy,
  };
}
