import { setDescribed } from "./described-by.js";
import { inspectFps, subscribeFrames } from "./fps.js";
import { place } from "./position.js";

const mounts = new WeakMap();
let nextId = 0;
const MB = 1024 ** 2;
const GB = 1024 ** 3;

function valid(n) {
  return Number.isFinite(n) && n >= 0;
}

function bytes(n, compact = false) {
  if (!valid(n)) return compact ? "--" : "Unavailable";
  if (!compact) {
    if (n < 1024) return `${n} B`;
    const kb = Math.round(n / 1024);
    if (kb < 1024) return `${kb} KB`;
  }
  const mb = Math.round(n / MB);
  if (mb < 1024) return mb + (compact ? "M" : " MB");
  return Number((n / GB).toFixed(1)) + (compact ? "G" : " GB");
}

function uptime(seconds) {
  if (!valid(seconds)) return "Unavailable";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h ${m}m`;
  const s = Math.floor(seconds % 60);
  return `${h ? h + "h " : ""}${h || m ? m + "m " : ""}${s}s`;
}

function write(wrap, values) {
  for (const node of wrap.querySelectorAll("[data-sd-t]")) {
    const value = values[node.dataset.sdT];
    if (value !== undefined && node.textContent !== value) node.textContent = value;
  }
}

export function updateTelemetry(wrap, stats) {
  const resident = stats.residentBytes;
  write(wrap, {
    cpu: valid(stats.cpuPercent) ? `${Math.round(stats.cpuPercent)}%` : "--",
    mem: bytes(resident, true),
    resident: bytes(resident),
    virtual: bytes(stats.virtualBytes),
    threads: valid(stats.threads) && stats.threads > 0 ? stats.threads.toLocaleString("en-US") : "Unavailable",
    uptime: uptime(stats.uptimeSecs),
    read: bytes(stats.readBytes),
    write: bytes(stats.writeBytes),
  });
}

function pollStats(wrap, command, signal) {
  const invoke = window.__TAURI__?.core?.invoke;
  if (!invoke || command === "manual" || command === "fps-only") return;
  let timer;
  let pending = false;
  let warned = false;
  async function poll() {
    if (pending || document.hidden) return;
    pending = true;
    let stats;
    try {
      stats = await invoke(command || "runtime_stats");
    } catch (error) {
      if (!warned && !signal.aborted) console.warn("Could not read runtime stats", error);
      warned = true;
    } finally {
      pending = false;
    }
    if (!signal.aborted && !document.hidden) updateTelemetry(wrap, stats ?? {});
  }
  function sync() {
    clearInterval(timer);
    if (document.hidden) return;
    poll();
    timer = setInterval(poll, 2000);
  }
  signal.addEventListener("abort", () => clearInterval(timer));
  document.addEventListener("visibilitychange", sync, { signal });
  sync();
}

export function mountTelemetry(wrap, { command = wrap.dataset.sdTelemetry } = {}) {
  if (mounts.has(wrap)) return mounts.get(wrap);
  const trigger = wrap.querySelector(".sd-titlebar-telemetry-trigger");
  const card = wrap.querySelector(".sd-titlebar-telemetry-card");
  if (!trigger || !card) return () => {};
  const controller = new AbortController();
  const { signal } = controller;
  card.popover = "manual";
  card.id ||= `sd-telemetry-${++nextId}`;
  setDescribed(trigger, card.id, true);

  function frames(average, low) {
    if (!wrap.isConnected) return dispose();
    write(wrap, { fps: String(average), fpsAvg: String(average), fpsLow: String(low) });
  }
  const unsubscribe = subscribeFrames(frames);
  pollStats(wrap, command, signal);

  let timer;
  function position() {
    if (!card.matches(":popover-open")) return;
    if (!trigger.getClientRects().length) return close();
    place(card, trigger, { align: "end", offset: 0 });
  }
  function open() {
    clearTimeout(timer);
    if (!trigger.getClientRects().length || document.hidden) return;
    if (!card.matches(":popover-open")) card.showPopover();
    position();
    inspectFps(frames, true);
  }
  function close() {
    clearTimeout(timer);
    if (card.matches(":popover-open")) card.hidePopover();
    inspectFps(frames, false);
  }
  function leave() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!wrap.matches(":hover, :focus-within")) close();
    }, 180);
  }
  wrap.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch") return;
    clearTimeout(timer);
    if (!card.matches(":popover-open")) timer = setTimeout(open, 150);
  }, { signal });
  wrap.addEventListener("pointerleave", leave, { signal });
  wrap.addEventListener("focusin", open, { signal });
  wrap.addEventListener("focusout", leave, { signal });
  let openOnPress = false;
  trigger.addEventListener("pointerdown", () => {
    openOnPress = card.matches(":popover-open");
  }, { signal });
  trigger.addEventListener("click", (event) => {
    const wasOpen = event.detail ? openOnPress : card.matches(":popover-open");
    if (wasOpen) close();
    else open();
  }, { signal });
  document.addEventListener("pointerdown", (event) => {
    if (!wrap.contains(event.target)) close();
  }, { capture: true, signal });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.isComposing) return;
    if (card.matches(":popover-open")) {
      event.preventDefault();
      event.stopPropagation();
    }
    close();
  }, { capture: true, signal });
  window.addEventListener("scroll", position, { capture: true, passive: true, signal });
  window.addEventListener("resize", position, { signal });
  const resize = new ResizeObserver(position);
  resize.observe(trigger);
  resize.observe(card);

  function dispose() {
    if (signal.aborted) return;
    controller.abort();
    resize.disconnect();
    close();
    unsubscribe();
    mounts.delete(wrap);
  }
  mounts.set(wrap, dispose);
  return dispose;
}

export function initTelemetry(root = document) {
  for (const wrap of root.querySelectorAll("[data-sd-telemetry]")) mountTelemetry(wrap);
}
