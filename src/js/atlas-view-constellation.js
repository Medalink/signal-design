import { contains, glow, labelBackground, leaderLine, occupied, paintLabel } from "./atlas-paint.js";
import { visitPairs } from "./atlas-graph.js";
import { clamp } from "./atlas-layout.js";

const turn = Math.PI * 2;

function graphNodes({ index, reference }) {
  const { units, blocks, sectionList, unitBlock, unitSection } = index;
  let type = units.length <= 320 ? "unit" : blocks.length <= 3000 ? "block" : "section";
  let source = type === "unit" ? units : type === "block" ? blocks : sectionList;
  let lookup = type === "unit" ? i => i : type === "block" ? i => unitBlock[i] : i => unitSection[i];
  if (source.length === 1 && units.length > 1) {
    const stride = units.length <= 3000 ? 1 : Math.ceil(units.length / 1200);
    type = stride === 1 ? "unit" : "span";
    lookup = i => Math.floor(i / stride);
    source = stride === 1 ? units : Array.from({ length: Math.ceil(units.length / stride) }, (_, i) => ({
      start: i * stride, count: Math.min(stride, units.length - i * stride),
    }));
  }
  const groups = new Map(index.groups.map(group => [group.id, group.label]));
  const nodes = source.map((item, i) => {
    const start = type === "unit" ? i : item.start;
    const unit = units[start], section = sectionList[unitSection[start]];
    const title = section.shortTitle ?? section.title;
    const end = start + (type === "unit" ? 1 : item.count);
    const target = { type, unit };
    if (type === "span") {
      Object.assign(target, { id: "range/" + start, start, end: end - 1 });
    }
    return {
      i, section, cluster: groups.get(section.group) ?? title, degree: 0,
      name: "",
      target, start, end,
      x: 0, y: 0, vx: 0, vy: 0, fx: 0, fy: 0, mass: 0,
    };
  });
  function translate() {
    for (const node of nodes) {
      const { section, target, end, i } = node;
      const title = section.shortTitle ?? section.title;
      if (type === "span") node.name = reference(target.unit) + " – " + reference(units[end - 1]);
      else if (type === "unit") node.name = reference(target.unit);
      else node.name = type === "block" ? title + " " + source[i].chapter : title;
    }
  }
  translate();
  return { type, nodes, lookup, translate, ranked: nodes.slice() };
}

function sizeNodes(graph, degree) {
  if (graph.degree === degree) return;
  graph.degree = degree;
  for (const node of graph.nodes) {
    node.degree = 0;
    for (let i = node.start; i < node.end; i++) node.degree += degree[i];
  }
  graph.ranked.sort((a, b) => b.degree - a.degree || a.i - b.i);
}

function* pairs(graph, links, visible) {
  const weights = new Map(), n = graph.nodes.length;
  yield* visitPairs(links, graph.lookup, n, visible, (key, i) => {
    const weight = visible ? 0.65 + 0.35 * Math.log2(1 + Math.max(0, links.weight[i])) : 1;
    weights.set(key, (weights.get(key) ?? 0) + weight);
  });
  return weights;
}

function* strongest(index, graph) {
  const limit = 9500;
  if (graph.type === "block" && index.links.count < 20000) return index.blockPairs.slice(0, limit);
  const weights = yield* pairs(graph, index.links);
  const buckets = {}, edges = [], n = graph.nodes.length;
  let count = 0;
  for (const [key, weight] of weights) {
    (buckets[weight] ??= []).push(key);
    if (++count % 2048 === 0) yield;
  }
  const strengths = Object.keys(buckets);
  for (let i = strengths.length - 1; i >= 0; i--) {
    const weight = Number(strengths[i]);
    for (const key of buckets[weight]) {
      edges.push({ a: Math.floor(key / n), b: key % n, weight });
      if (edges.length === limit) return edges;
    }
  }
  return edges;
}

function* settle(index, graph) {
  const { nodes } = graph;
  const small = nodes.length <= 48;
  let seed = 372777;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const clusters = new Map();
  for (const p of nodes) if (!clusters.has(p.cluster)) clusters.set(p.cluster, clusters.size);
  const radius = Math.sqrt(nodes.length) * (small ? 28 : 11);
  const origins = index.sectionList.map(s => {
    const group = nodes[graph.lookup(s.start)].cluster;
    const angle = turn * (clusters.get(group) / clusters.size + 0.42);
    return {
      x: radius * (Math.cos(angle) + (random() - 0.5) * 0.6),
      y: radius * (Math.sin(angle) + (random() - 0.5) * 0.6),
      sx: 0, sy: 0, count: 0,
    };
  });
  for (const p of nodes) {
    const origin = origins[p.section.index];
    origin.count++;
    p.x = origin.x + (random() - 0.5) * 110;
    p.y = origin.y + (random() - 0.5) * 110;
  }
  const edges = yield* strongest(index, graph);
  for (const edge of edges) {
    const a = nodes[edge.a], b = nodes[edge.b];
    edge.pull = small ? 1.4 : clamp((edge.weight / 6) ** 1.72, 0.35, 28) * (a.cluster === b.cluster ? 1 : 0.49);
    a.mass += edge.pull;
    b.mass += edge.pull;
  }

  const side = 16, cells = side * side;
  const gx = new Float64Array(cells), gy = new Float64Array(cells);
  const pop = new Int32Array(cells), head = new Int32Array(cells), live = new Int32Array(cells);
  const next = new Int32Array(nodes.length);
  const cell = v => clamp(Math.floor(v / 96) + side / 2, 0, side - 1);
  const passes = small ? 95 : 180;
  for (let pass = 0; pass < passes; pass++) {
    let used = 0;
    gx.fill(0);
    gy.fill(0);
    pop.fill(0);
    head.fill(-1);
    for (const origin of origins) origin.sx = origin.sy = 0;
    for (const p of nodes) {
      const c = cell(p.x) + cell(p.y) * side;
      if (!pop[c]++) live[used++] = c;
      next[p.i] = head[c];
      head[c] = p.i;
      gx[c] += p.x;
      gy[c] += p.y;
      const origin = origins[p.section.index];
      origin.sx += p.x;
      origin.sy += p.y;
    }
    for (let k = 0; k < used; k++) {
      const c = live[k];
      gx[c] /= pop[c];
      gy[c] /= pop[c];
    }
    for (const p of nodes) {
      let rx = 0, ry = 0;
      for (let k = 0; k < used; k++) {
        const c = live[k], dx = p.x - gx[c], dy = p.y - gy[c];
        const d2 = dx * dx + dy * dy;
        if (d2 > 18000) {
          rx += dx * pop[c] / d2;
          ry += dy * pop[c] / d2;
        } else {
          for (let j = head[c]; j !== -1; j = next[j]) {
            const x = p.x - nodes[j].x, y = p.y - nodes[j].y;
            const r2 = x * x + y * y;
            const force = 1 / (r2 + 3) + 0.2 * Math.max(0, 1 - r2 / (small ? 2300 : 470));
            rx += x * force;
            ry += y * force;
          }
        }
      }
      const origin = origins[p.section.index];
      const pull = 0.016 + 0.052 / (1 + p.mass / 7);
      const repel = small ? 12 : 3.5;
      const tether = small ? 0.012 : 0.008;
      p.fx = rx * repel + pull * (origin.sx / origin.count - p.x) - 0.008 * p.x + tether * (origin.x - p.x);
      p.fy = ry * repel + pull * (origin.sy / origin.count - p.y) - 0.009 * p.y + tether * (origin.y - p.y);
      if ((p.i & 127) === 127) yield;
    }
    for (let i = 0; i < edges.length; i++) {
      if ((i & 2047) === 2047) yield;
      const edge = edges[i], a = nodes[edge.a], b = nodes[edge.b];
      const dx = a.x - b.x, dy = a.y - b.y;
      const length = Math.sqrt(dx * dx + dy * dy) + 1;
      const pull = 0.013 * edge.pull * (1 - (small ? 70 : 15) / length) / (1 + length / 130);
      a.fx -= dx * pull;
      a.fy -= dy * pull;
      b.fx += dx * pull;
      b.fy += dy * pull;
    }
    const heat = (1 - pass / passes) ** 0.65;
    for (const p of nodes) {
      p.vx = p.vx * 0.62 + p.fx * heat;
      p.vy = p.vy * 0.62 + p.fy * heat;
      const factor = Math.min(1, 12 * heat / (0.001 + Math.sqrt(p.vx ** 2 + p.vy ** 2)));
      p.x += p.vx * factor;
      p.y += p.vy * factor;
    }
    yield;
  }
  if (nodes.length > 1) {
    for (const axis of ["x", "y"]) {
      const sorted = nodes.slice().sort((a, b) => a[axis] - b[axis]);
      const min = sorted[0][axis], range = sorted.at(-1)[axis] - min;
      sorted.forEach((p, i) => {
        p[axis] += (small ? 0.43 : 0.36) * (min + range * i / (sorted.length - 1) - p[axis]);
      });
    }
  }
}

function project(graph, host, { width, height }, { x, y, zoom }) {
  const { nodes, ranked } = graph;
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const p of nodes) {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    top = Math.min(top, p.y);
    bottom = Math.max(bottom, p.y);
  }
  const small = nodes.length <= 48;
  const margin = Math.min(small ? 64 : 32, width * 0.14, height * 0.12);
  const scale = small ? 1 : clamp(Math.sqrt(width * height / nodes.length) / 24, 0.5, 1.3);
  for (const p of nodes) {
    p.u = 0.5 + (p.x - (left + right) / 2) / Math.max(1, right - left) * (1 - 2 * margin / width);
    p.v = 0.5 + (p.y - (top + bottom) / 2) / Math.max(1, bottom - top) * (1 - 2 * margin / height);
    p.sx = width * (0.5 + (p.u - x) * zoom);
    p.sy = height * (0.5 + (p.v - y) * zoom);
    p.ink = host.groupColor(p.section.group);
    const size = Math.sqrt(p.degree / (ranked[0].degree || 1));
    p.r = (small ? 5 + 5 * size : 1 + 5.1 * size) * scale * Math.min(2, zoom ** 0.36);
    p.visible = p.sx >= 0 && p.sx < width && p.sy >= 0 && p.sy < height;
  }
}

function line(ctx, a, b, color, width, alpha) {
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = alpha;
  ctx.stroke();
}

function dot(ctx, p, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, radius, 0, turn);
  ctx.fill();
}

function star(ctx, p, tokens, radius = p.r) {
  const { sx, sy, ink } = p;
  if (!tokens.light) {
    ctx.globalAlpha = 0.34;
    glow(ctx, sx, sy, radius * 5, ink, "transparent");
    ctx.globalAlpha = 1;
  }
  dot(ctx, p, radius, ink);
  if (radius >= 4 && p.degree) dot(ctx, p, radius * 0.44, tokens.light ? tokens.canvas : tokens.fg);
}

function* network(ctx, graph, frame) {
  const { index, state, tokens, width, height } = frame;
  const { nodes } = graph, n = nodes.length;
  graph.edges = [];
  if (state.showLinks) {
    const visible = state.linkVisible;
    if (graph.visible !== visible) {
      graph.weights = yield* pairs(graph, index.links, visible);
      graph.visible = visible;
    }
    const weights = graph.weights;
    const sparse = weights.size < 2 * n;
    ctx.globalCompositeOperation = tokens.light ? "source-over" : "lighter";
    let count = 0;
    for (const [key, weight] of weights) {
      if (++count % 24 === 0) yield;
      const a = nodes[Math.floor(key / n)], b = nodes[key % n];
      if (Math.max(a.sx, b.sx) < 0 || Math.min(a.sx, b.sx) > width ||
          Math.max(a.sy, b.sy) < 0 || Math.min(a.sy, b.sy) > height) continue;
      const alpha = sparse ? Math.min(0.92, 0.55 + weight * 0.1)
        : Math.min(0.72, 0.001 + weight ** 1.52 * (a.cluster === b.cluster ? 0.0026 : 0.001));
      if (alpha >= 0.04) graph.edges.push(key);
      line(ctx, a, b, a.ink, sparse ? 1.7 : Math.min(1.5, 0.4 + 0.008 * weight), alpha);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  for (let i = n - 1; i >= 0; i--) {
    const p = graph.ranked[i];
    if (p.visible) star(ctx, p, tokens);
    if (i % 32 === 31) yield;
  }
}

function highlights(ctx, graph, { state, index, tokens, focus }) {
  const { nodes, lookup } = graph;
  const marked = new Map();
  function mark(i, color) {
    const p = nodes[lookup(i)];
    if (!p.visible) return;
    if (!marked.has(p)) marked.set(p, new Set());
    marked.get(p).add(color);
  }
  for (const item of state.marks) {
    if (item.unit.index >= state.progress * index.units.length) continue;
    const color = state.colors.get(item.layerId) ?? tokens.accent;
    if (item.type === "span") {
      for (const part of item.parts) {
        for (let i = part.unit.index; i < part.unit.index + part.size; i++) mark(i, color);
      }
    } else mark(item.unit.index, color);
  }
  for (const unit of state.found) mark(unit.index, tokens.accent);
  const dense = nodes.length > 100;
  for (const [p, colors] of marked) {
    let angle = -turn / 4;
    for (const color of colors) {
      ctx.beginPath();
      const end = angle + turn / colors.size;
      ctx.arc(p.sx, p.sy, p.r + (dense ? 1.6 : 4), angle, dense && !state.query ? angle + (end - angle) * 0.31 : end);
      angle = end;
      ctx.lineWidth = dense ? 1.2 : 2.5;
      ctx.strokeStyle = color;
      ctx.globalAlpha = focus ? 0.12 : state.query || !dense ? 1 : 0.6;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function spotlight(ctx, graph, frame) {
  const { focus, state, tokens, index } = frame;
  const { nodes, lookup } = graph, { links } = index;
  const anchor = focus && nodes[lookup(focus.anchor.index)];
  const hoveredLink = state.hover?.linkIndex;
  const hover = state.hover && hoveredLink == null && nodes[lookup(state.hover.unit.index)];
  const lit = new Map();
  const drawn = new Map();
  if (focus) {
    for (const unit of focus.units) lit.set(nodes[lookup(unit.index)], unit);
    for (const { unit } of focus.neighbors) {
      const p = nodes[lookup(unit.index)];
      if (!lit.has(p)) lit.set(p, unit);
    }
    const peak = Math.max(1, focus.neighbors[0]?.weight ?? 1);
    for (const i of focus.links) {
      const a = nodes[lookup(links.from[i])], b = nodes[lookup(links.to[i])];
      if (a === b) continue;
      const key = Math.min(a.i, b.i) * nodes.length + Math.max(a.i, b.i);
      const previous = drawn.get(key);
      if (previous == null || links.weight[i] > links.weight[previous]) drawn.set(key, i);
    }
    for (const i of drawn.values()) {
      const a = nodes[lookup(links.from[i])], b = nodes[lookup(links.to[i])];
      const strength = Math.sqrt(Math.max(0, links.weight[i]) / peak);
      line(ctx, a, b, a === anchor ? b.ink : a.ink, 0.55 + 2.7 * strength, 0.42 + 0.52 * strength);
    }
  }
  if (hoveredLink != null && state.linkVisible(hoveredLink)) {
    const a = nodes[lookup(links.from[hoveredLink])], b = nodes[lookup(links.to[hoveredLink])];
    line(ctx, a, b, tokens.fg, 2, 0.95);
  }
  if (hover && hover !== anchor && state.showLinks) {
    const incident = new Map();
    for (const i of frame.hoverFocus.links) {
      const a = nodes[lookup(links.from[i])], b = nodes[lookup(links.to[i])];
      const other = a === hover ? b : a;
      if (other !== hover) incident.set(other, (incident.get(other) ?? 0) + 1);
    }
    for (const [other, count] of incident) {
      line(ctx, hover, other, hover.ink, 1, incident.size < 25 ? 0.85 : Math.min(0.85, 0.16 * count));
    }
  }
  ctx.globalAlpha = 1;
  for (const p of lit.keys()) {
    if (p.visible && p !== anchor) star(ctx, p, tokens, Math.max(3, p.r));
  }
  for (const p of [anchor, hover]) {
    if (!p?.visible) continue;
    const r = Math.max(p.r + 2, 6);
    dot(ctx, p, r + 4, tokens.fg);
    dot(ctx, p, r + 2.5, tokens.canvas);
    star(ctx, p, tokens, r);
  }
  return { anchor, hover, lit, drawn };
}

function arrange(ctx, host, graph, frame, { anchor, hover, lit }) {
  const { tokens, width, height, focus, state } = frame;
  const { ranked, nodes } = graph;
  const boxes = [], named = new Set();
  const small = nodes.length <= 48;
  const limit = small ? nodes.length + 6 : Math.max(3, Math.ceil(width * height / (focus ? 12500 : 21500)));
  const cols = Math.ceil(width / 6) + 2, rows = Math.ceil(height / 6) + 2;
  const density = new Int32Array(cols * rows);
  for (const p of focus ? lit.keys() : nodes) {
    if (p.visible) density[(Math.floor(p.sy / 6) + 1) * cols + Math.floor(p.sx / 6) + 1] += small || focus ? 1000 : Math.ceil(p.r ** 2);
  }
  for (let i = cols; i < density.length; i++) {
    if (i % cols) density[i] += density[i - 1] + density[i - cols] - density[i - cols - 1];
  }
  const at = (x, y) => density[clamp(Math.floor(y / 6), 0, rows - 1) * cols + clamp(Math.floor(x / 6), 0, cols - 1)];
  function label(p, text, target, kind = "node") {
    if (!p.visible || named.has(p) || boxes.length >= limit) return;
    const strong = kind !== "node", group = kind === "group";
    const font = (strong ? "600 16px " : "500 14px ") + tokens["font-sans"];
    ctx.font = font;
    const lines = [text];
    if (small && width < 480 && ctx.measureText(text).width > 104) {
      const middle = text.indexOf(" ", Math.floor(text.length / 3));
      if (middle > 0) lines.splice(0, 1, text.slice(0, middle), text.slice(middle + 1));
    }
    const w = Math.ceil(Math.max(...lines.map(line => ctx.measureText(line).width))) + 10;
    const h = (strong ? 24 : 22) + (lines.length - 1) * 16;
    if (w > width - 8) return;
    const { sx, sy } = p;
    let best, score = Infinity;
    for (let gap = 0; gap <= (small || focus ? 110 : 80); gap += 12) {
      if (score < gap) break;
      const offset = p.r + gap + (small ? 10 : strong ? 9 : 6);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const x = clamp(Math.round(sx - w / 2 + dx * (w / 2 + offset)), 4, width - 4 - w);
        const y = clamp(Math.round(sy - h / 2 + dy * (h / 2 + offset)), 4, height - 4 - h);
        const ex = clamp(sx, x, x + w), ey = clamp(sy, y, y + h);
        const distance = Math.hypot(ex - sx, ey - sy);
        if (distance < p.r + 4 || distance >= score) continue;
        if (occupied(boxes, { x, y, w, h }, 4, 3)) continue;
        const pad = small ? 12 : 4;
        const cost = at(x + w + pad, y + h + pad) - at(x - pad, y + h + pad) - at(x + w + pad, y - pad) + at(x - pad, y - pad);
        const penalty = distance + cost * (group ? 1.2 : 0.8) + (small && gap ? 20 : 0);
        if (penalty >= score) continue;
        score = penalty;
        const color = group || focus && !strong ? tokens["fg-muted"] : tokens.fg;
        best = { x, y, w, h, lines, target, font, p, group, color, ex, ey, distance };
      }
    }
    if (!best || !strong && (score > 700 || small && best.distance > 44)) return;
    boxes.push(best);
    named.add(p);
  }
  const unitLabel = (p, unit) => label(p, host.reference(unit), { type: "unit", unit });
  if (anchor) {
    const name = state.selection.type === "section" ? anchor.section.title
      : state.selection.type === "block" || state.selection === anchor.target ? anchor.name : host.reference(focus.anchor);
    label(anchor, name, state.selection, "anchor");
  }

  if (focus) {
    for (const [p, unit] of lit) {
      if (focus.units.length === 1) unitLabel(p, unit);
      else label(p, p.name, p.target);
      if (boxes.length >= limit) break;
    }
  } else {
    for (const unit of state.found) {
      unitLabel(nodes[graph.lookup(unit.index)], unit);
      if (boxes.length >= limit) break;
    }
    const groups = new Map();
    for (const p of ranked) {
      if (!p.visible) continue;
      if (!groups.has(p.cluster)) groups.set(p.cluster, { sx: 0, sy: 0, r: 0, visible: true, ink: p.ink, count: 0 });
      const center = groups.get(p.cluster);
      center.sx += p.sx;
      center.sy += p.sy;
      center.count++;
    }
    for (const [name, center] of [...groups].sort((a, b) => b[1].count - a[1].count)) {
      if (center.count < 2 || boxes.length >= limit / 2) break;
      center.sx /= center.count;
      center.sy /= center.count;
      label(center, name, null, "group");
    }
    const represented = new Set();
    for (const p of ranked) {
      if (!p.visible || represented.has(p.cluster)) continue;
      represented.add(p.cluster);
      label(p, p.name, p.target);
    }
    for (const p of ranked) {
      label(p, p.name, p.target);
      if (boxes.length >= limit) break;
    }
  }
  if (hover && hover.visible && !named.has(hover)) {
    if (boxes.length >= limit) boxes.pop();
    label(hover, hover.name, hover.target, "hover");
  }
  return boxes;
}

function annotate(ctx, boxes, tokens) {
  for (const b of boxes) {
    if (b.group || b.distance <= b.p.r + 11) continue;
    ctx.globalAlpha = 0.8;
    leaderLine(ctx, b.p.sx, b.p.sy, b.ex, b.ey, b.p.ink);
  }
  ctx.textBaseline = "middle";
  for (const b of boxes) {
    ctx.font = b.font;
    ctx.globalAlpha = 0.92;
    labelBackground(ctx, b, tokens.canvas);
    ctx.globalAlpha = 1;
    ctx.fillStyle = b.color;
    ctx.textAlign = "center";
    b.lines.forEach((text, i) => paintLabel(ctx, text, b.x + b.w / 2, b.y + b.h / 2 + (i - (b.lines.length - 1) / 2) * 16));
  }
}

function pickLink(index, graph, { drawn, visible, focused }, x, y) {
  const { nodes, lookup, edges } = graph, { links } = index;
  let best = 9, nearest;
  for (const key of focused ? drawn.keys() : edges) {
    const a = nodes[Math.floor(key / nodes.length)], b = nodes[key % nodes.length];
    const dx = b.sx - a.sx, dy = b.sy - a.sy;
    const t = clamp(((x - a.sx) * dx + (y - a.sy) * dy) / (dx * dx + dy * dy), 0, 1);
    const distance = (x - a.sx - t * dx) ** 2 + (y - a.sy - t * dy) ** 2;
    if (distance < best) {
      best = distance;
      nearest = key;
    }
  }
  if (nearest == null) return null;
  if (focused) return { type: "link", linkIndex: drawn.get(nearest) };
  const a = nodes[Math.floor(nearest / nodes.length)], b = nearest % nodes.length;
  let linkIndex;
  for (let u = a.start; u < a.end; u++) {
    for (const i of index.linksOf(u)) {
      if (!visible(i) || lookup(links.from[i] === u ? links.to[i] : links.from[i]) !== b) continue;
      if (linkIndex == null || links.weight[i] > links.weight[linkIndex]) linkIndex = i;
    }
  }
  return linkIndex == null ? null : { type: "link", linkIndex };
}

export const constellationView = {
  id: "constellation",
  create(host) {
    const graph = graphNodes(host), { nodes, lookup } = graph;
    const layout = settle(host.index, graph);
    let settled = false, ready = false, labels = [], destination;
    let width = 1, height = 1, lastLabels, picking;
    let view = { x: 0.5, y: 0.5, zoom: 1 };
    function move(x, y, zoom, redraw = host.invalidate) {
      destination = null;
      zoom = clamp(zoom, 1, 24);
      const margin = 0.5 / zoom;
      view = { x: clamp(x, margin, 1 - margin), y: clamp(y, margin, 1 - margin), zoom };
      redraw();
    }
    const camera = {
      snapshot: () => ({ ...view }),
      restore({ x, y, zoom }) { move(x, y, zoom); },
      reset() { move(0.5, 0.5, 1); },
      pan(dx, dy) { move(view.x - dx / (width * view.zoom), view.y - dy / (height * view.zoom), view.zoom); },
      zoomBy(factor, x = width / 2, y = height / 2) {
        const zoom = clamp(view.zoom * factor, 1, 24);
        const delta = 1 / view.zoom - 1 / zoom;
        move(view.x + (x / width - 0.5) * delta, view.y + (y / height - 0.5) * delta, zoom);
      },
      flyTo(target) {
        if (target.mode === "overview") return camera.reset();
        destination = { node: nodes[lookup(host.index.locate(target).index)], zoom: target.zoom ?? 8 };
        host.invalidate();
      },
    };
    return {
      camera,
      translate() { graph.translate(); lastLabels = null; },
      resize(w, h) { width = w; height = h; lastLabels = null; },
      paint(ctx, frame) {
        const { focus, tokens } = frame;
        sizeNodes(graph, host.index.degrees(frame.state.linkVisible).degree);
        if (!settled) {
          const until = performance.now() + 6;
          do {
            settled = layout.next().done;
          } while (!settled && performance.now() < until);
          if (!settled) {
            host.schedule();
            if (host.reduced.matches || nodes.length <= 48) return;
          }
        }
        project(graph, host, frame, view);
        if (settled && destination) {
          const { node, zoom } = destination;
          move(node.u, node.v, zoom, host.schedule);
          project(graph, host, frame, view);
        }
        ctx.globalAlpha = focus ? 0.14 : 1;
        if (settled) {
          const bitmap = host.layer([view.x, view.y, view.zoom].join("/"), function* (layer) {
            ready = false;
            yield* network(layer, graph, frame);
            ready = true;
          });
          if (bitmap) ctx.drawImage(bitmap, 0, 0, width, height);
        }
        if (!ready) {
          for (const p of nodes) if (p.visible) dot(ctx, p, p.r, p.ink);
        }
        ctx.globalAlpha = 1;
        if (!settled) return;
        if (ready || frame.state.progress < 1 || frame.state.query) highlights(ctx, graph, frame);
        const active = spotlight(ctx, graph, frame);
        picking = frame.state.showLinks && (focus || ready || !host.reduced.matches)
          ? { drawn: active.drawn, focused: !!focus, visible: frame.state.linkVisible } : null;
        const inputs = [view, tokens, focus, active.hover, frame.state.found, ready, document.fonts.status];
        if (!lastLabels || inputs.some((value, i) => value !== lastLabels[i])) {
          labels = arrange(ctx, host, graph, frame, active);
          lastLabels = inputs;
        }
        annotate(ctx, labels, tokens);
      },
      pick(x, y) {
        const label = labels.find(b => b.target && contains(b, x, y, true));
        if (label) return label.target;
        let nearest, best = Infinity;
        for (const p of graph.ranked) {
          if (!p.visible) continue;
          const distance = (p.sx - x) ** 2 + (p.sy - y) ** 2;
          if (distance <= p.r ** 2) {
            nearest = p;
            break;
          }
          if (distance < best && distance < (p.r + 5) ** 2) {
            nearest = p;
            best = distance;
          }
        }
        if (nearest) return labels.find(b => b.p === nearest)?.target ?? nearest.target;
        return picking ? pickLink(host.index, graph, picking, x, y) : null;
      },
      destroy() { layout.return(); },
    };
  },
};
