export const severities = ["info", "low", "medium", "high", "critical"];
export const roles = { clear: "success", watch: "accent", elevated: "warning", critical: "danger" };
const aliases = {
  title: ["title", "message", "msg", "MESSAGE", "signature", "alert.signature", "rule.description", "full_log"],
  severity: ["severity", "level", "priority", "log.level", "rule.level", "alert.severity", "PRIORITY"],
  subject: ["subject", "host", "hostname", "agent.name", "_HOSTNAME", "src_ip", "dest_ip"],
  at: ["at", "timestamp", "time", "@timestamp", "ts", "__REALTIME_TIMESTAMP"],
};
const encoder = new TextEncoder();
const levels = new Map([["warn", "medium"], ["warning", "medium"], ["error", "high"], ["fatal", "critical"]]);
const numeric = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const maxDateMs = 8.64e15;
const maxDocBytes = 16 * 1024;
const otherKey = "Other".padEnd(513, "\0");
const text = (value) => (value && typeof value === "object" ? JSON.stringify(value) : String(value ?? "")).slice(0, 512);
const choice = (value, options) => options.includes(value) ? value : options[0];

function docText(value) {
  const raw = value && typeof value === "object" ? JSON.stringify(value) : String(value ?? "");
  const parts = raw.split("\n");
  const out = [];
  let bytes = 0;
  for (const part of parts) {
    const line = part.slice(0, 512);
    const added = encoder.encode(line).length + (out.length ? 1 : 0);
    if (bytes + added > maxDocBytes) {
      if (!out.length) {
        let lo = 0;
        let hi = line.length;
        while (lo < hi) {
          const mid = Math.ceil((lo + hi) / 2);
          if (encoder.encode(line.slice(0, mid)).length <= maxDocBytes) lo = mid;
          else hi = mid - 1;
        }
        out.push(line.slice(0, lo));
      }
      break;
    }
    out.push(line);
    bytes += added;
  }
  return { text: out.join("\n"), lines: parts.length };
}

function plainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function parseTime(raw) {
  let n = NaN;
  if (typeof raw === "number") {
    n = raw;
  } else {
    const s = text(raw).trim();
    if (!s) return Date.now();
    if (numeric.test(s)) {
      n = Number(s);
    } else {
      const parsed = Date.parse(s);
      return Number.isFinite(parsed) && Math.abs(parsed) <= maxDateMs ? parsed : Date.now();
    }
  }
  if (!Number.isFinite(n)) return Date.now();
  const abs = Math.abs(n);
  const ms = abs < 1e11 ? n * 1000 : abs < 1e14 ? n : abs < 1e17 ? n / 1000 : n / 1e6;
  return Number.isFinite(ms) && Math.abs(ms) <= maxDateMs ? ms : Date.now();
}

function pick(data, key) {
  for (const path of aliases[key]) {
    const value = data[path] ?? path.split(".").reduce((obj, k) => obj?.[k], data);
    if (value == null) continue;
    const trimmed = text(value).trim();
    if (!trimmed) continue;
    if (key !== "severity") return trimmed;
    const n = Number(trimmed);
    if (path === "rule.level" && Number.isInteger(n) && n >= 0 && n <= 15) {
      return n >= 13 ? "critical" : n >= 10 ? "high" : n >= 7 ? "medium" : n >= 3 ? "low" : "info";
    }
    if (path === "alert.severity") return [null, "high", "medium", "low"][n];
    if (Number.isInteger(n) && n >= 0 && n <= 7) {
      return ["critical", "critical", "critical", "high", "medium", "low", "info", "info"][n];
    }
    const level = trimmed.toLowerCase();
    return levels.get(level) ?? level;
  }
}

export function normalize(raw, source) {
  const line = typeof raw === "string" ? raw : JSON.stringify(raw);
  if (!line || line.length > 65536 || encoder.encode(line).length > 65536) return null;
  let data = raw;
  if (typeof raw === "string") {
    try { data = JSON.parse(raw); } catch { data = { title: raw }; }
  }
  if (!data || typeof data !== "object") data = { title: data ?? line };
  const id = text(data.id);
  const from = text(data.from);
  const to = text(data.to);
  const stream = text(data.stream) || text(source.label ?? source);
  const base = { source: text(source.id ?? source.label ?? source), type: data.type };
  const severity = choice(data.severity, severities);
  switch (data.type) {
    case "node":
      return id ? { ...base, id, label: text(data.label) || id, zone: text(data.zone),
        kind: choice(data.kind, ["host", "network", "sensor", "service", "external"]),
        state: choice(data.state, severities) } : null;
    case "link":
      return from && to ? { ...base, from, to, state: choice(data.state, severities) } : null;
    case "check":
      return id ? { ...base, id, group: text(data.group), label: text(data.label) || id,
        state: choice(data.state, ["unknown", "pass", "fail", "warn", "pending"]) } : null;
    case "doc": {
      const doc = docText(data.text);
      return { ...base, stream, title: text(data.title) || stream, text: doc.text, lines: doc.lines };
    }
    case "metric":
      return { ...base, stream, name: text(data.name), value: text(data.value), unit: text(data.unit), severity };
    default: {
      const read = (key) => data.type === "event" ? data[key] : pick(data, key);
      const fields = plainObject(data.fields)
        ? Object.values(data.fields).slice(0, 24).map(text)
        : [];
      return { ...base, type: "event", stream, id, from, to, fields,
        at: parseTime(read("at")), title: text(read("title") ?? line),
        subject: text(read("subject")), severity: choice(read("severity"), severities), status: text(data.status) };
    }
  }
}

function put(map, key, value, cap) {
  map.delete(key);
  map.set(key, value);
  if (map.size > cap) map.delete(map.keys().next().value);
}

function seen(entry, now, count) {
  entry.last = now;
  if (!count) return;
  const bucket = Math.floor(now / 100);
  const i = bucket % 101;
  if (entry.bins[i]?.bucket !== bucket) entry.bins[i] = { bucket, count: 0 };
  entry.bins[i].count++;
}

export function rate(entry, now) {
  const start = (now - 10000) / 100;
  let events = 0;
  for (const bin of entry.bins) {
    if (bin && bin.bucket + 1 > start) events += bin.count * Math.min(1, bin.bucket + 1 - start);
  }
  return events / 10;
}

export function createStore() {
  const sources = new Map();
  const streams = new Map();
  const metrics = new Map();
  const checks = new Map();
  const docs = new Map();
  const nodes = new Map();
  const links = new Map();
  const recent = new Map();
  const panels = new Map();

  function node(id, kind, label = id, explicit) {
    if (!id) return;
    const old = nodes.get(id);
    nodes.delete(id);
    nodes.set(id, explicit ?? old ?? { id, kind, label, state: "info" });
    if (nodes.size <= 200) return;
    const victim = [...nodes.values()].find((n) => !sources.has(n.id) && !streams.has(n.id));
    nodes.delete(victim.id);
    for (const [key, link] of links) {
      if (link.from === victim.id || link.to === victim.id) links.delete(key);
    }
  }

  function link(from, to, explicit) {
    if (!from || !to || from === to) return;
    const key = JSON.stringify([from, to]);
    put(links, key, explicit ?? links.get(key) ?? { from, to, state: "info" }, 1200);
  }

  function streamFor(name) {
    if (streams.has(name)) return streams.get(name);
    const key = streams.size >= 15 ? otherKey : name;
    if (streams.has(key)) return streams.get(key);
    const stream = { key, name: key === otherKey ? "Other" : key, events: [], seenIds: new Set() };
    streams.set(key, stream);
    return stream;
  }

  function apply(record, now = Date.now()) {
    if (record.type === "status") {
      const { id, label, status, error } = record;
      const source = sources.get(id) ?? { id, label, bins: [], streams: new Map() };
      source.status = status;
      source.error = error ? text(error) : "";
      sources.set(id, source);
      node(id, "sensor", label);
      return;
    }
    const event = record.type === "event";
    const stream = record.stream && streamFor(record.stream);
    if (event && stream && record.id) {
      if (stream.seenIds.has(record.id)) return;
      stream.seenIds.add(record.id);
      if (stream.seenIds.size > 2000) stream.seenIds.delete(stream.seenIds.values().next().value);
    }
    const source = sources.get(record.source);
    if (source) seen(source, now, event);
    if (stream) {
      node(stream.key, "sensor", stream.name);
      if (source) {
        let pair = source.streams.get(stream.key);
        if (!pair) {
          pair = { name: stream.name, bins: [] };
          source.streams.set(stream.key, pair);
        }
        seen(pair, now, event);
        link(source.id, stream.key);
      }
    }
    switch (record.type) {
      case "event": {
        const { subject, severity, from, to } = record;
        node(subject, "host");
        link(subject, stream.key);
        if (from && to) {
          node(from, "host");
          node(to, "host");
          link(from, to);
        }
        if (!stream.events.length) panels.set(stream, "log");
        stream.events.unshift(record);
        if (stream.events.length > 200) stream.events.pop();
        const recency = Math.min(record.at, now);
        const prev = recent.get(severity);
        if (!prev || recency >= prev.recency) recent.set(severity, { recency, record });
        return stream.key;
      }
      case "metric": {
        const key = JSON.stringify([stream.key, record.name]);
        const history = metrics.get(key)?.history ?? [];
        history.push(Number(record.value) || 0);
        if (history.length > 60) history.shift();
        if (!metrics.has(key) && metrics.size >= 40) metrics.delete(metrics.keys().next().value);
        metrics.set(key, { ...record, history });
        break;
      }
      case "check":
        put(checks, record.id, record, 400);
        break;
      case "doc":
        if (!docs.has(stream.key)) panels.set({ stream }, "doc");
        docs.set(stream.key, record);
        break;
      case "node":
        node(record.id, record.kind, record.label, record);
        break;
      case "link":
        node(record.from, "host");
        node(record.to, "host");
        link(record.from, record.to, record);
        break;
    }
  }

  function posture(now = Date.now()) {
    const current = (level) => recent.get(level)?.recency > now - 60000;
    const alert = ["critical", "high"].filter(current).map((key) => recent.get(key)).sort((a, b) => b.recency - a.recency)[0]?.record;
    const states = [...checks.values()].map((c) => c.state);
    let level = "clear";
    if (current("critical")) level = "critical";
    else if (current("high") || states.includes("fail")) level = "elevated";
    else if (current("medium") || current("low") || states.includes("warn") ||
      [...sources.values()].some((s) => s.status !== "live")) level = "watch";
    return { level, alert };
  }

  return { apply, posture, sources, streams, metrics, checks, docs, nodes, links, panels };
}
