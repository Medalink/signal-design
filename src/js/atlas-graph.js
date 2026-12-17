function linkColumns(source, locate, layers, size) {
  const records = Array.isArray(source) ? source : null;
  const count = records ? records.length : source.from.length;
  if (!records && (source.to.length !== count || source.weight && source.weight.length !== count)) {
    throw new RangeError("Atlas link columns must have the same length");
  }
  const from = new Int32Array(count), to = new Int32Array(count);
  const weight = new Float32Array(count), kind = new Uint16Array(count);
  const layer = new Int16Array(count).fill(-1);
  const kinds = [];
  const kindIds = new Map();
  const layerIds = new Map(layers.map((item, i) => [item.id, i]));
  const ids = new Map();
  if (!records) kinds.push(source.kind ?? "link");
  for (let i = 0; i < count; i++) {
    if (records) {
      const link = records[i];
      from[i] = locate(link.from).index;
      to[i] = locate(link.to).index;
      weight[i] = link.weight ?? 1;
      layer[i] = layerIds.get(link.layerId) ?? -1;
      if (!kindIds.has(link.kind)) kindIds.set(link.kind, kinds.push(link.kind) - 1);
      kind[i] = kindIds.get(link.kind);
      if (ids.has(link.id)) throw new RangeError("Duplicate Atlas link id " + link.id);
      ids.set(link.id, i);
    } else {
      const a = source.from[i], b = source.to[i];
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= size || b >= size) {
        throw new RangeError("Invalid Atlas link endpoints at " + i);
      }
      from[i] = a;
      to[i] = b;
      weight[i] = source.weight?.[i] ?? 1;
    }
  }
  return {
    count, from, to, weight, kind, kinds, layer,
    indexOf: id => records ? ids.get(id) : String(Number(id)) === id ? Number(id) : undefined,
    idOf: i => records?.[i].id ?? String(i),
    labelOf: i => records?.[i].label,
    predicateOf: i => records?.[i].predicate,
  };
}

function adjacency({ count, from, to }, size) {
  const offsets = new Int32Array(size + 1);
  for (let i = 0; i < count; i++) {
    offsets[from[i] + 1]++;
    if (from[i] !== to[i]) offsets[to[i] + 1]++;
  }
  for (let i = 1; i <= size; i++) offsets[i] += offsets[i - 1];
  const next = offsets.slice();
  const edges = new Int32Array(offsets[size]);
  for (let i = 0; i < count; i++) {
    edges[next[from[i]]++] = i;
    if (from[i] !== to[i]) edges[next[to[i]]++] = i;
  }
  return i => edges.subarray(offsets[i], offsets[i + 1]);
}

export function pairKey(a, b, size) {
  return Math.min(a, b) * size + Math.max(a, b);
}

export function* visitPairs({ count, from, to }, axis, size, visible, add, diagonal = false) {
  for (let i = 0; i < count; i++) {
    if ((i & 2047) === 2047) yield;
    if (visible && !visible(i)) continue;
    const a = axis(from[i]), b = axis(to[i]);
    if (diagonal || a !== b) add(pairKey(a, b, size), i);
  }
}

function pairs(links, unitBlock, size) {
  const totals = new Map();
  const pass = visitPairs(links, i => unitBlock[i], size, null, key => totals.set(key, (totals.get(key) ?? 0) + 1));
  for (const _ of pass) {}
  const result = [];
  for (const [key, weight] of totals) result.push({ a: Math.floor(key / size), b: key % size, weight });
  return result.sort((p, q) => q.weight - p.weight);
}

function degreeOf({ count, from, to }, size, map) {
  const result = new Uint32Array(size);
  for (let i = 0; i < count; i++) {
    result[map ? map[from[i]] : from[i]]++;
    result[map ? map[to[i]] : to[i]]++;
  }
  return result;
}

export function atlasGraph(source, { units, sectionList, blocks, layers, locate, unitBlock, unitSection }) {
  const links = linkColumns(source ?? [], locate, layers, units.length);
  const linksOf = adjacency(links, units.length);
  let degree, blockDegree, blockPairs, sectionMatrix, charStart, visible;
  return {
    links, linksOf,
    degrees(filter) {
      if (visible?.filter === filter) return visible;
      const counts = new Uint32Array(units.length);
      let total = 0;
      for (let i = 0; i < links.count; i++) {
        if (!filter(i)) continue;
        counts[links.from[i]]++;
        counts[links.to[i]]++;
        total++;
      }
      visible = { filter, degree: counts, total };
      return visible;
    },
    get degree() { return degree ??= degreeOf(links, units.length); },
    get blockDegree() { return blockDegree ??= degreeOf(links, blocks.length, unitBlock); },
    get blockPairs() { return blockPairs ??= pairs(links, unitBlock, blocks.length); },
    get sectionMatrix() {
      if (!sectionMatrix) {
        const n = sectionList.length;
        sectionMatrix = new Uint32Array(n * n);
        for (let i = 0; i < links.count; i++) sectionMatrix[unitSection[links.from[i]] * n + unitSection[links.to[i]]]++;
      }
      return sectionMatrix;
    },
    get charStart() {
      if (!charStart) {
        charStart = new Float64Array(units.length + 1);
        for (let i = 0; i < units.length; i++) charStart[i + 1] = charStart[i] + units[i].length + 1;
      }
      return charStart;
    },
  };
}
