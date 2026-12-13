import { DEFAULT_FEET, ghostContour, smoothLoop } from "./feet.js";
const ns = "http://www.w3.org/2000/svg";
export function pathNode(d, fill) {
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", d);
  path.setAttribute("fill", fill);
  return path;
}
function samples(path, count) {
  const length = path.getTotalLength();
  const points = Array.from({ length: count }, (_, i) => {
    const { x, y } = path.getPointAtLength((length * i) / count);
    return [x, y];
  });
  const area = points.reduce((sum, [x, y], i) => {
    const [u, v] = points[(i + 1) % count];
    return sum + x * v - y * u;
  }, 0);
  return area < 0 ? points.reverse() : points;
}
function match(start, end) {
  let best = 0;
  let distance = Infinity;
  for (let shift = 0; shift < end.length; shift++) {
    let sum = 0;
    for (let j = 0; j < start.length && sum < distance; j++) {
      const [x, y] = end[(j + shift) % end.length];
      sum += (start[j][0] - x) ** 2 + (start[j][1] - y) ** 2;
    }
    if (sum < distance) {
      distance = sum;
      best = shift;
    }
  }
  return end.slice(best).concat(end.slice(0, best));
}
const pathPoints = (d, count) => samples(pathNode(d, "none"), count);
function tween(path, values, times, duration) {
  const run = document.createElementNS(ns, "animate");
  run.setAttribute("attributeName", "d");
  run.setAttribute("values", values.join(";"));
  run.setAttribute("keyTimes", times.join(";"));
  run.setAttribute("calcMode", "spline");
  run.setAttribute(
    "keySplines",
    times
      .slice(1)
      .map(() => ".37 0 .35 1")
      .join(";"),
  );
  run.setAttribute("dur", duration + "ms");
  run.setAttribute("begin", "indefinite");
  path.append(run);
  run.beginElement();
  return run;
}
export function morphBody(skin, body, feet, outline, duration) {
  const count = 108;
  const start = samples(skin, count);
  const gathered = match(start, pathPoints(smoothLoop(ghostContour({ ...body, lobes: 2, amplitude: 0 }, DEFAULT_FEET)), count));
  const target = match(gathered, pathPoints(outline, count));
  const endMs = (skin.ownerSVGElement?.getCurrentTime() ?? 0) * 1000 + duration;
  const end = feet.sway ? pathPoints(smoothLoop(ghostContour(body, feet, (endMs * Math.PI * 2) / feet.cycleMs)), count) : start;
  const tuck = gathered.map(([x, y], i) => [0.72 * x + 0.28 * target[i][0], 0.72 * y + 0.28 * target[i][1]]);
  const from = smoothLoop(start);
  const to = smoothLoop(target);
  const middle = smoothLoop(tuck);
  const run = tween(skin, [from, from, middle, to, to, middle, smoothLoop(end)], [0, 0.06, 0.146, 0.272, 0.72, 0.88, 1], duration);
  return () => run.remove();
}
function strokeOutline(path) {
  const length = path.getTotalLength();
  const radius = Number(path.getAttribute("stroke-width")) * 0.5;
  const edge = (t, radians) => {
    const s = t * length;
    const p = path.getPointAtLength(s);
    const a = path.getPointAtLength(Math.max(0, s - 0.02));
    const b = path.getPointAtLength(Math.min(length, s + 0.02));
    const angle = Math.atan2(b.y - a.y, b.x - a.x) + radians;
    return [p.x + radius * Math.cos(angle), p.y + radius * Math.sin(angle)];
  };
  const side = (sign) => Array.from({ length: 17 }, (_, i) => edge(i / 16, (sign * Math.PI) / 2));
  const cap = (t) => Array.from({ length: 5 }, (_, i) => edge(t, (0.5 - t + (i + 1) / 6) * Math.PI));
  return smoothLoop([...side(-1), ...cap(1), ...side(1).reverse(), ...cap(0)]);
}
export function morphFeature(from, target, fill, layer, duration, project) {
  const count = 40;
  const points =
    from instanceof SVGPathElement && from.getAttribute("fill") === "none" ? pathPoints(strokeOutline(from), count) : samples(from, count);
  const start = project ? points.map(project) : points;
  const rest = smoothLoop(start);
  const end = smoothLoop(match(start, pathPoints(target, count)));
  const path = pathNode(rest, fill);
  layer.append(path);
  tween(path, [rest, rest, end, end, rest], [0, 0.067, 0.25, 0.745, 1], duration);
  return path;
}
