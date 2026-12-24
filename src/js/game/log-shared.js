export const INT = new Intl.NumberFormat("en-US");

export const DEFAULT_CHAT_CAP = 120;
export const DEFAULT_LOG_CAP = 200;
export const DEFAULT_FEED_CAP = 6;
export const DEFAULT_FEED_MS = 5000;
export const DEFAULT_IDLE_SECONDS = 8;
export const BOTTOM_THRESHOLD = 24;

export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");

export function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function formatCompact(value) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${(n / 1000).toFixed(1)}k`;
  if (abs >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return INT.format(Math.round(n));
}

export function scheduleScrollBottom(state, scroller) {
  if (!scroller || state.scrollPending) return;
  state.scrollPending = true;
  const run = () => {
    state.scrollPending = false;
    if (scroller.isConnected) scroller.scrollTop = scroller.scrollHeight;
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
  else run();
}

export function isNearBottom(scroller) {
  return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= BOTTOM_THRESHOLD;
}

export function setText(el, value) {
  if (el && el.textContent !== value) el.textContent = value;
}

export function setProp(el, prev, key, value) {
  if (prev[key] !== value) {
    el.style.setProperty(key, value);
    prev[key] = value;
  }
}

export function setAttr(el, prev, key, value) {
  if (prev[key] !== value) {
    if (value == null) el.removeAttribute(key);
    else el.setAttribute(key, value);
    prev[key] = value;
  }
}
