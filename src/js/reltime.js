/**
 * <time class="sd-reltime" datetime="2026-12-06T17:30:00Z" data-sd-reltime tabindex="0">…</time>
 * The text becomes "3m ago" or "in 2h" and refreshes every 30 seconds while the
 * page is visible. Hover and keyboard focus show the exact local and UTC time
 * through the element's data-sd-tip. data-sd-reltime-locale="en" and
 * data-sd-reltime-style="short|long|narrow" (default narrow) tune the text.
 */
const UNITS = [
  ["year", 31536000],
  ["month", 2592000],
  ["week", 604800],
  ["day", 86400],
  ["hour", 3600],
  ["minute", 60],
];

const NOW_SECONDS = 60;
const TICK_MS = 30000;
const STYLES = new Set(["long", "short", "narrow"]);

export function toDate(value) {
  const date = value instanceof Date ? value : new Date(value ?? NaN);
  return Number.isNaN(date.getTime()) ? null : date;
}

function makeRelativeFormatter(locale, style, numeric) {
  const safeStyle = STYLES.has(style) ? style : "narrow";
  try {
    return new Intl.RelativeTimeFormat(locale, { numeric, style: safeStyle });
  } catch {
    return new Intl.RelativeTimeFormat(undefined, { numeric, style: safeStyle });
  }
}

function makeDateFormatter(locale, options) {
  try {
    return new Intl.DateTimeFormat(locale, options);
  } catch {
    return new Intl.DateTimeFormat(undefined, options);
  }
}

export function formatRelativeTime(date, { now = Date.now(), locale, style = "narrow" } = {}) {
  const at = toDate(date);
  if (!at) return "";
  const ref = toDate(now);
  if (!ref) return "";
  const seconds = (at.getTime() - ref.getTime()) / 1000;
  if (!Number.isFinite(seconds)) return "";
  if (Math.abs(seconds) < NOW_SECONDS) return makeRelativeFormatter(locale, style, "auto").format(0, "second");
  const [unit, size] = UNITS.find(([, s]) => Math.abs(seconds) >= s);
  return makeRelativeFormatter(locale, style, "always").format(Math.trunc(seconds / size), unit);
}

export function formatExactTimestamp(date, { locale } = {}) {
  const at = toDate(date);
  if (!at) return { local: "", utc: "", iso: "" };
  const options = { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" };
  return {
    local: makeDateFormatter(locale, options).format(at),
    utc: makeDateFormatter(locale, { ...options, timeZone: "UTC" }).format(at),
    iso: at.toISOString(),
  };
}

let timer = 0;
let listening = false;
let observer = null;

function stop() {
  clearInterval(timer);
  timer = 0;
}

function startTimer() {
  if (typeof document === "undefined" || document.hidden) return;
  timer ||= setInterval(tick, TICK_MS);
}

function syncElement(el, now) {
  const at = toDate(el.getAttribute("datetime"));
  if (!at) return;
  try {
    const locale = el.dataset.sdReltimeLocale || undefined;
    const text = formatRelativeTime(at, { now, locale, style: el.dataset.sdReltimeStyle || undefined });
    if (el.textContent !== text) el.textContent = text;
    const { local, utc } = formatExactTimestamp(at, { locale });
    const tip = `Local: ${local} · UTC: ${utc}`;
    if (el.dataset.sdTip !== tip) el.dataset.sdTip = tip;
  } catch {
    return;
  }
}

export function syncRelativeTimes(root = document, now = Date.now()) {
  const found = root.querySelectorAll("[data-sd-reltime]");
  for (const el of found) syncElement(el, now);
  if (found.length) startTimer();
  return found.length;
}

function tick() {
  if (document.hidden) return;
  if (!syncRelativeTimes()) stop();
}

export function initRelativeTime() {
  if (!listening) {
    listening = true;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return stop();
      initRelativeTime();
    });
  }
  if (!observer && typeof MutationObserver !== "undefined" && document.documentElement) {
    observer = new MutationObserver((records) => {
      const now = Date.now();
      let synced = false;
      for (const record of records) {
        if (record.type === "attributes" && record.target instanceof Element && record.target.hasAttribute("data-sd-reltime")) {
          syncElement(record.target, now);
          synced = true;
          continue;
        }
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.hasAttribute("data-sd-reltime")) {
            syncElement(node, now);
            synced = true;
          }
          for (const child of node.querySelectorAll("[data-sd-reltime]")) {
            syncElement(child, now);
            synced = true;
          }
        }
      }
      if (synced) startTimer();
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["datetime", "data-sd-reltime", "data-sd-reltime-locale", "data-sd-reltime-style"],
    });
  }
  if (document.hidden) return;
  if (!syncRelativeTimes()) stop();
}
