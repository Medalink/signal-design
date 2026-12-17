import { channels, strokeAt, paintLabel } from "./atlas-paint.js";
import { clamp } from "./atlas-layout.js";

const turn = 2 * Math.PI;
const top = -turn / 4;

function layout(index, width, height) {
  const { sectionList, units, charStart } = index;
  const size = Math.min(width, height) / 2;
  const outside = Math.max(1, size - Math.min(size * 0.2, 36));
  const band = Math.min(10, outside * 0.05);
  const ticks = Math.max(3, Math.min(28, outside * 0.125));
  const radius = Math.max(1, outside - band - ticks);
  const breaks = sectionList.map((s, i) => s.division !== sectionList.at(i - 1).division);
  const count = breaks.filter(Boolean).length;
  const gap = count ? Math.min(0.038, 0.6 / count) : 0;
  const scale = (turn - gap * count) / charStart.at(-1);
  let offset = top;
  const start = new Float64Array(units.length);
  const angle = new Float64Array(units.length);
  const x = new Float64Array(units.length), y = x.slice(), bx = x.slice(), by = x.slice();
  const sections = sectionList.map(section => {
    const { index: id, start: first, count } = section;
    if (id && breaks[id]) offset += gap;
    const a = offset + scale * charStart[first], z = offset + scale * charStart[first + count];
    const mid = (a + z) / 2;
    for (let i = first; i < first + count; i++) {
      start[i] = offset + scale * charStart[i];
      const t = angle[i] = start[i] + scale * (charStart[i + 1] - charStart[i]) / 2;
      const bend = t + (mid - t) * 0.84;
      x[i] = radius * Math.cos(t);
      y[i] = radius * Math.sin(t);
      bx[i] = radius * 0.79 * Math.cos(bend);
      by[i] = radius * 0.79 * Math.sin(bend);
    }
    return { a, z, mid, section };
  });
  return { outside, band, ticks, radius, sections, start, angle, x, y, bx, by };
}

function arc(ctx, radius, a, z, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(0, 0, radius, a, z);
  ctx.stroke();
}

function tick(ctx, t, r, end, color, width) {
  const x = Math.cos(t), y = Math.sin(t);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x * r, y * r);
  ctx.lineTo(x * end, y * end);
  ctx.stroke();
}

function* bands(ctx, ring, index, tokens, colors, { degree, total }) {
  const { radius, outside, band, ticks, angle, start, sections } = ring;
  const { units } = index;
  const density = units.length / (turn * radius);
  const max = Math.max(1, 4 * total * 2 / units.length);
  const edge = outside - band - 2;
  const sparse = units.length < radius;
  for (const { section, a, z } of sections) {
    const ink = colors[section.index];
    const inset = Math.min((z - a) * 0.12, 1 / outside);
    ctx.globalAlpha = 1;
    arc(ctx, outside - band / 2, a + inset, z - inset, ink, band);
    ctx.globalAlpha = 0.13;
    arc(ctx, (radius + edge) / 2, a + inset, z - inset, ink, ticks - 2);
    ctx.globalAlpha = clamp(2.5 / density, 0.14, 0.92);
    for (let i = section.start; i < section.start + section.count; i++) {
      const length = Math.min(1, Math.sqrt(degree[i] / max));
      if (sparse) tick(ctx, angle[i], edge, radius, ink, 1);
      tick(ctx, angle[i], edge, edge - (ticks - 2) * (0.25 + 0.75 * length), ink, clamp(0.6 / density, 0.55, 3));
      if ((i & 511) === 511) yield;
    }
  }
  ctx.globalAlpha = 1;
  for (const block of index.blocks) {
    const boundary = block.start === sections[block.section].section.start;
    tick(ctx, start[block.start], edge, boundary ? radius : edge - ticks * 0.25, tokens.canvas, boundary ? 1.5 : 0.75);
  }
}

function chord(path, ring, a, b) {
  const { x, y, bx, by, radius } = ring;
  const dx = bx[b] - bx[a], dy = by[b] - by[a];
  const pull = 0.95 - 0.2 * Math.min(1, Math.sqrt(dx * dx + dy * dy) / radius);
  const mx = (bx[a] + bx[b]) * pull / 2, my = (by[a] + by[b]) * pull / 2;
  path.moveTo(x[a], y[a]);
  path.bezierCurveTo(bx[a], by[a], mx - dx * 0.35 * pull, my - dy * 0.35 * pull, mx, my);
  path.bezierCurveTo(mx + dx * 0.35 * pull, my + dy * 0.35 * pull, bx[b], by[b], x[b], y[b]);
}

function trace(path, ring, a, b, depth) {
  const { x, y, bx, by } = ring;
  path.moveTo(x[a], y[a]);
  if (depth) path.bezierCurveTo(depth * x[a], depth * y[a], depth * x[b], depth * y[b], x[b], y[b]);
  else path.bezierCurveTo(0.58 * bx[a], 0.58 * by[a], 0.58 * bx[b], 0.58 * by[b], x[b], y[b]);
}

function pigment(color, light) {
  const rgb = channels(color);
  return Array.from(rgb.subarray(0, 3), c => ((light ? 255 - c : c) / 255) ** 2);
}

function* density(ctx, ring, index, colors, light, edges) {
  const ratio = ctx.getTransform().a;
  const half = Math.ceil(ring.radius * ratio) + 1, side = half * 2;
  const left = Math.round(ctx.canvas.width / 2) - half, upper = Math.round(ctx.canvas.height / 2) - half;
  const inks = colors.map(color => pigment(color, light));
  const image = ctx.getImageData(left, upper, side, side);
  const sums = new Float32Array(side * side * 3);
  const { from, to } = index.links;
  let r, g, b, x, y;
  function lineTo(px, py) {
    const endX = half + px * ratio, endY = half + py * ratio;
    const dx = endX - x, dy = endY - y;
    const steps = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
    const sx = dx / steps, sy = dy / steps;
    const red = r, green = g, blue = b;
    let u = x, v = y;
    for (let i = 0; i < steps; i++) {
      const at = ((u | 0) + (v | 0) * side) * 3;
      sums[at] += red;
      sums[at + 1] += green;
      sums[at + 2] += blue;
      u += sx;
      v += sy;
    }
    x = endX;
    y = endY;
  }
  const pen = {
    moveTo(px, py) { x = half + px * ratio; y = half + py * ratio; },
    bezierCurveTo(ax, ay, bx, by, cx, cy) {
      const ox = (x - half) / ratio, oy = (y - half) / ratio;
      for (let i = 1; i <= 10; i++) {
        const t = i / 10, u = 1 - t;
        const p = u * u * u, q = 3 * u * u * t, s = 3 * u * t * t, h = t * t * t;
        lineTo(p * ox + q * ax + s * bx + h * cx, p * oy + q * ay + s * by + h * cy);
      }
    },
  };
  const passes = edges.length > 50000 ? 8 : 1;
  for (let pass = 0; pass < passes; pass++) {
    for (let i = pass; i < edges.length; i += passes) {
      const id = edges[i];
      const a = from[id];
      const ink = inks[index.unitSection[a]];
      r = ink[0];
      g = ink[1];
      b = ink[2];
      chord(pen, ring, a, to[id]);
      if ((i - pass) % (passes * 256) === 0) yield;
    }
    if ((pass + 1) & pass) continue;
    const exposure = 1 + edges.length * (pass + 1) / (passes * half * 3.8);
    const pixels = image.data;
    for (let j = 0, k = 0; j < sums.length; j += 3, k += 4) {
      if ((k & 65535) === 0) yield;
      const peak = Math.max(sums[j], sums[j + 1], sums[j + 2]);
      if (!peak) continue;
      for (let c = 0; c < 3; c++) {
        const value = 255 * sums[j + c] / peak;
        pixels[k + c] = light ? 255 - value : value;
      }
      pixels[k + 3] = 248 * (1 - Math.exp(-peak / exposure));
    }
    ctx.putImageData(image, left, upper);
  }
}

function* backdrop(ctx, ring, frame, colors, targets, largeFocus) {
  const { state, index, tokens, width, height } = frame;
  const { links, unitSection } = index;
  targets.paths.length = targets.marks.length = 0;
  targets.sparse = false;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  yield* bands(ctx, ring, index, tokens, colors, index.degrees(state.linkVisible));
  ctx.restore();
  if (!state.showLinks) return;
  const visible = new Int32Array(links.count);
  let count = 0;
  for (let i = 0; i < links.count; i++) {
    if (state.linkVisible(i)) visible[count++] = i;
    if ((i & 16383) === 16383) yield;
  }
  targets.sparse = count < 100;
  if (count > 1024) {
    yield* density(ctx, ring, index, colors, tokens.light, visible.subarray(0, count));
  } else {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.lineWidth = 1 / ctx.getTransform().a;
    ctx.globalAlpha = clamp(8 / Math.sqrt(count), 0.16, 0.82);
    for (const linkIndex of visible.subarray(0, count)) {
      const path = new Path2D();
      const a = links.from[linkIndex];
      if (targets.sparse) trace(path, ring, a, links.to[linkIndex]);
      else chord(path, ring, a, links.to[linkIndex]);
      ctx.strokeStyle = colors[unitSection[a]];
      ctx.stroke(path);
      targets.paths.push({ linkIndex, path });
      if ((targets.paths.length & 127) === 0) yield;
    }
    ctx.restore();
  }
  if (largeFocus) {
    ctx.fillStyle = tokens.canvas;
    ctx.globalAlpha = 0.76;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
    yield* density(ctx, ring, index, colors, tokens.light, largeFocus.links);
  }
}

function labels(ctx, ring, frame, active, colors) {
  const { width, height, tokens, index } = frame;
  const { outside, sections } = ring;
  const used = [];
  const candidates = new Set();
  if (frame.state.hover) candidates.add(index.unitSection[frame.state.hover.unit.index]);
  for (const id of active) candidates.add(id);
  if (!frame.focus || sections.length < 10) {
    for (const section of index.bySize) candidates.add(section.index);
  }
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  for (const id of candidates) {
    const { section, mid: center, z, a } = sections[id];
    const highlight = active.has(id);
    if (!highlight && (z - a) * outside < 17) continue;
    ctx.font = (highlight ? "600 14px " : "500 14px ") + tokens["font-sans"];
    ctx.fillStyle = !highlight && frame.focus ? tokens["fg-muted"] : tokens.fg;
    const text = section.shortTitle ?? section.title;
    const w = ctx.measureText(text).width;
    const radialFirst = sections.length >= 10;
    const shifts = highlight ? [0, -11, 11, -22, 22] : [0];
    place: for (const shift of shifts) {
      const mid = center + shift / outside;
      const c = Math.cos(mid), s = Math.sin(mid);
      for (const radial of [radialFirst, !radialFirst]) {
        const extent = radial ? w / 2 : 9;
        const r = outside + 7 + extent;
        const spread = Math.atan2(radial ? 11 : w / 2 + 5, outside + 6);
        const dx = Math.abs(c) * extent + Math.abs(s) * (radial ? 9 : w / 2);
        const dy = Math.abs(s) * extent + Math.abs(c) * (radial ? 9 : w / 2);
        if (Math.abs(r * c) + dx > width / 2 - 2 || Math.abs(r * s) + dy > height / 2 - 2) continue;
        if (used.some(b => Math.min(Math.abs(b.mid - mid), turn - Math.abs(b.mid - mid)) < spread + b.spread)) continue;
        if (shift) {
          ctx.beginPath();
          ctx.moveTo(outside * Math.cos(center), outside * Math.sin(center));
          ctx.lineTo((outside + 7) * c, (outside + 7) * s);
          ctx.strokeStyle = colors[id];
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(r * c, r * s);
        ctx.rotate(mid + (radial ? c < 0 ? Math.PI : 0 : s > 0 ? -Math.PI / 2 : Math.PI / 2));
        paintLabel(ctx, text, 0, 0);
        ctx.restore();
        used.push({ mid, spread, section, c, s, r, extent, half: radial ? 9 : w / 2 });
        break place;
      }
    }
  }
  return used;
}

function layerMarks(ctx, ring, frame, targets) {
  targets.length = 0;
  const { state, tokens, index } = frame;
  const { radius, angle, start, ticks } = ring;
  const sparse = index.units.length < radius;
  const offsets = new Map();
  for (const mark of state.marks) {
    const i = mark.unit.index;
    const ink = state.colors.get(mark.layerId) ?? tokens.accent;
    const span = mark.type === "span";
    const r = radius + (span ? 2 : sparse ? 4 : ticks * 0.36);
    const end = span ? i + mark.end - mark.start : i;
    const lane = sparse && !span ? offsets.get(i) ?? 0 : 0;
    if (sparse && !span) offsets.set(i, lane + 1);
    const a = span ? start[i] : angle[i] + Math.min(lane * 9 / r, (angle[i] - start[i]) * 0.7);
    const z = span ? angle[end] * 2 - start[end] : a;
    const pad = Math.max(0, (span ? 1 : sparse ? 3.5 : 1.2) / r - (z - a) / 2);
    arc(ctx, r, a - pad, z + pad, ink, sparse ? 6 : 3);
    targets.push({ a: a - pad, z: z + pad, r, mark });
  }
}

function overlay(ctx, frame, ring, colors, largeFocus, preview, sparse) {
  const { focus, state, tokens, index } = frame;
  const { hover } = state;
  const { links, unitSection } = index;
  const { angle, start, radius, outside, band, sections } = ring;
  const paths = [], landings = [], active = new Set();
  function highlight(i) {
    const id = unitSection[i];
    active.add(id);
    return colors[id];
  }
  function draw(ids, home, hovering) {
    const step = hovering ? Math.max(1, Math.ceil(ids.length / 768)) : 1;
    for (let j = 0; j < ids.length; j += step) {
      const linkIndex = ids[j], a = links.from[linkIndex], b = links.to[linkIndex];
      const other = unitSection[a] === unitSection[home] ? b : a;
      const path = new Path2D();
      if (ids.length <= 100 && !hovering) trace(path, ring, a, b, 0.32 + 0.36 * (j * 0.618 % 1));
      else if (sparse) trace(path, ring, a, b);
      else chord(path, ring, a, b);
      const selected = state.selection?.linkIndex === linkIndex;
      ctx.strokeStyle = selected || hovering && ids.length === 1 ? tokens.fg : colors[unitSection[other]];
      ctx.lineWidth = ids.length < 10 || focus?.neighbors[0]?.linkIndex === linkIndex ? 2.25 : 1;
      ctx.globalAlpha = clamp(4.8 / Math.sqrt(ids.length / step), 0.1, 0.94);
      ctx.stroke(path);
      paths.push({ path, linkIndex });
    }
    ctx.globalAlpha = 1;
  }
  if (focus) {
    const home = focus.anchor.index;
    highlight(home);
    if (!largeFocus) draw(focus.links, home, false);
    for (const { unit } of focus.neighbors) {
      const ink = highlight(unit.index);
      if (landings.length >= radius * 0.55) continue;
      tick(ctx, angle[unit.index], radius - 3, outside + 2, ink, 2);
      if (landings.length < 8) {
        ctx.fillStyle = ink;
        ctx.fillRect(ring.x[unit.index] - 2.5, ring.y[unit.index] - 2.5, 5, 5);
      }
      landings.push(unit);
    }
    const end = focus.units.at(-1).index;
    if (focus.selection.type !== "link" && home !== end) arc(ctx, outside + 2, start[home], 2 * angle[end] - start[end], tokens.fg, 2);
    tick(ctx, angle[home], radius - 5, outside + 4, tokens.fg, 3);
    ctx.fillStyle = tokens.fg;
    ctx.fillRect(ring.x[home] - 3.5, ring.y[home] - 3.5, 7, 7);
  }
  if (hover) {
    const i = hover.unit.index;
    highlight(i);
    const hovered = paths.find(p => p.linkIndex === hover.linkIndex);
    if (hovered) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = tokens.fg;
      ctx.stroke(hovered.path);
    } else if (preview) draw(preview, i, true);
    if (hover.type === "section" || hover.type === "block") {
      const section = sections[unitSection[i]];
      const end = i + (hover.type === "section" ? section.section.count : index.blocks[hover.block].count) - 1;
      arc(ctx, outside + 3, start[i], 2 * angle[end] - start[end], tokens.fg, 2);
    } else tick(ctx, angle[i], radius - 4, outside + 3, tokens.fg, 2);
  }
  for (const id of active) {
    const { a, z } = sections[id];
    const inset = Math.min((z - a) * 0.12, 1 / outside);
    arc(ctx, outside - band / 2, a + inset, z - inset, colors[id], band);
  }
  return { active, paths, landings };
}

function pickRing(ctx, frame, ring, scene, x, y) {
  const { index } = frame;
  const { outside, band, radius, start, sections, ticks } = ring;
  for (const b of scene.names) {
    if (Math.abs(x * b.c + y * b.s - b.r) <= b.extent + 2 && Math.abs(y * b.c - x * b.s) <= b.half + 2) {
      return { type: "section", unit: b.section.anchor };
    }
  }
  const r = Math.hypot(x, y);
  if (r > outside + 5) return null;
  if (r < radius - 4) {
    const link = strokeAt(ctx, scene.paths, x, y);
    return link ? { type: "link", linkIndex: link.linkIndex } : null;
  }
  const t = (Math.atan2(y, x) - top + turn) % turn + top;
  let lo = 0, hi = start.length;
  while (lo + 1 < hi) {
    const m = (lo + hi) >> 1;
    if (start[m] <= t) lo = m;
    else hi = m;
  }
  const section = sections[index.unitSection[lo]];
  if (t > section.z) return null;
  if (r >= outside - band - 1) return { type: "section", unit: section.section.anchor };
  const landing = scene.landings.find(unit => Math.abs(ring.angle[unit.index] - t) * r <= 2);
  if (landing) return { type: "unit", unit: landing };
  const mark = scene.marks.findLast(m => Math.abs(m.r - r) < 3 && t >= m.a && t <= m.z &&
    m.mark.unit.index < frame.state.progress * index.units.length);
  if (mark) return mark.mark;
  if (r > radius + ticks * 0.7) return { type: "block", block: index.unitBlock[lo] };
  return { type: "unit", unit: index.units[lo] };
}

export const ringView = {
  id: "ring",
  create(host) {
    const targets = { paths: [], marks: [], sparse: false };
    let ring, pick;
    return {
      camera: null,
      resize(width, height) {
        ring = layout(host.index, width, height);
        pick = null;
      },
      paint(ctx, frame) {
        const { width, height, state, focus } = frame;
        const colors = ring.sections.map(s => host.groupColor(s.section.group));
        const largeFocus = focus?.links.length > 1024 ? focus : null;
        const bitmap = host.layer(largeFocus ?? "ring", layer => backdrop(layer, ring, frame, colors, targets, largeFocus));
        if (bitmap) {
          ctx.globalAlpha = largeFocus ? 1 : focus ? 0.2 : state.hover ? 0.48 : 1;
          ctx.drawImage(bitmap, 0, 0, width, height);
          ctx.globalAlpha = 1;
        }
        ctx.translate(width / 2, height / 2);
        ctx.globalAlpha = focus ? 0.2 : 1;
        layerMarks(ctx, ring, frame, targets.marks);
        ctx.globalAlpha = 1;
        if (state.progress < 1) {
          const at = ring.start[Math.floor(state.progress * ring.start.length)];
          ctx.globalAlpha = 0.88;
          arc(ctx, ring.radius + ring.ticks / 2, at, turn + top, frame.tokens.canvas, ring.ticks);
          ctx.globalAlpha = 1;
          tick(ctx, at, ring.radius - 4, ring.outside + 3, frame.tokens.fg, 2);
        }
        const preview = frame.hoverFocus?.links;
        const scene = overlay(ctx, frame, ring, colors, largeFocus, preview, targets.sparse);
        if (state.query && !focus && state.found.size <= ring.radius) {
          for (const unit of state.found) {
            scene.landings.push(unit);
            const t = ring.angle[unit.index];
            tick(ctx, t, ring.radius - 4, ring.outside + 4, frame.tokens.canvas, 5);
            tick(ctx, t, ring.radius - 4, ring.outside + 4, frame.tokens.fg, 2.5);
          }
        }
        if (!focus) scene.paths.unshift(...targets.paths);
        scene.marks = targets.marks;
        scene.names = labels(ctx, ring, frame, scene.active, colors);
        pick = (x, y) => pickRing(ctx, frame, ring, scene, x - width / 2, y - height / 2);
      },
      pick(x, y) { return pick?.(x, y) ?? null; },
      destroy() { pick = ring = null; targets.paths.length = targets.marks.length = 0; },
    };
  },
};
