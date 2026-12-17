import { columnPanel, contains, glowSprite, labelBackground, leaderLine, mapSections, microText, occupied, readingColumn, readingPoint, strokeAt, wordMarks, paintLabel } from "./atlas-paint.js";
import { atlasScale, clamp } from "./atlas-layout.js";
import { wallCamera } from "./atlas-wall-camera.js";


function* texture(ctx, index, tokens, left, top, width, pitch) {
  const { rows, units, charStart } = index;
  ctx.fillStyle = tokens.fg;
  for (let col = 0; col < index.columns; col++) {
    const first = col * rows, end = Math.min(first + rows, units.length);
    const lineCount = Math.max(1, Math.floor((end - first) * pitch / 2.5));
    const perLine = Math.max(1, Math.ceil((charStart[end] - charStart[first]) / lineCount));
    const x = left(col);
    let previous = -1;
    for (let i = first; i < end; i++) {
      const offset = charStart[i] - charStart[first];
      previous = wordMarks(ctx, units[i], x, top, width, perLine, 2.5, 1.35, offset, previous);
      if ((i & 63) === 63) yield;
    }
  }
}

function paintWall(ctx, frame, host, camera, sprites) {
  const { index, width, height, tokens, state, focus } = frame;
  const { column, row, reading, anchor } = atlasScale(index, width, height, camera.zoom);
  const ox = width / 2 - camera.x * column;
  const oy = anchor - camera.y * row;
  const gutter = Math.min(36, Math.max(2, column * 0.14));
  const w = column - gutter;
  const boxes = new Map(), targets = [], labels = [], obstacles = [];
  const overview = camera.zoom < 2.6;
  const dense = row < 9;
  const left = col => ox + col * column + gutter / 2;
  const visible = (x, y, dx, dy) => x + dx >= 0 && x < width && y + dy >= 0 && y < height;
  const rect = unit => boxes.get(unit) ?? { x: left(unit.col), y: oy + unit.row * row, w, h: row };
  const color = item => state.colors.get(item.layerId) ?? tokens.accent;
  const point = (unit, fraction = 0.5) => {
    const box = rect(unit);
    return { x: box.x + box.w * fraction, y: box.y + box.h / 2 };
  };
  function glow(x, y, radius, ink, alpha) {
    if (!sprites.has(ink)) sprites.set(ink, glowSprite(ink));
    ctx.globalAlpha = tokens.light ? alpha * 0.65 : alpha;
    ctx.globalCompositeOperation = tokens.light ? "source-over" : "lighter";
    ctx.drawImage(sprites.get(ink), x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  function tag(text, item, x, y, ink, strong = false) {
    if (!visible(x, y, 1, 1)) return;
    ctx.font = (strong ? "600 16px " : "500 14px ") + tokens["font-sans"];
    ctx.textBaseline = "middle";
    const tw = Math.ceil(ctx.measureText(text).width) + 12;
    if (tw > width - 8) return;
    for (const dy of strong ? [0, 27, -27, 54, -54] : [0]) {
      for (const dx of strong ? [11, -tw - 11] : [-3]) {
        const box = { x: clamp(Math.round(x + dx), 3, width - tw - 3), y: clamp(Math.round(y + dy - 12), 3, height - 27), w: tw, h: 24, item };
        if (strong && (box.x < x + 6 && box.x + tw > x - 6) && Math.abs(box.y + 12 - y) < 18) continue;
        if (occupied(labels, box, 3) || !strong && occupied(obstacles, box, 3)) continue;
        if (strong) leaderLine(ctx, x, y, clamp(x, box.x, box.x + tw), box.y + 12, ink, tokens.canvas);
        labelBackground(ctx, box, tokens.canvas);
        ctx.fillStyle = strong ? tokens.fg : tokens["fg-muted"];
        paintLabel(ctx, text, box.x + 6, box.y + 12);
        labels.push(box);
        targets.push(box);
        return;
      }
    }
  }

  ctx.textBaseline = "alphabetic";
  for (let col = 0; col < index.columns; col++) {
    const x = left(col);
    if (!visible(x, 0, w, height)) continue;
    if (overview) {
      columnPanel(ctx, x, oy, w, Math.min(index.rows, index.units.length - col * index.rows) * row, tokens);
    }
    if (reading < 1 && (!dense || camera.zoom !== 1)) microText(ctx, index, col, x, oy, w, row, height, tokens, camera.zoom, targets);
    if (reading && Math.min(width, x + w) - Math.max(0, x) > 36) {
      readingColumn(ctx, { ...state, index, tokens, camera, height, textOf: host.textOf, statusOf: host.statusOf, waitForText: host.waitForText }, col, x, w, reading, anchor, boxes);
    }
  }
  const passed = mark => state.progress >= 1 || mark.unit.index < index.units.length * state.progress;
  if (!focus || !overview) {
    for (const mark of state.marks) {
      if (mark.type !== "span" || !passed(mark)) continue;
      for (const part of mark.parts) {
        const start = rect(part.unit);
        const end = rect(index.at(part.unit.col, part.unit.row + part.size - 1));
        const size = Math.max(3, end.y + end.h - start.y);
        if (!visible(start.x, start.y, w, size)) continue;
        const box = { x: start.x, y: start.y, w, h: size, item: mark };
        ctx.fillStyle = color(mark);
        ctx.globalAlpha = reading ? 0.1 : mark.callout ? 0.96 : 0.65;
        ctx.fillRect(start.x, start.y, w, size);
        ctx.globalAlpha = 1;
        targets.push(box);
        obstacles.push(box);
        if (mark.callout && !reading) {
          ctx.strokeStyle = tokens.fg;
          ctx.strokeRect(start.x - 1, start.y - 1, w + 2, size + 2);
        }
      }
    }
  }
  if (dense && camera.zoom === 1) {
    const bitmap = host.layer("words", layer => texture(layer, index, tokens, left, oy, w, row));
    if (bitmap) ctx.drawImage(bitmap, 0, 0, width, height);
  }
  if (overview) {
    for (const section of index.sectionList) {
      ctx.fillStyle = host.groupColor(section.group);
      for (const part of section.slices) {
        const r = rect(part.unit);
        ctx.fillRect(r.x, r.y, w, dense ? 2 : 3);
      }
    }
    if (focus) {
      ctx.fillStyle = tokens.canvas;
      ctx.globalAlpha = 0.52;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }
    ctx.font = "500 14px " + tokens["font-sans"];
    ctx.fillStyle = tokens["fg-muted"];
    for (const division of index.divisions) {
      const tw = ctx.measureText(division.label).width;
      const x = Math.min(width - tw - 5, left(division.sections[0].anchor.col));
      const box = { x, y: 0, w: tw, h: 18 };
      if (x < 0 || occupied(labels, box, 3) || oy < 18) continue;
      paintLabel(ctx, division.label, x, 14);
      labels.push(box);
    }
  }
  if (!focus || !overview) {
    for (const mark of state.marks) {
      if (mark.type !== "hit" || !passed(mark)) continue;
      const box = rect(mark.unit);
      if (!visible(box.x, box.y, w, box.h) || reading && !boxes.has(mark.unit)) continue;
      const fraction = mark.offset >= 0 ? mark.offset / Math.max(1, mark.unit.length) : 0.5;
      const x = reading ? box.x - 5 : box.x + 1 + (w - 2) * fraction;
      const y = reading ? box.bodyY ?? box.y : box.y + box.h / 2;
      const size = reading ? 3 : dense ? 3.5 : clamp(w * 0.14, 6, 18);
      const h = reading ? box.bodyHeight ?? 3 : dense ? 1.6 : 3;
      const ink = color(mark);
      if (!reading) glow(x, y, dense ? Math.min(6, w * 0.65) : 19, ink, dense ? 0.7 : 0.85);
      ctx.fillStyle = dense && !tokens.light ? tokens.fg : ink;
      ctx.fillRect(x - size / 2, reading ? y : y - h / 2, size, h);
      const target = { x: x - size / 2 - 2, y: y - 3, w: size + 4, h: h + 6, item: mark };
      targets.push(target);
      if (overview) obstacles.push(target);
    }
  }

  function curve(a, b, ink, alpha, linkIndex) {
    const path = new Path2D();
    path.moveTo(a.x, a.y);
    const bend = (b.y - a.y) * 0.42;
    const offset = a.x === b.x ? Math.min(w * 0.45, 36) : 0;
    path.bezierCurveTo(a.x + offset, a.y + bend, b.x + offset, b.y - bend, b.x, b.y);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = alpha;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
    targets.push({ path, item: { type: "link", linkIndex } });
  }

  if (!reading && focus) {
    const home = point(focus.anchor);
    const shown = focus.neighbors.slice(0, 256);
    for (const { unit, linkIndex } of shown) {
      curve(home, point(unit), tokens.accent, shown.length > 60 ? 0.12 : 0.36, linkIndex);
    }
    const refs = [];
    function beacon(unit, ink, main, label) {
      const { x, y } = point(unit);
      if (!visible(x, y, 1, 1)) return;
      glow(x, y, main ? 27 : 16, ink, 0.83);
      ctx.fillStyle = tokens.light ? ink : tokens.fg;
      ctx.fillRect(x - 5, y - 1.5, 10, 3);
      const item = { type: "unit", unit };
      const box = { x: x - 8, y: y - 6, w: 16, h: 12, item };
      if (label && overview) {
        ctx.strokeStyle = ink;
        ctx.strokeRect(box.x, box.y, box.w, box.h);
        refs.push({ unit, item, x, y, ink });
      }
      obstacles.push(box);
      targets.push(box);
    }
    shown.forEach(({ unit }, i) => beacon(unit, tokens.accent, false, i < (width > 480 ? 5 : 2)));
    beacon(focus.anchor, tokens["chart-drop"], true, true);
    const main = refs.pop();
    if (main) refs.unshift(main);
    for (const { unit, item, x, y, ink } of refs) tag(host.reference(unit), item, x, y, ink, true);
  } else if (!reading && state.showLinks && index.links.count <= 128) {
    for (let i = 0; i < index.links.count; i++) {
      if (!state.linkVisible(i)) continue;
      const a = index.units[index.links.from[i]], b = index.units[index.links.to[i]];
      const layer = index.layers[index.links.layer[i]];
      curve(point(a), point(b), state.colors.get(layer?.id) ?? tokens.accent, 0.68, i);
    }
  }

  const highlight = state.hover?.unit ?? focus?.anchor;
  if (highlight && reading >= 0.5 && boxes.has(highlight)) {
    const box = boxes.get(highlight);
    ctx.fillStyle = tokens.accent;
    ctx.fillRect(Math.round(box.x) - 10, Math.round(box.bodyY), 2, Math.round(box.bodyHeight));
  } else if (highlight && (!overview || state.hover)) {
    const box = rect(highlight);
    ctx.strokeStyle = tokens.fg;
    ctx.strokeRect(box.x - 1, box.y - 1, w + 2, Math.max(3, box.h));
  }

  if (overview) {
    for (const section of mapSections(index, width)) {
      const { x, y } = rect(section.anchor);
      tag(section.shortTitle ?? section.title, { type: "section", unit: section.anchor }, x, y + 16, tokens["fg-muted"]);
    }
  }
  if (state.progress < 1) {
    const beam = state.progress * width;
    ctx.fillStyle = tokens["chart-1"];
    ctx.fillRect(Math.round(beam), 0, 1, height);
  }

  const world = (x, y) => readingPoint(boxes, (x - ox) / column, y, oy, row);

  function pick(x, y) {
    const target = targets.findLast(b => !b.path && contains(b, x, y, true)) ?? strokeAt(ctx, targets, x, y);
    if (target && (!reading || target.item.type !== "span")) return target.item;
    const p = world(x, y);
    if (p.x < 0 || p.x >= index.columns || p.y < 0 || p.y >= index.rows) return null;
    const unit = index.at(p.x, p.y);
    return { type: "unit", unit };
  }
  return { pick, world, boxes, centerY: reading === 1 ? world(width / 2, anchor).y : camera.y };
}

export const wallView = {
  id: "wall",
  create(host) {
    const camera = wallCamera(host);
    const sprites = new Map();
    let projection;
    return {
      camera, readable: true,
      resize(w, h) { camera.resize(w, h); projection = null; },
      paint(ctx, frame) {
        const view = camera.frame(frame.width, frame.height, frame.now);
        projection = paintWall(ctx, frame, host, view, sprites);
        camera.project(projection);
      },
      showing(unit) { return projection?.boxes.has(unit); },
      pick(x, y) { return projection?.pick(x, y) ?? null; },
      destroy() { sprites.clear(); },
    };
  },
};
