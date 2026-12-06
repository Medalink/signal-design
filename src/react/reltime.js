/**
 * A relative time ("3m ago") in a <time> that shows the exact local and UTC
 * time on hover and keyboard focus. Server output and hydration carry a
 * locale-independent UTC timestamp; client renders switch to relative text and
 * share one 30-second ticker while `live` is on and the page is visible.
 */
import { createElement as h, useMemo, useSyncExternalStore } from "react";
import { formatExactTimestamp, formatRelativeTime, toDate } from "../js/reltime.js";
import { cx } from "./util.js";
import { Tooltip } from "./tooltip.js";

const TICK_MS = 30000;
const listeners = new Set();
let tickNow = Date.now();
let ticker = 0;

function notify() {
  if (typeof document !== "undefined" && document.hidden) return;
  tickNow = Date.now();
  for (const fn of listeners) fn();
}

function onVisibility() {
  if (document.hidden) {
    clearInterval(ticker);
    ticker = 0;
    return;
  }
  notify();
  ticker ||= setInterval(notify, TICK_MS);
}

function subscribeLive(fn) {
  listeners.add(fn);
  if (listeners.size === 1 && typeof document !== "undefined") {
    tickNow = Date.now();
    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) ticker ||= setInterval(notify, TICK_MS);
  }
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0 && typeof document !== "undefined") {
      clearInterval(ticker);
      ticker = 0;
      document.removeEventListener("visibilitychange", onVisibility);
    }
  };
}

const subscribeStatic = () => () => {};
const getLiveNow = () => tickNow;
const getStaticNow = () => 1;
const getServerNow = () => null;

export function RelativeTime({ date, locale, formatStyle, live = true, className, ...props }) {
  const at = toDate(date);
  const time = at?.getTime();
  const snap = useSyncExternalStore(live ? subscribeLive : subscribeStatic, live ? getLiveNow : getStaticNow, getServerNow);
  const now = useMemo(() => (snap === null ? null : Date.now()), [snap, time]);

  if (!at) return h("time", { className: cx("sd-reltime", className), ...props });
  const exact = formatExactTimestamp(at, { locale });
  const fallbackUtc = `${exact.iso.slice(0, 16).replace("T", " ")} UTC`;
  const text = now === null ? fallbackUtc : formatRelativeTime(time, { now, locale, style: formatStyle });
  return h(
    Tooltip,
    { content: `Local: ${exact.local} · UTC: ${exact.utc}` },
    h("time", { tabIndex: 0, ...props, className: cx("sd-reltime", className), dateTime: exact.iso }, text),
  );
}
