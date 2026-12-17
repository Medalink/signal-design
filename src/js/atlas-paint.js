import { atlasScale, clamp } from "./atlas-layout.js";

export function atlasTokens(canvas) {
  const style = getComputedStyle(canvas);
  const names = [
    "canvas", "surface", "raised", "fg", "fg-muted", "fg-subtle", "fg-faint", "line", "line-strong", "line-control",
    "font-sans", "font-mono", "font-reading", "accent", "success", "danger", "warning", "pending", "extra",
    "chart-heat", "chart-down", "chart-up", "chart-drop", "chart-out", "chart-burst", "chart-warning", "chart-critical", "chart-in", "chart-rtt", "chart-surge",
    "tone-0", "tone-1", "tone-2", "tone-3", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "chart-6",
  ];
  const colors = Object.fromEntries(names.map(name => [name, style.getPropertyValue("--sd-" + name).trim()]));
  return { ...colors, light: style.colorScheme === "light" };
}

const groupSwatches = [
  [-0.30,  0.12, 0.22, 350],
  [-0.21,  0.15, 0.22, 140],
  [ 0.03, -0.06, 0.17, 260],
  [ 0.12,  0.18, 0.22,  70],
  [-0.24,  0.15, 0.17, 260],
  [-0.21,  0.15, 0.22, 170],
  [-0.27,  0.09, 0.17, 320],
  [ 0.03, -0.06, 0.17, 160],
  [ 0.00, -0.09, 0.07, 320],
  [-0.18,  0.12, 0.22, 230],
  [-0.24, -0.03, 0.07,  80],
  [ 0.09, -0.09, 0.07, 210],
];

export function groupPalette(groups, tokens) {
  const colors = new Map();
  if (!groups.length) return colors;
  const swatches = groupSwatches.slice(0, groups.length).map(([dark, light, chroma, hue]) => {
    const offset = tokens.light ? light : dark;
    return "oklch(from var(--sd-accent) calc(l + " + offset + ") " + chroma + " calc(h + " + hue + "))";
  });
  const rgb = channels(swatches.map(css => css.replace("var(--sd-accent)", tokens.accent)), swatches.length);
  groups.forEach(({ id, tone }, i) => {
    const slot = i % swatches.length;
    const ink = tone ? tokens[tone] : "rgb(" + rgb.subarray(slot * 4, slot * 4 + 3).join(" ") + ")";
    colors.set(id, { ink, css: tone ? "var(--sd-" + tone + ")" : swatches[slot] });
  });
  return colors;
}

function wrap(ctx, text, width) {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? line + " " + word : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  lines.push(line);
  return lines;
}

export function microText(ctx, index, col, x, y, width, pitch, height, tokens, zoom, targets = [], color = () => tokens["fg-subtle"]) {
  const first = Math.max(0, Math.floor(-y / pitch));
  const end = Math.min(index.rows, index.units.length - col * index.rows, Math.ceil((height - y) / pitch));
  const step = zoom >= 2.6 ? 1 : Math.max(1, Math.ceil(1.7 / pitch));
  const start = first - first % step;
  const lineHeight = clamp(pitch * step, 1.6, 5);
  const stroke = Math.max(1, Math.round(lineHeight * 0.5));
  const showChapter = width >= 64 && pitch > 24;
  let textStart = -Infinity;
  for (let row = start; row < end; row += step) {
    const unit = index.at(col, row);
    const top = y + row * pitch;
    if (zoom >= 2.6 && unit.heading && (showChapter || unit.position === 0) && top >= textStart) {
      const section = index.sections.get(unit.sectionId);
      ctx.globalAlpha = 1;
      ctx.fillStyle = tokens.fg;
      ctx.font = "500 14px " + tokens["font-sans"];
      paintLabel(ctx, section.shortTitle ?? section.title, x, top + 14, showChapter ? width - 22 : width);
      if (showChapter) paintLabel(ctx, unit.chapter, x + width - 18, top + 14, 18);
      if (pitch < 20) targets.push({ x, y: top, w: width, h: 20, item: { type: "section", unit } });
      textStart = top + 20;
    }
    ctx.fillStyle = color(unit);
    const inset = Math.max(textStart - top, unit.heading ? lineHeight : 0);
    for (let i = 0, offset = inset; offset < pitch * step - 0.4; i++, offset += lineHeight) {
      let seed = Math.imul(col * index.rows + row + 1, 0x9e3779b1) + i;
      seed ^= seed >>> 16;
      seed = Math.imul(seed, 0x7feb352d);
      seed ^= seed >>> 15;
      seed = Math.imul(seed, 0x846ca68b);
      seed = (seed ^ (seed >>> 16)) >>> 0;
      const length = width * (0.48 + (seed % 41) / 100 + (unit.length % 12) / 100);
      const split = length * (0.2 + ((seed >> 8) & 31) / 64);
      const gap = Math.min(2, width * 0.06);
      const lineY = Math.round(top + offset);
      ctx.globalAlpha = (0.22 + (seed % 20) / 100) * clamp((7.5 - zoom) / 0.7, 0, 1);
      ctx.fillRect(x, lineY, split, stroke);
      ctx.fillRect(x + split + gap, lineY, Math.max(0, length - split - gap), stroke);
    }
  }
  ctx.globalAlpha = 1;
}

const bidiText = /[\u0590-\u08ff\u200f\u202b\u202e\u2067\u2068\ufb1d-\ufdff\ufe70-\ufeff\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u;

let directionProbe;
function textDirection(text) {
  if (!bidiText.test(text)) return "ltr";
  if (!directionProbe) {
    directionProbe = document.createElement("span");
    directionProbe.dir = "auto";
  }
  directionProbe.textContent = text;
  return directionProbe.matches(":dir(rtl)") ? "rtl" : "ltr";
}

export function paintLabel(ctx, text, x, y, maxWidth) {
  ctx.direction = textDirection(text);
  if (maxWidth == null) ctx.fillText(text, x, y);
  else ctx.fillText(text, x, y, maxWidth);
}

export function readingColumn(ctx, state, col, left, width, opacity, center, boxes) {
  const { index, tokens, camera, height, textOf, terms, selection } = state;
  const size = 16 + Math.max(0, camera.zoom - 7.5) * 0.25;
  const leading = size * 1.55;
  const font = "400 " + size + "px " + tokens["font-reading"];
  const statusFont = "400 " + size + "px " + tokens["font-sans"];
  const last = Math.min(index.rows, index.units.length - col * index.rows);
  const pivot = Math.min(Math.floor(camera.y), last - 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, 0, width, height);
  ctx.clip();
  ctx.globalAlpha = opacity;

  const interfaceDir = getComputedStyle(ctx.canvas).direction;
  function measure(row) {
    const unit = index.at(col, row);
    const text = textOf(unit);
    const status = state.statusOf(unit);
    ctx.font = status ? statusFont : font;
    const lines = wrap(ctx, text, width - 38);
    const block = lines.length * leading + 10 + (unit.heading ? 30 : 0) + (unit.position === 0 ? 36 : 0);
    return { unit, text, lines, block, status };
  }

  const rows = [measure(pivot)];
  let top = center - Math.min(1, camera.y - pivot) * rows[0].block;
  let bottom = top + rows[0].block;
  for (let row = pivot + 1; row < last && bottom < height; row++) {
    const next = measure(row);
    rows.push(next);
    bottom += next.block;
  }
  top += Math.max(0, height - 24 - bottom);
  let first = pivot;
  while (first > 0 && top > 0) {
    const previous = measure(--first);
    rows.unshift(previous);
    top -= previous.block;
  }
  top = Math.min(top, 24);
  for (let row = first; row < last && top < height; row++) {
    const { unit, text, lines, block, status } = rows[row - first] ?? measure(row);
    let y = top;
    if (unit.position === 0) {
      const section = index.sections.get(unit.sectionId);
      ctx.fillStyle = tokens.fg;
      ctx.font = "600 23px " + tokens["font-sans"];
      paintLabel(ctx, section.title, left, y + 26, width);
      y += 36;
    }
    if (unit.heading) {
      ctx.fillStyle = tokens["fg-muted"];
      ctx.font = "italic 16px " + tokens["font-reading"];
      paintLabel(ctx, index.t("chapter", unit.chapter), left, y + 20);
      y += 30;
    }
    const bodyHeight = lines.length * leading;
    if (y < height && y + bodyHeight > 0) state.waitForText(unit);
    boxes.set(unit, { x: left, y: top, w: width, h: block, bodyY: y, bodyHeight });
    ctx.font = "500 14px " + tokens["font-mono"];
    ctx.fillStyle = selection?.unit === unit ? tokens.accent : tokens["fg-muted"];
    paintLabel(ctx, unit.label, left, y + 18, 30);
    ctx.font = status ? statusFont : font;
    const dir = status ? interfaceDir : unit.dir;
    const rtl = (dir === "auto" ? textDirection(text) : dir) === "rtl";
    const origin = rtl ? left + width - 2 : left + 36;
    ctx.direction = rtl ? "rtl" : "ltr";
    ctx.textAlign = rtl ? "right" : "left";
    const matches = status ? [] : terms.get(unit) ?? [];
    const lower = text.toLowerCase();
    let start = 0;
    for (const line of lines) {
      ctx.fillStyle = status ? tokens["fg-muted"] : tokens.fg;
      ctx.fillText(line, origin, y + 18);
      highlights: for (const { term, layerId } of matches) {
        for (let at = lower.indexOf(term); at >= 0 && at < start + line.length; at = lower.indexOf(term, at + term.length)) {
          if (at + term.length <= start) continue;
          ctx.fillStyle = state.colors.get(layerId) ?? tokens.accent;
          if (rtl || bidiText.test(line)) {
            const length = ctx.measureText(line).width;
            ctx.fillRect(rtl ? origin - length : origin, y + 22, length, 2);
            break highlights;
          }
          const from = Math.max(0, at - start);
          const x = origin + ctx.measureText(line.slice(0, from)).width;
          ctx.fillText(line.slice(from, at + term.length - start), x, y + 18);
        }
      }
      start += line.length + 1;
      y += leading;
    }
    ctx.textAlign = "left";
    top += block;
  }
  ctx.restore();
}

export function overlaps(a, b, gap = 0, vertical = gap) {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + vertical && a.y + a.h + vertical > b.y;
}

export function occupied(boxes, box, gap, vertical) {
  return boxes.some(other => overlaps(box, other, gap, vertical));
}

export function contains(box, x, y, closed = false) {
  return x >= box.x && y >= box.y && (closed ? x <= box.x + box.w && y <= box.y + box.h : x < box.x + box.w && y < box.y + box.h);
}

export function strokeAt(ctx, items, x, y, width = 7, first = false) {
  ctx.save();
  ctx.resetTransform();
  ctx.lineWidth = width;
  const hit = item => item.path && ctx.isPointInStroke(item.path, x, y);
  const found = first ? items.find(hit) : items.findLast(hit);
  ctx.restore();
  return found;
}

export function mapSections(index, width) {
  return index.bySize.slice(0, clamp(Math.floor(width / 160), 2, 8));
}

export function labelBackground(ctx, box, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(box.x, box.y, box.w, box.h);
}

export function leaderLine(ctx, x, y, endX, endY, color, backing, width = 1) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  if (backing) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = backing;
    ctx.stroke();
  }
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

export function columnPanel(ctx, x, y, w, h, tokens) {
  const panel = ctx.createLinearGradient(x, 0, x + w, 0);
  panel.addColorStop(0, tokens["tone-1"]);
  panel.addColorStop(0.5, tokens["tone-3"]);
  panel.addColorStop(1, tokens["tone-1"]);
  ctx.fillStyle = panel;
  ctx.fillRect(x, y, w, h);
}

export function glow(ctx, x, y, radius, ink, edge = "color-mix(in srgb, " + ink + " 0%, transparent)") {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, ink);
  gradient.addColorStop(1, edge);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function glowSprite(ink) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 48;
  glow(sprite.getContext("2d"), 24, 24, 24, ink);
  return sprite;
}

export function colorRamp(count, color) {
  const brush = document.createElement("canvas").getContext("2d");
  return Array.from({ length: count }, (_, i) => {
    brush.fillStyle = color(i);
    return brush.fillStyle;
  });
}

export function channels(ink, size = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = 1;
  const brush = canvas.getContext("2d", { willReadFrequently: true });
  if (Array.isArray(ink)) {
    ink.forEach((color, i) => {
      brush.fillStyle = color;
      brush.fillRect(i, 0, 1, 1);
    });
  } else {
    brush.fillStyle = ink;
    brush.fillRect(0, 0, size, 1);
  }
  return brush.getImageData(0, 0, size, 1).data;
}

export function fitText(ctx, title, width, ellipsis = true) {
  if (ctx.measureText(title).width <= width) return title;
  if (!ellipsis) return "";
  const chars = Array.from(title);
  let lo = 0, hi = chars.length;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ctx.measureText(chars.slice(0, mid).join("") + "…").width <= width) lo = mid;
    else hi = mid;
  }
  return chars.slice(0, lo).join("") + "…";
}

export function readingPoint(boxes, cx, y, oy, pitch) {
  const col = Math.floor(cx);
  for (const [unit, box] of boxes) {
    if (unit.col === col && y >= box.y && y < box.y + box.h) return { x: cx, y: unit.row + (y - box.y) / box.h };
  }
  return { x: cx, y: (y - oy) / pitch };
}

export function wordMarks(ctx, unit, x, y, width, perLine, spacing, stroke, offset = 0, previous = -1, hot = false) {
  const { text, index } = unit;
  const length = hot ? Math.max(1, text?.length ?? unit.length) : unit.length;
  const scale = width / perLine;
  for (let j = 0; j < length;) {
    const start = j;
    if (text) {
      while (j < length && text.charCodeAt(j) > 32) j++;
    } else j += hot ? 3 + (index + j) % 8 : 2 + (offset + j) % 9;
    const at = offset + start;
    const line = Math.floor(at / perLine);
    const px = Math.floor(at % perLine * scale);
    if (j > start && line * width + px >= previous + 1) {
      ctx.globalAlpha = hot ? 0.68 + (at + index * 13) % 17 / 51 : 0.13 + (at * 31 % 61) / 210;
      ctx.fillRect(x + px, y + line * spacing, Math.min(width - px, Math.max(hot ? 0.95 : 0.8, (j - start) * scale)), stroke);
      previous = line * width + px;
    }
    j++;
  }
  return previous;
}

export function wrappedWords(ctx, { text, length }, x, top, width, lines, lineHeight) {
  const lineChars = Math.ceil((length + 1) / lines);
  const unit = width / lineChars;
  for (let j = 0; j <= length;) {
    const col = j % lineChars;
    const limit = Math.min(length + 1, j + lineChars - col);
    let end = j + 1;
    if (text) while (end < limit && text.charCodeAt(end) > 32) end++;
    else end = Math.min(limit, j + 2 + j % 7);
    ctx.fillRect(x + col * unit, top + (Math.floor(j / lineChars) + 0.7) * lineHeight,
      (end - j) * unit, lineHeight * 0.56);
    j = end + (end < limit ? 1 : 0);
  }
}

export function sampledWords(ctx, unit, degree, left, top, w, h, y, line, perUnit) {
  let at = 0;
  for (let k = 0; k < perUnit; k++) {
    const rowY = top + k * line;
    let px = 1;
    const end = w - (k === perUnit - 1 ? (unit.length % 5) * w / 14 : 0);
    while (px < end) {
      const len = (unit.text?.charCodeAt(at % unit.length) || unit.length + at) % 9 + 1;
      ctx.globalAlpha = Math.min(0.84, 0.21 + Math.sqrt(degree) * 0.045 + len * 0.023);
      const word = len * line * 0.46;
      ctx.fillRect(left + px, Math.max(y, rowY), Math.min(word, end - px), Math.min(h, line * 0.56));
      px += word + 1;
      at++;
    }
  }
}
