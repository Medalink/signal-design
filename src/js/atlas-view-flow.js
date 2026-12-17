import { channels, columnPanel, contains, fitText, labelBackground, occupied, sampledWords, strokeAt, paintLabel } from "./atlas-paint.js";
import { clamp } from "./atlas-layout.js";

function wallLayout(index, width, height) {
  const { sectionList, charStart } = index;
  const split = index.divisions.length >= 2;
  const room = width >= 580;
  const outer = Math.round(width * (split ? room ? 0.165 : 0.065 : room ? 0.14 : 0.02));
  const inner = Math.round(width * (room ? 0.32 : 0.27));
  const span = inner - outer - 4;
  const top = split ? 59 : 43;
  const inset = !room && sectionList.length <= (height - top) / 60 ? 23 : 0;
  const boxes = [], regions = [];
  const size = s => charStart[s.start + s.count] - charStart[s.start];
  for (const right of [false, true]) {
    const sections = split ? sectionList.filter(s => (s.division !== index.divisions[0].id) === right) : sectionList;
    const total = sections.reduce((sum, s) => sum + size(s), 0);
    const available = height - top - 8 - sections.length * inset;
    const gap = Math.min(3, available * 0.1 / sections.length);
    const base = Math.min(30, available * 0.22 / sections.length);
    const remaining = available - base * sections.length - gap * (sections.length - 1);
    let y = top;
    for (const section of sections) {
      const h = base + remaining * size(section) / total;
      y += inset;
      const cols = clamp(Math.round(span / 17), 1, Math.max(1, Math.floor(section.count / h * 2)));
      const capacity = Math.ceil(section.count / cols);
      const slots = Math.max(1, Math.ceil(capacity * 2 / h));
      const rows = Math.ceil(capacity / slots);
      const box = {
        section, right, mirrored: !split && right, y, h, mid: y + h / 2, cols, slots, capacity, pitch: h / rows,
        x: right ? width - inner + 4 : outer, step: span / cols, span,
        edge: right ? width - inner : inner, outer: right ? width - outer : outer,
      };
      boxes.push(box);
      regions[section.index] ??= box;
      y += h + gap;
    }
  }
  return { boxes, regions, room, outer, inner, width, height, split, top, inset };
}

function point(box, unit) {
  const col = Math.floor(unit.position / box.capacity);
  const local = unit.position % box.capacity;
  const fraction = (local % box.slots + 0.5) / box.slots;
  return {
    x: box.x + (col + fraction) * box.step,
    y: box.y + (Math.floor(local / box.slots) + 0.5) * box.pitch,
  };
}

function* panels(ctx, host, layout, tokens, degree) {
  const { units } = host.index;
  for (const box of layout.boxes) {
    const { x, y, h, step, section, capacity, slots, pitch } = box;
    const ink = host.groupColor(section.group);
    ctx.fillStyle = ink;
    ctx.fillRect(box.right ? box.edge : box.edge - 3, y, 3, h);
    for (let col = 0; col < box.cols; col++) {
      const start = section.start + col * capacity;
      const n = Math.min(capacity, section.start + section.count - start);
      const left = x + (box.mirrored ? box.cols - col - 1 : col) * step + 1, w = step - 2;
      columnPanel(ctx, left, y, w, Math.ceil(n / slots) * pitch, tokens);
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.09;
      ctx.fillRect(left, y, w, Math.ceil(n / slots) * pitch);
      const line = clamp(pitch, 2, 4);
      const perUnit = Math.max(1, Math.floor((pitch - 5) / line));
      for (let j = 0; j < n; j += slots) {
        const unit = units[start + j];
        const top = y + j / slots * pitch + (pitch - perUnit * line) / 2;
        sampledWords(ctx, unit, degree[unit.index], left, top, w, h, y, line, perUnit);
      }
      ctx.globalAlpha = 1;
      yield;
    }
  }
}

function routes(index, layout) {
  const { links, units, unitSection } = index;
  const { regions, width, inner, split, outer } = layout;
  const ys = new Float32Array(units.length);
  for (const unit of units) {
    const box = regions[unitSection[unit.index]];
    ys[unit.index] = point(box, unit).y;
  }
  const side = u => regions[unitSection[u]];
  const kind = i => split ? Number(side(links.from[i]).right) + Number(side(links.to[i]).right) : 1;
  const left = i => split && side(links.from[i]).right ? links.to[i] : links.from[i];
  const gap = width - 2 * inner;
  function trace(path, i, detailed) {
    const a = links.from[i], b = links.to[i];
    if (split && side(a).right === side(b).right) {
      const box = side(a);
      const y = ys[a], z = ys[b];
      const reach = Math.min(outer * 1.2, 6 + Math.sqrt(Math.abs(z - y)) * (1.8 + (unitSection[a] + unitSection[b]) % 7 * 0.15));
      const bend = box.outer + (box.right ? reach : -reach);
      path.moveTo(detailed ? point(box, units[a]).x : box.outer, y);
      path.bezierCurveTo(bend, y, bend, z, detailed ? point(side(b), units[b]).x : box.outer, z);
      return;
    }
    const u = left(i), v = u === a ? b : a;
    const y = ys[u], z = ys[v];
    if (detailed || links.count <= 256) {
      const x = detailed ? point(side(u), units[u]).x : inner;
      const target = point(side(v), units[v]).x;
      const end = detailed ? (split ? target : width - target) : width - inner;
      path.moveTo(x, y);
      const bend = gap * (0.36 + (u * 13 + v * 7) % 11 * 0.028);
      path.bezierCurveTo(inner + bend, y, width - inner - bend, z, end, z);
      return;
    }
    const p = side(u), q = side(v);
    const sy = p.mid + (y - p.mid) * 0.24, ty = q.mid + (z - q.mid) * 0.24;
    const x = width - inner;
    path.moveTo(inner, y);
    path.bezierCurveTo(inner + gap * 0.08, y, inner + gap * 0.08, sy, inner + gap * 0.16, sy);
    path.bezierCurveTo(inner + gap * 0.46 + gap * 0.18 * q.mid / layout.height, sy,
      inner + gap * 0.54 - gap * 0.18 * p.mid / layout.height, ty, x - gap * 0.16, ty);
    path.bezierCurveTo(x - gap * 0.08, ty, x - gap * 0.08, z, x, z);
  }
  return { trace, kind, left, side };
}

function* density(ctx, index, layout, state, counts, colors, tokens) {
  const { width, height } = ctx.canvas;
  const ratio = ctx.getTransform().a;
  const { trace, kind, side, left } = layout.routes;
  const { links } = index;
  const image = ctx.getImageData(0, 0, width, height);
  const palette = new Map();
  function sample(color) {
    if (!palette.has(color)) palette.set(color, channels(color));
    return palette.get(color);
  }
  const ink = colors.map(sample), highlight = sample(tokens.fg);
  const sums = new Uint32Array(width * height * 4);
  let x, y, color;
  const pen = {
    moveTo(a, b) { x = a * ratio; y = b * ratio; },
    bezierCurveTo(a, b, c, d, e, f) {
      const sx = x, sy = y;
      const steps = Math.max(6, Math.ceil(Math.sqrt(Math.abs(e * ratio - x) + Math.abs(f * ratio - y))));
      for (let j = 1; j <= steps; j++) {
        const t = j / steps, s = 1 - t;
        const nextX = sx * s ** 3 + ratio * t * (3 * s * (s * a + t * c) + t * t * e);
        const nextY = sy * s ** 3 + ratio * t * (3 * s * (s * b + t * d) + t * t * f);
        const length = Math.ceil(Math.max(Math.abs(nextX - x), Math.abs(nextY - y)));
        const dx = (nextX - x) / length, dy = (nextY - y) / length;
        let px = x, py = y;
        for (let k = 0; k < length; k++) {
          const p = ((py | 0) * width + (px | 0)) * 4;
          sums[p] += color[0];
          sums[p + 1] += color[1];
          sums[p + 2] += color[2];
          sums[p + 3]++;
          px += dx;
          py += dy;
        }
        x = nextX;
        y = nextY;
      }
    },
  };
  for (let i = 0; i < links.count; i++) {
    if (state.linkVisible(i)) {
      const u = kind(i) === 1 ? left(i) : links.from[i];
      color = ink[side(u).section.index];
      trace(pen, i, false);
    }
    if ((i & 255) === 255) yield;
    if ((i & 65535) !== 65535 && i !== links.count - 1) continue;
    const out = image.data;
    const exposure = counts.map((n, k) => Math.min(1.4, height * (k === 1 ? 0.56 : 0.12) / n));
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const p = (row * width + col) * 4;
        const n = sums[p + 3];
        if (!n) continue;
        const zone = col < layout.outer * ratio ? 0 : col >= width - layout.outer * ratio ? 2 : 1;
        const power = n * exposure[zone];
        const glow = tokens.light ? 0 : clamp((power - 1.1) * 0.09, 0, 0.72);
        for (let c = 0; c < 3; c++) {
          const avg = sums[p + c] / n;
          out[p + c] = avg + (highlight[c] - avg) * glow;
        }
        out[p + 3] = 255 * (1 - Math.exp(-power));
      }
      if ((row & 31) === 31) yield;
    }
    ctx.putImageData(image, 0, 0);
  }
}

function* overview(ctx, host, layout, frame, counts, paths) {
  const { state, index, tokens } = frame;
  const { links } = index;
  const { left, kind, side, trace } = layout.routes;
  counts.fill(0);
  paths.length = 0;
  if (state.showLinks) {
    for (let i = 0; i < links.count; i++) {
      if (state.linkVisible(i)) counts[kind(i)]++;
      if ((i & 16383) === 16383) yield;
    }
  }
  yield* panels(ctx, host, layout, tokens, index.degrees(state.linkVisible).degree);
  const colors = index.sectionList.map(s => host.groupColor(s.group));
  const ratio = ctx.getTransform().a;
  ctx.lineWidth = 1 / ratio;
  const sparse = counts[0] + counts[1] + counts[2] <= 256;
  if (!state.showLinks) return;
  if (!sparse) {
    yield* density(ctx, index, layout, state, counts, colors, tokens);
    return;
  }
  for (let i = 0; i < links.count; i++) {
    if (state.linkVisible(i)) {
      const k = kind(i);
      ctx.strokeStyle = colors[side(k === 1 ? left(i) : links.from[i]).section.index];
      const path = new Path2D();
      trace(path, i, false);
      paths.push({ path, linkIndex: i });
      ctx.stroke(path);
    }
    if ((i & 1023) === 1023) yield;
  }
}

function headings(ctx, frame, layout, counts) {
  const { tokens, width, index } = frame;
  const { split, room } = layout;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const labels = split
    ? [index.divisions[0].label, index.t("crossing"), index.divisions.length > 2 ? index.t("otherDivisions") : index.divisions[1].label]
    : [index.t("from"), "", index.t("to")];
  for (let i = 0; i < 3; i++) {
    const x = width * (0.5 + (i - 1) * 0.33);
    const max = width * 0.33 - 5;
    ctx.fillStyle = tokens.fg;
    ctx.font = (room ? "600 17px " : "600 14px ") + tokens["font-sans"];
    const title = fitText(ctx, labels[i], max);
    paintLabel(ctx, title, x, 17);
    if (!split && i !== 1) continue;
    ctx.fillStyle = tokens["fg-muted"];
    ctx.font = "500 14px " + tokens["font-mono"];
    const n = index.number(counts[i]);
    const count = index.t("linkCount", counts[i]);
    const plain = ctx.measureText(n).width <= max ? n : index.compact(counts[i]);
    paintLabel(ctx, (room || !split) && ctx.measureText(count).width <= max ? count : plain, x, split ? 39 : 17);
  }
}

function marks(ctx, { state, tokens, index, width }, { routes, split }) {
  function each(unit, draw) {
    const box = routes.side(unit.index);
    const { x, y } = point(box, unit);
    draw(x, y, box);
    if (!split) draw(width - x, y, box);
  }
  const cutoff = index.units.length * state.progress;
  const offsets = new Map();
  for (const mark of state.marks) {
    if (mark.unit.index >= cutoff) continue;
    ctx.fillStyle = state.colors.get(mark.layerId) ?? tokens.accent;
    if (mark.type === "span") {
      const box = routes.side(mark.unit.index);
      const end = Math.min(box.section.count, mark.end + 1);
      for (let p = mark.unit.position; p < end;) {
        const size = Math.min(end - p, box.slots - p % box.capacity % box.slots, box.capacity - p % box.capacity);
        const { x, y } = point(box, index.units[box.section.start + p]);
        const w = box.step / box.slots;
        ctx.globalAlpha = mark.callout ? 0.65 : 0.38;
        ctx.fillRect(x - w / 2, y - box.pitch / 2, size * w, box.pitch);
        if (!split) ctx.fillRect(width - x + w / 2 - size * w, y - box.pitch / 2, size * w, box.pitch);
        p += size;
      }
      ctx.globalAlpha = 1;
    } else {
      each(mark.unit, (x, y, box) => {
        const size = box.pitch > 10 ? 6 : 1.7;
        let dx = 0;
        if (box.slots === 1 && mark.offset >= 0) {
          dx = (mark.offset / Math.max(1, mark.unit.length) - 0.5) * (box.step - size);
        } else if (box.pitch > 10) {
          dx = clamp(offsets.get(mark.unit) ?? 0, -box.step / 2 + size, box.step / 2 - size);
        }
        ctx.fillRect(x + dx - size / 2, y - size / 2, size, size);
      });
      if (routes.side(mark.unit.index).pitch > 10) {
        const d = offsets.get(mark.unit) ?? 0;
        offsets.set(mark.unit, d > 0 ? -d : 8 - d);
      }
    }
  }
}

function paint(ctx, host, layout, frame, counts, paths, preview) {
  const { state, tokens, index, width, height, focus } = frame;
  const { boxes, split, room, routes } = layout;
  const active = preview ?? focus;
  const labels = [], targets = [], strokes = [];
  const dense = focus?.links.length > 512;
  const layer = host.layer(dense ? focus : "flow", function* (c) {
    layout.emphasized = false;
    yield* overview(c, host, layout, frame, counts, paths);
    if (!dense) return;
    c.globalCompositeOperation = "destination-out";
    c.globalAlpha = 0.82;
    c.fillRect(0, 0, width, height);
    c.globalCompositeOperation = "source-over";
    layout.emphasized = true;
    for (let j = 0; j < focus.links.length; j++) {
      const i = focus.links[j];
      c.beginPath();
      routes.trace(c, i, true);
      c.strokeStyle = landingColor(i, focus);
      c.globalAlpha = Math.min(0.2, 5 / Math.sqrt(focus.links.length));
      c.stroke();
      if ((j & 31) === 31) yield;
    }
  });
  if (layer) {
    ctx.globalAlpha = active && !layout.emphasized ? 0.16 : 1;
    ctx.drawImage(layer, 0, 0, width, height);
    if (active && !layout.emphasized) {
      ctx.globalAlpha = 0.55;
      for (const x of [layout.outer, width - layout.inner]) {
        const w = layout.inner - layout.outer, scale = layer.width / width;
        ctx.drawImage(layer, x * scale, 0, w * scale, layer.height, x, 0, w, height);
      }
    }
    ctx.globalAlpha = 1;
  }
  headings(ctx, frame, layout, counts);
  function landingColor(i, selection) {
    const { from, to } = index.links;
    const first = selection.anchor.index;
    const other = from[i] >= first && from[i] < first + selection.units.length ? to[i] : from[i];
    return host.groupColor(routes.side(other).section.group);
  }
  if (!active) marks(ctx, frame, layout);
  if (state.hover?.type === "link") {
    const path = paths.find(p => p.linkIndex === state.hover.linkIndex)?.path;
    if (path) {
      ctx.strokeStyle = tokens.fg;
      ctx.lineWidth = 2;
      ctx.stroke(path);
    }
  }
  if (active) {
    const { anchor, neighbors, links } = active;
    const { to } = index.links;
    const stride = Math.max(1, Math.ceil(links.length / 512));
    const limit = layout.emphasized && !preview ? 0 : links.length;
    for (let j = 0; j < limit; j += stride) {
      const i = links[j];
      const path = new Path2D();
      routes.trace(path, i, true);
      ctx.strokeStyle = landingColor(i, active);
      ctx.lineWidth = state.hover?.linkIndex === i ? 3 : links.length > 100 ? 1 : 1.6;
      ctx.globalAlpha = Math.min(0.94, 5 / Math.sqrt(links.length / stride));
      ctx.stroke(path);
      strokes.push({ path, linkIndex: i });
    }
    ctx.globalAlpha = 1;
    function beacon(unit, main, linkIndex) {
      const box = routes.side(unit.index);
      let { x, y } = point(box, unit);
      if (!split && !main && to[linkIndex] === unit.index) x = width - x;
      const ink = host.groupColor(box.section.group);
      const size = main ? 7 : 4;
      function draw(x) {
        ctx.fillStyle = tokens.canvas;
        ctx.fillRect(x - size - 1, y - size / 2 - 1, size * 2 + 2, size + 2);
        ctx.fillStyle = ink;
        ctx.fillRect(x - size, y - size / 2, size * 2, size);
        ctx.fillStyle = tokens.fg;
        ctx.fillRect(x - size * 0.6, y - 1, size * 1.2, 2);
        targets.push({ x: x - size - 2, y: y - 4, w: size * 2 + 4, h: 8, item: { unit } });
      }
      draw(x);
      if (!split && main) draw(width - x);
    }
    for (const { unit, linkIndex } of neighbors.slice(0, links.length > 512 ? 12 : 128)) beacon(unit, false, linkIndex);
    beacon(anchor, true);
  }
  const names = new Set(active?.neighbors.map(n => n.unit.sectionId));
  const selected = active?.anchor.sectionId;
  const ordered = active ? [...boxes].sort((a, b) => Number(b.section.id === selected) - Number(a.section.id === selected)) : boxes;
  ctx.textBaseline = "middle";
  for (const box of ordered) {
    const { section, mid, right, h } = box;
    const hot = section.id === selected || section.id === state.hover?.unit.sectionId;
    const landing = names.has(section.id);
    if (hot) {
      ctx.strokeStyle = tokens.fg;
      ctx.lineWidth = 1;
      ctx.strokeRect(box.x, box.y, box.span, h);
    }
    if (!hot && !landing && h < 20) continue;
    if (active && split && !hot && !landing) continue;
    const name = section.shortTitle ?? section.title;
    ctx.font = (hot ? "600 14px " : "500 14px ") + tokens["font-sans"];
    const w = Math.ceil(ctx.measureText(name).width) + 8;
    if (w > layout.inner - 1) continue;
    const align = room ? Math.max(1, layout.outer - w - (split ? 35 : 10)) : 1;
    const x = right ? width - w - align : align;
    const center = layout.inset ? box.y - layout.inset : mid - 11;
    const shifts = active && !room && !layout.inset ? [0, -8, 8, -16, 16, -24, 24, -32, 32] : [0];
    const stationary = hot && (preview ? state.hover : state.selection)?.type === "section";
    const y = shifts.map(d => clamp(center + d, layout.top, height - 22)).find(top =>
      Math.abs(top - center) <= Math.max(h / 2, 16) &&
      !labels.some(b => b.right === right && Math.abs(b.y - top) < 23) &&
      (stationary || !occupied(targets, { x, y: top, w, h: 22 })));
    if (y === undefined) continue;
    labelBackground(ctx, { x, y, w, h: 22 }, tokens.canvas);
    ctx.textAlign = "center";
    ctx.fillStyle = hot || landing ? tokens.fg : tokens["fg-muted"];
    paintLabel(ctx, name, x + w / 2, y + 11);
    labels.push({ x, y, w, h: 22, right, item: { type: "section", unit: section.anchor } });
  }
  return (x, y) => {
    const hit = b => contains(b, x, y, true);
    const target = labels.find(hit) ?? targets.findLast(hit);
    if (target) return target.item;
    for (const box of boxes) {
      if (y < box.y || y >= box.y + box.h || x < box.x || x >= box.x + box.span) continue;
      const u = (x - box.x) / box.step;
      const col = box.mirrored ? box.cols - 1 - Math.floor(u) : Math.floor(u);
      const row = Math.floor((y - box.y) / box.pitch);
      const local = Math.floor((u - Math.floor(u)) * box.slots);
      const slot = box.mirrored ? box.slots - 1 - local : local;
      const pos = col * box.capacity + Math.min(box.capacity - 1, row * box.slots + slot);
      return pos < box.section.count ? { unit: index.units[box.section.start + pos] } : null;
    }
    const line = strokeAt(ctx, paths, x, y) ?? strokeAt(ctx, strokes, x, y);
    return line ? { type: "link", linkIndex: line.linkIndex } : null;
  };
}

export const flowView = {
  id: "flow",
  create(host) {
    const counts = [0, 0, 0], paths = [];
    let layout, pick;
    return {
      camera: null,
      resize(width, height) {
        layout = wallLayout(host.index, width, height);
        layout.routes = routes(host.index, layout);
        pick = null;
      },
      paint(ctx, frame) {
        const preview = frame.state.hover?.type === "link" ? null : frame.hoverFocus;
        pick = paint(ctx, host, layout, frame, counts, paths, preview);
      },
      pick(x, y) { return pick?.(x, y) ?? null; },
      destroy() { layout = pick = null; },
    };
  },
};
