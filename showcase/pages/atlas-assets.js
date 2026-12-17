import corpus from "./atlas-kjv.json.gz?url";
import references from "./atlas-xrefs.bin.gz?url";

async function unpack(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load " + url);
  const bytes = new Uint8Array(await response.arrayBuffer());
  return new Response(bytes[0] === 31 && bytes[1] === 139
    ? new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))
    : bytes);
}

export async function bibleData() {
  const [books, buffer] = await Promise.all([
    unpack(corpus).then(body => body.json()),
    unpack(references).then(body => body.arrayBuffer()),
  ]);
  const columns = new Uint16Array(buffer);
  const count = columns.length / 4;
  const from = new Int32Array(count), to = new Int32Array(count), weight = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    from[i] = (from[i - 1] ?? 0) + columns[i];
    to[i] = (columns[i] ? 0 : to[i - 1] ?? 0) + columns[count + i];
    weight[i] = columns[3 * count + i];
  }
  return { books, links: { from, to, weight, kind: "cross-reference" } };
}
