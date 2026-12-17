export function atlasSelection(index, target) {
  if (!target) return null;
  const { units, links, blocks, sections } = index;
  if (target.type === "link") {
    const i = target.linkIndex ?? links.indexOf(target.id);
    if (!Number.isInteger(i) || i < 0 || i >= links.count) return null;
    return { type: "link", linkIndex: i, id: links.idOf(i), unit: units[links.from[i]], label: links.labelOf(i) };
  }
  if (target.type === "hit" || target.type === "span") {
    if (target.unit) return target;
    if (target.sectionId && sections.get(target.sectionId)?.count) {
      const unit = index.locate(target);
      if (target.type === "hit" && target.id === "search/" + unit.index) {
        return { type: "hit", id: target.id, layerId: "search", unit };
      }
      if (target.type === "span" && target.id === "range/" + unit.index && target.start === unit.position
        && Number.isInteger(target.end) && target.end >= target.start) return { ...target, unit };
    }
    for (const layer of index.layers) {
      const mark = (target.type === "hit" ? layer.hits : layer.spans).find(item => item.id === target.id);
      if (mark) return mark;
    }
    return null;
  }
  const type = target.type ?? "unit";
  let unit = typeof target.unit === "number" ? units[target.unit] : target.unit;
  if (type === "block" && target.block != null) unit = units[blocks[target.block]?.start];
  if (!unit && sections.get(target.sectionId)?.count) unit = index.locate(target);
  if (!unit) return null;
  if (type === "section") return { type, unit: sections.get(unit.sectionId).anchor, id: unit.sectionId };
  if (type === "block") {
    const block = index.unitBlock[unit.index];
    return { type, block, unit: units[blocks[block].start], id: String(block) };
  }
  return { type, unit, id: unit.unitId };
}

export function restoreSelection(index, previous) {
  if (!previous) return null;
  const { type, id, sectionId, unitId } = previous;
  const section = index.sections.get(sectionId);
  if (type === "section") return atlasSelection(index, { type, sectionId });
  if (!section?.ids.has(unitId)) return null;
  if (type === "hit" && previous.layerId === "search") {
    const unit = index.locate({ sectionId, unitId });
    return { type, id: "search/" + unit.index, layerId: "search", unit };
  }
  if (type === "hit" || type === "span" || type === "link") {
    const target = atlasSelection(index, { type, id, sectionId, unitId, start: previous.start, end: previous.end });
    if (target?.unit.sectionId !== sectionId || target.unit.unitId !== unitId) return null;
    if (type === "link") {
      const to = index.units[index.links.to[target.linkIndex]];
      if (to.sectionId !== previous.to.sectionId || to.unitId !== previous.to.unitId) return null;
    }
    return target;
  }
  return atlasSelection(index, { type, sectionId, unitId });
}

export function atlasFocus(index, selection, visible) {
  if (!selection) return null;
  const { units, links, blocks, sections, linksOf } = index;
  const { unit: anchor, type } = selection;
  if (type === "link") {
    const { linkIndex } = selection;
    const other = units[links.to[linkIndex]];
    const shown = visible(linkIndex);
    return {
      selection, anchor, units: [anchor],
      links: shown ? Int32Array.of(linkIndex) : new Int32Array(),
      neighbors: shown && other !== anchor ? [{ unit: other, weight: links.weight[linkIndex], linkIndex }] : [],
    };
  }
  const start = anchor.index;
  let count = 1;
  if (type === "section") count = sections.get(anchor.sectionId).count;
  if (type === "block") count = blocks[selection.block].count;
  if (type === "span") count = Math.min(selection.end - selection.start + 1, sections.get(anchor.sectionId).count - anchor.position);
  const end = start + count;
  const neighbors = new Map();
  const indices = [];
  for (let u = start; u < end; u++) {
    for (const i of linksOf(u)) {
      if (!visible(i)) continue;
      const a = links.from[i], b = links.to[i];
      if (u === a || a < start || a >= end) indices.push(i);
      const v = a === u ? b : a;
      if (v >= start && v < end) continue;
      const prev = neighbors.get(v);
      const weight = links.weight[i];
      if (!prev || prev.weight < weight) neighbors.set(v, { unit: units[v], weight, linkIndex: i });
    }
  }
  return {
    selection, anchor, units: units.slice(start, end), links: Int32Array.from(indices),
    neighbors: [...neighbors.values()].sort((a, b) => b.weight - a.weight || a.unit.index - b.unit.index),
  };
}
