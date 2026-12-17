import { colorRamp, contains, glowSprite, labelBackground, microText, occupied, overlaps, readingColumn, readingPoint, wordMarks, paintLabel } from "./atlas-paint.js";
import { atlasScale, clamp } from "./atlas-layout.js";
import { wallCamera } from "./atlas-wall-camera.js";

function* density(index, state, focus, result) {
  const { units, links, blocks, unitBlock } = index;
  const levels = focus ? new Uint32Array(units.length) : index.degrees(state.linkVisible).degree;
  const totals = new Uint32Array(blocks.length);
  const hottest = new Int32Array(blocks.length).fill(-1);
  let max = 0, min = Infinity, second = 0;
  if (focus) {
    for (const { unit } of focus.neighbors) levels[unit.index] = 2;
    for (const unit of focus.units) levels[unit.index] = 3;
    let edges = 0;
    for (const { unit } of focus.neighbors) {
      for (const i of index.linksOf(unit.index)) {
        if (++edges % 2048 === 0) yield;
        if (!state.linkVisible(i)) continue;
        const other = links.from[i] === unit.index ? links.to[i] : links.from[i];
        if (!levels[other]) {
          levels[other] = 1;
          second++;
        }
      }
    }
    for (const i of focus.links) {
      if (++edges % 2048 === 0) yield;
      const a = unitBlock[links.from[i]], b = unitBlock[links.to[i]];
      totals[a]++;
      if (a !== b) totals[b]++;
    }
  }
  for (let i = 0; i < levels.length; i++) {
    if ((i & 4095) === 4095) yield;
    const b = unitBlock[i], n = levels[i];
    if (!focus) totals[b] += n;
    min = Math.min(min, n);
    max = Math.max(max, n);
    if (hottest[b] < 0 || n > levels[hottest[b]]) hottest[b] = i;
  }
  const leaders = new Map();
  for (const block of blocks) {
    const { section, index: i } = block;
    const unit = units[hottest[i]];
    if (max && !totals[i] && unit !== focus?.anchor) continue;
    const current = leaders.get(section);
    if (!current || unit === focus?.anchor || current.unit !== focus?.anchor && current.count < totals[i]) {
      leaders.set(section, { block, unit, count: totals[i] });
    }
  }
  const ranked = [...leaders.values()].sort((a, b) => b.count - a.count || b.block.count - a.block.count);
  if (focus) {
    const main = ranked.findIndex(item => item.unit === focus.anchor);
    if (main > 0) ranked.unshift(...ranked.splice(main, 1));
  }
  Object.assign(result, { levels, min, max, second, ranked });
}

function palette(tokens) {
  const cold = tokens["tone-1"];
  const mono = tokens["chart-heat"] === tokens.fg;
  const blue = tokens.light
    ? "color-mix(in oklab, " + tokens["chart-4"] + " 55%, " + cold + ")"
    : "oklch(from " + tokens["chart-4"] + " calc(l * 0.74) calc(c * 1.2) calc(h + 6))";
  const magenta = "color-mix(in oklab, " + tokens["chart-5"] + " 65%, " + tokens["chart-up"] + ")";
  const stops = mono
    ? [[0, cold], [50, "color-mix(in oklab, " + tokens.fg + " 68%, " + cold + ")"], [100, tokens.fg]]
    : [[0, cold], [25, blue], [50, magenta], [100, tokens.fg]];
  let next = 1;
  return colorRamp(101, i => {
    if (i > stops[next][0]) next++;
    const [start, from] = stops[next - 1], [end, to] = stops[next];
    return "color-mix(in oklab, " + to + " " + (i - start) * 100 / (end - start) + "%, " + from + ")";
  });
}

function heatScale(index, width, height, zoom) {
  const scale = atlasScale(index, width, height, zoom);
  const reserve = 42 * clamp(2 - zoom, 0, 1);
  scale.row = Math.max(0.001, scale.row * (1 - reserve / Math.max(100, height)));
  scale.anchor -= reserve / 2;
  return scale;
}

function wall(index, width, height, camera) {
  const { column, row: pitch, reading, anchor } = heatScale(index, width, height, camera.zoom);
  const gutter = Math.min(column * 0.4, clamp(column * 0.14, 2, 36));
  const across = Math.max(1, Math.ceil(1.8 / pitch));
  const ox = width / 2 - camera.x * column;
  const oy = anchor - camera.y * pitch;
  const boxes = new Map();
  const left = col => ox + col * column + gutter / 2;
  const w = Math.max(0.01, column - gutter);
  function rect(unit) {
    if (reading && boxes.has(unit)) return boxes.get(unit);
    return {
      x: left(unit.col) + unit.row % across * w / across,
      y: oy + (unit.row - unit.row % across) * pitch,
      w: w / across, h: pitch * across,
    };
  }
  function world(x, y) {
    const cx = (x - ox) / column;
    const col = Math.floor(cx);
    if (reading) return readingPoint(boxes, cx, y, oy, pitch);
    const lane = clamp(Math.floor((x - left(col)) / w * across), 0, across - 1);
    return { x: cx, y: Math.floor((y - oy) / (pitch * across)) * across + lane };
  }
  return { rect, world, boxes, left, w, pitch, oy, reading, anchor };
}

function heat(level, max) {
  const fraction = level / (max || 1);
  return Math.round(100 * fraction ** 0.72 + 14 * Math.sin(Math.PI * fraction));
}

function* terrain(ctx, frame, layout, data) {
  const { index, tokens, focus, width, height } = frame;
  const { rect, left, w, pitch, oy } = layout;
  const { levels, max } = data;
  const colors = palette(tokens);
  const intensity = level => focus ? [0, 30, 78, 100][level] : heat(level, max);
  data.colors = colors;
  const subtle = () => "color-mix(in srgb, " + tokens["fg-subtle"] + (max ? " 18%" : " 75%") + ", transparent)";
  const lights = [];
  for (let col = 0; col < index.columns; col++) {
    const x = left(col);
    if (x + w < 0 || x >= width) continue;
    const start = col * index.rows, end = Math.min(start + index.rows, index.units.length);
    ctx.fillStyle = tokens["tone-1"];
    ctx.fillRect(x, oy, w, (end - start) * pitch);
    microText(ctx, index, col, x, oy, w, pitch, height, tokens, 1, [], subtle);
    for (let i = start; i < end; i++) {
      if ((i & 63) === 63) yield;
      const unit = index.units[i], box = rect(unit);
      if (box.y + box.h < 0 || box.y >= height) continue;
      const strength = intensity(levels[i]);
      if (strength >= 46) lights.push({ box, strength });
      if (!strength) continue;
      ctx.fillStyle = colors[strength];
      const length = Math.max(1, unit.text?.length ?? unit.length);
      const lines = Math.max(1, Math.min(Math.floor(box.h / 5), Math.ceil(length / 16)));
      const perLine = Math.ceil(length / lines);
      const spacing = Math.min(7, box.h / lines);
      const startY = box.y + (box.h - spacing * lines) / 2;
      const stroke = clamp(spacing * 0.64, 1, 3);
      wordMarks(ctx, unit, box.x, startY + (spacing - stroke) / 2, box.w, perLine, spacing, stroke, 0, -1, true);
    }
    ctx.globalAlpha = 1;
  }
  if (!lights.length) return;
  if (tokens.light) {
    for (let i = 0; i < lights.length; i++) {
      if ((i & 127) === 127) yield;
      const { box, strength } = lights[i];
      const r = focus ? 2.2 : Math.max(0.75, (strength - 38) / 32);
      ctx.fillStyle = colors[strength];
      ctx.fillRect(box.x + box.w / 2 - r, box.y + box.h / 2 - r, r * 2, r * 2);
    }
    return;
  }
  const sprite = glowSprite(colors[68]);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < lights.length; i++) {
    if ((i & 63) === 63) yield;
    const { box, strength } = lights[i];
    const x = box.x + box.w / 2, y = box.y + box.h / 2;
    const r = (strength - 34) * (focus ? 0.45 : 0.29);
    ctx.globalAlpha = Math.min(0.9, (strength - 36) / 56);
    ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = tokens.fg;
    ctx.fillRect(x - 1.5, y - 1, 3, 2);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

function legend(ctx, frame, data) {
  const { tokens, width, height, focus } = frame;
  const { colors, min, max, second } = data;
  if (!colors || !max || width < 150) return;
  ctx.font = "500 14px " + tokens["font-sans"];
  ctx.textBaseline = "middle";
  const y = height - 26;
  ctx.fillStyle = tokens.canvas;
  ctx.fillRect(0, height - 48, width, 48);
  if (focus) {
    const labels = [
      [100, frame.index.t("selected")],
      [78, frame.index.t("directCount", focus.neighbors.length)],
      [30, frame.index.t("twoHopsCount", second)],
    ];
    const spaces = labels.map(([, label]) => ctx.measureText(label).width + 16);
    const gap = (width - 28 - spaces.reduce((sum, w) => sum + w, 0)) / 2;
    let x = 14;
    for (const [i, [value, label]] of labels.entries()) {
      if (x + spaces[i] > width - 6) break;
      ctx.fillStyle = colors[value];
      ctx.fillRect(x, y - 4, 9, 9);
      ctx.fillStyle = tokens["fg-muted"];
      paintLabel(ctx, label, x + 16, y);
      x += spaces[i] + Math.max(gap, 6);
    }
  } else {
    const title = frame.index.t("linksPerUnit");
    const compact = width < ctx.measureText(title).width + 126;
    const start = compact ? 14 : 30 + ctx.measureText(title).width;
    const w = width - start - 16;
    ctx.fillStyle = tokens["fg-muted"];
    if (!compact) paintLabel(ctx, title, 14, y);
    paintLabel(ctx, frame.index.number(min), start, y + 10);
    if (min !== max) {
      ctx.textAlign = "right";
      paintLabel(ctx, frame.index.number(max), width - 16, y + 10);
      ctx.textAlign = "left";
    }
    for (let i = 0; i < 101; i++) {
      ctx.fillStyle = colors[heat(min + (max - min) * i / 100, max)];
      const x = Math.round(start + w * i / 101);
      ctx.fillRect(x, y - 11, Math.round(start + w * (i + 1) / 101) - x, 7);
    }
  }
}

function callouts(ctx, frame, layout, data) {
  const { tokens, index, width, height, focus } = frame;
  const { rect } = layout;
  const targets = [];
  if (!data.ranked) return targets;
  ctx.font = "600 14px " + tokens["font-sans"];
  ctx.textBaseline = "middle";
  const limit = clamp(Math.floor(width * height / 35000), 3, 12);
  const points = data.ranked.slice(0, limit).map(item => {
    const box = rect(item.unit);
    return { ...item, x: box.x + box.w / 2, y: box.y + box.h / 2 };
  }).filter(p => p.x >= 0 && p.x <= width && p.y > 0 && p.y < height - 48);
  for (const { block, count, unit, x, y } of points) {
    const section = index.sectionList[block.section];
    const single = section.count === block.count;
    const primary = focus?.anchor === unit;
    const title = (section.shortTitle ?? section.title) + (single || !data.max ? "" : " " + block.chapter);
    const total = count ? frame.index.number(count) : "";
    const w = Math.ceil(ctx.measureText(title).width + ctx.measureText(total).width) + (count ? 25 : 14);
    const h = 25;
    if (w > width - 10) continue;
    let box;
    for (const dy of [-31, 31, -56, 56]) {
      for (const dx of [-w / 2, -w + 8, -8]) {
        const left = clamp(Math.round(x + dx), 5, width - 5 - w);
        const top = Math.round(y + dy - h / 2);
        if (top < 2 || top + h > height - 48) continue;
        const candidate = { x: left, y: top, w, h, unit };
        if (occupied(targets, candidate, 4) || points.some(p => overlaps(candidate, { x: p.x - 4, y: p.y - 4, w: 8, h: 8 }, 4))) continue;
        box = candidate;
        break;
      }
      if (box) break;
    }
    if (!box) continue;
    targets.push(box);
    labelBackground(ctx, box, tokens.canvas);
    ctx.fillStyle = tokens.fg;
    paintLabel(ctx, title, box.x + 7, box.y + h / 2);
    ctx.fillStyle = tokens["fg-muted"];
    paintLabel(ctx, total, box.x + w - 7 - ctx.measureText(total).width, box.y + h / 2);
    ctx.fillStyle = primary ? tokens.fg : tokens["chart-5"];
    const r = primary ? 4 : 2;
    if (count || primary) ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return targets;
}

function marks(ctx, frame, layout) {
  const { tokens, index, state, height, width } = frame;
  for (const mark of state.marks) {
    if (mark.unit.index >= index.units.length * state.progress) continue;
    ctx.fillStyle = state.colors.get(mark.layerId) ?? tokens.accent;
    if (mark.type === "span") {
      for (const part of mark.parts) {
        const start = layout.rect(part.unit);
        const end = layout.rect(index.units[part.unit.index + part.size - 1]);
        ctx.globalAlpha = frame.focus ? 0.22 : 0.55;
        ctx.fillRect(layout.left(part.unit.col) - 2, start.y, 2, Math.max(2, end.y + end.h - start.y));
      }
    } else {
      const b = layout.rect(mark.unit);
      if (b.x >= width || b.y >= height || b.y + b.h < 0 || b.x + b.w < 0) continue;
      const x = b.x + b.w * (mark.offset >= 0 ? mark.offset / Math.max(1, mark.unit.length) : 0.5);
      const size = b.h < 8 ? 1.5 : 5;
      ctx.globalAlpha = b.h < 8 && mark.layerId !== "search" ? (frame.focus ? 0.12 : 0.38) : 0.95;
      ctx.fillRect(x - size / 2, b.y + (b.h - size) / 2, size, size);
    }
  }
  ctx.globalAlpha = 1;
}

export const heatView = {
  id: "heat",
  create(host) {
    const { index } = host;
    const camera = wallCamera(host, heatScale);
    let projection, data, revision = 0;
    return {
      camera, readable: true,
      resize(w, h) { camera.resize(w, h); projection = null; },
      paint(ctx, frame) {
        const { width, height, now, tokens, state, focus } = frame;
        const view = camera.frame(width, height, now);
        const layout = wall(index, width, height, view);
        const { left, w, reading, boxes, anchor, world, rect } = layout;
        const overview = view.zoom === 1;
        const targets = [];
        if (data?.focus !== focus || data?.visible !== state.linkVisible) {
          data = { focus, visible: state.linkVisible };
          revision++;
        }
        if (reading < 1) {
          const key = [view.x, view.y, view.zoom, revision].join("/");
          if (view.anim || !overview && data.paintKey !== key && !host.reduced.matches) {
            for (let col = 0; col < index.columns; col++) {
              const x = left(col);
              if (x < width && x + w > 0) microText(ctx, index, col, x, layout.oy, w, layout.pitch, height, tokens, view.zoom, []);
            }
          }
          const bitmap = !view.anim && host.layer(key, function* (layer) {
            if (!data.levels) yield* density(index, state, focus, data);
            yield* terrain(layer, frame, layout, data);
            data.paintKey = key;
          });
          if (bitmap) {
            ctx.globalAlpha = 1 - reading;
            ctx.drawImage(bitmap, 0, 0, width, height);
            ctx.globalAlpha = 1;
          }
          marks(ctx, frame, layout);
          if (overview) {
            targets.push(...callouts(ctx, frame, layout, data));
            legend(ctx, frame, data);
          }
        }
        if (reading) {
          for (let col = 0; col < index.columns; col++) {
            const x = left(col);
            if (Math.min(width, x + w) - Math.max(0, x) <= 36) continue;
            readingColumn(ctx, { ...state, index, tokens, camera: view, height, textOf: host.textOf, statusOf: host.statusOf, waitForText: host.waitForText }, col, x, w, reading, anchor, boxes);
          }
        }
        const highlight = state.hover?.unit ?? (reading ? focus?.anchor : null);
        if (highlight && (!reading || boxes.has(highlight))) {
          const box = rect(highlight);
          ctx.fillStyle = tokens.accent;
          ctx.globalAlpha = reading || box.h > 8 ? 0.16 : 1;
          ctx.fillRect(box.x, box.bodyY ?? box.y, box.w, box.bodyHeight ?? Math.max(4, box.h));
          ctx.globalAlpha = 1;
          if (!reading && data.levels && box.x + box.w > 0 && box.x < width && box.y + box.h > 0 && box.y < height) {
            const n = data.levels[highlight.index];
            const value = focus ? n ? frame.index.t(["", "twoHops", "direct", "selected"][n]) : "" : frame.index.t("linkCount", n);
            const text = host.reference(highlight) + (value ? "  ·  " + value : "");
            ctx.font = "500 14px " + tokens["font-sans"];
            ctx.textBaseline = "middle";
            const tw = Math.min(width - 8, Math.ceil(ctx.measureText(text).width) + 16);
            const x = clamp(box.x + (box.w - tw) / 2, 4, width - tw - 4);
            const above = box.y - 35, below = box.y + box.h + 6;
            const y = [above, below, above - 32, below + 32, above - 64, below + 64].find(top =>
              top >= 4 && top + 26 <= height - (overview ? 48 : 4)
              && !occupied(targets, { x, y: top, w: tw, h: 26 }, 3));
            if (y == null) {
              ctx.fillStyle = tokens.canvas;
              ctx.fillRect(0, height - 48, width, 48);
            }
            const top = y ?? height - 39;
            ctx.fillStyle = tokens.raised;
            ctx.fillRect(x, top, tw, 26);
            ctx.fillStyle = tokens.fg;
            paintLabel(ctx, text, x + 8, top + 13, tw - 16);
          }
        }
        projection = {
          world, boxes, centerY: reading === 1 ? world(width / 2, anchor).y : view.y,
          pick(x, y) {
            const target = targets.find(t => contains(t, x, y));
            if (target) return { type: "unit", unit: target.unit };
            if (overview && y >= height - 48) return null;
            const p = world(x, y);
            if (p.x < 0 || p.x >= index.columns || p.y < 0 || p.y >= index.rows) return null;
            const unit = index.units[Math.floor(p.x) * index.rows + Math.floor(p.y)];
            return unit ? { type: "unit", unit } : null;
          },
        };
        camera.project(projection);
      },
      showing(unit) { return projection?.boxes.has(unit); },
      pick(x, y) { return projection?.pick(x, y) ?? null; },
      destroy() { data = projection = null; },
    };
  },
};
