import { fragment, SLOTS } from "./glsl.js";
import { createPart, finite } from "./surface.js";

const GOAL_MARGIN = 0.1;
const MARK_SIZE = 0.2;

const source = fragment(`
float land(vec2 p) {
  if (uMain[2].z != 0.0) return texture(uHeights, uMain[2].xy + p * uMain[2].zw).r;
  vec2 w = p + uMain[0].xy;
  vec2 warp = vec2(noise(vec3(w * 0.9, 1.0)), noise(vec3(w * 0.9, 8.0))) - 0.5;
  return fbm(vec3(w * 1.15 + warp * 1.1, 4.0));
}

void scene(vec2 p, inout vec3 o) {
  float l = length(p), h = land(p), e = 0.004, waterline = uMain[0].w;
  vec2 slope = vec2(land(p + vec2(e, 0.0)) - h, land(p + vec2(0.0, e)) - h) / e;
  float steep = length(slope), see = exp(-l * l * 0.85);
  float level = h * 15.0;
  float contour = (0.5 - abs(fract(level) - 0.5)) / max(steep * 15.0, 0.2);
  float major = step(0.5, fract(floor(level + 0.5) * 0.25 + 0.01) * 1.2);
  float sea = ramp(waterline + 0.01, waterline - 0.005, h);
  vec3 ground = PLAIN * vec3(0.8, 0.95, 1.05);
  cover = 1.0;
  o = vec3(0.0024) + ground * (0.020 + 0.10 * h) * see * (1.0 - sea);
  o += OWN * sea * (0.40 + 0.5 * fbm(vec3((p + uMain[0].xy) * 3.0, uTime * 0.25))) * see * 1.1;
  o *= 0.55 + 0.9 * clamp(dot(normalize(vec3(-slope, 1.6)), normalize(vec3(-0.6, 0.7, 0.6))), 0.0, 1.0);
  o += ground * inside(contour - 0.0022) * (0.10 + 0.24 * major) * see * (1.0 - sea);
  line(o, (h - waterline) / max(steep, 0.3), OWN_EDGE * 0.5 * see, 0.003, 0.10);
  float sweep = l - fract(uTime * 0.22) * 1.9;
  o += OWN_EDGE * 0.10 * exp(-abs(sweep) * (sweep > 0.0 ? 60.0 : 7.0)) * see;

  if (uMain[1].z > 0.002) {
    vec2 goal = uMain[1].xy;
    float drawn = uMain[1].z, reach = max(length(goal), 0.001), t = clamp(dot(p, goal) / (reach * reach), 0.0, 1.0);
    vec2 at = goal * t + vec2(-goal.y, goal.x) / reach * sin(t * 3.1416) * 0.20 * uMain[1].w * min(reach, 1.0);
    float d = length(p - at), dash = ramp(0.32, 0.42, abs(fract(t * reach * 7.0 - uTime * 0.9) - 0.5) * 1.8);
    o += GOLD_EDGE * step(t, drawn) * step(0.10, t * reach) * (inside(d - 0.008) * dash + 0.16 * exp(-d * 20.0));
    vec2 q = p - goal;
    float r = length(q);
    o += GOLD_EDGE * drawn * (inside(abs(abs(q.x) + abs(q.y) - 0.055) - 0.006) * 1.2 + inside(r - 0.016)
      + 0.45 * exp(-r * 11.0) + beat(r, 0.26, fract(uTime * 0.55)) * 0.8);
  }

  for (int i = 0; i < ${SLOTS}; i++) {
    if (uA[i].w < 0.5) continue;
    vec2 q = p - uA[i].xy;
    float r = length(q), near = exp(-dot(uA[i].xy, uA[i].xy) * 0.55);
    bool enemy = uA[i].z > 0.5;
    float mark = enemy ? max(abs(q.x) * 0.866 + q.y * 0.5, -q.y) - 0.019 : r - 0.022;
    float phase = fract(uTime * (enemy ? 0.9 : 0.5) + float(i) * 0.37);
    o += (enemy ? BAD_EDGE : OWN_EDGE) * near * (inside(mark) * 1.2 + 0.32 * exp(-r * 20.0) + beat(r, 0.17, phase) * 0.75);
  }

  vec2 q = turn(uMain[0].z) * p;
  float arrow = max(abs(q.x) * 1.5 + q.y * 0.62 - 0.066, -q.y - 0.046 - abs(q.x) * 0.45);
  o *= 1.0 - 0.6 * exp(-max(arrow, 0.0) * 30.0);
  o = mix(o, vec3(1.0), inside(arrow));
  o += OWN_EDGE * 0.4 * exp(-max(arrow, 0.0) * 18.0);
}`);

function checkTerrain(terrain) {
  if (!terrain) return null;
  const { heights, columns, rows, width, height } = terrain;
  if (!(heights instanceof Float32Array) || heights.length !== columns * rows || !(width > 0) || !(height > 0)) {
    throw new TypeError("terrain needs a Float32Array of columns * rows heights, and a width and height in map units");
  }
  return terrain;
}

export function createLivingMap(canvas, options = {}) {
  const terrain = checkTerrain(options.terrain);
  let goalKey = null;
  let drawn = 0;
  let bow = 1;
  let view = { x: 0, y: 0, span: 1 };

  const part = createPart(canvas, options, {
    source,
    terrain,
    advance({ x, y, heading, span, goal, units = [] }, frame, { main, a }) {
      view = { x: finite(x), y: finite(y), span: span > 0 ? span : 1 };
      const toView = (point) => ({ x: (finite(point.x) - view.x) / view.span, y: (finite(point.y) - view.y) / view.span });
      main.set([view.x / view.span, view.y / view.span, -finite(heading), finite(options.waterline, 0.4)]);

      const key = goal ? `${goal.x}/${goal.y}` : null;
      if (key !== goalKey) {
        goalKey = key;
        drawn = 0;
        bow = -bow;
      }
      if (goal) {
        const at = toView(goal);
        const pull = Math.min(1, (frame.edge.x - GOAL_MARGIN) / Math.max(1e-6, Math.abs(at.x)), (frame.edge.y - GOAL_MARGIN) / Math.max(1e-6, Math.abs(at.y)));
        drawn = frame.toward(drawn, 1, 2.6);
        main.set([at.x * pull, at.y * pull, drawn, bow], 4);
      } else {
        main[6] = 0;
      }

      if (terrain) {
        const { width, height } = terrain;
        main.set([
          (view.x - finite(terrain.x)) / width + 0.5,
          0.5 - (view.y - finite(terrain.y)) / height,
          view.span / width,
          -view.span / height,
        ], 8);
      }

      const near = units
        .map((entry) => ({ ...toView(entry), enemy: entry.kind === "enemy" ? 1 : 0 }))
        .filter((at) => Math.abs(at.x) < frame.edge.x + MARK_SIZE && Math.abs(at.y) < frame.edge.y + MARK_SIZE);
      if (near.length > SLOTS) near.sort((m, n) => Math.hypot(m.x, m.y) - Math.hypot(n.x, n.y));
      for (let i = 0; i < SLOTS; i++) {
        const at = near[i];
        a.set(at ? [at.x, at.y, at.enemy, 1] : [0, 0, 0, 0], i * 4);
      }
    },
  });
  if (!part) return null;

  return {
    render: part.render,
    pointAt(clientX, clientY) {
      const at = part.unitsAt(clientX, clientY);
      return { x: view.x + at.x * view.span, y: view.y + at.y * view.span };
    },
    refreshColors: part.refreshColors,
    destroy: part.destroy,
  };
}
