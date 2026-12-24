import { fragment } from "./glsl.js";
import { createPart, finite, unit } from "./surface.js";

const SHAPES = ["cone", "ring", "lines"];
const CONE = { top: 1.02, half: 0.52, reach: 2.1 };
const RING = { inner: 0.34, outer: 0.9 };
const LINES = { gap: 0.8, half: 0.2 };

const source = fragment(`
void area(vec2 p, float kind, float angle, out float d, out float along) {
  int shape = int(kind + 0.5);
  if (shape == 0) {
    vec2 q = turn(angle) * (p - vec2(0.0, ${CONE.top}));
    d = (abs(atan(q.x, -q.y)) - ${CONE.half}) * length(q);
    along = length(q) / ${CONE.reach};
  } else if (shape == 1) {
    float l = length(p);
    d = max(${RING.inner} - l, l - ${RING.outer.toFixed(2)});
    along = (${RING.outer.toFixed(2)} - l) / ${(RING.outer - RING.inner).toFixed(2)};
  } else {
    vec2 q = turn(angle) * p;
    d = abs(mod(q.x + ${LINES.gap / 2}, ${LINES.gap}) - ${LINES.gap / 2}) - ${LINES.half};
    along = (1.05 - q.y) / 2.1;
  }
}

void scene(vec2 p, inout vec3 o) {
  float d, along;
  area(p, uMain[0].x, uMain[0].w, d, along);
  float progress = uMain[0].y, flash = uMain[0].z, shown = uMain[1].x, within = inside(d);
  float hatch = ramp(0.12, 0.0, abs(fract((p.x + p.y) * 7.0) - 0.5) - 0.02);
  paint(o, BAD * (0.10 + 0.10 * hatch), within * shown * 0.5);
  o += BAD * within * (0.05 + 0.05 * hatch) * shown;
  line(o, d, BAD_EDGE * 0.42 * shown, 0.0035, 0.12);

  float front = along + (fbm(vec3(p * 5.0, uTime * 0.8)) - 0.5) * 0.16 - progress;
  float m = fbm(vec3(p * 3.0 + vec2(0.0, uTime * 0.6), uTime * 0.3));
  vec3 burn = mix(BAD * 0.9, vec3(BAD_EDGE.r, BAD_EDGE.gb * 0.6), m * m * 1.5 + 0.10) * (0.55 + progress * 0.55);
  paint(o, burn, ramp(uPx * 2.0, -uPx * 2.0, front) * within * shown * 0.94);
  o += FIRE * within * shown * (exp(-sq(front * 26.0)) * 1.5 + 0.35 * exp(-abs(front) * 12.0));
  if (flash > 0.0) {
    area(p, uMain[1].z, uMain[1].w, d, along);
    o += BAD_EDGE * flash * flash * (inside(d) * 0.85 + 0.5 * exp(-max(d, 0.0) * 7.0));
  }

  if (uMain[1].y > 0.5) {
    vec2 q = p - uA[0].xy;
    float l = length(q), hurt = uA[0].z, R = 0.115 * (1.0 - 0.35 * hurt);
    vec3 edge = mix(OWN_EDGE, LOW, hurt);
    o *= 1.0 - 0.65 * exp(-max(l - R, 0.0) * 22.0);
    pool(o, q, l - (R + wobble(q, 1.0, 0.03)), OWN * 1.4, edge, 1.0, 1.15);
    o += edge * beat(l, R * 2.1, fract(uTime * 0.8)) * 0.8;
    o += OWN_EDGE * exp(-segment(p, uA[0].xy, uA[1].xy) * 30.0) * 0.22 * uA[1].z;
  }
}`);

/** True when a point is inside the shape, plus `margin`. Uses the same geometry the picture draws. */
export function attackCovers({ shape = "cone", angle = 0 } = {}, x, y, margin = 0) {
  const cos = Math.cos(finite(angle));
  const sin = Math.sin(finite(angle));
  if (shape === "ring") {
    const l = Math.hypot(x, y);
    return Math.max(RING.inner - l, l - RING.outer) < margin;
  }
  if (shape === "lines") {
    const across = cos * x + sin * y;
    const wrapped = (((across + LINES.gap / 2) % LINES.gap) + LINES.gap) % LINES.gap;
    return Math.abs(wrapped - LINES.gap / 2) - LINES.half < margin;
  }
  const dy = y - CONE.top;
  const qx = cos * x + sin * dy;
  const qy = cos * dy - sin * x;
  return (Math.abs(Math.atan2(qx, -qy)) - CONE.half) * Math.hypot(qx, qy) < margin;
}

export function createAttackShapes(canvas, options = {}) {
  let last = { shape: 0, progress: 0, angle: 0 };
  let landed = last;
  let shown = 0;
  let flash = 0;
  let trail = null;

  const part = createPart(canvas, options, {
    source,
    advance({ attack, player }, frame, { main, a }) {
      if (attack) last = { shape: Math.max(0, SHAPES.indexOf(attack.shape)), progress: unit(attack.progress), angle: finite(attack.angle) };
      shown = frame.toward(shown, attack ? 1 : 0, attack ? 5 : 7);
      flash = frame.fade(flash, 4.5);
      main.set([last.shape, last.progress * 1.1, flash, last.angle, shown, player ? 1 : 0, landed.shape, landed.angle]);
      if (!player) {
        trail = null;
        return;
      }
      const x = finite(player.x);
      const y = finite(player.y);
      trail = { x: frame.toward(trail?.x ?? x, x, 3.5), y: frame.toward(trail?.y ?? y, y, 3.5) };
      a.set([x, y, unit(player.hurt), 0, trail.x, trail.y, Math.min(1, Math.hypot(trail.x - x, trail.y - y) * 2)]);
    },
  });
  if (!part) return null;

  return {
    render: part.render,
    land() {
      landed = last;
      flash = 1;
    },
    unitsAt: part.unitsAt,
    refreshColors: part.refreshColors,
    destroy: part.destroy,
  };
}
