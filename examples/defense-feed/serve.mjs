// Reads newline-delimited lines from stdin and broadcasts them as SSE on localhost.

import crypto from "node:crypto";
import http from "node:http";
import { StringDecoder } from "node:string_decoder";
import { parseArgs } from "node:util";

const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_PORT = 8787;
const DEFAULT_REPLAY = 200;
const MAX_REPLAY = 10_000;
const DEFAULT_ORIGINS = ["http://localhost:5178", "http://127.0.0.1:5178"];
const MAX_LINE_BYTES = 64 * 1024;
const MAX_CLIENT_BUFFER_BYTES = 1024 * 1024;
const MAX_PENDING_LIVE_BYTES = 16 * 1024 * 1024;
const MAX_CLIENTS = 16;
const KEEPALIVE_MS = 15_000;

function parseOptions(argv) {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    options: {
      port: { type: "string" },
      host: { type: "string" },
      origin: { type: "string", multiple: true },
      label: { type: "string" },
      replay: { type: "string" },
      token: { type: "string" },
    },
  });

  const host = values.host ?? DEFAULT_HOST;
  const port = parseNonNegativeInt(values.port, DEFAULT_PORT, "port", 65_535);
  const replay = parseNonNegativeInt(
    values.replay,
    DEFAULT_REPLAY,
    "replay",
    MAX_REPLAY,
  );
  const origins = new Set(
    values.origin && values.origin.length > 0 ? values.origin : DEFAULT_ORIGINS,
  );
  const label = values.label;
  const token = values.token;

  return { host, port, replay, origins, label, token };
}

function parseNonNegativeInt(raw, fallback, name, max) {
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(raw)) {
    fail(`invalid --${name} value: ${raw}`);
  }
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 0 || n > max) {
    fail(`--${name} must be between 0 and ${max}`);
  }
  return n;
}

function isLoopbackHost(host) {
  return host === "127.0.0.1" || host === "::1" || host === "localhost";
}

function fail(message) {
  process.stderr.write(`defense-feed: ${message}\n`);
  process.exit(1);
}

function tokensMatch(provided, expected) {
  if (typeof provided !== "string") return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function formatPayload(line, label) {
  if (!label) return line;
  try {
    const parsed = JSON.parse(line);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      if (Object.hasOwn(parsed, "stream")) return line;
      parsed.stream = label;
      return JSON.stringify(parsed);
    }
  } catch {}
  return JSON.stringify({ type: "event", stream: label, title: line });
}

function buildAllowedHosts(host, port) {
  const formattedHost = (host.includes(":") ? `[${host}]` : host).toLowerCase();
  const hosts = new Set([
    `${formattedHost}:${port}`,
    `localhost:${port}`,
    `127.0.0.1:${port}`,
    `[::1]:${port}`,
  ]);
  if (port === 80) {
    hosts.add(formattedHost);
    hosts.add("localhost");
    hosts.add("127.0.0.1");
    hosts.add("[::1]");
  }
  return hosts;
}

let config;
try {
  config = parseOptions(process.argv.slice(2));
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

const loopbackOnly = isLoopbackHost(config.host);
if (!loopbackOnly) {
  process.stderr.write(
    `defense-feed: warning: binding non-loopback host ${config.host} exposes telemetry on the network\n`,
  );
  if (!config.token) {
    fail("--token is required when binding a non-loopback --host");
  }
}

const startedAt = Date.now();
const boot = crypto.randomBytes(4).toString("hex");
let seq = 0;
const ring = config.replay > 0 ? new Array(config.replay) : null;
let ringStart = 0;
let ringCount = 0;
let lines = 0;
let dropped = 0;
const clients = new Set();
const replaying = new Set();
let allowedHosts = new Set();

function pushReplay(frame) {
  if (!ring) return;
  if (ringCount < config.replay) {
    ring[(ringStart + ringCount) % config.replay] = frame;
    ringCount++;
  } else {
    ring[ringStart] = frame;
    ringStart = (ringStart + 1) % config.replay;
  }
}

function sendFrame(res, frame) {
  if (res.destroyed || res.writableEnded) {
    clients.delete(res);
    return false;
  }
  const ok = res.write(frame);
  if (!ok && res.writableLength > MAX_CLIENT_BUFFER_BYTES) {
    clients.delete(res);
    res.destroy();
    return false;
  }
  return true;
}

function broadcast(frame) {
  for (const res of clients) {
    sendFrame(res, frame);
  }
  const bytes = Buffer.byteLength(frame, "utf8");
  for (const state of replaying) {
    if (state.closed || state.res.destroyed || state.res.writableEnded) {
      state.drop();
      continue;
    }
    state.liveBytes += bytes;
    if (state.liveBytes > MAX_PENDING_LIVE_BYTES) {
      state.drop();
      state.res.destroy();
      continue;
    }
    state.queue.push({ frame, bytes });
  }
}

function sendText(res, status, body, headers = {}) {
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    Vary: "Origin",
    ...headers,
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (loopbackOnly) {
    const hostHeader = req.headers.host;
    if (typeof hostHeader !== "string" || !allowedHosts.has(hostHeader.toLowerCase())) {
      sendText(res, 403, "Forbidden host\n");
      return;
    }
  }

  const origin = req.headers.origin;
  const corsHeaders = { Vary: "Origin" };
  if (origin !== undefined) {
    if (!config.origins.has(origin)) {
      sendText(res, 403, "Forbidden origin\n");
      return;
    }
    corsHeaders["Access-Control-Allow-Origin"] = origin;
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      ...corsHeaders,
      "Access-Control-Allow-Methods": "GET, OPTIONS",
    });
    res.end();
    return;
  }

  if (req.method !== "GET") {
    sendText(res, 405, "Method not allowed\n", {
      ...corsHeaders,
      Allow: "GET, OPTIONS",
    });
    return;
  }

  let url;
  try {
    url = new URL(req.url ?? "/", "http://localhost");
  } catch {
    sendText(res, 400, "Bad request\n", corsHeaders);
    return;
  }

  if (url.pathname !== "/events" && url.pathname !== "/health") {
    sendText(res, 404, "Not found\n", corsHeaders);
    return;
  }

  if (config.token !== undefined) {
    const provided = url.searchParams.get("token");
    if (!tokensMatch(provided, config.token)) {
      sendText(res, 401, "Unauthorized\n", corsHeaders);
      return;
    }
  }

  if (url.pathname === "/health") {
    const body = JSON.stringify({
      clients: clients.size + replaying.size,
      lines,
      dropped,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    });
    res.writeHead(200, {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(`${body}\n`);
    return;
  }

  if (clients.size + replaying.size >= MAX_CLIENTS) {
    sendText(res, 503, "Too many clients\n", corsHeaders);
    return;
  }

  res.writeHead(200, {
    ...corsHeaders,
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  const queue = [{ frame: "retry: 2000\n\n", bytes: 0 }];
  if (ring) {
    for (let i = 0; i < ringCount; i++) {
      queue.push({ frame: ring[(ringStart + i) % config.replay], bytes: 0 });
    }
  }
  const state = { res, queue, head: 0, liveBytes: 0, closed: false, drop: null };
  const flush = () => {
    while (!state.closed && state.head < state.queue.length) {
      if (res.destroyed || res.writableEnded) {
        state.drop();
        return;
      }
      const entry = state.queue[state.head];
      state.queue[state.head] = undefined;
      state.head++;
      state.liveBytes -= entry.bytes;
      if (state.head >= 1024 && state.head * 2 >= state.queue.length) {
        state.queue.splice(0, state.head);
        state.head = 0;
      }
      if (!res.write(entry.frame)) {
        res.once("drain", flush);
        return;
      }
    }
    if (state.closed) return;
    state.queue.length = 0;
    state.head = 0;
    state.liveBytes = 0;
    replaying.delete(state);
    clients.add(res);
  };
  state.drop = () => {
    state.closed = true;
    state.queue.length = 0;
    res.removeListener("drain", flush);
    replaying.delete(state);
    clients.delete(res);
  };
  replaying.add(state);
  req.on("close", state.drop);
  res.on("close", state.drop);
  res.on("error", state.drop);
  flush();
});

const keepalive = setInterval(() => {
  broadcast(": keepalive\n\n");
}, KEEPALIVE_MS);
keepalive.unref();

const decoder = new StringDecoder("utf8");
let pending = "";
let pendingBytes = 0;
let discarding = false;

function handleLine(line) {
  if (!line.trim()) return;
  const payload = formatPayload(line, config.label);
  if (Buffer.byteLength(payload, "utf8") > MAX_LINE_BYTES) {
    dropped++;
    return;
  }
  const frame = `id: ${boot}-${++seq}\ndata: ${payload}\n\n`;
  pushReplay(frame);
  lines++;
  broadcast(frame);
}

function processText(text) {
  let start = 0;
  for (;;) {
    const nl = text.indexOf("\n", start);
    const rawSegment = nl === -1 ? text.slice(start) : text.slice(start, nl);
    const segment = rawSegment.includes("\r") ? rawSegment.replaceAll("\r", "") : rawSegment;
    if (!discarding) {
      const segBytes = Buffer.byteLength(segment, "utf8");
      if (pendingBytes + segBytes > MAX_LINE_BYTES) {
        discarding = true;
        pending = "";
        pendingBytes = 0;
        dropped++;
      } else {
        pending += segment;
        pendingBytes += segBytes;
      }
    }
    if (nl === -1) return;
    if (discarding) {
      discarding = false;
    } else {
      handleLine(pending);
      pending = "";
      pendingBytes = 0;
    }
    start = nl + 1;
  }
}

function onStdinData(chunk) {
  const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, "utf8");
  let start = 0;
  if (discarding) {
    const nl = buf.indexOf(0x0a);
    if (nl === -1) return;
    discarding = false;
    decoder.end();
    start = nl + 1;
    if (start >= buf.length) return;
  }
  processText(decoder.write(start ? buf.subarray(start) : buf));
}

function onStdinEnd() {
  const rest = decoder.end();
  if (rest) processText(rest);
  if (!discarding && pending) handleLine(pending);
  pending = "";
  pendingBytes = 0;
  discarding = false;
  if (!shuttingDown) {
    process.stderr.write("defense-feed: stdin ended; serving replay buffer\n");
  }
}

process.stdin.on("data", onStdinData);
process.stdin.on("end", onStdinEnd);

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  clearInterval(keepalive);
  process.stdin.off("data", onStdinData);
  process.stdin.off("end", onStdinEnd);
  process.stdin.pause();
  for (const res of clients) {
    res.destroy();
  }
  clients.clear();
  for (const state of replaying) {
    state.drop();
    state.res.destroy();
  }
  replaying.clear();
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 500).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

server.listen(config.port, config.host, () => {
  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : config.port;
  allowedHosts = buildAllowedHosts(config.host, actualPort);
  const displayHost = config.host.includes(":") ? `[${config.host}]` : config.host;
  process.stderr.write(
    `defense-feed: listening on http://${displayHost}:${actualPort}/events\n`,
  );
});

server.on("error", (error) => {
  fail(error instanceof Error ? error.message : String(error));
});
