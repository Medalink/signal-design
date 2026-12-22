export const severities = ["info", "low", "medium", "high", "critical"];
export const roles = { clear: "success", watch: "accent", elevated: "warning", critical: "danger" };
const aliases = {
  title: ["title", "message", "msg", "MESSAGE", "signature", "alert.signature", "rule.description", "full_log"],
  severity: ["severity", "level", "priority", "log.level", "rule.level", "alert.severity", "PRIORITY"],
  subject: ["subject", "host", "hostname", "agent.name", "_HOSTNAME", "src_ip", "dest_ip"],
  from: ["from", "src_ip", "source.ip", "SRC"],
  to: ["to", "dest_ip", "destination.ip", "DST"],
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

function parseIpv4(raw) {
  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  const octets = [];
  for (const part of parts) {
    if (!/^(?:0|[1-9]\d{0,2})$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    octets.push(n);
  }
  return octets;
}

function isNonPublicIpv4([a, b, c, d]) {
  return a === 0
    || a === 10
    || (a === 100 && b >= 64 && b <= 127)
    || a === 127
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168)
    || (a === 169 && b === 254)
    || (a >= 224 && a <= 239)
    || (a === 255 && b === 255 && c === 255 && d === 255);
}

function stripAddress(value) {
  let s = value.trim();
  if (s.startsWith("[")) {
    const close = s.indexOf("]");
    if (close < 0) return "";
    const rest = s.slice(close + 1);
    if (rest && (!/^:\d{1,5}$/.test(rest) || Number(rest.slice(1)) > 65535)) return "";
    s = s.slice(1, close);
    const zone = s.indexOf("%");
    if (zone >= 0) s = s.slice(0, zone);
    return s.includes(":") ? s : "";
  }
  const zone = s.indexOf("%");
  if (zone >= 0) {
    const host = s.slice(0, zone);
    const first = host.indexOf(":");
    if (first < 0 || host.indexOf(":", first + 1) < 0) return "";
    return host;
  }
  const firstColon = s.indexOf(":");
  if (firstColon >= 0 && firstColon === s.lastIndexOf(":")) {
    const portPart = s.slice(firstColon + 1);
    if (/^\d{1,5}$/.test(portPart) && Number(portPart) <= 65535) {
      s = s.slice(0, firstColon);
    }
  }
  return s;
}

function parseIpv6(raw) {
  if (!raw.includes(":")) return null;
  const halves = raw.split("::");
  if (halves.length > 2) return null;
  const parseSide = (side) => {
    if (!side) return [];
    const tokens = side.split(":");
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (i === tokens.length - 1 && token.includes(".")) {
        const v4 = parseIpv4(token);
        if (!v4) return null;
        out.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);
      } else {
        if (!/^[0-9a-fA-F]{1,4}$/.test(token)) return null;
        out.push(parseInt(token, 16));
      }
    }
    return out;
  };
  const left = parseSide(halves[0]);
  if (!left) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;
  const right = parseSide(halves[1]);
  if (!right || left.length + right.length > 7) return null;
  return [...left, ...Array(8 - left.length - right.length).fill(0), ...right];
}

export function isPublicIp(value) {
  if (typeof value !== "string" || !value || value.length > 128) return false;
  const addr = stripAddress(value);
  if (!addr || addr.length > 45) return false;
  const v4 = parseIpv4(addr);
  if (v4) return !isNonPublicIpv4(v4);
  const v6 = parseIpv6(addr);
  if (!v6) return false;
  const [h0, h1, h2, h3, h4, h5, h6, h7] = v6;
  if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0 && h6 === 0 && (h7 === 0 || h7 === 1)) return false;
  if ((h0 & 0xfe00) === 0xfc00) return false;
  if ((h0 & 0xffc0) === 0xfe80) return false;
  if ((h0 & 0xff00) === 0xff00) return false;
  if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0xffff) {
    return !isNonPublicIpv4([(h6 >> 8) & 0xff, h6 & 0xff, (h7 >> 8) & 0xff, h7 & 0xff]);
  }
  return true;
}

const kindFor = (id) => isPublicIp(id) ? "external" : "host";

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
      return { ...base, type: "event", stream, id,
        from: text(read("from")), to: text(read("to")), fields,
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
  const traffic = { inbound: { bins: [], last: 0 }, outbound: { bins: [], last: 0 } };
  let topologyRev = 0;

  function node(id, kind, label = id, explicit) {
    if (!id) return;
    const old = nodes.get(id);
    const next = explicit ?? old ?? { id, kind, label, state: "info" };
    nodes.delete(id);
    nodes.set(id, next);
    if (!old || next !== old) topologyRev++;
    if (nodes.size <= 200) return;
    const victim = [...nodes.values()].find((n) => !sources.has(n.id) && !streams.has(n.id));
    nodes.delete(victim.id);
    topologyRev++;
    for (const [key, link] of links) {
      if (link.from === victim.id || link.to === victim.id) links.delete(key);
    }
  }

  function link(from, to, explicit) {
    if (!from || !to || from === to) return;
    const key = JSON.stringify([from, to]);
    const old = links.get(key);
    const next = explicit ?? old ?? { from, to, state: "info" };
    const evicted = !old && links.size >= 1200;
    put(links, key, next, 1200);
    if (!old || next !== old || evicted) topologyRev++;
  }

  function streamFor(name) {
    if (streams.has(name)) return streams.get(name);
    const key = streams.size >= 15 ? otherKey : name;
    if (streams.has(key)) return streams.get(key);
    const stream = { key, name: key === otherKey ? "Other" : key, events: [], seenIds: new Set() };
    streams.set(key, stream);
    topologyRev++;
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
        if (subject) {
          node(subject, kindFor(subject));
          link(subject, stream.key);
        }
        if (from && to) {
          node(from, kindFor(from));
          node(to, kindFor(to));
          link(from, to);
          link(to, stream.key);
          const fromExternal = nodes.get(from)?.kind === "external";
          const toExternal = nodes.get(to)?.kind === "external";
          if (fromExternal && !toExternal) seen(traffic.inbound, now, true);
          else if (!fromExternal && toExternal) seen(traffic.outbound, now, true);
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
        return stream?.key;
      }
      case "check":
        put(checks, record.id, record, 400);
        return stream?.key;
      case "doc":
        if (!docs.has(stream.key)) panels.set({ stream }, "doc");
        docs.set(stream.key, record);
        return stream?.key;
      case "node":
        node(record.id, record.kind, record.label, record);
        break;
      case "link":
        node(record.from, kindFor(record.from));
        node(record.to, kindFor(record.to));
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

  return { apply, posture, sources, streams, metrics, checks, docs, nodes, links, panels, traffic, get topologyRev() { return topologyRev; } };
}
