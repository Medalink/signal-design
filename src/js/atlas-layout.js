import { atlasLanguage } from "./atlas-strings.js";
import { atlasGraph } from "./atlas-graph.js";

export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function buildAtlasIndex(spec, language = atlasLanguage({})) {
  const { number } = language;
  const sections = new Map();
  const units = [], blocks = [], sectionList = [], emptySections = [];
  const unitIds = new Set();
  const groups = new Map(), divisions = new Map();
  function group(id, label = id, tone) {
    if (!groups.has(id)) groups.set(id, { id, label, tone, sections: [] });
    return groups.get(id);
  }
  for (const item of spec.groups ?? []) group(item.id, item.label, item.tone);
  for (const section of spec.sections) {
    const start = units.length;
    if (sections.has(section.id)) throw new RangeError("Duplicate Atlas section id " + section.id);
    const count = section.unitCount ?? section.units?.length ?? 0;
    if (!Number.isInteger(count) || count < 0) throw new RangeError("Invalid unit count for Atlas section " + section.id);
    const breaks = new Set(section.chapterBreaks);
    let chapter = 1;
    let previousChapter;
    const ids = new Map();
    for (let position = 0; position < count; position++) {
      const source = section.units?.[position];
      if (position && breaks.has(position)) chapter++;
      chapter = source?.chapter ?? chapter;
      const heading = !position || previousChapter !== chapter;
      if (heading) {
        previousChapter = chapter;
        blocks.push({
          index: blocks.length, section: sectionList.length, sectionId: section.id, start: units.length, count: 0,
          sourceChapter: chapter, chapter: typeof chapter === "number" ? number(chapter) : chapter,
        });
      }
      const block = blocks.at(-1);
      block.count++;
      const unitId = source?.id ?? section.id + "/" + position;
      if (unitIds.has(unitId)) throw new RangeError("Duplicate Atlas unit id " + unitId);
      unitIds.add(unitId);
      ids.set(unitId, position);
      units.push({
        index: units.length, sectionId: section.id, unitId, position, chapter: block.chapter, heading,
        dir: section.dir ?? spec.dir ?? "auto", label: source?.label ?? number(block.count),
        reference: source?.reference, text: source?.text, length: source?.length ?? source?.text?.length ?? 80,
      });
    }
    const { id, title, shortTitle, division } = section;
    const entry = { index: count ? sectionList.length : -1, id, title, shortTitle, group: section.group, division, start, count, ids };
    sections.set(id, entry);
    if (!count) {
      emptySections.push(entry);
      continue;
    }
    sectionList.push(entry);
    if (section.group != null) group(section.group).sections.push(entry);
    if (division != null) {
      if (!divisions.has(division)) divisions.set(division, { id: division, label: division, sections: [] });
      divisions.get(division).sections.push(entry);
    }
  }
  if (!sections.size) throw new RangeError("Atlas needs at least one section");
  const unitSection = new Int32Array(units.length), unitBlock = new Int32Array(units.length);
  for (const block of blocks) {
    unitSection.fill(block.section, block.start, block.start + block.count);
    unitBlock.fill(block.index, block.start, block.start + block.count);
  }
  const requested = spec.columns ?? clamp(Math.round(Math.sqrt(units.length / 24)), 12, 38);
  const rows = Math.ceil(units.length / Math.max(1, Math.floor(requested)));
  const columns = rows ? Math.ceil(units.length / rows) : 0;
  units.forEach((unit, i) => {
    unit.col = Math.floor(i / rows);
    unit.row = i % rows;
    Object.seal(unit);
  });

  function translatePassages() {
    for (const block of blocks) {
      const value = block.sourceChapter;
      if (typeof value === "number") block.chapter = number(value);
    }
    for (const section of spec.sections) {
      const { start, count } = sections.get(section.id);
      for (let position = 0; position < count; position++) {
        const unit = units[start + position];
        const block = blocks[unitBlock[unit.index]];
        unit.chapter = block.chapter;
        unit.label = section.units?.[position]?.label ?? number(unit.index - block.start + 1);
      }
    }
  }

  function locate({ sectionId, unitId, position = 0 }) {
    const s = sections.get(sectionId);
    if (!s) throw new RangeError("Unknown Atlas section " + sectionId);
    if (!s.count) throw new RangeError("Empty Atlas section " + sectionId);
    return units[s.start + clamp(s.ids.get(unitId) ?? Math.floor(position), 0, s.count - 1)];
  }

  function storedPoint(point) {
    const unit = locate(point);
    const valid = point.unitId != null ? unit?.unitId === point.unitId : unit?.position === (point.position ?? 0);
    if (!valid) throw new RangeError("Invalid Atlas passage " + point.sectionId + "/" + (point.unitId ?? point.position));
    return unit;
  }

  for (const view of [spec.initialView, ...(spec.presets ?? []).map(p => p.view)]) {
    if (view?.mode === "read") storedPoint(view);
  }

  function slices(sectionId, start, end) {
    const parts = [];
    const last = locate({ sectionId, position: end });
    for (let position = start; position <= last.position;) {
      const unit = locate({ sectionId, position });
      const size = Math.min(rows - unit.row, last.position - unit.position + 1);
      parts.push(Object.freeze({ unit, size }));
      position = unit.position + size;
    }
    return Object.freeze(parts);
  }

  for (const section of sections.values()) {
    section.anchor = section.count ? units[section.start] : null;
    section.slices = section.count ? slices(section.id, 0, section.count - 1) : Object.freeze([]);
    Object.freeze(section);
  }
  const layerIds = new Set();
  const layers = (spec.layers ?? []).map((source, i) => {
    if (layerIds.has(source.id)) throw new RangeError("Duplicate Atlas layer id " + source.id);
    layerIds.add(source.id);
    const layer = { ...source, slot: source.slot ?? i % 6 + 1 };
    function layerPoint(id, point) {
      try {
        return storedPoint(point);
      } catch (cause) {
        throw new RangeError("Invalid Atlas layer " + source.id + " item " + id + " at " + point.sectionId + "/" + (point.unitId ?? point.position ?? 0), { cause });
      }
    }
    layer.hits = (source.hits ?? []).map((hit, j) => {
      const id = hit.id ?? source.id + "/hit/" + j;
      const unit = layerPoint(id, hit);
      const offset = hit.offset ?? (hit.term ? unit.text?.toLowerCase().indexOf(hit.term.toLowerCase()) : undefined);
      return Object.freeze({ ...hit, type: "hit", id, layerId: source.id, unit, offset });
    });
    layer.spans = (source.spans ?? []).map((span, j) => {
      const id = span.id ?? source.id + "/span/" + j;
      if (!Number.isInteger(span.start) || !Number.isInteger(span.end) || span.start < 0 || span.end < span.start) {
        throw new RangeError("Invalid Atlas span " + id + " in layer " + source.id);
      }
      const unit = layerPoint(id, { sectionId: span.sectionId, position: span.start });
      layerPoint(id, { sectionId: span.sectionId, position: span.end });
      return Object.freeze({
        ...span, type: "span", id, layerId: source.id,
        unit, parts: slices(span.sectionId, span.start, span.end),
      });
    });
    Object.freeze(layer.hits);
    Object.freeze(layer.spans);
    return Object.freeze(layer);
  });
  const graph = atlasGraph(spec.links, { units, sectionList, blocks, layers, locate: storedPoint, unitBlock, unitSection });
  const bySize = [...sectionList].sort((a, b) => b.count - a.count);
  return Object.freeze(Object.assign(graph, {
    ...language, translatePassages, blocks, unitBlock, unitSection, sectionList, emptySections, groups: [...groups.values()], divisions: [...divisions.values()],
    sections, units: Object.freeze(units), rows, columns, locate, bySize: Object.freeze(bySize),
    layers: Object.freeze(layers),
    at: (col, row) => units[clamp(Math.floor(col) * rows + clamp(Math.floor(row), 0, rows - 1), 0, units.length - 1)],
  }));
}

export function atlasScale(index, width, height, zoom) {
  const fit = (width - 24) / index.columns;
  const pitch = (height - 40) / index.rows;
  const readWidth = clamp(width * 0.8, 200, 360);
  const readingWidth = Math.min(width - 6, readWidth * (1 + Math.max(0, zoom - 7.5) / 20));
  const stage = clamp((zoom - 2.6) / 4.9, 0, 1);
  const mix = stage * stage * (3 - 2 * stage);
  const expansion = Math.min(zoom, 2.6);
  const reading = clamp((zoom - 6.8) / 0.7, 0, 1);
  return {
    anchor: height / 2 * (1 - reading) + 48 * reading,
    column: fit * expansion * (1 - mix) + readingWidth * mix,
    row: pitch * expansion * (1 - mix) + 96 * mix,
    reading,
  };
}
