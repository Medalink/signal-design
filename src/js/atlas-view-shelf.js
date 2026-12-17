import { contains, glow, labelBackground, overlaps, strokeAt, wrappedWords, paintLabel } from "./atlas-paint.js";
import { clamp } from "./atlas-layout.js";

const weight = items => items.reduce((total, item) => total + item.size, 0);

function hierarchy({ sectionList, groups, charStart }) {
  const divisions = new Map();
  const order = new Map(groups.map((group, i) => [group.id, i]));
  for (const section of sectionList) {
    const { division, group, start, count } = section;
    if (!divisions.has(division)) divisions.set(division, new Map());
    const shelf = divisions.get(division);
    if (!shelf.has(group)) shelf.set(group, []);
    shelf.get(group).push({ section, size: charStart[start + count] - charStart[start] });
  }
  return Array.from(divisions, ([label, shelf]) => {
    const items = Array.from(shelf, ([id, sections]) => ({
      id, sections, label: groups[order.get(id)]?.label, size: weight(sections),
    })).sort((a, b) => (order.get(a.id) ?? groups.length) - (order.get(b.id) ?? groups.length));
    return { label, items, size: weight(items) };
  });
}

function partition(items, rect, place) {
  const { x, y, w, h } = rect;
  if (items.length === 1) return place(items[0].section, rect);
  const total = weight(items);
  let cut = 1, sum = items[0].size;
  while (cut + 1 < items.length && 2 * sum + items[cut].size < total) sum += items[cut++].size;
  if (w > h) {
    const dx = w * sum / total;
    partition(items.slice(0, cut), { x, y, w: dx, h }, place);
    partition(items.slice(cut), { x: x + dx, y, w: w - dx, h }, place);
  } else {
    const dy = h * sum / total;
    partition(items.slice(0, cut), { x, y, w, h: dy }, place);
    partition(items.slice(cut), { x, y: y + dy, w, h: h - dy }, place);
  }
}

function columnsFor(division, width, gap, ctx) {
  const columns = division.items.map(group => ({
    groups: [group], size: group.size, min: Math.max(34, Math.ceil(ctx.measureText(group.label ?? "").width) + 2),
  }));
  while (columns.length > 1) {
    const available = width - gap * (columns.length - 1);
    if (columns.reduce((sum, c) => sum + c.min, 0) <= available &&
        (columns.some(c => c.groups.length > 1) || columns.every(c => available * c.size / division.size >= c.min * 0.61))) break;
    let best = Infinity, left = 0;
    for (let i = 1; i < columns.length; i++) {
      const a = columns[i - 1], b = columns[i];
      const cost = (a.size + b.size) * (a.groups.length + b.groups.length) ** 2;
      if (cost < best) { best = cost; left = i - 1; }
    }
    const a = columns[left], b = columns[left + 1];
    columns.splice(left, 2, { groups: a.groups.concat(b.groups), size: a.size + b.size, min: Math.max(a.min, b.min) });
  }
  let remaining = width - gap * (columns.length - 1), size = division.size;
  for (const col of [...columns].sort((a, b) => b.min / b.size - a.min / a.size)) {
    col.w = Math.min(remaining, Math.max(col.min, remaining * col.size / size));
    remaining -= col.w;
    size -= col.size;
  }
  return columns;
}

function layout(ctx, divisions, { index, width, height, tokens }) {
  const headings = [], blocks = [];
  const gap = width < 500 ? 6 : 11;
  const available = Math.max(1, width - gap * 2);
  const total = weight(divisions);
  const header = Math.min(26, height / (divisions.length * 4));
  const bandHeight = Math.min(24, height / (divisions.length * 6));
  const body = height - 32 - header * divisions.filter(d => d.label).length - bandHeight * divisions.length;
  const { charStart } = index;
  function place(section, rect) {
    const inset = Math.min(1.5, rect.w / 9, rect.h / 9);
    const x = rect.x + inset, y = rect.y + inset, w = rect.w - inset * 2, h = rect.h - inset * 2;
    const { start, count } = section;
    const chars = charStart[start + count] - charStart[start];
    const sparse = h / count >= 26 && w >= 48;
    const pad = Math.min(3, w / 8, h / 8);
    const top = y + pad + (sparse && h > 54 ? 22 : 0);
    const inner = y + h - pad - top;
    const columns = sparse ? 1 : Math.max(1, Math.round(w / 24));
    const stride = (w - pad * 2) / columns;
    const rows = Math.max(1, Math.floor(inner / 2.45));
    const perLine = chars / (rows * columns);
    const scale = (stride - Math.min(2, stride * 0.16)) / perLine;
    const pitch = inner / rows;
    function point(unit, offset = unit.length / 2) {
      const at = charStart[unit.index] - charStart[start] + clamp(offset, 0, unit.length);
      if (sparse) return { x: x + w / 2, y: top + (at + 0.5) / chars * inner };
      const line = Math.floor(at / perLine);
      return { x: x + pad + Math.floor(line / rows) * stride + (at - line * perLine) * scale,
        y: top + (line % rows + 0.5) * pitch };
    }
    function pick(px, py) {
      const col = clamp(Math.floor((px - x - pad) / stride), 0, columns - 1);
      const row = clamp(Math.floor((py - top) / pitch), 0, rows - 1);
      const offset = sparse ? (py - top) / inner * chars
        : (col * rows + row) * perLine + clamp((px - x - pad - col * stride) / scale, 0, perLine);
      let low = start, high = start + count;
      while (low + 1 < high) {
        const mid = (low + high) >> 1;
        if (charStart[mid] - charStart[start] <= offset) low = mid;
        else high = mid;
      }
      return index.units[low];
    }
    blocks[section.index] = { section, x, y, w, h, pad, top, rows, pitch, stride, perLine, scale, sparse,
      point, pick, center: { x: x + w / 2, y: y + h / 2 } };
  }

  let y = 4;
  ctx.font = "600 14px " + tokens["font-sans"];
  for (const division of divisions) {
    if (division.label) {
      if (header >= 20) headings.push({ x: gap, y, w: available, label: division.label, division: true });
      y += header;
    }
    const height = bandHeight + body * division.size / total;
    const columns = columnsFor(division, available, gap, ctx);
    let x = gap;
    for (const column of columns) {
      const { w } = column;
      const labels = column.groups.filter(g => g.label).length;
      const band = Math.min(25, height * 0.58 / Math.max(1, labels));
      let top = y;
      for (const group of column.groups) {
        if (group.label) {
          headings.push({ x, y: top, w, label: group.label, group: group.id, band });
          top += band;
        }
        const h = (height - labels * band) * group.size / column.size;
        partition(group.sections, { x, y: top, w, h }, place);
        top += h;
      }
      x += w + gap;
    }
    y += height;
  }
  const of = unit => blocks[index.unitSection[unit.index]];
  return { headings, blocks, of, point: unit => of(unit).point(unit) };
}

function heatScale(tokens, peak) {
  const stops = [tokens["fg-subtle"], tokens["chart-4"], tokens.accent, tokens["chart-3"], tokens.pending, tokens.warning, tokens.danger, tokens.fg];
  return Array.from({ length: peak + 1 }, (_, i) => {
    const t = (i / peak) ** 0.76 * (stops.length - 1);
    const j = Math.min(Math.floor(t), stops.length - 2);
    return "color-mix(in srgb, " + stops[j] + " " + Math.round(100 * (j + 1 - t)) + "%, " + stops[j + 1] + ")";
  });
}

function* texture(ctx, block, index, degree, colors) {
  const { section, x, w, y, h, pad, top, rows, pitch, stride, perLine, scale, sparse } = block;
  const { units, charStart } = index;
  const { start, count } = section;
  const chars = charStart[start + count] - charStart[start];
  for (let i = start; i < start + count; i++) {
    const { text, length } = units[i];
    const offset = charStart[i] - charStart[start];
    ctx.fillStyle = colors[Math.min(colors.length - 1, degree[i])];
    if (sparse) {
      const dy = (y + h - pad - top) / chars;
      const lines = clamp(Math.round(Math.sqrt((length + 1) * dy * length / w)), 1, length + 1);
      const lineHeight = (length + 1) * dy / (lines + 1);
      wrappedWords(ctx, units[i], x + pad * 2, top + offset * dy, w - pad * 4, lines, lineHeight);
    } else {
      const end = offset + length + 1;
      for (let line = Math.floor(offset / perLine); line * perLine < end; line++) {
        const left = line * perLine;
        const a = Math.max(offset, left), b = Math.min(end, left + perLine);
        const px = x + pad + Math.floor(line / rows) * stride + (a - left) * scale;
        const py = top + (line % rows + 0.18) * pitch;
        const width = (b - a) * scale;
        const split = width > 4 ? text?.indexOf(" ", Math.floor((a + b) / 2 - offset)) ?? -1 : -1;
        if (split > 0 && (b - offset - split) * scale > 0.5) {
          const gap = (offset + split - a) * scale;
          ctx.fillRect(px, py, gap - 0.4, pitch * 0.61);
          ctx.fillRect(px + gap + 0.3, py, width - gap - 0.5, pitch * 0.61);
        } else ctx.fillRect(px, py, width * 0.93, pitch * 0.61);
      }
    }
    if ((i & 255) === 255) yield;
  }
}

function* connections(index, state) {
  const { links, unitSection, units, sectionList } = index;
  const n = sectionList.length;
  const singles = [];
  const { degree, total } = index.degrees(state.linkVisible);
  if (total && total <= 128) {
    for (let i = 0; i < links.count; i++) {
      if (state.linkVisible(i)) singles.push(i);
      if ((i & 16383) === 16383) yield;
    }
  }
  const all = total === links.count;
  const pairs = new Map();
  if (total && (!all || n > 1024)) {
    for (let i = 0; i < links.count; i++) {
      if ((i & 4095) === 4095) yield;
      if (!state.linkVisible(i)) continue;
      const from = links.from[i], to = links.to[i];
      const a = unitSection[from], b = unitSection[to];
      const key = a * n + b;
      if (a !== b) pairs.set(key, (pairs.get(key) ?? 0) + 1);
    }
  }
  const flows = [];
  if (total <= 128) {
    for (const linkIndex of singles) {
      const from = units[links.from[linkIndex]], to = units[links.to[linkIndex]];
      flows.push({ a: unitSection[from.index], b: unitSection[to.index], from, to, linkIndex, weight: links.weight[linkIndex] });
    }
  } else {
    function pair(a, b, forward, reverse) {
      if (forward + reverse) flows.push({ a: forward >= reverse ? a : b, b: forward >= reverse ? b : a, weight: forward + reverse });
    }
    if (all && n <= 1024) {
      const matrix = index.sectionMatrix;
      for (let a = 0; a < n; a++) {
        for (let b = a + 1; b < n; b++) pair(a, b, matrix[a * n + b], matrix[b * n + a]);
        if ((a & 31) === 31) yield;
      }
    } else {
      for (const [key, count] of pairs) {
        const a = Math.floor(key / n), b = key % n;
        const reverse = pairs.get(b * n + a);
        if (a < b || !reverse) pair(a, b, count, reverse ?? 0);
      }
    }
    flows.sort((a, b) => b.weight - a.weight);
    flows.length = Math.min(400, flows.length);
  }
  const shown = total <= 128 ? total : flows.reduce((sum, flow) => sum + flow.weight, 0);
  return { total, shown, flows, degree };
}

function curve(a, b, vertical) {
  const path = new Path2D();
  const dx = b.x - a.x, dy = b.y - a.y;
  path.moveTo(a.x, a.y);
  if (!dx && !dy) path.bezierCurveTo(a.x + 28, a.y - 22, a.x + 28, a.y + 22, a.x, a.y);
  else if (vertical && dx) path.bezierCurveTo(a.x, a.y + dy * 0.55, b.x, b.y - dy * 0.55, b.x, b.y);
  else path.quadraticCurveTo(a.x + dx / 2 + dy * 0.22, a.y + dy / 2 - dx * 0.16, b.x, b.y);
  return path;
}

function* ribbons(ctx, shelf, host, frame) {
  const { flows, blocks, point } = shelf;
  const { tokens, width } = frame;
  const volumes = new Float64Array(blocks.length);
  const largest = Math.max(1, ...flows.map(f => f.weight));
  ctx.save();
  ctx.globalCompositeOperation = tokens.light ? "source-over" : "lighter";
  for (let i = flows.length - 1; i >= 0; i--) {
    const flow = flows[i];
    const { a, b, from, to, weight } = flow;
    const start = from ? point(from) : blocks[a].center;
    const end = to ? point(to) : blocks[b].center;
    const path = curve(start, end, blocks[a].section.division !== blocks[b].section.division);
    const ink = host.groupColor(blocks[a].section.group);
    const strength = clamp(weight / largest, 0, 1);
    flow.path = path;
    flow.ink = ink;
    ctx.strokeStyle = ink;
    ctx.lineWidth = from ? 2 + strength * 3 : 1 + strength * Math.min(22, width / 57);
    ctx.globalAlpha = from ? 0.16 : 0.009 + strength * 0.33;
    ctx.stroke(path);
    ctx.lineWidth = from ? 0.8 + strength : 0.55 + strength * 2;
    ctx.globalAlpha = from ? 0.82 : 0.025 + strength * 0.71;
    ctx.stroke(path);
    if (from) {
      shelf.endpoints.push({ ...start, unit: from }, { ...end, unit: to });
      for (const p of [start, end]) {
        ctx.fillStyle = tokens.fg;
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      }
    } else {
      volumes[a] += weight;
      volumes[b] += weight;
    }
    if ((i & 15) === 0) yield;
  }
  const max = volumes.reduce((a, b) => Math.max(a, b), 1);
  for (const block of blocks) {
    const extent = Math.sqrt(volumes[block.section.index] / max);
    if (extent < 0.12) continue;
    const p = block.center;
    ctx.globalAlpha = 0.74;
    glow(ctx, p.x, p.y, 22 * extent, host.groupColor(block.section.group));
    ctx.fillStyle = tokens.fg;
    ctx.fillRect(p.x - 2 * extent, p.y - 2 * extent, 4 * extent, 4 * extent);
  }
  ctx.restore();
}

function marks(ctx, shelf, { state, tokens, index }) {
  const strips = new Map();
  for (const mark of state.marks) {
    if (mark.unit.index >= index.units.length * state.progress) continue;
    const block = shelf.of(mark.unit);
    const ink = state.colors.get(mark.layerId) ?? tokens.accent;
    ctx.fillStyle = ink;
    if (mark.type === "span") {
      ctx.globalAlpha = mark.callout ? 0.48 : 0.32;
      const end = Math.min(mark.end, block.section.count - 1);
      for (let i = mark.unit.position; i <= end; i++) {
        const p = block.point(index.units[block.section.start + i]);
        ctx.fillRect(p.x - 1.5, p.y - 0.7, 3, 1.4);
      }
    } else {
      const p = block.point(mark.unit, mark.offset >= 0 ? mark.offset : undefined);
      ctx.globalAlpha = mark.layerId === "search" || block.sparse ? 1 : 0.7;
      if (block.sparse) {
        const slot = strips.get(mark.unit) ?? 0;
        ctx.fillRect(block.x + 1 + slot * 5, p.y - 8, 4, 16);
        strips.set(mark.unit, (slot + 1) % 4);
      } else ctx.fillRect(p.x - 1.25, p.y - 0.8, 2.5, 1.6);
    }
  }
  ctx.globalAlpha = 1;
}

function outline(ctx, block, color, size) {
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.strokeRect(block.x, block.y, block.w, block.h);
}

const denseFocus = focus => focus.neighbors.length > 128;

function* focusLinks(ctx, shelf, { focus, tokens }) {
  const home = shelf.of(focus.anchor);
  const origin = home.point(focus.anchor);
  const counts = new Map();
  for (const { unit } of focus.neighbors) {
    const block = shelf.of(unit);
    counts.set(block, (counts.get(block) ?? 0) + 1);
  }
  shelf.counts = counts;
  for (const block of shelf.blocks) {
    const active = home === block || counts.has(block);
    ctx.fillStyle = active ? tokens.accent : tokens.canvas;
    ctx.globalAlpha = active ? 0.08 : 0.72;
    ctx.fillRect(block.x, block.y, block.w, block.h);
    ctx.globalAlpha = 1;
    if (active) outline(ctx, block, block === home ? tokens["chart-drop"] : tokens.accent, block === home ? 2 : 1);
  }
  const dense = denseFocus(focus);
  for (const [i, { unit }] of focus.neighbors.entries()) {
    const path = curve(origin, shelf.point(unit), true);
    ctx.strokeStyle = tokens.canvas;
    if (!dense) {
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = 3;
      ctx.stroke(path);
    }
    ctx.strokeStyle = tokens.accent;
    ctx.globalAlpha = dense ? Math.min(0.14, 24 / focus.neighbors.length) : 0.76;
    ctx.lineWidth = 1.2;
    ctx.stroke(path);
    if ((i & 31) === 31) yield;
  }
  ctx.globalAlpha = 1;
  shelf.ticks = [];
  shelf.tickBoxes = [];
  function tick(unit, anchor) {
    const p = shelf.point(unit);
    const ink = anchor ? tokens["chart-drop"] : tokens.accent;
    const compact = dense && !anchor;
    if (!compact) {
      shelf.ticks.push({ ...p, unit });
      ctx.globalAlpha = tokens.light ? 0.34 : 0.82;
      glow(ctx, p.x, p.y, anchor ? 16 : 10, ink);
      ctx.globalAlpha = 1;
    }
    const w = compact ? 3 : 10, h = compact ? 1.4 : 4;
    const box = { x: p.x - w / 2, y: p.y - h / 2, w, h };
    if (anchor) shelf.anchorBox = { x: p.x - 9, y: p.y - 6, w: 18, h: 12 };
    else shelf.tickBoxes.push(box);
    ctx.fillStyle = compact ? tokens.accent : tokens.canvas;
    ctx.fillRect(box.x, box.y, w, h);
    if (compact) return;
    ctx.fillStyle = anchor ? ink : tokens.fg;
    ctx.fillRect(p.x - 4, p.y - 1, 8, 2);
    if (anchor) outline(ctx, { x: p.x - 8, y: p.y - 5, w: 16, h: 10 }, ink, 2);
  }
  for (const [i, { unit }] of focus.neighbors.entries()) {
    tick(unit, false);
    if ((i & 255) === 255) yield;
  }
  tick(focus.anchor, true);
}

function labels(ctx, shelf, host, frame) {
  const { width, height, tokens, focus } = frame;
  const font = tokens["font-sans"];
  const { counts, blocks, headings } = shelf;
  const occupied = [];
  const ticks = focus ? shelf.tickBoxes ?? [] : [];
  const near = (x, y, w, h) => {
    const close = b => overlaps(b, { x, y, w, h }, 1);
    return occupied.some(close) || ticks.some(close);
  };
  ctx.textBaseline = "middle";
  shelf.headers = [];
  function tag(x, y, w, text, ink, fill, block, { h = 17, dx = 3, dy = 9 } = {}) {
    const rect = { x, y, w, h, block };
    labelBackground(ctx, rect, fill);
    ctx.fillStyle = ink;
    paintLabel(ctx, text, x + dx, y + dy);
    occupied.push(rect);
    if (block) shelf.headers.push(rect);
  }
  function countSpot(block, w, h, gap) {
    const left = Math.max(0, block.x) + gap, right = Math.min(width, block.x + block.w) - gap - w;
    const top = Math.max(0, block.y) + gap, bottom = Math.min(height - 24, block.y + block.h) - gap - h;
    if (right < left || bottom < top) return;
    const xs = new Set([right, left]);
    const edges = [{ start: -Infinity, end: Infinity, y: top, delta: 0 }];
    const blocked = ticks.length + 1;
    function avoid(box, cost) {
      if (!overlaps(block, box)) return;
      const start = box.x - gap - w, end = box.x + box.w + gap;
      if (end > left && end < right) xs.add(end);
      edges.push({ start, end, y: box.y - gap - h, delta: cost },
        { start, end, y: box.y + box.h + gap, delta: -cost });
    }
    for (const box of occupied) avoid(box, blocked);
    for (const box of ticks) avoid(box, 1);
    edges.sort((a, b) => a.y - b.y || a.delta - b.delta);
    let best;
    for (const x of xs) {
      let covered = 0;
      for (const { start, end, y, delta } of edges) {
        if (y > bottom) break;
        if (x <= start || x >= end) continue;
        covered += delta;
        if (y < top || delta > 0 || covered >= (best?.covered ?? blocked)) continue;
        best = { x, y, covered };
        if (!covered) return best;
      }
    }
    return best;
  }
  for (const { x, y, w, label, group, division, band } of headings) {
    const ink = division ? tokens.fg : host.groupColor(group);
    ctx.font = (division ? "600 17px " : "600 14px ") + font;
    const tw = ctx.measureText(label).width;
    if ((division || band >= 19) && tw <= w) {
      tag(x - 3, y + (division ? 2 : 1), tw + 6, label, tokens.fg, tokens.canvas);
    }
    if (!division) {
      ctx.fillStyle = ink;
      ctx.fillRect(x, y + band - Math.min(3, band), w, Math.min(2, band));
    }
  }
  if (focus && shelf.anchorBox) occupied.push(shelf.anchorBox);
  for (const block of blocks) {
    const { x, y, w, h, section } = block;
    if (h < 24) continue;
    ctx.font = "500 14px " + font;
    const ink = focus && !counts.has(block) && block !== shelf.of(focus.anchor) ? tokens["fg-subtle"] : tokens.fg;
    for (const text of [section.title, section.shortTitle]) {
      if (!text) continue;
      const tw = Math.ceil(ctx.measureText(text).width) + 6;
      if (tw > w - 3) continue;
      const top = [y + 2, y + h - 19].find(t => !near(x + 1, t, tw, 17));
      if (top == null) continue;
      tag(x + 1, top, tw, text, ink, tokens.canvas, block);
      break;
    }
    if (!block.sparse || w < 135 || h / section.count < 54) continue;
    for (let i = section.start; i < section.start + section.count; i++) {
      const unit = frame.index.units[i];
      if (!unit.reference) continue;
      const tw = Math.ceil(ctx.measureText(unit.reference).width) + 6;
      const p = block.point(unit);
      const top = p.y - 29;
      if (tw > w - 12 || top < y || block.pick(x, top) !== unit || near(x + 6, top, tw, 17)) continue;
      tag(x + 6, top, tw, unit.reference, ink, tokens.canvas);
    }
  }
  if (!focus || !shelf.ready) return;
  ctx.font = "600 14px " + font;
  for (const [block, count] of [...counts].sort((a, b) => b[1] - a[1])) {
    const text = host.index.number(count);
    const metrics = ctx.measureText(text);
    const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right } = metrics;
    const { actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = metrics;
    let best;
    for (const [pad, gap] of [[2, 1], [1, 1], [1, 0]]) {
      const w = Math.ceil(left + right) + pad * 2;
      const h = Math.ceil(ascent + descent) + pad * 2;
      const spot = countSpot(block, w, h, gap);
      if (!spot || best && spot.covered >= best.covered) continue;
      best = { ...spot, w, h, dx: left + pad, dy: ascent + pad };
      if (!spot.covered) break;
    }
    if (best) tag(best.x, best.y, best.w, text, tokens.fg, tokens.raised, block, best);
  }
}

function footer(ctx, shelf, host, { width, height, tokens, focus, state }) {
  ctx.font = "500 14px " + tokens["font-sans"];
  ctx.fillStyle = tokens["fg-muted"];
  const hover = state.hover;
  let status = "";
  if (hover?.type === "link") status = hover.label ?? host.reference(hover.unit);
  else if (hover) status = hover.type === "section" ? shelf.of(hover.unit).section.title : host.reference(hover.unit);
  else if (!focus && shelf.total > shelf.shown) status = host.index.t("linksShown", shelf.shown, shelf.total);
  const tw = ctx.measureText(status).width;
  if (tw < width - 12) paintLabel(ctx, status, 7, height - 13);
  if (!focus && shelf.total && width > tw + 262) {
    const title = host.index.t("linksPerPassage");
    const max = host.index.number(shelf.colors.length - 1) + "+";
    const right = width - ctx.measureText(max).width - 10;
    const left = right - 80;
    const start = left - ctx.measureText(title).width - 24;
    if (start < tw + 16) return;
    paintLabel(ctx, title, start, height - 13);
    paintLabel(ctx, host.index.number(0), left - 14, height - 13);
    paintLabel(ctx, max, right + 4, height - 13);
    const ramp = ctx.createLinearGradient(left, 0, right, 0);
    shelf.colors.forEach((color, i) => ramp.addColorStop(i / (shelf.colors.length - 1), color));
    ctx.fillStyle = ramp;
    ctx.fillRect(left, height - 17, 80, 8);
  }
}

function* draw(ctx, shelf, host, frame) {
  const { index, tokens, focus } = frame;
  const graph = yield* connections(index, frame.state);
  shelf.total = graph.total;
  shelf.shown = graph.shown;
  shelf.flows = graph.flows;
  const meanDegree = 2 * graph.total / index.units.length;
  const peak = clamp(Math.ceil(5.5 * meanDegree), 3, 256);
  const colors = heatScale(tokens, peak);
  shelf.colors = colors;
  for (const block of shelf.blocks) {
    ctx.fillStyle = tokens["tone-2"];
    ctx.fillRect(block.x, block.y, block.w, block.h);
    ctx.globalAlpha = block.sparse ? 0.48 : tokens.light ? 0.64 : 0.54;
    yield* texture(ctx, block, index, graph.degree, colors);
    ctx.globalAlpha = 1;
  }
  if (!focus) yield* ribbons(ctx, shelf, host, frame);
  else if (denseFocus(focus)) yield* focusLinks(ctx, shelf, frame);
  shelf.ready = true;
}

function hoverBlock(ctx, shelf, { state, tokens, focus }) {
  if (!state.hover) return;
  const { unit, type } = state.hover;
  const block = shelf.of(unit);
  const id = block.section.index;
  if (!focus) {
    for (const flow of shelf.flows) {
      if (!flow.path || flow.a !== id && flow.b !== id) continue;
      if (type === "link" && state.hover.linkIndex !== flow.linkIndex) continue;
      ctx.strokeStyle = flow.ink;
      ctx.globalAlpha = flow.from ? 1 : 0.42;
      ctx.lineWidth = flow.from ? 2.5 : 1.2;
      ctx.stroke(flow.path);
    }
    ctx.globalAlpha = 1;
  }
  outline(ctx, block, tokens.fg, 1.5);
  if (type === "unit") {
    const p = block.point(unit);
    ctx.fillStyle = tokens.fg;
    ctx.fillRect(p.x - 5, p.y - 1.5, 10, 3);
  }
}

export const shelfView = {
  id: "shelf",
  create(host) {
    const divisions = hierarchy(host.index);
    let shelf;
    return {
      camera: null,
      resize() { shelf = null; },
      paint(ctx, frame) {
        const { focus } = frame;
        const detailed = focus && !denseFocus(focus);
        const key = detailed ? "focus" : focus ?? "overview";
        const bitmap = host.layer(key, function* (layer) {
          shelf = { ...layout(ctx, divisions, frame), counts: new Map(), flows: [], endpoints: [], ctx };
          yield* draw(layer, shelf, host, frame);
        });
        if (!bitmap) return;
        ctx.drawImage(bitmap, 0, 0, frame.width, frame.height);
        marks(ctx, shelf, frame);
        if (detailed && shelf.ready) {
          const overlay = focusLinks(ctx, shelf, frame);
          while (!overlay.next().done) continue;
        }
        hoverBlock(ctx, shelf, frame);
        labels(ctx, shelf, host, frame);
        footer(ctx, shelf, host, frame);
      },
      pick(x, y) {
        if (!shelf) return null;
        const inside = r => contains(r, x, y);
        const header = shelf.headers?.find(inside);
        if (header) return { type: "section", unit: header.block.section.anchor };
        const block = shelf.blocks.find(inside);
        if (shelf.endpoints.length) {
          const endpoint = shelf.endpoints.find(p => Math.abs(p.x - x) <= 3 && Math.abs(p.y - y) <= 3);
          if (endpoint) return { type: "unit", unit: endpoint.unit };
          const { ctx, flows } = shelf;
          const link = strokeAt(ctx, flows.filter(f => f.from), x, y, 6, true);
          if (link) return { type: "link", linkIndex: link.linkIndex };
        }
        if (!block) return null;
        const tick = shelf.ticks?.findLast(p => shelf.of(p.unit) === block && Math.abs(p.x - x) <= 4 && Math.abs(p.y - y) <= 2);
        return { type: "unit", unit: tick?.unit ?? block.pick(x, y) };
      },
      destroy() { shelf = null; },
    };
  },
};
