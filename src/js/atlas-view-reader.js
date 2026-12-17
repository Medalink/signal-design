import { contains, labelBackground, mapSections, microText, occupied, paintLabel } from "./atlas-paint.js";
import { element, isolated, passageLabel, setPassageText } from "./atlas-controls.js";
import { atlasScale, clamp } from "./atlas-layout.js";
import { icon } from "./icons.js";

function button(name, label, action) {
  const node = element("button", "sd-atlas-reader-" + name);
  node.type = "button";
  if (label != null) node.setAttribute("aria-label", label);
  node.onclick = action;
  return node;
}

function sectionOf(index, unit) {
  return index.sectionList[index.unitSection[unit.index]];
}

function rail(host, unit, state) {
  const { index, reference, groupStyle } = host;
  const { links, linksOf, units } = index;
  const targets = [];
  for (const i of linksOf(unit.index)) {
    if (state.linkVisible(i)) targets.push(i);
  }
  targets.sort((a, b) => links.weight[b] - links.weight[a]);
  const target = i => units[links.from[i] === unit.index ? links.to[i] : links.from[i]];
  const count = index.number(targets.length);
  const name = index.t("linksFrom", targets.length, isolated(reference(unit)));
  const rail = element("div", "sd-atlas-reader-rail");
  const total = element("span", "sd-atlas-reader-count", count);
  const mark = target => {
    const dot = element("span", "sd-atlas-reader-mark");
    dot.style.backgroundColor = groupStyle(sectionOf(index, target).group);
    return dot;
  };
  if (targets.length <= 3) {
    rail.append(total);
    for (const i of targets) {
      const other = target(i);
      const label = isolated(reference(other));
      const link = button("link", label, () => host.select({ unit: other }));
      link.title = label;
      link.append(mark(other));
      rail.append(link);
    }
    return rail;
  }
  const open = button("open", name, () => host.openLinks(unit));
  const dots = element("span", "sd-atlas-reader-marks");
  for (const i of targets.slice(0, 27)) dots.append(mark(target(i)));
  open.append(total, dots);
  rail.append(open);
  return rail;
}

function readingPane(host) {
  const { pane, index, select, schedule, textOf, reference } = host;
  const { units, blocks, unitBlock } = index;
  pane.classList.add("sd-atlas-reader-pane");
  pane.setAttribute("role", "region");
  pane.setAttribute("aria-label", index.t("sequentialReading"));
  const heading = element("div", "sd-atlas-reader-heading");
  const title = element("strong", "sd-atlas-reader-title");
  const links = element("span", "sd-atlas-reader-label", index.t("links"));
  links.title = links.textContent;
  const scroll = element("div", "sd-atlas-reader-scroll");
  const rows = [];
  let selection, filter, theme, hovered, keepCentered;
  function move(i) {
    if (units[i]) select({ unit: units[i] });
  }
  const previous = button("back", index.t("previous"), () => move(rows[0].unit.index - 1));
  const next = button("next", index.t("next"), () => move(rows.at(-1).unit.index + 1));
  previous.innerHTML = icon("chevron-left");
  next.innerHTML = icon("chevron-right");
  heading.append(previous, title, next, links);
  pane.append(heading, scroll);
  let paintedTop = 0;
  const scrolled = () => scroll.scrollTop !== paintedTop;
  scroll.onscroll = () => { if (scrolled()) host.invalidate(); };
  scroll.ontouchstart = () => { keepCentered = false; };
  scroll.onwheel = () => {
    keepCentered = false;
    host.invalidate();
  };
  pane.onkeydown = event => {
    const current = rows.find(row => row.node.contains(event.target));
    if (event.key === "Escape") select(null);
    else if (current && event.key === "ArrowDown") move(current.unit.index + 1);
    else if (current && event.key === "ArrowUp") move(current.unit.index - 1);
    else return;
    event.preventDefault();
  };
  function setTitle(unit, block) {
    const section = sectionOf(index, unit);
    const name = section.count === block.count ? section.shortTitle ?? section.title : section.title + " " + block.chapter;
    title.replaceChildren(passageLabel(name));
    title.title = isolated(section.count === block.count ? section.title : name);
  }
  function renderText({ unit, passage, body }, text, translating = false) {
    const status = host.statusOf(unit);
    const changed = setPassageText(body, unit, text, status);
    if (!changed && !translating) return false;
    if (status === "host") {
      passage.setAttribute("aria-label", isolated(reference(unit)) + ", " + text);
      passage.removeAttribute("aria-description");
    } else {
      passage.removeAttribute("aria-label");
      if (!unit.reference) passage.setAttribute("aria-description", isolated(reference(unit)));
    }
    return changed;
  }
  function translate() {
    pane.setAttribute("aria-label", index.t("sequentialReading"));
    links.title = links.textContent = index.t("links");
    previous.setAttribute("aria-label", index.t("previous"));
    next.setAttribute("aria-label", index.t("next"));
    if (!rows.length) return;
    const { unit } = rows[0];
    setTitle(unit, blocks[unitBlock[unit.index]]);
    for (const row of rows) {
      const status = host.statusOf(row.unit);
      renderText(row, status === "loading" || status === "unavailable" ? index.t(status) : textOf(row.unit), true);
      row.number.textContent = row.unit.label;
    }
    filter = null;
  }
  function page(unit) {
    const block = blocks[unitBlock[unit.index]];
    const pageSize = 32;
    const start = block.start + Math.floor((unit.index - block.start) / pageSize) * pageSize;
    const end = Math.min(start + pageSize, block.start + block.count);
    setTitle(unit, block);
    previous.disabled = !start;
    next.disabled = end === units.length;
    scroll.replaceChildren();
    rows.length = 0;
    for (const item of units.slice(start, end)) {
      const node = element("div", "sd-atlas-reader-row");
      const passage = button("passage", null, () => select({ unit: item }));
      const body = element("span", "sd-atlas-reader-text");
      setPassageText(body, item, item.text ?? index.t("loading"), item.text == null ? "loading" : null);
      const number = element("span", "sd-atlas-reader-number", item.label);
      if (!item.reference) passage.setAttribute("aria-description", isolated(reference(item)));
      passage.onpointerenter = () => { hovered = item; schedule(); };
      passage.onpointerleave = () => { hovered = null; schedule(); };
      const copy = element("span", "sd-atlas-reader-copy");
      if (item.reference) {
        const ref = passageLabel(item.reference);
        ref.className = "sd-atlas-reader-reference";
        copy.append(ref);
      }
      copy.append(body);
      passage.append(number, copy);
      node.append(passage);
      rows.push({ unit: item, node, passage, body, number });
      scroll.append(node);
    }
    hovered = null;
    filter = null;
  }
  function update({ focus, state, tokens }, resized) {
    const current = focus?.anchor ?? units[0];
    const jump = selection !== state.selection || !rows.length;
    if (jump) keepCentered = true;
    const inside = pane.contains(document.activeElement);
    if (!rows.some(row => row.unit === current)) page(current);
    const refresh = filter !== state.linkVisible || theme !== tokens;
    const show = state.showLinks && index.links.count > 0;
    if (refresh) links.hidden = !show;
    if (show) scroll.style.setProperty("--atlas-rail-width", links.offsetWidth + "px");
    filter = state.linkVisible;
    theme = tokens;
    selection = state.selection;
    const selected = rows.find(row => row.unit === current);
    const topBefore = scroll.scrollTop, height = scroll.clientHeight;
    const nearby = new Set(rows.filter(({ node, unit }) =>
      (jump && Math.abs(unit.index - current.index) <= 5) ||
      (node.offsetTop < topBefore + height * 1.5 && node.offsetTop + node.offsetHeight > topBefore - height / 2)));
    let changed = false;
    for (const row of rows) {
      const { unit, node, passage } = row;
      if (refresh) {
        row.rail?.remove();
        row.rail = null;
      }
      if (jump) {
        if (unit === focus?.anchor) passage.setAttribute("aria-current", "true");
        else passage.removeAttribute("aria-current");
      }
      if (!nearby.has(row)) continue;
      if (show && !row.rail) {
        row.rail = rail(host, unit, state);
        node.append(row.rail);
      }
      if (renderText(row, textOf(unit))) changed = true;
    }
    if (jump || ((changed || resized) && keepCentered)) {
      const offset = Math.max(0, (scroll.clientHeight - selected.node.offsetHeight) / 2);
      scroll.scrollTop = selected.node.offsetTop - offset;
      if (jump && inside) selected.passage.focus({ preventScroll: true });
    }
    if (jump || changed) schedule();
    const top = scroll.scrollTop, bottom = top + scroll.clientHeight;
    paintedTop = top;
    const visible = rows.filter(({ node }) => node.offsetTop < bottom && node.offsetTop + node.offsetHeight > top);
    const viewport = scroll.getBoundingClientRect();
    for (const { unit, body } of visible) {
      if (host.statusOf(unit) !== "loading") continue;
      const bounds = body.getBoundingClientRect();
      if (bounds.top < viewport.bottom && bounds.bottom > viewport.top) host.waitForText(unit);
    }
    if (!visible.includes(selected)) keepCentered = false;
    return { first: visible[0]?.unit ?? current, last: visible.at(-1)?.unit ?? current, hovered };
  }
  return { update, translate, scrolled, showing: unit => rows.some(row => row.unit === unit), destroy() { pane.replaceChildren(); pane.onkeydown = null; } };
}

function* visibleLinks(index, { linkVisible, showLinks }) {
  const { weight, count } = index.links;
  const { degree } = index.degrees(linkVisible);
  const ranked = [];
  for (let i = 0; showLinks && i < count; i++) {
    if (i % 4096 === 4095) yield;
    if (!linkVisible(i)) continue;
    if (ranked.length === 300 && weight[i] <= weight[ranked[299]]) continue;
    let low = 0, high = ranked.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (weight[ranked[mid]] < weight[i]) high = mid;
      else low = mid + 1;
    }
    ranked.splice(low, 0, i);
    if (ranked.length > 300) ranked.pop();
  }
  return { degree, ranked, linkVisible };
}

function wallLayout(index, width, height) {
  const { column, row } = atlasScale(index, width, height, 1);
  const w = column * 0.84;
  const left = col => 12 + column * (col + 0.08);
  const top = unit => 20 + unit.row * row;
  const center = unit => ({ x: left(unit.col) + w / 2, y: top(unit) + row / 2 });
  return { column, row, w, left, top, center };
}

function paintMarks(ctx, { index, state, tokens }, { row, w, left, top }, boxes) {
  function markRect(x, y, w, h) {
    boxes.push({ x, y, w, h });
    ctx.fillRect(x, y, w, h);
  }
  for (const mark of state.marks) {
    const unit = mark.unit;
    if (unit.index >= index.units.length * state.progress) continue;
    ctx.fillStyle = state.colors.get(mark.layerId) ?? tokens.accent;
    if (mark.type === "span") {
      ctx.globalAlpha = mark.callout ? 0.78 : 0.43;
      for (const part of mark.parts) markRect(left(part.unit.col), top(part.unit), w, Math.max(3, row * part.size));
    } else {
      const fraction = mark.offset >= 0 ? mark.offset / Math.max(1, unit.length) : 0.5;
      ctx.globalAlpha = row < 5 ? 0.54 : 1;
      markRect(left(unit.col) + w * fraction - 2, top(unit) + row / 2 - 1, row < 5 ? 3 : 7, row < 5 ? 1.6 : 3);
    }
  }
  ctx.globalAlpha = 1;
}

function* wall(ctx, host, frame, layout, { degree, ranked }) {
  const { state, tokens, focus, index, height, width } = frame;
  const { units, rows, columns, sectionList, links, charStart } = index;
  const { row, w, left, top, center } = layout;
  const ink = unit => host.groupColor(sectionOf(index, unit).group);
  const step = Math.max(1, Math.ceil(1.7 / row));
  for (let col = 0; col < columns; col++) {
    const x = left(col);
    microText(ctx, index, col, x, 20, w, row, height, tokens, 1, []);
    ctx.globalCompositeOperation = "source-atop";
    const start = col * rows, end = Math.min(start + rows, units.length);
    for (let i = start; i < end; i += step) {
      const unit = units[i];
      ctx.fillStyle = ink(unit);
      ctx.fillRect(x, top(unit), w, row * step + 1);
    }
    ctx.globalCompositeOperation = "destination-over";
    for (let i = start; i < end; i += step) {
      const unit = units[i];
      ctx.fillStyle = ink(unit);
      ctx.globalAlpha = Math.min(0.36, degree[i] * 0.005);
      ctx.fillRect(x, top(unit), w, row * step);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = tokens["tone-1"];
    ctx.fillRect(x, 20, w, (end - start) * row);
    ctx.globalCompositeOperation = "source-over";
    yield;
  }
  const strip = i => 12 + (width - 24) * charStart[i] / charStart[units.length];
  for (const section of sectionList) {
    ctx.fillStyle = host.groupColor(section.group);
    ctx.fillRect(strip(section.start), 10, Math.max(0.5, strip(section.start + section.count) - strip(section.start) - 0.8), 4);
    ctx.fillRect(left(section.anchor.col), top(section.anchor), w, row > 10 ? 3 : 1);
  }
  if (!state.showLinks || !links.count) return;
  const total = focus ? focus.neighbors.length : ranked.length;
  const origin = focus && center(focus.anchor);
  ctx.globalCompositeOperation = tokens.light || (!focus && height < 260) ? "source-over" : "lighter";
  ctx.lineWidth = focus || total < 30 ? 1.3 : 0.85;
  function light(p, color) {
    ctx.globalAlpha = focus ? 0.2 : 0.09;
    ctx.fillStyle = color;
    ctx.fillRect(p.x - 4, p.y - 3, 8, 6);
    ctx.globalAlpha = 1;
    const size = focus || total < 30 ? 6 : 3;
    if (!focus && height < 260) ctx.globalAlpha = 0.8;
    ctx.fillRect(p.x - size / 2, p.y - size / 4, size, size / 2);
  }
  for (let i = 0; i < total; i++) {
    const from = focus ? focus.anchor : units[links.from[ranked[i]]];
    const to = focus ? focus.neighbors[i].unit : units[links.to[ranked[i]]];
    const a = origin ?? center(from), b = center(to);
    const dx = b.x - a.x, bend = Math.min(104, Math.abs(dx) * 0.34 + 12);
    const offset = dx ? 0 : Math.min(w * 0.55, 28);
    ctx.globalAlpha = focus || total < 30 ? 0.68 : i < 30 ? 0.38 : 0.15;
    ctx.strokeStyle = ink(to);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.bezierCurveTo(a.x + dx * 0.35 + offset, Math.max(20, a.y - bend),
      b.x - dx * 0.25 + offset, Math.max(20, b.y - bend), b.x, b.y);
    ctx.stroke();
    if (!focus) light(a, ink(from));
    light(b, ink(to));
    if (i % 48 === 47) yield;
  }
  if (focus) light(origin, ink(focus.anchor));
}

function overlays(ctx, host, frame, layout, viewport) {
  const { index, tokens, state, focus, width, height } = frame;
  const { row, column, w, left, top, center } = layout;
  const { first, last, hovered } = viewport;
  const boxes = [], labels = [], landings = [];
  paintMarks(ctx, frame, layout, boxes);
  const firstBox = boxes.length;
  const ink = host.groupColor(sectionOf(index, first).group);
  const stacked = host.pane.offsetTop > host.pane.previousElementSibling.offsetTop;
  for (let col = first.col; col <= last.col; col++) {
    const from = col === first.col ? first.row : 0;
    const to = col === last.col ? last.row + 1 : index.rows;
    const box = { x: left(col) - 2, y: 17 + from * row, w: w + 4, h: (to - from) * row + 6 };
    boxes.push(box);
    ctx.fillStyle = ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.2;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(box.x, box.y, box.w, box.h);
  }
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.86;
  const edge = host.pane.offsetLeft < host.pane.previousElementSibling.offsetLeft ? 0 : 1;
  for (const end of [0, 1]) {
    const b = end ? boxes.at(-1) : boxes[firstBox];
    ctx.beginPath();
    ctx.moveTo(b.x + b.w * (stacked ? end : edge), b.y + b.h * (stacked ? 1 : end));
    ctx.lineTo((stacked ? end : edge) * width, stacked ? height : end * height);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const highlight = state.hover?.unit ?? hovered;
  if (focus) {
    for (const { unit } of focus.neighbors.slice(0, 96)) {
      const { x, y } = center(unit);
      boxes.push({ x: x - 3, y: y - 2, w: 6, h: 4 });
      landings.push({ x, y, unit });
    }
  }
  ctx.textBaseline = "middle";
  ctx.font = "500 14px " + tokens["font-sans"];
  function tag(unit, name, x, y, color) {
    const tw = Math.ceil(ctx.measureText(name).width) + 12;
    if (tw > width - 8) return;
    const box = { x: clamp(Math.round(x), 4, width - tw - 4), y: Math.round(y), w: tw, h: 22, unit };
    if (box.y + box.h > height - 4 || occupied(boxes, box, 3)) return;
    labelBackground(ctx, box, tokens.canvas);
    ctx.fillStyle = color;
    paintLabel(ctx, name, box.x + 6, box.y + 11);
    boxes.push(box);
    labels.push(box);
  }
  if (highlight) {
    ctx.strokeStyle = tokens.fg;
    ctx.strokeRect(left(highlight.col) - 1, top(highlight) - 2, w + 2, row + 4);
  }
  if (focus) {
    const home = center(focus.anchor);
    ctx.strokeStyle = tokens.fg;
    ctx.strokeRect(home.x - 5, home.y - 3, 10, 6);
  }
  const current = highlight ?? focus?.anchor;
  if (current) {
    const p = center(current);
    tag(current, host.reference(current), p.x + 10, Math.max(18, p.y - 11), tokens.fg);
  }
  for (const section of mapSections(index, width)) {
    const unit = section.anchor;
    tag(unit, section.shortTitle ?? section.title, left(unit.col) - 3, top(unit) + 5, tokens["fg-muted"]);
  }
  return (x, y) => {
    const label = labels.find(b => contains(b, x, y));
    if (label) return { type: "unit", unit: label.unit };
    if (x < 12 || x >= width - 12 || y < 6 || y >= height - 20) return null;
    if (y < 17) {
      const offset = (x - 12) / (width - 24) * index.charStart[index.units.length];
      let low = 0, high = index.units.length;
      while (low + 1 < high) {
        const mid = (low + high) >> 1;
        if (index.charStart[mid] > offset) high = mid;
        else low = mid;
      }
      return { type: "unit", unit: index.units[low] };
    }
    if (y < 20) return null;
    const landing = landings.find(p => Math.abs(x - p.x) <= 3 && Math.abs(y - p.y) <= 2);
    if (landing) return { type: "unit", unit: landing.unit };
    const i = Math.floor((x - 12) / column) * index.rows + Math.floor((y - 20) / row);
    return index.units[i] ? { type: "unit", unit: index.units[i] } : null;
  };
}

export const readerView = {
  id: "reader",
  create(host) {
    const reader = readingPane(host);
    let pick, layout, graph;
    function* draw(ctx, frame) {
      if (graph?.linkVisible !== frame.state.linkVisible) graph = yield* visibleLinks(host.index, frame.state);
      yield* wall(ctx, host, frame, layout, graph);
    }
    return {
      camera: null,
      get pending() { return reader.scrolled(); },
      resize(width, height) {
        layout = wallLayout(host.index, width, height);
        pick = null;
      },
      paint(ctx, frame) {
        const viewport = reader.update(frame, !pick);
        const bitmap = host.layer(frame.focus ?? "reader", layer => draw(layer, frame));
        if (bitmap) ctx.drawImage(bitmap, 0, 0, frame.width, frame.height);
        pick = overlays(ctx, host, frame, layout, viewport);
      },
      pick(x, y) { return pick?.(x, y) ?? null; },
      translate: reader.translate,
      showing: reader.showing,
      destroy: reader.destroy,
    };
  },
};
