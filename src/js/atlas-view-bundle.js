import { contains, glow, labelBackground, leaderLine, microText, occupied, overlaps, strokeAt, paintLabel } from "./atlas-paint.js";
import { atlasScale, clamp } from "./atlas-layout.js";

function projection(index, width, height) {
  const { column, row } = atlasScale(index, width, height, 1);
  const w = column * 0.86;
  const left = col => 12 + col * column + (column - w) / 2;
  const top = unit => 20 + unit.row * row;
  const spread = row < 9 ? 0.8 : 0.36;
  const points = index.units.map(unit => ({
    x: left(unit.col) + w * (0.5 + spread * ((index.charStart[unit.index] % 101) / 101 - 0.5)),
    y: top(unit) + row / 2,
  }));
  function center({ start, count }) {
    let x = 0, y = 0;
    for (let i = start; i < start + count; i++) {
      x += points[i].x;
      y += points[i].y;
    }
    return { x: x / count, y: y / count };
  }
  return { column, row, w, left, top, points, blocks: index.blocks.map(center), knots: index.sectionList.map(center) };
}

function trunk(path, a, b, height, start, end, target) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const rise = dx > 0 ? -Math.min(dx * 0.32, Math.min(a.y, b.y) - 12)
    : Math.min(-dx * 0.32, height - 12 - Math.max(a.y, b.y));
  const side = Math.abs(dx) < 10 ? Math.min(32, Math.abs(dy) * 0.2) * (dy > 0 ? 1 : -1) : 0;
  const x1 = dx * 0.32 + side, y1 = dy * 0.18 + rise;
  const x2 = -dx * 0.32 + side, y2 = -dy * 0.18 + rise;
  if (start) path.bezierCurveTo(start.x, start.y, a.x - x1 * 0.15, a.y - y1 * 0.15, a.x, a.y);
  path.bezierCurveTo(a.x + x1, a.y + y1, b.x + x2, b.y + y2, b.x, b.y);
  if (end) path.bezierCurveTo(b.x - x2 * 0.15, b.y - y2 * 0.15, end.x, end.y, target.x, target.y);
}

function root(path, point, block, knot) {
  const x = knot.x + (block.x - knot.x) * 0.85, y = knot.y + (block.y - knot.y) * 0.85;
  path.moveTo(point.x, point.y);
  path.bezierCurveTo(block.x, block.y, x, y, knot.x, knot.y);
}

function route(index, layout, height, i) {
  const { points, blocks, knots } = layout;
  const u = index.links.from[i], v = index.links.to[i];
  const p = points[u], q = points[v];
  const a = knots[index.unitSection[u]], b = knots[index.unitSection[v]];
  const c = blocks[index.unitBlock[u]], d = blocks[index.unitBlock[v]];
  const path = new Path2D();
  path.moveTo(p.x, p.y);
  if (p === q) {
    const bend = Math.min(26, layout.w * 0.45);
    path.bezierCurveTo(p.x + bend, p.y - 24, p.x + bend, p.y + 24, p.x, p.y);
  } else if (a === b) {
    const bend = Math.min(32, layout.w * 0.3);
    path.bezierCurveTo(c.x + bend, c.y, a.x + bend, a.y, a.x, a.y);
    path.bezierCurveTo(a.x - bend, a.y, d.x - bend, d.y, q.x, q.y);
  } else trunk(path, a, b, height, c, d, q);
  return path;
}

function* bundles(ctx, frame, layout, colors) {
  const { index, state, height, width, tokens } = frame;
  const { links, unitSection, unitBlock } = index;
  const { points, blocks, knots, trunks, paths } = layout;
  const roots = new Map();
  let visible = 0;
  for (let i = 0; i < links.count; i++) {
    if (state.linkVisible(i)) {
      const u = links.from[i], v = links.to[i];
      const a = unitSection[u], b = unitSection[v], color = colors[a];
      trunks[a].set(b, (trunks[a].get(b) ?? 0) + 1);
      if (!roots.has(color)) roots.set(color, new Map());
      const ends = roots.get(color);
      ends.set(u, (ends.get(u) ?? 0) + 1);
      ends.set(v, (ends.get(v) ?? 0) + 1);
      visible++;
    }
    if ((i & 2047) === 2047) yield;
  }
  if (!visible) return;
  if (visible < 160) {
    ctx.lineWidth = 1.8;
    for (let i = 0; i < links.count; i++) {
      if (state.linkVisible(i)) {
        const path = route(index, layout, height, i);
        ctx.strokeStyle = colors[unitSection[links.from[i]]];
        ctx.stroke(path);
        paths.push({ path, item: { type: "link", linkIndex: i } });
      }
      if ((i & 127) === 127) yield;
    }
    for (const [color, ends] of roots) {
      ctx.fillStyle = color;
      for (const unit of ends.keys()) {
        const { x, y } = points[unit];
        ctx.fillRect(x - 4, y - 2, 8, 4);
      }
    }
    return;
  }

  const exposure = clamp(Math.sqrt(width * height) / visible, 0.001, 0.22);
  let n = 0;
  ctx.lineWidth = 0.85;
  for (const [color, ends] of roots) {
    ctx.strokeStyle = "color-mix(in srgb, " + color + " 78%, " + tokens.canvas + ")";
    for (const [unit, count] of ends) {
      const p = points[unit];
      ctx.globalAlpha = Math.min(0.7, 0.01 + count * exposure * 1.6);
      ctx.beginPath();
      root(ctx, p, blocks[unitBlock[unit]], knots[unitSection[unit]]);
      ctx.stroke();
      if (++n % 64 === 0) yield;
    }
  }
  for (const [i, destinations] of trunks.entries()) {
    const a = knots[i];
    ctx.strokeStyle = colors[i];
    for (const [j, count] of destinations) {
      if (i === j) continue;
      ctx.globalAlpha = 0.01 + 0.75 * (1 - Math.exp(-count * exposure * 0.9));
      ctx.lineWidth = 0.68 + Math.min(1.6, Math.sqrt(count * exposure) * 0.72);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      trunk(ctx, a, knots[j], height);
      ctx.stroke();
      if (++n % 64 === 0) yield;
    }
  }
  ctx.globalAlpha = 1;
}

function* background(ctx, frame, layout, colors) {
  const { index, state, tokens, height } = frame;
  const { left, top, w, row } = layout;
  layout.trunks = index.sectionList.map(() => new Map());
  layout.paths = [];
  for (const section of index.sectionList) {
    ctx.fillStyle = colors[section.index];
    for (const { unit, size } of section.slices) {
      ctx.globalAlpha = 0.056;
      ctx.fillRect(left(unit.col), top(unit), w, size * row);
      ctx.save();
      ctx.beginPath();
      ctx.rect(left(unit.col), top(unit), w, size * row);
      ctx.clip();
      const ink = "color-mix(in srgb, " + colors[section.index] + " 73%, " + tokens.canvas + ")";
      microText(ctx, index, unit.col, left(unit.col), 20, w, row, height, tokens, 1, [], () => ink);
      ctx.restore();
      ctx.globalAlpha = 0.6;
      ctx.fillRect(left(unit.col), top(unit), w, 2);
      yield;
    }
  }
  ctx.globalAlpha = 1;
  if (state.showLinks) yield* bundles(ctx, frame, layout, colors);
}

function individual(ctx, frame, layout, colors, i, paths) {
  const { index, focus, width, height } = frame;
  const u = index.links.from[i], v = index.links.to[i];
  const outgoing = u >= focus.anchor.index && u < focus.anchor.index + focus.units.length;
  const from = outgoing ? u : v, to = outgoing ? v : u;
  const a = layout.points[from], b = layout.points[to];
  const dx = b.x - a.x, dy = b.y - a.y;
  const bow = Math.min(100, Math.hypot(dx, dy) * 0.38);
  const rise = dy > 0 ? -Math.min(bow, a.y - 8) : Math.min(bow, height - a.y - 8);
  const bend = Math.abs(dx) < 24 ? (a.x > width / 2 ? -1 : 1) * Math.max(14, bow * 0.5) : 0;
  const path = paths ? new Path2D() : ctx;
  if (!paths) ctx.beginPath();
  path.moveTo(a.x, a.y);
  path.bezierCurveTo(a.x + dx * 0.26 + bend, a.y + dy * 0.16 + rise, b.x - dx * 0.25 + bend, b.y + rise, b.x, b.y);
  ctx.strokeStyle = colors[index.unitSection[to]];
  if (paths) {
    ctx.stroke(path);
    paths.push({ path, item: { type: "link", linkIndex: i } });
  } else ctx.stroke();
}

function* largeFocus(ctx, frame, layout, colors) {
  const { index, focus } = frame;
  ctx.lineWidth = 0.85;
  ctx.globalAlpha = 0.036;
  let n = 0;
  for (const i of focus.links) {
    individual(ctx, frame, layout, colors, i);
    if (++n % 32 === 0) yield;
  }
  ctx.globalAlpha = 1;
  for (const { unit } of focus.neighbors) {
    const { x, y } = layout.points[unit.index];
    ctx.fillStyle = colors[index.unitSection[unit.index]];
    ctx.fillRect(x - 1.5, y - 1, 3, 2);
    if (++n % 512 === 0) yield;
  }
}

function paint(ctx, frame, host, layout) {
  const { index, state, focus, tokens, width, height } = frame;
  const { row, column, w, top, left, points, knots } = layout;
  const colors = index.sectionList.map(section => host.groupColor(section.group));
  const preview = state.hover?.type === "section" ? index.unitSection[state.hover.unit.index] : null;
  const large = focus && focus.links.length > 512;
  const image = host.layer(large ? focus : "bundle", function* (layer) {
    yield* background(layer, frame, layout, colors);
    if (large) {
      layer.fillStyle = tokens.canvas;
      layer.globalAlpha = 0.58;
      layer.fillRect(0, 0, width, height);
      yield* largeFocus(layer, frame, layout, colors);
    }
  });
  if (image) {
    ctx.globalAlpha = large ? 0.52 : focus ? 0.32 : preview != null ? 0.42 : 1;
    ctx.drawImage(image, 0, 0, width, height);
    ctx.globalAlpha = 1;
  }

  const labels = [], targets = [], landings = [];
  const paths = focus ? [] : layout.paths;
  function tag(text, item, x, y, ink, main = false) {
    ctx.font = (main ? "600 16px " : "500 14px ") + tokens["font-sans"];
    ctx.textBaseline = "middle";
    const size = Math.ceil(ctx.measureText(text).width) + 12;
    if (size > width - 6) return;
    const offsets = main
      ? [[0, -26], [0, 26], [-size / 2 - 12, 0], [size / 2 + 12, 0], [0, -52], [0, 52], [0, -80], [0, 80]]
      : [[0, -26], [0, 26], [0, -52], [0, 52]];
    for (const [dx, dy] of offsets) {
      const box = {
        x: clamp(Math.round(x + dx - size / 2), 3, width - size - 3),
        y: clamp(Math.round(y + dy - 12), 2, height - 26),
        w: size, h: 24, item,
      };
      if (occupied(labels, box, 4) || landings.some(b => overlaps(b, box, 4) && (!main || Math.abs(dy) < 80 || b.item.unit === item.unit))) continue;
      if (main && (dx || Math.abs(dy) > 26)) {
        leaderLine(ctx, x, y, clamp(x, box.x, box.x + size), clamp(y, box.y, box.y + 24), ink);
      }
      labelBackground(ctx, box, tokens.canvas);
      ctx.fillStyle = main ? tokens.fg : tokens["fg-muted"];
      paintLabel(ctx, text, box.x + 6, box.y + 12);
      labels.push(box);
      return;
    }
  }
  function target(point, item, size) {
    return { x: point.x - size / 2, y: point.y - size / 2, w: size, h: size, item };
  }

  for (const mark of state.marks) {
    if (mark.unit.index >= state.progress * index.units.length) continue;
    ctx.fillStyle = state.colors.get(mark.layerId) ?? tokens.accent;
    ctx.globalAlpha = focus ? 0.18 : mark.callout || state.query ? 0.86 : 0.56;
    if (mark.type === "span") {
      for (const { unit, size } of mark.parts) {
        const x = left(unit.col), y = top(unit), h = Math.max(3, row * size);
        ctx.fillRect(x, y, Math.min(w, 3), h);
        if (!focus) targets.push({ x, y, w: 4, h, item: mark });
      }
    } else {
      const x = mark.offset >= 0 ? left(mark.unit.col) + w * mark.offset / Math.max(1, mark.unit.length) : points[mark.unit.index].x;
      const y = points[mark.unit.index].y;
      const size = row < 9 ? 2.5 : 13;
      ctx.fillRect(x - size / 2, y - size / 4, size, size / 2);
      if (!focus) targets.push(target({ x, y }, mark, size + 2));
    }
  }
  ctx.globalAlpha = 1;

  if (focus) {
    const prominent = large ? focus.neighbors.slice(0, 8).map(n => n.linkIndex) : focus.links;
    ctx.lineWidth = prominent.length < 15 ? 2 : 1.3;
    ctx.globalAlpha = 0.8;
    for (const i of prominent) individual(ctx, frame, layout, colors, i, paths);
    ctx.globalAlpha = 1;
    function beacon(unit, main) {
      const p = points[unit.index];
      const ink = colors[index.unitSection[unit.index]];
      const size = main ? 16 : 10;
      ctx.globalAlpha = tokens.light ? 0.27 : 0.58;
      glow(ctx, p.x, p.y, size * 1.4, ink);
      ctx.fillStyle = ink;
      ctx.globalAlpha = 1;
      ctx.fillRect(p.x - size / 2, p.y - 2, size, 4);
      ctx.fillStyle = tokens.fg;
      ctx.fillRect(p.x - size / 3, p.y - 1, size * 2 / 3, 2);
      const box = target(p, { type: "unit", unit }, size);
      landings.push(box);
      targets.push(box);
    }
    for (const { unit } of large ? focus.neighbors.slice(0, 32) : focus.neighbors) beacon(unit, false);
    beacon(focus.anchor, true);
    for (const unit of [focus.anchor, ...focus.neighbors.slice(0, width < 450 ? 2 : 5).map(n => n.unit)]) {
      const { x, y } = points[unit.index];
      tag(host.reference(unit), { type: "unit", unit }, x, y, colors[index.unitSection[unit.index]], unit === focus.anchor);
    }
  } else {
    if (preview != null && layout.paths.length) {
      for (const { path, item } of layout.paths) {
        const a = index.unitSection[index.links.from[item.linkIndex]];
        const b = index.unitSection[index.links.to[item.linkIndex]];
        if (a !== preview && b !== preview) continue;
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = colors[a];
        ctx.stroke(path);
      }
    } else if (preview != null) {
      for (const [i, destinations] of layout.trunks.entries()) {
        for (const [j, count] of destinations) {
          if (i !== preview && j !== preview || i === j) continue;
          const a = knots[i], b = knots[j];
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          trunk(ctx, a, b, height);
          ctx.lineWidth = 0.8 + Math.log1p(count) * 0.22;
          ctx.strokeStyle = colors[i];
          ctx.globalAlpha = Math.min(0.88, 0.26 + Math.log1p(count) * 0.09);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    for (const section of index.sectionList) {
      const i = section.index, p = knots[i];
      const size = i === preview ? 9 : row < 9 ? 3 : 6;
      ctx.fillStyle = colors[i];
      ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      const box = target(p, { type: "section", unit: section.anchor }, row < 9 ? 10 : 16);
      landings.push(box);
      targets.push(box);
    }
    for (const section of index.bySize) {
      if (labels.length >= width / 85 + 2) break;
      const { unit, size } = section.slices.reduce((a, b) => a.size >= b.size ? a : b);
      const y = top(unit) + size * row / 2 <= height / 2 ? top(unit) : top(unit) + size * row;
      if (row < 9 && y > 40 && y < height - 40) continue;
      tag(section.shortTitle ?? section.title, { type: "section", unit: section.anchor }, left(unit.col) + w / 2, y, section.index === preview ? tokens.fg : tokens["fg-muted"]);
    }
    if (preview != null && !labels.some(b => b.item.unit === index.sectionList[preview].anchor)) {
      const section = index.sectionList[preview];
      tag(section.title, { type: "section", unit: section.anchor }, knots[preview].x, knots[preview].y, tokens.fg, true);
    }
  }
  if (state.hover && preview == null) {
    const { unit, linkIndex } = state.hover;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tokens.fg;
    if (linkIndex != null) {
      const hovered = paths.find(b => b.item.linkIndex === linkIndex);
      if (hovered) ctx.stroke(hovered.path);
    } else {
      ctx.strokeRect(left(unit.col), points[unit.index].y - Math.max(2, row / 2), w, Math.max(4, row));
      if (!labels.some(b => b.item.unit === unit && b.item.type !== "section")) {
        tag(host.reference(unit), state.hover, points[unit.index].x, points[unit.index].y, tokens.fg);
      }
    }
  }
  return (x, y) => {
    const inside = b => contains(b, x, y, true);
    const hit = labels.find(inside) ?? targets.findLast(inside);
    if (hit) return hit.item;
    if (paths.length) {
      const path = strokeAt(ctx, paths, x, y, 6);
      if (path) return path.item;
    }
    const col = Math.floor((x - 12) / column), r = Math.floor((y - 20) / row);
    if (col < 0 || col >= index.columns || r < 0 || r >= index.rows) return null;
    const unit = index.units[col * index.rows + r];
    return unit ? { type: "unit", unit } : null;
  };
}

export const bundleView = {
  id: "bundle",
  create(host) {
    let layout, pick;
    return {
      camera: null,
      resize(width, height) {
        layout = projection(host.index, width, height);
        pick = null;
      },
      paint(ctx, frame) { pick = paint(ctx, frame, host, layout); },
      pick(x, y) { return pick?.(x, y) ?? null; },
      destroy() { layout = pick = null; },
    };
  },
};
