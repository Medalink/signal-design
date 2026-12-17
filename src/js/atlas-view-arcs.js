import { channels as sampleChannels, fitText, paintLabel } from "./atlas-paint.js";
import { clamp } from "./atlas-layout.js";

function ramp(ctx, tokens, x, width) {
  const gradient = ctx.createLinearGradient(x, 0, x + width, 0);
  const colors = ["warning", "pending", "success", "accent", "chart-4", "extra", "danger"];
  colors.forEach((key, i) => gradient.addColorStop(i / (colors.length - 1), tokens[key]));
  return gradient;
}

function arc(ctx, a, b, { axis, stretch }, ink, weight, opacity) {
  ctx.beginPath();
  const radius = Math.max(0.5, Math.abs(a - b) / 2);
  ctx.ellipse((a + b) / 2, axis, radius, radius * stretch, 0, Math.PI, 2 * Math.PI);
  ctx.strokeStyle = ink;
  ctx.globalAlpha = opacity;
  ctx.lineWidth = weight;
  ctx.stroke();
}

function* field(ctx, { index, state, tokens }, view, denseFocus) {
  const { point, axis, span, stretch } = view;
  const crownRatio = stretch * stretch / Math.hypot(1, stretch);
  const { links } = index;
  const ratio = ctx.getTransform().a;
  const width = ctx.canvas.width, height = Math.round(axis * ratio);
  const size = Math.min(width, 256);
  const palette = sampleChannels(ramp(ctx, tokens, 0, size), size);

  const left = new Int32Array(links.count), right = new Int32Array(links.count);
  const candidates = new Int32Array(links.count);
  view.candidates = null;
  const focused = denseFocus && new Uint8Array(links.count);
  if (focused) {
    for (let i = 0; i < denseFocus.links.length; i++) {
      focused[denseFocus.links[i]] = 1;
      if ((i & 8191) === 8191) yield;
    }
  }
  let count = 0, visible = 0;
  for (let i = 0; i < links.count; i++) {
    if ((i & 4095) === 4095) yield;
    if (!state.linkVisible(i)) continue;
    visible++;
    const a = Math.round(point(links.from[i]) * ratio), b = Math.round(point(links.to[i]) * ratio);
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (hi < 0 || lo >= width || lo < 0 && hi >= width && -lo * (hi - width) * stretch * stretch > height * height) continue;
    if (focused) focused[count] = focused[i];
    candidates[count] = i;
    left[count] = lo;
    right[count++] = hi;
  }
  view.visible = visible;
  view.candidates = candidates.subarray(0, count);
  if (!focused && count < 1024) {
    for (let i = 0; i < count; i++) {
      const d = right[i] - left[i];
      const k = Math.min(size - 1, Math.round(d / (ratio * span) * (size - 1))) * 4;
      const color = "rgb(" + palette[k] + " " + palette[k + 1] + " " + palette[k + 2] + ")";
      arc(ctx, left[i] / ratio, right[i] / ratio, view, color, count < 64 ? 2.4 : 1 / ratio, count < 64 ? 0.88 : 0.45);
      if ((i & 15) === 15) yield;
    }
    return;
  }

  const exposure = Math.max(1, count / width * (tokens.light ? 0.82 : 0.72));
  const channels = new Float32Array(size * (focused ? 6 : 3));
  for (let i = 0; i < size; i++) {
    const gain = (0.42 + 3.25 * (i / size) ** 2) / exposure;
    for (let c = 0; c < 3; c++) {
      const value = palette[i * 4 + c] / 255;
      const strength = gain * (tokens.light ? 1 - value : value) ** 2;
      channels[i * 3 + c] = focused ? strength * 0.25 : strength;
      if (focused) channels[(i + size) * 3 + c] = strength * Math.min(exposure, count / denseFocus.links.length);
    }
  }
  const curve = Uint8Array.from({ length: 4096 }, (_, i) => Math.round(255 * (1 - Math.exp(-((i / 1024) ** 1.45)))));
  const rows = 32;
  const strip = ctx.createImageData(width, rows);
  const sums = new Float32Array(width * rows * 3);
  function add(p, k) {
    sums[p] += channels[k];
    sums[p + 1] += channels[k + 1];
    sums[p + 2] += channels[k + 2];
  }
  for (let start = 0; start < height; start += rows) {
    sums.fill(0);
    for (let i = 0; i < count; i++) {
      if ((i & 2047) === 2047) yield;
      const a = left[i], b = right[i], d = b - a, r = d / 2;
      if (r * stretch < start - 0.5) continue;
      const distance = Math.min(size - 1, Math.round(d * (size - 1) / (span * ratio)));
      const k = (distance + (focused?.[i] ? size : 0)) * 3;
      const crown = Math.ceil(r * crownRatio);
      const end = Math.min(crown, start + rows);
      for (let y = start; y < end; y++) {
        const dx = Math.round(r - Math.sqrt(r * r - (y / stretch) ** 2));
        const row = (rows - 1 - y + start) * width;
        if (a + dx >= 0 && a + dx < width) add((row + a + dx) * 3, k);
        if (b - dx >= 0 && b - dx < width) add((row + b - dx) * 3, k);
      }
      if (crown >= start + rows) continue;
      const y0 = Math.max(0, start - 0.5, crown - 0.5) / stretch;
      const edge = Math.ceil(r - Math.sqrt(r * r - y0 * y0));
      for (let x = Math.max(0, a + edge); x <= Math.min(width - 1, b - edge); x++) {
        const y = Math.round(stretch * Math.sqrt((x - a) * (b - x)));
        if (y >= start + rows) {
          if (x >= a + r) break;
          x = a + b - x;
          continue;
        }
        add(((rows - 1 - y + start) * width + x) * 3, k);
      }
    }
    for (let p = 0, j = 0; p < sums.length; p += 3, j += 4) {
      for (let c = 0; c < 3; c++) {
        const v = curve[Math.min(4095, Math.round(sums[p + c] * 1024))];
        strip.data[j + c] = tokens.light ? 255 - v : v;
      }
      strip.data[j + 3] = 255;
    }
    ctx.putImageData(strip, 0, height - start - rows);
    yield;
  }
}

function projection(index, width, height, center, zoom, showLinks) {
  const { charStart } = index;
  const inset = width < 480 ? 12 : 20;
  const bars = clamp(Math.round(height * (showLinks ? 0.11 : 0.28)), 18, 160);
  const footer = Math.max(bars + (index.divisions.length ? 104 : 68), Math.min(130, height * 0.32));
  const fit = Math.max(1, Math.min(width - inset * 2, 2 * Math.max(50, height - footer - 24)));
  const span = fit * zoom;
  const x = width / 2 - center * span;
  const scale = span / charStart.at(-1);
  const edge = i => x + charStart[i] * scale;
  const point = i => x + (charStart[i] + charStart[i + 1]) / 2 * scale;
  const axis = Math.max(1, Math.round(showLinks ? height - footer : (height - footer + 78) / 2));
  const stretch = Math.max(1, (axis - 72) * 2 / fit);
  return { inset, fit, span, x, edge, point, axis, bars, stretch };
}

function drawAxis(ctx, host, frame, view, targets) {
  const { tokens, index, width, height, state } = frame;
  const focus = state.showLinks && index.links.count ? frame.focus : null;
  const { sectionList, blocks, unitSection, units, charStart } = index;
  const { axis, bars, edge, point } = view;
  const hover = state.hover;
  const band = axis + (focus ? 28 : bars + 29);
  const color = i => host.groupColor(sectionList[unitSection[i]].group);
  const range = item => edge(item.start + item.count) - edge(item.start);
  const font = "500 14px " + tokens["font-sans"];
  ctx.font = font;
  ctx.textBaseline = "middle";
  ctx.fillStyle = tokens["line-strong"];
  ctx.fillRect(edge(0), axis, view.span, 1);
  if (!focus) {
    let longest = 1;
    for (const block of blocks) longest = Math.max(longest, charStart[block.start + block.count] - charStart[block.start]);
    for (const block of blocks) {
      const x = edge(block.start), w = range(block);
      if (x > width || x + w < 0) continue;
      const length = charStart[block.start + block.count] - charStart[block.start];
      ctx.fillStyle = color(block.start);
      ctx.globalAlpha = w > 8 ? 0.55 : 0.85;
      ctx.fillRect(x, axis + 7, Math.max(0.45, w - Math.min(w * 0.25, 2)), bars * length / longest);
      if (w / block.count > 9 && units.length > 128) {
        ctx.fillStyle = tokens.fg;
        for (let i = block.start; i < block.start + block.count; i++) {
          ctx.fillRect(point(i) - 1, axis + 2, 2, 4);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  for (const s of sectionList) {
    const x = edge(s.start), w = range(s);
    if (x > width || x + w < 0) continue;
    ctx.fillStyle = host.groupColor(s.group);
    ctx.globalAlpha = focus ? 0.48 : 1;
    ctx.fillRect(x, band, Math.max(0.5, w - 1), 5);
    ctx.globalAlpha = 1;
    if (!focus) {
      ctx.fillStyle = tokens["fg-subtle"];
      ctx.fillRect(x, band + 7, 1, 5);
    }
  }

  if (!focus) {
    const names = [];
    for (const s of index.bySize) {
      const x = Math.max(edge(s.start), 0), end = Math.min(edge(s.start + s.count), width);
      if (end <= x) continue;
      const label = s.shortTitle ?? s.title, w = ctx.measureText(label).width;
      const left = clamp((x + end - w) / 2, 5, width - w - 5);
      if (end - x < w * 0.28 || w > width - 10 || names.some(box => left < box.x + box.w + 12 && left + w + 12 > box.x)) continue;
      ctx.fillStyle = hover?.unit.sectionId === s.id ? tokens.fg : tokens["fg-muted"];
      paintLabel(ctx, label, left, band + 25);
      const box = { x: left, y: band + 13, w, h: 24, item: { type: "section", unit: s.anchor } };
      targets.push(box);
      names.push(box);
    }
    let last = 0;
    for (let i = 0; i < sectionList.length;) {
      const first = sectionList[i++];
      while (i < sectionList.length && sectionList[i].division === first.division) i++;
      if (!first.division) continue;
      const x = Math.max(edge(first.start), 0), end = Math.min(edge(sectionList[i]?.start ?? units.length), width);
      if (end - x <= 3) continue;
      ctx.fillStyle = tokens["line-strong"];
      ctx.fillRect(x, band + 44, end - x - 3, 1);
      const w = ctx.measureText(first.division).width;
      const left = clamp((x + end - w) / 2, 5, width - w - 5);
      if (end - x < w * 0.6 || left < last || left + w > width) continue;
      last = left + w + 12;
      ctx.fillStyle = tokens["fg-muted"];
      paintLabel(ctx, first.division, left, band + 61);
    }
  }
  const track = band - 16;
  const lanes = new Map();
  for (const mark of state.marks) {
    const i = mark.unit.index;
    if (i >= units.length * state.progress) continue;
    const span = mark.type === "span";
    const end = span ? Math.min(i + mark.end - mark.start + 1, units.length) : i + 1;
    const w = span ? Math.max(3, edge(end) - edge(i)) : clamp((edge(end) - edge(i)) / 5, 3, 7);
    const lane = lanes.get(i) ?? 0;
    const x = span ? edge(i) : point(i) - w / 2 + lane * (w + 1);
    if (!span && x + w * 2 + 1 < edge(end)) lanes.set(i, lane + 1);
    if (x + w < 0 || x >= width) continue;
    const y = span ? track : track + 7;
    ctx.fillStyle = hover?.id === mark.id ? tokens.fg : state.colors.get(mark.layerId) ?? tokens.accent;
    ctx.fillRect(x, y, w, 5);
    targets.push({ x, y, w, h: 6, item: mark });
  }
  if (state.progress < 1) {
    ctx.fillStyle = tokens.fg;
    ctx.fillRect(edge(Math.floor(units.length * state.progress)), axis, 1, band - axis);
  }
  if (!focus) return;

  const angle = Math.PI * 0.32;
  const labels = new Map();
  let maxWidth = 0;
  for (let i = -1; i < focus.neighbors.length; i++) {
    const unit = i < 0 ? focus.anchor : focus.neighbors[i].unit;
    const x = point(unit.index);
    if (x < 0 || x > width || labels.has(unit.sectionId)) continue;
    const section = index.sections.get(unit.sectionId);
    const text = section.shortTitle ?? section.title;
    const w = ctx.measureText(text).width;
    if (w * Math.sin(angle) > height - band - 44 || w * Math.cos(angle) > width - 26) continue;
    if (Math.max(maxWidth, w) * Math.cos(angle) + labels.size * 24 + 24 > width) continue;
    maxWidth = Math.max(maxWidth, w);
    labels.set(unit.sectionId, { x, text, w, unit });
  }
  const sorted = [...labels.values()].sort((a, b) => a.x - b.x);
  let next = width - 12;
  for (let i = sorted.length - 1; i >= 0; i--) {
    const label = sorted[i];
    label.left = Math.max(10 + i * 24, Math.min(next, label.x, width - label.w * Math.cos(angle) - 12));
    next = label.left - 24;
  }
  for (const { x, text, unit, left, w } of sorted) {
    const ink = color(unit.index);
    ctx.beginPath();
    ctx.moveTo(x, band + 6);
    ctx.lineTo(left, band + 29);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.save();
    ctx.translate(left, band + 36);
    ctx.rotate(angle);
    ctx.fillStyle = hover?.unit === unit ? tokens.fg : tokens["fg-muted"];
    paintLabel(ctx, text, 0, 0);
    ctx.restore();
    targets.push({ x: left, y: band + 36, w, angle, item: { type: "unit", unit } });
  }
}

function paint(ctx, host, frame, view, cached, preview) {
  const { index, width, state, focus, tokens } = frame;
  const { axis, inset, point, edge } = view;
  const { links, units, unitBlock, sectionList, unitSection } = index;
  const { hover } = state;
  const targets = [];
  const color = i => host.groupColor(sectionList[unitSection[i]].group);
  const active = focus ?? preview;
  const detail = hover ?? state.selection;
  const highlight = detail?.linkIndex;
  const denseFocus = active?.links.length > 1024 ? active : null;
  if (state.showLinks && links.count) {
    const key = [cached.x, cached.span, cached.axis, denseFocus?.anchor.index, denseFocus?.units.length].join("/");
    const bitmap = host.layer(key, layer => field(layer, frame, cached, denseFocus));
    if (bitmap) {
      const scale = view.span / cached.span;
      ctx.save();
      ctx.globalAlpha = denseFocus ? 1 : focus ? 0.22 : hover ? 0.42 : 1;
      ctx.globalCompositeOperation = tokens.light ? "multiply" : "lighter";
      ctx.drawImage(bitmap, view.x - cached.x * scale, axis * (1 - scale), width * scale, frame.height * scale);
      ctx.restore();
    }
  }
  drawAxis(ctx, host, frame, view, targets);

  function dot(i, size, ink) {
    const x = point(i);
    if (x < 0 || x > width) return;
    ctx.beginPath();
    ctx.arc(x, axis, size, 0, Math.PI * 2);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = tokens.canvas;
    ctx.stroke();
    if (!preview) targets.push({ x: x - size - 2, y: axis - size - 2, w: size * 2 + 4, h: size * 2 + 4, item: { type: "unit", unit: units[i] } });
  }

  if (active) {
    const n = active.links.length;
    const start = active.anchor.index;
    const opacity = Math.min(0.9, 6 / Math.sqrt(n));
    if (!denseFocus) {
      for (const i of active.links) {
        const a = links.from[i], b = links.to[i];
        const target = a >= start && a < start + active.units.length ? b : a;
        const ink = color(target);
        if (n <= 64) arc(ctx, point(a), point(b), view, ink, 7, 0.09);
        arc(ctx, point(a), point(b), view, ink, n > 64 ? 1 : 2, opacity);
      }
    }
    ctx.globalAlpha = 1;
    const occupied = new Set();
    for (const { unit } of active.neighbors) {
      const x = Math.round(point(unit.index));
      if (occupied.has(x)) continue;
      occupied.add(x);
      dot(unit.index, n > 64 ? 2 : 4, color(unit.index));
    }
    dot(start, 7, tokens.accent);
    dot(start, 3, tokens.fg);
  } else if (units.length <= 128) {
    for (const unit of units) dot(unit.index, 3.5, color(unit.index));
  }
  if (highlight != null && state.linkVisible(highlight)) {
    const a = links.from[highlight], b = links.to[highlight];
    arc(ctx, point(a), point(b), view, tokens.fg, 3, 1);
    dot(a, 5, tokens.fg);
    dot(b, 5, tokens.fg);
  } else if (hover) {
    const i = hover.unit.index;
    const count = hover.type === "block" ? index.blocks[hover.block].count : 1;
    ctx.fillStyle = tokens.fg;
    ctx.fillRect(edge(i), axis + 7, Math.max(2, edge(i + count) - edge(i)), focus ? 5 : view.bars);
  }

  if (hover) {
    const section = sectionList[unitSection[hover.unit.index]];
    const name = section.shortTitle ?? section.title;
    const endpoint = i => "\u2068" + host.reference(units[i]) + "\u2069";
    const rtl = ctx.canvas.matches(":dir(rtl)");
    const title = highlight != null && state.linkVisible(highlight)
      ? (rtl ? "\u200f" : "\u200e") + endpoint(links.from[highlight]) + (rtl ? " ← " : " → ") + endpoint(links.to[highlight])
      : hover.type === "section" ? name : hover.type === "block" ? name + " " + hover.unit.chapter
      : hover.label ?? host.reference(hover.unit);
    ctx.font = "600 16px " + tokens["font-sans"];
    const caption = fitText(ctx, title, width - inset * 2);
    ctx.fillStyle = tokens.canvas;
    ctx.fillRect(inset - 4, 6, ctx.measureText(caption).width + 8, 24);
    ctx.fillStyle = tokens.fg;
    paintLabel(ctx, caption, inset, 22);
  } else if (!focus && state.showLinks && cached.visible && width - inset * 2 > 190) {
    ctx.font = "500 14px " + tokens["font-sans"];
    ctx.fillStyle = tokens["fg-muted"];
    const x = width - inset - 158;
    paintLabel(ctx, index.t("distance"), x, 22, 158);
    ctx.fillStyle = ramp(ctx, tokens, x, 158);
    ctx.fillRect(x, 38, 158, 5);
    ctx.fillStyle = tokens["fg-muted"];
    const end = index.number(index.charStart.at(-1));
    paintLabel(ctx, index.number(0), x, 59);
    paintLabel(ctx, end, width - inset - ctx.measureText(end).width, 59);
  }

  return (x, y) => {
    const target = targets.findLast(box => {
      const dx = x - box.x, dy = y - box.y;
      if (!box.angle) return dx >= 0 && dx <= box.w && dy >= 0 && dy <= box.h;
      const c = Math.cos(box.angle), s = Math.sin(box.angle);
      const along = dx * c + dy * s;
      return along >= 0 && along <= box.w && Math.abs(dy * c - dx * s) < 10;
    });
    if (target) return target.item;
    if (y >= axis - 6 && y <= axis + (focus && state.showLinks && links.count ? 35 : view.bars + 36) && x >= edge(0) && x < edge(units.length)) {
      let lo = 0, hi = units.length;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (edge(mid) <= x) lo = mid;
        else hi = mid;
      }
      if (edge(lo + 1) - edge(lo) >= 4 || index.blocks[unitBlock[lo]].count === 1) return { type: "unit", unit: units[lo] };
      return { type: "block", block: unitBlock[lo] };
    }
    const candidates = focus?.links ?? cached.candidates;
    if (!candidates || !state.showLinks || y >= axis) return null;
    const dy = (axis - y) / view.stretch;
    let nearest = -1, distance = 6;
    for (let j = 0; j < candidates.length; j++) {
      const i = candidates[j];
      const a = point(links.from[i]), b = point(links.to[i]);
      const diameter = Math.abs(b - a);
      if (Math.abs((x - a) * (x - b) + dy * dy) > distance * (diameter + distance)) continue;
      const delta = Math.abs(Math.hypot(x - (a + b) / 2, dy) - diameter / 2);
      if (delta < distance) {
        nearest = i;
        distance = delta;
      }
    }
    return nearest < 0 ? null : { type: "link", linkIndex: nearest };
  };
}

export const arcsView = {
  id: "arcs",
  create(host) {
    let width = 0, center = 0.5, zoom = 1, timer, cached, pick;
    const { index } = host;
    let fit = 1;
    const limit = Math.max(8, index.units.length / 8);
    function move(x, z, gesture = false) {
      zoom = clamp(z, 1, limit);
      center = clamp(x, 0.5 / zoom, 1 - 0.5 / zoom);
      clearTimeout(timer);
      timer = gesture ? setTimeout(() => { timer = null; host.schedule(); }, 120) : null;
      host.invalidate();
    }
    function reset() { move(0.5, 1); }
    return {
      get pending() { return !!timer; },
      camera: {
        reset,
        snapshot: () => ({ x: center, y: 0, zoom }),
        restore({ x, zoom }) { move(x, zoom); },
        zoomBy(factor, x = width / 2) {
          const next = clamp(zoom * factor, 1, limit);
          move(center + (x - width / 2) / fit * (1 / zoom - 1 / next), next, true);
        },
        pan(dx, dy) { move(center - (dx || dy) / (fit * zoom), zoom, true); },
        flyTo(target) {
          if (target.mode === "overview") return reset();
          const i = index.locate(target).index;
          const { charStart } = index;
          move((charStart[i] + charStart[i + 1]) / 2 / charStart.at(-1), target.zoom ?? Math.max(3, index.units.length / 20));
        },
      },
      resize(w) {
        width = w;
        pick = cached = null;
      },
      paint(ctx, frame) {
        const view = projection(index, width, frame.height, center, zoom, frame.state.showLinks && index.links.count);
        fit = view.fit;
        if (!cached || cached.axis !== view.axis || !timer && (cached.span !== view.span || cached.x !== view.x)) cached = view;
        const { hover } = frame.state;
        const preview = !frame.focus && hover?.type !== "link" && hover?.type !== "section" ? frame.hoverFocus : null;
        pick = paint(ctx, host, frame, view, cached, preview);
      },
      pick(x, y) { return pick?.(x, y) ?? null; },
      destroy() { clearTimeout(timer); },
    };
  },
};
