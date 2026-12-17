import { atlasScale, clamp } from "./atlas-layout.js";

export function wallCamera({ index, reduced, schedule, invalidate }, scaleFor = atlasScale) {
  let width = 0, height = 0, projection;
  let camera = { x: index.columns / 2, y: index.rows / 2, zoom: 1, anim: null };

  function view() {
    const { x, y, zoom } = camera;
    return { x, y, zoom };
  }

  function boundedY(y, zoom, width, height) {
    if (zoom === 1) return index.rows / 2;
    if (!height) return clamp(y, 0, index.rows);
    const { anchor, row, reading } = scaleFor(index, width, height, zoom);
    if (reading === 1 || index.rows * row <= height - 48) return clamp(y, 0, index.rows);
    return clamp(y, (anchor - 24) / row, index.rows - (height - 24 - anchor) / row);
  }

  function move(x, y, zoom, duration = 0) {
    zoom = clamp(zoom, 1, 24);
    const to = {
      x: zoom === 1 ? index.columns / 2 : clamp(x, 0.5, index.columns - 0.5),
      y: boundedY(y, zoom, width, height),
      zoom,
    };
    if (duration > 0 && !reduced.matches && (zoom !== camera.zoom || to.x !== camera.x || to.y !== camera.y)) camera.anim = { from: view(), to, t0: performance.now(), dur: duration };
    else camera = { ...to, anim: null };
    invalidate();
  }

  function flyTo(target, { duration = 750 } = {}) {
    if (target.mode === "overview") return move(0, 0, 1, duration);
    const unit = index.locate(target);
    move(unit.col + 0.5, unit.row + 0.1, target.zoom ?? 15, duration);
  }

  function reset() {
    flyTo({ mode: "overview" });
  }

  function zoomBy(factor, x = width / 2, y = height / 2) {
    const zoom = clamp(camera.zoom * factor, 1, 24);
    const a = scaleFor(index, width, height, camera.zoom);
    const b = scaleFor(index, width, height, zoom);
    move(camera.x + (x - width / 2) * (1 / a.column - 1 / b.column),
      camera.y + (y - a.anchor) / a.row - (y - b.anchor) / b.row, zoom);
  }

  function pan(dx, dy) {
    const scale = scaleFor(index, width, height, camera.zoom);
    const y = projection && scale.reading === 1
      ? projection.world(width / 2, scale.anchor - dy).y
      : camera.y - dy / scale.row;
    move(camera.x - dx / scale.column, y, camera.zoom);
  }

  function frame(w, h, now) {
    width = w;
    height = h;
    if (camera.anim) {
      const { from, to, t0, dur } = camera.anim;
      const t = reduced.matches ? 1 : clamp((now - t0) / dur, 0, 1);
      const k = t * t * (3 - 2 * t);
      const z = from.zoom * (to.zoom / from.zoom) ** k;
      const a = scaleFor(index, width, height, from.zoom);
      const b = scaleFor(index, width, height, to.zoom);
      const current = scaleFor(index, width, height, z);
      const travel = axis => a[axis] === b[axis] ? k :
        (1 / current[axis] - 1 / a[axis]) / (1 / b[axis] - 1 / a[axis]);
      camera.x = from.x + (to.x - from.x) * travel("column");
      camera.y = from.y + (to.y - from.y) * travel("row");
      camera.zoom = z;
      if (t === 1) camera = { ...to, anim: null };
      if (camera.anim) schedule();
    }
    camera.y = boundedY(camera.y, camera.zoom, width, height);
    return camera;
  }

  return {
    frame, zoomBy, pan, flyTo, reset, snapshot: view,
    resize(w, h) {
      width = w;
      height = h;
      projection = null;
    },
    restore({ x, y, zoom }) { move(x, y, zoom); },
    stop() { camera.anim = null; },
    project(next) {
      projection = next;
      if (projection) camera.y = projection.centerY;
    },
  };
}
