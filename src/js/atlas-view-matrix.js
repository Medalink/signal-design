import { channels, contains, fitText, labelBackground, leaderLine, occupied, paintLabel } from "./atlas-paint.js";
import { pairKey, visitPairs } from "./atlas-graph.js";
import { clamp } from "./atlas-layout.js";

function gridCamera(host, axis, size) {
  let x = size / 2, y = x, zoom = 1;
  let left = 0, top = 0, side = 1;
  const snapshot = () => ({ x, y, zoom });
  function move(cx, cy, z) {
    zoom = clamp(z, 1, Math.max(8, size / 5));
    const edge = size / (2 * zoom);
    x = clamp(cx, edge, size - edge);
    y = clamp(cy, edge, size - edge);
    host.invalidate();
  }
  function reset() { move(0, 0, 1); }
  return {
    snapshot, reset,
    restore({ x, y, zoom }) { move(x, y, zoom); },
    frame(width, height) {
      const margin = clamp(Math.min(width, height) * 0.18, 45, 100);
      side = Math.max(1, Math.floor(Math.min(width, height) - margin - 14));
      left = Math.floor((width - side + margin) / 2);
      top = Math.floor((height - side + margin) / 2);
      if (height - top - side > 70) top -= 32;
      const step = side * zoom / size;
      return { left, top, side, step, ox: left + side / 2 - x * step, oy: top + side / 2 - y * step };
    },
    zoomBy(factor, px = left + side / 2, py = top + side / 2) {
      const z = clamp(zoom * factor, 1, Math.max(8, size / 5));
      const scale = size / side * (1 / zoom - 1 / z);
      move(x + (px - left - side / 2) * scale, y + (py - top - side / 2) * scale, z);
    },
    pan(dx, dy) { move(x - dx * size / side / zoom, y - dy * size / side / zoom, zoom); },
    flyTo(target) {
      if (target.mode === "overview") return reset();
      const center = axis(host.index.locate(target).index) + 0.5;
      move(center, center, target.zoom ?? Math.max(8, size / 32));
    },
  };
}

function* countPairs(index, axis, size, visible, result) {
  const { count } = index.links;
  const dense = size <= 2048 ? new Uint32Array(size * size) : null;
  const sparse = dense ? null : new Map();
  const keys = new Float64Array(Math.min(count, size * (size + 1) / 2));
  const leaders = [];
  let used = 0, max = 0;
  yield* visitPairs(index.links, axis, size, visible, key => {
    const value = dense ? ++dense[key] : (sparse.get(key) ?? 0) + 1;
    if (sparse) sparse.set(key, value);
    if (value === 1) keys[used++] = key;
    max = Math.max(max, value);
  }, true);
  const get = key => dense ? dense[key] : sparse.get(key) ?? 0;
  for (let i = 0; i < used; i++) {
    if ((i & 4095) === 4095) yield;
    const key = keys[i], value = get(key);
    if (leaders.length === 8 && value <= leaders[7].value) continue;
    const a = Math.floor(key / size), b = key % size;
    if (a === b) continue;
    leaders.push({ a, b, value });
    leaders.sort((p, q) => q.value - p.value);
    if (leaders.length > 8) leaders.pop();
  }
  Object.assign(result, { keys: keys.subarray(0, used), get, max, leaders,
    count: (a, b) => get(pairKey(a, b, size)) });
}

function matrixRamp(tokens, max) {
  const stops = [tokens.surface, tokens["chart-4"], tokens["chart-1"], tokens.fg];
  return Array.from({ length: 128 }, (_, i) => {
    const t = i / 127 * (max === 1 ? 0.42 : 1);
    const k = t < 0.2 ? 0 : t < 0.45 ? 1 : 2;
    const f = k === 0 ? t / 0.2 : k === 1 ? (t - 0.2) / 0.25 : (t - 0.45) / 0.55;
    return "color-mix(in oklab, " + stops[k + 1] + " " + f * 100 + "%, " + stops[k] + ")";
  });
}

function* cells(ctx, grid, size, pairs, tokens) {
  const { left, top, side, ox, oy, step } = grid;
  const { keys, get, max } = pairs;
  if (!max) return;
  const ramp = pairs.ramp = matrixRamp(tokens, max);
  const color = value => ramp[Math.round(127 * Math.log1p(value) / Math.log1p(max))];
  const ratio = ctx.getTransform().a;
  const pitch = step * ratio;
  const pixels = Math.round(side * ratio);
  const field = pitch < 1.5 ? new Uint32Array(pixels * pixels) : null;
  function cell(a, b, value) {
    const x = ox + b * step - left, y = oy + a * step - top;
    if (x <= -step || x >= side || y <= -step || y >= side) return;
    if (field) {
      const u = Math.floor((x + step / 2) * ratio), v = Math.floor((y + step / 2) * ratio);
      if (u >= 0 && v >= 0 && u < pixels && v < pixels) field[v * pixels + u] += value;
    } else {
      const gap = step > 8 ? 1 : 0;
      ctx.fillStyle = color(value);
      ctx.fillRect(left + x + gap / 2, top + y + gap / 2, step - gap, step - gap);
    }
  }
  if ((side / step) ** 2 < keys.length) {
    const first = Math.max(0, Math.floor((left - ox) / step));
    const end = Math.min(size, Math.ceil((left + side - ox) / step));
    for (let a = Math.max(0, Math.floor((top - oy) / step)); a < size && oy + a * step < top + side; a++) {
      for (let b = first; b < end; b++) {
        const value = pairs.count(a, b);
        if (value) cell(a, b, value);
      }
      yield;
    }
  } else {
    for (let i = 0; i < keys.length; i++) {
      if ((i & 1023) === 1023) yield;
      const key = keys[i], a = Math.floor(key / size), b = key % size, v = get(key);
      cell(a, b, v);
      if (a !== b) cell(b, a, v);
    }
  }
  if (!field) return;
  const colors = new Uint32Array(channels(ramp, ramp.length).buffer);
  const gain = 127 / Math.log1p(max);
  const density = Math.min(1, pitch ** 1.4 * 1.35);
  for (let y = 0; y < pixels; y += 32) {
    const image = ctx.createImageData(pixels, Math.min(32, pixels - y));
    const values = new Uint32Array(image.data.buffer);
    for (let i = 0; i < values.length; i++) {
      const n = field[y * pixels + i];
      if (n) values[i] = colors[Math.min(127, Math.round(gain * Math.log1p(n * density)))];
    }
    ctx.putImageData(image, Math.round(left * ratio), Math.round(top * ratio) + y);
    yield;
  }
}

function axes(ctx, frame, host, grid, axis, selected, name) {
  const { index, tokens, state } = frame;
  const { left, top, side, ox, oy, step } = grid;
  ctx.font = "500 14px " + tokens["font-sans"];
  ctx.textBaseline = "middle";
  const sections = index.sectionList.map(section => {
    const start = axis(section.start), end = axis(section.start + section.count - 1) + 1;
    return { section, start, end };
  });
  for (const horizontal of [false, true]) {
    ctx.save();
    ctx.translate(left, top);
    if (horizontal) ctx.transform(0, 1, 1, 0, 0, 0);
    const offset = horizontal ? ox - left : oy - top;
    const labels = [];
    function label(pos, title, strong, short) {
      if (pos < 0 || pos >= side || labels.some(v => Math.abs(v - pos) < 18)) return;
      const limit = (horizontal ? top : left) - 19;
      title = fitText(ctx, title, limit, false) || (short && fitText(ctx, short, limit, false));
      if (!title) return;
      ctx.save();
      ctx.translate(-16, pos);
      if (horizontal) ctx.scale(-1, 1);
      ctx.textAlign = horizontal ? "left" : "right";
      ctx.fillStyle = strong ? tokens.fg : tokens["fg-muted"];
      paintLabel(ctx, title, 0, 0);
      ctx.restore();
      labels.push(pos);
    }
    if (selected != null) label(offset + (selected + 0.5) * step, name(selected), true, name(selected, true));
    for (const { section, start, end } of sections) {
      const y = offset + start * step, bottom = offset + end * step;
      if (bottom <= 0 || y >= side) continue;
      ctx.fillStyle = host.groupColor(section.group);
      ctx.fillRect(-10, Math.max(0, y), 5, Math.min(side, bottom) - Math.max(0, y));
      const split = section.index > 0 && section.division !== index.sectionList[section.index - 1].division;
      if (y >= 0) {
        ctx.fillStyle = tokens.fg;
        ctx.globalAlpha = split ? 0.6 : 0.15;
        ctx.fillRect(0, Math.round(y), side, split ? 1.5 : 1);
        ctx.globalAlpha = 1;
      }
      if (step >= 21 && (index.blocks.length >= 40 || step > 50)) {
        for (let i = Math.max(start, Math.floor(-offset / step)); i < end && offset + i * step < side; i++) {
          label(offset + (i + 0.5) * step, name(i), false, name(i, true));
        }
      } else if ((end - start) * step >= 6 || sections.length < 10) {
        label((Math.max(0, y) + Math.min(side, bottom)) / 2, section.shortTitle ?? section.title, false);
      }
    }
    for (const mark of state.marks) {
      if (mark.unit.index >= index.units.length * state.progress) continue;
      const start = axis(mark.unit.index);
      const end = mark.parts?.length ? axis(mark.parts.at(-1).unit.index + mark.parts.at(-1).size - 1) : start;
      const y = Math.max(0, offset + (start + 0.5) * step - 1);
      const bottom = Math.min(side, offset + (end + 0.5) * step + 1);
      if (bottom <= y) continue;
      ctx.fillStyle = state.colors.get(mark.layerId) ?? tokens.accent;
      ctx.fillRect(side + 1, y, 4, bottom - y);
    }
    ctx.restore();
  }
}

function selectionAxes(index, focus, axis) {
  const axes = new Set(focus.units.map(unit => axis(unit.index)));
  const rows = new Map();
  for (const i of focus.links) {
    let a = axis(index.links.from[i]), b = axis(index.links.to[i]);
    if (!axes.has(a)) [a, b] = [b, a];
    if (axes.has(b) && focus.selection.type !== "link") continue;
    if (!rows.has(b)) rows.set(b, { a, b, value: 0 });
    rows.get(b).value++;
  }
  return { focus, axes, rows: [...rows.values()].sort((a, b) => b.value - a.value) };
}

function annotations(ctx, frame, grid, pairs, name, selected, pointer) {
  const { tokens, width, height } = frame;
  const { left, top, side, step, ox, oy } = grid;
  const accent = tokens["chart-burst"];
  const targets = [];
  const centerX = i => ox + (i + 0.5) * step;
  const centerY = i => oy + (i + 0.5) * step;
  const inside = (x, y) => x >= left && x < left + side && y >= top && y < top + side;
  ctx.font = "500 14px " + tokens["font-sans"];
  ctx.textBaseline = "middle";
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, side, side);
  ctx.clip();
  const rows = selected?.rows ?? pairs.leaders ?? [];
  if (selected) {
    for (const i of selected.axes) {
      const x = centerX(i), y = centerY(i);
      ctx.fillStyle = accent;
      const strokes = selected.axes.size > 1 ? [[Math.max(1, step), 0.32]] : [[Math.max(19, step), 0.14], [Math.max(7, step), 0.2], [1, 0.8]];
      for (const [w, alpha] of strokes) {
        ctx.globalAlpha = alpha;
        ctx.fillRect(x - w / 2, top, w, side);
        ctx.fillRect(left, y - w / 2, side, w);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = tokens.fg;
      ctx.fillRect(x - 3, y - 3, 6, 6);
    }
    ctx.fillStyle = accent;
    for (const { a, b, value } of rows) {
      const r = Math.min(7, 1 + Math.sqrt(value));
      ctx.fillRect(centerX(b) - r / 2, centerY(a) - r / 2, r, r);
      ctx.fillRect(centerX(a) - r / 2, centerY(b) - r / 2, r, r);
    }
  }
  ctx.restore();
  if (pairs.ramp && height - top - side > 75 && side >= 100) {
    const y = top + side + 42;
    ctx.fillStyle = tokens["fg-muted"];
    paintLabel(ctx, frame.index.t("linksPerCell"), left, y - 17);
    for (let i = 0; i < pairs.ramp.length; i++) {
      ctx.fillStyle = pairs.ramp[i];
      ctx.fillRect(left + i * side / 128, y, side / 128 + 0.5, 6);
    }
    ctx.fillStyle = tokens["fg-muted"];
    paintLabel(ctx, frame.index.number(0), left, y + 20);
    ctx.textAlign = "right";
    paintLabel(ctx, frame.index.number(pairs.max), left + side, y + 20);
    ctx.textAlign = "left";
  }
  ctx.save();
  const limit = clamp(Math.floor(side / (selected == null ? 108 : 72)), 2, 8);
  for (const [rank, { a, b, value }] of rows.slice(0, limit).entries()) {
    const caption = selected == null ? name(a, side < 400 || step > 8) + " · " + name(b, side < 400 || step > 8) : name(b, side < 300) + "  " + frame.index.number(value);
    const number = selected == null ? 22 : 0;
    const full = Math.ceil(ctx.measureText(caption).width) + 12 + number;
    let placed;
    for (const w of number ? [full, number] : [full]) {
      for (const [row, col] of [[a, b], [b, a]]) {
        const px = centerX(col), py = centerY(row);
        if (!inside(px, py)) continue;
        for (const dy of [-31, 31, -58, 58, 0]) {
          for (const sign of [1, -1]) {
            const x = Math.round(px + (sign > 0 ? 14 : -w - 14)), y = Math.round(py + dy - 11);
            if (x < left || x + w > left + side || y < top || y + 22 > top + side) continue;
            const box = { x, y, w, h: 22 };
            if (occupied(targets, box, 4)) continue;
            placed = { ...box, row, col, px, py, sign, number, rank, caption, target: selected == null ? row : b };
            break;
          }
          if (placed) break;
        }
        if (placed) break;
      }
      if (placed) break;
    }
    if (!placed) continue;
    targets.push(placed);
    const { x, y, w, px, py, sign } = placed;
    leaderLine(ctx, px, py, sign > 0 ? x : x + w, y + 11, accent, tokens.canvas);
    ctx.fillStyle = accent;
    ctx.fillRect(px - 2, py - 2, 4, 4);
  }
  for (const { x, y, w, number, rank, caption, sign } of targets) {
    labelBackground(ctx, { x, y, w, h: 22 }, tokens.canvas);
    if (number) {
      const start = sign > 0 ? x : x + w - number;
      ctx.fillStyle = accent;
      ctx.fillRect(start, y, 3, 22);
      ctx.fillStyle = tokens.fg;
      ctx.textAlign = "center";
      paintLabel(ctx, frame.index.number(rank + 1), start + 11, y + 11);
    }
    if (w > number) {
      ctx.textAlign = "left";
      ctx.fillStyle = tokens.fg;
      paintLabel(ctx, caption, x + 6 + (sign > 0 ? number : 0), y + 11);
    }
  }
  ctx.restore();
  if (pointer) {
    const { row, col, x, y } = pointer;
    const px = centerX(col), py = centerY(row);
    const count = frame.state.showLinks ? pairs.count?.(row, col) : 0;
    const label = [name(row), name(col), count == null ? "…" : frame.index.t("linkCount", count)];
    const lines = ctx.measureText(label.join("  ·  ")).width > width - 22 ? label : [label.join("  ·  ")];
    const w = Math.min(width - 6, Math.ceil(Math.max(...lines.map(line => ctx.measureText(line).width))) + 16);
    const h = lines.length * 19 + 8;
    const tx = clamp(x + 14, 3, width - w - 3), ty = y >= h + 14 ? y - h - 12 : Math.min(height - h - 3, y + 14);
    const ring = Math.max(9, step);
    ctx.strokeStyle = tokens.fg;
    ctx.strokeRect(px - ring / 2, py - ring / 2, ring, ring);
    ctx.fillStyle = tokens.raised;
    ctx.fillRect(tx, ty, w, h);
    ctx.fillStyle = tokens.fg;
    lines.forEach((line, i) => paintLabel(ctx, line, tx + 8, ty + 14 + i * 19, w - 16));
  }
  return (x, y) => {
    if (!inside(x, y)) return null;
    const label = targets.find(t => contains(t, x, y));
    const cell = offset => clamp(Math.floor(offset / step), 0, pairs.size - 1);
    const row = label?.row ?? cell(y - oy);
    return { x, y, row, col: label?.col ?? cell(x - ox), target: label?.target ?? row };
  };
}

export const matrixView = {
  id: "matrix",
  create(host) {
    const { index } = host;
    const units = index.blocks.length < 40;
    const size = units ? index.units.length : index.blocks.length;
    const axis = i => units ? i : index.unitBlock[i];
    const camera = gridCamera(host, axis, size);
    let pairs, pick, pointer, lastKey, selected;
    function name(i, compact = false) {
      if (units) {
        const unit = index.units[i];
        return compact ? unit.chapter + ":" + unit.label : host.reference(unit);
      }
      const block = index.blocks[i], section = index.sectionList[block.section];
      const title = section.shortTitle ?? section.title;
      return title + " " + block.chapter;
    }
    return {
      camera,
      resize(w, h) { camera.frame(w, h); pointer = pick = null; },
      paint(ctx, frame) {
        const { state, tokens, width, height, focus } = frame;
        const grid = camera.frame(width, height);
        const { left, top, side, ox, oy, step } = grid;
        if (selected?.focus !== focus) selected = focus ? selectionAxes(index, focus, axis) : null;
        if (pairs?.visible !== state.linkVisible) pairs = { visible: state.linkVisible, size };
        const key = [ox, oy, step].join("/");
        if (lastKey !== key) pointer = null;
        lastKey = key;
        const bitmap = host.layer(key, function* (layer) {
          if (!pairs.get && state.showLinks) yield* countPairs(index, axis, size, state.linkVisible, pairs);
          layer.beginPath();
          layer.rect(left, top, side, side);
          layer.clip();
          yield* cells(layer, grid, size, pairs, tokens);
        });
        ctx.fillStyle = tokens.surface;
        ctx.fillRect(left, top, side, side);
        if (bitmap) {
          ctx.globalAlpha = focus ? 0.5 : 1;
          ctx.drawImage(bitmap, 0, 0, width, height);
          ctx.globalAlpha = 1;
        }
        if (step >= 12) {
          ctx.fillStyle = tokens.fg;
          ctx.globalAlpha = 0.07;
          for (let i = 0; i < size; i++) {
            const x = ox + i * step, y = oy + i * step;
            if (x >= left && x < left + side) ctx.fillRect(Math.round(x), top, 1, side);
            if (y >= top && y < top + side) ctx.fillRect(left, Math.round(y), side, 1);
          }
          ctx.globalAlpha = 1;
        }
        axes(ctx, frame, host, grid, axis, focus ? axis(focus.anchor.index) : null, name);
        pick = annotations(ctx, frame, grid, pairs, name, selected, state.hover ? pointer : null);
      },
      pick(x, y) {
        pointer = pick?.(x, y);
        if (!pointer) return null;
        return units ? { type: "unit", unit: pointer.target } : { type: "block", block: pointer.target };
      },
      destroy() { pairs = pick = pointer = null; },
    };
  },
};
