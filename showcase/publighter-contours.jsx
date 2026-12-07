import { useId } from "react";

const TAU = Math.PI * 2;

const BAND_STYLES = [
  { stroke: "var(--sd-fg)", opacity: 0.055, width: 1 },
  { stroke: "var(--sd-fg)", opacity: 0.08, width: 1 },
  { stroke: "var(--sd-extra)", opacity: 0.13, width: 1.1 },
  { stroke: "var(--sd-fg)", opacity: 0.065, width: 1 },
  { stroke: "var(--sd-fg)", opacity: 0.09, width: 1 },
  { stroke: "var(--sd-accent)", opacity: 0.11, width: 1.05 },
  { stroke: "var(--sd-fg)", opacity: 0.06, width: 1 },
  { stroke: "var(--sd-fg)", opacity: 0.085, width: 1 },
  { stroke: "var(--sd-pending)", opacity: 0.11, width: 1.05 },
];

const CASES = [
  [],
  [[3, 2]],
  [[2, 1]],
  [[3, 1]],
  [[0, 1]],
  [[3, 0], [2, 1]],
  [[0, 2]],
  [[3, 0]],
  [[0, 3]],
  [[0, 2]],
  [[0, 1], [2, 3]],
  [[0, 1]],
  [[1, 3]],
  [[1, 2]],
  [[2, 3]],
  [],
];

function heightAt(u, v) {
  return (
    0.42 * Math.sin(TAU * (u + v) + 0.4) +
    0.32 * Math.cos(TAU * (u - v) + 1.15) +
    0.18 * Math.sin(TAU * (2 * u + v) - 0.85) +
    0.1 * Math.cos(TAU * (u + 2 * v) + 2.1)
  );
}

const fmt = (value) => +value.toFixed(1);

function smoothPath(points, closed) {
  if (points.length < 2) return "";
  if (points.length === 2) return `M${fmt(points[0][0])} ${fmt(points[0][1])}L${fmt(points[1][0])} ${fmt(points[1][1])}`;
  if (closed) {
    const startX = (points.at(-1)[0] + points[0][0]) / 2;
    const startY = (points.at(-1)[1] + points[0][1]) / 2;
    let d = `M${fmt(startX)} ${fmt(startY)}`;
    for (let i = 0; i < points.length; i += 1) {
      const curr = points[i];
      const next = points[(i + 1) % points.length];
      d += `Q${fmt(curr[0])} ${fmt(curr[1])} ${fmt((curr[0] + next[0]) / 2)} ${fmt((curr[1] + next[1]) / 2)}`;
    }
    return `${d}Z`;
  }
  let d = `M${fmt(points[0][0])} ${fmt(points[0][1])}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const curr = points[i];
    const next = points[i + 1];
    d += `Q${fmt(curr[0])} ${fmt(curr[1])} ${fmt((curr[0] + next[0]) / 2)} ${fmt((curr[1] + next[1]) / 2)}`;
  }
  const last = points.at(-1);
  return `${d}L${fmt(last[0])} ${fmt(last[1])}`;
}

function stitchSegments(segments) {
  const keyOf = ([x, y]) => `${Math.round(x * 10)},${Math.round(y * 10)}`;
  const byEnd = new Map();
  const add = (k, index) => {
    const list = byEnd.get(k);
    if (list) list.push(index);
    else byEnd.set(k, [index]);
  };
  segments.forEach(([a, b], index) => {
    add(keyOf(a), index);
    add(keyOf(b), index);
  });
  const used = new Uint8Array(segments.length);
  const paths = [];
  const nextAt = (k) => {
    const list = byEnd.get(k);
    if (!list) return -1;
    while (list.length > 0) {
      const index = list.pop();
      if (!used[index]) return index;
    }
    return -1;
  };
  for (let i = 0; i < segments.length; i += 1) {
    if (used[i]) continue;
    used[i] = 1;
    const pts = [segments[i][0], segments[i][1]];
    while (true) {
      const idx = nextAt(keyOf(pts.at(-1)));
      if (idx < 0) break;
      used[idx] = 1;
      const [a, b] = segments[idx];
      pts.push(keyOf(a) === keyOf(pts.at(-1)) ? b : a);
    }
    while (true) {
      const idx = nextAt(keyOf(pts[0]));
      if (idx < 0) break;
      used[idx] = 1;
      const [a, b] = segments[idx];
      pts.unshift(keyOf(b) === keyOf(pts[0]) ? a : b);
    }
    const closed = pts.length > 3 && keyOf(pts[0]) === keyOf(pts.at(-1));
    if (closed) pts.pop();
    paths.push(smoothPath(pts, closed));
  }
  return paths.join("");
}

function buildBands(tile, grid) {
  const step = tile / grid;
  const field = new Float32Array((grid + 1) * (grid + 1));
  let min = Infinity;
  let max = -Infinity;
  for (let y = 0; y <= grid; y += 1) {
    const v = (y % grid) / grid;
    for (let x = 0; x <= grid; x += 1) {
      const u = (x % grid) / grid;
      const val = heightAt(u, v);
      field[y * (grid + 1) + x] = val;
      if (val < min) min = val;
      if (val > max) max = val;
    }
  }
  const lerp = (a, b, level) => {
    const d = b - a;
    return Math.abs(d) < 1e-6 ? 0.5 : (level - a) / d;
  };
  return BAND_STYLES.map((style, index) => {
    const level = min + ((index + 0.9) / (BAND_STYLES.length + 0.8)) * (max - min);
    const segments = [];
    for (let y = 0; y < grid; y += 1) {
      const row = y * (grid + 1);
      const next = (y + 1) * (grid + 1);
      for (let x = 0; x < grid; x += 1) {
        const tl = field[row + x];
        const tr = field[row + x + 1];
        const br = field[next + x + 1];
        const bl = field[next + x];
        const code = (tl >= level ? 8 : 0) | (tr >= level ? 4 : 0) | (br >= level ? 2 : 0) | (bl >= level ? 1 : 0);
        const pairs = CASES[code];
        if (!pairs.length) continue;
        const point = (edge) => {
          if (edge === 0) return [(x + lerp(tl, tr, level)) * step, y * step];
          if (edge === 1) return [(x + 1) * step, (y + lerp(tr, br, level)) * step];
          if (edge === 2) return [(x + lerp(bl, br, level)) * step, (y + 1) * step];
          return [x * step, (y + lerp(tl, bl, level)) * step];
        };
        for (const [e1, e2] of pairs) segments.push([point(e1), point(e2)]);
      }
    }
    return { ...style, d: stitchSegments(segments) };
  });
}

const CACHE = new Map();
function bandsOf(tile, grid) {
  const key = `${tile}x${grid}`;
  if (!CACHE.has(key)) CACHE.set(key, buildBands(tile, grid));
  return CACHE.get(key);
}

export function FlowingContours({ tile = 920, grid = 64, gain = 1, className = "sd-contour-flow", maskClassName = "sd-contour-mask-corners" }) {
  const patternId = useId();
  const bands = bandsOf(tile, grid);
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${maskClassName}`}>
      <svg
        className={`absolute top-0 left-0 block ${className}`}
        style={{ width: `calc(100% + ${tile}px)`, height: `calc(100% + ${tile}px)`, "--sd-contour-tile": `${tile}px` }}
        shapeRendering="geometricPrecision"
      >
        <defs>
          <pattern id={patternId} width={tile} height={tile} patternUnits="userSpaceOnUse">
            {bands.map((band, index) => (
              <path
                key={index}
                d={band.d}
                fill="none"
                stroke={band.stroke}
                strokeOpacity={Math.min(0.45, +(band.opacity * gain).toFixed(3))}
                strokeWidth={band.width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}
