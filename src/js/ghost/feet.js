export const DEFAULT_FEET = Object.freeze({ shape: 0, depth: 100, sway: 100, cycleMs: 2200 });
export const FEET = Object.freeze({ waves: 0, two: 1, wisps: 2 });
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const round = (v) => Math.round(v * 100) / 100;
const xy = (x, y) => `${round(x)} ${round(y)}`;
export function smoothLoop(points) {
  const n = points.length;
  const entry = (i) => {
    const [x, y, dx, dy] = points[i];
    if (dx !== undefined && dy !== undefined) return [x - dx, y - dy];
    const [ax, ay] = points[(i + n - 1) % n];
    const [bx, by] = points[(i + 1) % n];
    const limit = 0.47 * Math.min(Math.hypot(x - ax, y - ay), Math.hypot(bx - x, by - y));
    const k = Math.min(1 / 6, limit / Math.max(0.0001, Math.hypot(bx - ax, by - ay)));
    return [x - (bx - ax) * k, y - (by - ay) * k];
  };
  const [x, y] = points[0];
  const [u, v] = entry(0);
  let path = `M${xy(x, y)}C${xy(2 * round(x) - round(u), 2 * round(y) - round(v))} `;
  for (let j = 1; j <= n; j++) {
    const i = j % n;
    path += `${j === 1 ? "" : "S"}${xy(...entry(i))} ${xy(points[i][0], points[i][1])}`;
  }
  return path + "Z";
}
export function ghostContour(body, feet, phase) {
  if (body.profile) return [...body.profile, ...footKnots(body, feet, phase)];
  const { w, cy, top, bottom, lean, belly, arm } = body;
  const side = (s, t) => 32 + s * (w + Math.sin(t * Math.PI) * belly + Math.max(0, Math.sin((t - 0.25) * Math.PI * 2.2)) * arm) + lean * t;
  const join = (s) => {
    const y = cy + (bottom - cy) * 0.75;
    const dy = s * clamp((bottom - y) * 0.4, 0.85, 2.15);
    const slope = (side(s, 0.8) - side(s, 0.75)) / ((bottom - cy) * 0.05);
    return [side(s, 0.75), y, slope * dy, dy];
  };
  const flank = (s) =>
    Array.from({ length: 6 }, (_, i) => {
      const t = i / 8;
      return [side(s, t), cy + (bottom - cy) * t];
    });
  const contour = [];
  const head = (i) => {
    const angle = (i / 16 - 0.5) * Math.PI;
    return [32 + w * Math.cos(angle), cy + (cy - top) * Math.sin(angle)];
  };
  for (let i = 0; i < 8; i++) contour.push(head(i));
  contour.push(...flank(1), join(1));
  contour.push(...footKnots(body, feet, phase), join(-1), ...flank(-1).reverse());
  for (let i = -7; i < 0; i++) contour.push(head(i));
  return contour;
}
function footKnots(body, feet, phase) {
  const { footWidth: w = body.w, footArc, bottom, lean, lobes, amplitude } = body;
  const contour = [];
  const depth = feet.depth / 100;
  const add = (u, offset, dx, dy = 0) => {
    const [x, y] = phase === undefined ? [0, 0] : sway(feet, phase, u);
    if (footArc) {
      const { radius } = footArc;
      const along = u * w + x * (1 - u * u);
      const rise = Math.sqrt(radius ** 2 - along ** 2);
      const natural = feet.shape === FEET.waves && !body.customHem;
      const relief = natural ? 0.035 + Math.max(0, depth - 1) : 0.6;
      const baseline = bottom - radius + rise;
      contour.push([footArc.x + along, baseline + offset * relief + y * 0.6, dx, dy * relief - dx * along / rise]);
      return;
    }
    contour.push([32 + lean + u * w + x, bottom + offset + y, dx, dy]);
  };
  if (feet.shape === FEET.two) {
    for (const s of [1, -1]) {
      const foot = [
        [0.876 * s, 0.16, -w * 0.052, s * 1.38],
        [0.58 * s, 4.22 * depth + 0.4, -w * 0.188, 0],
        [0.34 * s, 0.32, -0.34, -s * 0.88],
        [0.21 * s, -0.83, -w * 0.063, 0],
      ];
      if (s < 0) {
        add(0, -0.53, -w * 0.074);
        foot.reverse();
      }
      for (const knot of foot) add(...knot);
    }
  } else if (feet.shape === FEET.wisps) {
    add(0.77, 1.37 * depth, -1.8, 1.41);
    add(0.34, 4.13 * depth, -1.48, -0.1);
    add(0.36, -0.98 * depth, -1.85);
    add(-0.27, 4.9 * depth, -1.56, -0.13);
    add(-0.24, -0.74 * depth, -1.55);
    add(-0.92, 3.61 * depth, -1.91, -0.16);
    add(-0.985, -0.68, -0.16, -1.35);
  } else {
    const pitch = (2 * w) / lobes;
    const height = Math.min(pitch * 0.54, amplitude) * depth;
    for (let i = 0; i < lobes; i++) {
      const u = 1 - (2 * (i + 0.5)) / lobes;
      const sag = (1 - u * u) * 0.83;
      add(u, 0.64 + height * 0.59 + sag, -pitch * 0.29);
      if (i < lobes - 1) add(1 - (2 * (i + 1)) / lobes, 0.52 - height * 0.4 + sag, -pitch * 0.18);
    }
  }
  return contour;
}
export function footFrames(body, feet) {
  const steps = 16;
  const paths = Array.from({ length: steps }, (_, i) => smoothLoop(ghostContour(body, feet, (i * Math.PI * 2) / steps)));
  return [...paths, paths[0]].join(";");
}
function sway(feet, phase, u) {
  const amount = feet.sway / 100;
  const step = Math.sin(phase + u * 2.63);
  if (feet.shape === FEET.two) {
    const side = clamp(u * 1.52, -1, 1);
    return [amount * 0.7 * Math.cos(phase) * side, amount * (1.25 * Math.sin(phase) * side + 0.22 * Math.cos(phase * 2))];
  }
  if (feet.shape === FEET.wisps) {
    return [amount * (1.28 * step + 0.38 * Math.sin(2 * phase + u)), amount * Math.sin(phase + 4.15 * u)];
  }
  return [amount * 0.54 * step, amount * 0.84 * Math.sin(phase - u * 4.75)];
}
