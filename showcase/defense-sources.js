import { normalize } from "./defense-feed.js";

const MAX_REPLAYED_IDS = 10_000;

export function validSource(source) {
  if (!source || ![source.id, source.label, source.url].every((v) => typeof v === "string" && v.trim())) return false;
  if (source.label.length > 512 || source.id.length > 512 || !["ws", "poll", "sse", "ndjson"].includes(source.transport)) return false;
  try {
    const url = new URL(source.url);
    const protocols = source.transport === "ws" ? ["ws:", "wss:"] : ["http:", "https:"];
    return protocols.includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

async function readLines(body, receive) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      if (pending) receive(pending);
      return;
    }
    const parts = value.split("\n");
    for (const [i, part] of parts.entries()) {
      if (pending !== null) pending = pending.length + part.length > 65536 ? null : pending + part;
      if (i < parts.length - 1) {
        if (pending?.trim()) receive(pending.trimEnd());
        pending = "";
      }
    }
  }
}

export function connect(source, { onRecord, onStatus, signal }) {
  if (signal.aborted) return;
  if (!validSource(source)) return onStatus("failed");
  let status = "idle";
  let delay = 2000;
  let close, retry, stale, poll, settle;
  const seenIds = source.transport === "sse" ? new Set() : null;

  function change(next, error = "") {
    if (signal.aborted) return;
    if (next !== status || error) {
      status = next;
      onStatus(next, error);
    }
  }
  function stop() {
    clearTimeout(stale);
    clearTimeout(poll);
    clearTimeout(retry);
    clearTimeout(settle);
    settle = 0;
    close?.();
  }
  function lost() {
    if (signal.aborted) return;
    stop();
    change(delay === 60000 ? "failed" : "retrying");
    retry = setTimeout(start, delay);
    delay = Math.min(60000, delay * 2);
  }
  function live() {
    if (signal.aborted) return;
    change("live");
    if (!settle && delay !== 2000) {
      settle = setTimeout(() => {
        settle = 0;
        if (!signal.aborted && status === "live") delay = 2000;
      }, 10000);
    }
    clearTimeout(stale);
    stale = setTimeout(() => {
      if (!signal.aborted) change("stale");
    }, 30000);
  }
  function receive(raw) {
    if (signal.aborted) return;
    const record = normalize(raw, source);
    if (!record || signal.aborted) return;
    live();
    onRecord(record);
  }

  async function start() {
    if (signal.aborted) return;
    change("connecting");
    stale = setTimeout(lost, 30000);
    try {
      if (source.transport === "ws" || source.transport === "sse") {
        const socket = source.transport === "ws" ? new WebSocket(source.url) : new EventSource(source.url);
        close = () => {
          socket.onmessage = socket.onopen = socket.onerror = socket.onclose = null;
          socket.close();
        };
        socket.onopen = live;
        socket.onmessage = ({ data, lastEventId }) => {
          if (typeof data !== "string") return;
          if (seenIds && lastEventId) {
            if (seenIds.has(lastEventId)) return;
            seenIds.add(lastEventId);
            if (seenIds.size > MAX_REPLAYED_IDS) seenIds.delete(seenIds.values().next().value);
          }
          receive(data);
        };
        socket.onclose = socket.onerror = lost;
        return;
      }
      const controller = new AbortController();
      close = () => controller.abort();
      async function request() {
        if (signal.aborted || controller.signal.aborted) return;
        try {
          const response = await fetch(source.url, { signal: controller.signal, cache: "no-store" });
          if (signal.aborted || controller.signal.aborted) return;
          if (!response.ok) return lost();
          if (status === "connecting") live();
          if (source.transport === "ndjson") {
            await readLines(response.body, receive);
            if (!signal.aborted && !controller.signal.aborted) lost();
          } else {
            const items = await response.json();
            if (signal.aborted || controller.signal.aborted) return;
            if (!Array.isArray(items)) return lost();
            for (const item of items) {
              if (signal.aborted || controller.signal.aborted) return;
              receive(item);
            }
            if (!signal.aborted && !controller.signal.aborted) {
              poll = setTimeout(request, 5000);
            }
          }
        } catch {
          if (!controller.signal.aborted && !signal.aborted) lost();
        }
      }
      await request();
    } catch (err) {
      stop();
      delay = 60000;
      change("failed", err instanceof Error ? err.message : String(err));
      if (!signal.aborted) retry = setTimeout(start, delay);
    }
  }
  signal.addEventListener("abort", stop, { once: true });
  start();
}
