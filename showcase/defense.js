import { mountBar, savedScrollbars } from "./viewport.js";
import { init } from "../src/js/index.js";
import { createStore, rate, roles } from "./defense-feed.js";
import { connect, validSource } from "./defense-sources.js";
import { playSample, sample } from "./defense-sample.js";
import { mountGraph } from "./defense-graph.js";

mountBar();
init({ scrollbars: savedScrollbars() });

const $ = (id) => document.getElementById(id);
const storageKey = "sd-defense-sources";
const times = new Intl.DateTimeFormat("en-GB", { timeStyle: "medium" });
const tones = {
  info: "success", low: "accent", medium: "warning", high: "danger", critical: "danger",
  live: "success", stale: "warning", failed: "danger", retrying: "warning", connecting: "pending",
  pass: "success", fail: "danger", pending: "pending", warn: "warning", unknown: "accent",
};
const panels = new Map();
let connection;
const queue = [];
const pendingStatuses = new Map();
const history = [];
let store = createStore();
let sources = [];
let clock = Date.now;
let selected, frozen, frame, lastUpdate;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  const ids = new Set();
  if (Array.isArray(saved)) {
    sources = saved.filter((item) => {
      if (!validSource(item) || ids.has(item.id)) return false;
      ids.add(item.id);
      return true;
    }).slice(0, 24);
  }
} catch {}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}
function write(el, value) {
  if (el.textContent !== value) el.textContent = value;
}
function count(n, singular, plural = singular + "s") {
  return n + " " + (n === 1 ? singular : plural);
}
function status(value, state) {
  const span = element("span", "def-colored", value);
  span.dataset.tone = tones[state];
  return span;
}
function bars(root, data) {
  const peak = Math.max(1, ...data);
  while (root.childElementCount < data.length) root.append(element("span"));
  while (root.childElementCount > data.length) root.lastChild.remove();
  data.forEach((value, i) => root.children[i].style.setProperty("--v", Math.round(100 * value / peak)));
}
function sameKeySet(map, items) {
  if (!items || items.size !== map.size) return false;
  for (const key of map.keys()) {
    if (!items.has(key)) return false;
  }
  return true;
}

function panel(key, title, wing, count = "") {
  let view = panels.get(key);
  if (!view) {
    const section = element("section", "def-panel");
    const head = element("div", "def-title");
    const index = element("span", "def-index font-data");
    const label = element("h2");
    const total = element("span", "def-count font-data");
    const body = element("div");
    head.append(index, label, total);
    section.append(head, body);
    const order = ["sources", "metrics", "checks"].indexOf(key);
    if (order < 0) $(wing).append(section);
    else {
      section.dataset.order = order;
      $(wing).insertBefore(section, [...$(wing).children].find((item) => Number(item.dataset.order ?? 3) > order) ?? null);
    }
    view = { body, label, total };
    panels.set(key, view);
  }
  write(view.label, title);
  write(view.total, count);
  return view;
}

function elapsedText(last, now) {
  if (!last) return "—";
  const age = Math.max(0, Math.floor((now - last) / 1000));
  return age < 60 ? age + "s" : Math.floor(age / 60) + "m";
}

function renderHealth(now) {
  const total = store.sources.size;
  const live = [...store.sources.values()].filter((s) => s.status === "live").length;
  const { body } = panel("sources", "Sources", "health", live + " of " + total + " live");
  const rows = [];
  for (const source of store.sources.values()) {
    const state = source.status ?? "connecting";
    const row = element("div", "def-source");
    const dot = element("span", "sd-dot");
    dot.dataset.tone = tones[state];
    row.append(dot, element("span", "def-name", source.label),
      element("span", "font-data", rate(source, now).toFixed(1) + "/s"),
      element("time", "font-data", elapsedText(source.last, now)), status(state, state));
    if (source.error) row.dataset.sdTip = source.error;
    rows.push(row);
    if (source.error) rows.push(element("div", "def-muted def-source-error", source.error));
    for (const stream of source.streams.values()) {
      const item = element("div", "def-source def-stream");
      item.append(element("span", "def-name", stream.name),
        element("span", "font-data", rate(stream, now).toFixed(1) + "/s"),
        element("time", "font-data", elapsedText(stream.last, now)));
      rows.push(item);
    }
  }
  body.replaceChildren(...rows);
}

function renderMetrics() {
  if (!store.metrics.size) return;
  const view = panel("metrics", "Telemetry", "health");
  if (!sameKeySet(store.metrics, view.items)) {
    const list = element("dl", "sd-kv sd-kv-plain def-kv");
    const items = new Map();
    for (const [key, metric] of store.metrics) {
      const name = element("dt", "", metric.name);
      const chart = element("span", "sd-bars");
      chart.setAttribute("aria-hidden", "true");
      const value = element("dd", "font-data");
      const number = element("span", "def-cut");
      value.append(chart, number);
      list.append(name, value);
      items.set(key, { name, chart, number });
    }
    view.items = items;
    view.body.replaceChildren(list);
  }
  for (const [key, metric] of store.metrics) {
    const item = view.items.get(key);
    if (item.metric === metric) continue;
    item.metric = metric;
    write(item.name, metric.name);
    bars(item.chart, metric.history.slice(-24));
    write(item.number, metric.value + " " + metric.unit);
    if (metric.severity !== "info") {
      item.number.classList.add("def-colored");
      if (item.number.dataset.tone !== tones[metric.severity]) item.number.dataset.tone = tones[metric.severity];
    } else {
      item.number.classList.remove("def-colored");
      delete item.number.dataset.tone;
    }
  }
}

function renderChecks() {
  if (!store.checks.size) return;
  const view = panel("checks", "Checks", "health");
  if (!sameKeySet(store.checks, view.cells)) {
    const grid = element("div", "sd-heatmap def-checks");
    grid.tabIndex = 0;
    const summary = element("div", "def-muted");
    const cells = new Map();
    for (const id of store.checks.keys()) {
      const cell = element("i");
      const sr = element("span", "sd-sr-only");
      cell.append(sr);
      grid.append(cell);
      cells.set(id, { cell, sr });
    }
    view.cells = cells;
    view.summary = summary;
    view.body.replaceChildren(grid, summary);
  }
  let passing = 0;
  for (const [id, item] of store.checks) {
    if (item.state === "pass") passing++;
    const entry = view.cells.get(id);
    const label = [item.group, item.label, item.state].filter(Boolean).join(" · ");
    const tone = tones[item.state];
    if (entry.cell.dataset.tone !== tone) entry.cell.dataset.tone = tone;
    if (entry.cell.dataset.sdTip !== label) {
      const hadTip = entry.cell.dataset.sdTip !== undefined;
      entry.cell.dataset.sdTip = label;
      if (hadTip && entry.cell.getAttribute("aria-describedby") === "sd-tooltip") {
        entry.cell.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, relatedTarget: null }));
      }
    }
    write(entry.sr, label);
  }
  write(view.summary, passing + " of " + store.checks.size + " passing");
}

function renderDoc(key) {
  const doc = store.docs.get(key.stream.key);
  const view = panel(key, doc.title, "health");
  if (view.doc === doc) return;
  view.doc = doc;
  const pre = element("pre", "def-code");
  pre.tabIndex = 0;
  const displayed = doc.text.split("\n").slice(0, 400);
  for (const line of displayed) pre.append(element("span", "", line));
  const omitted = Math.max(0, (doc.lines ?? displayed.length) - displayed.length);
  if (omitted > 0) {
    view.body.replaceChildren(pre, element("div", "def-muted", count(omitted, "more line") + " omitted"));
  } else {
    view.body.replaceChildren(pre);
  }
}

function logRow(record) {
  const row = element("div", "def-log");
  row.append(element("time", "font-data"), element("span"), element("span"), element("span", "def-colored"));
  fillRow(row, record);
  return row;
}
function fillRow(row, record) {
  const subject = record.subject || (record.from && record.to ? record.from + " → " + record.to : "—");
  const result = record.status || record.severity;
  const [time, name, title, verdict] = row.children;
  write(time, times.format(record.at));
  write(name, subject);
  write(title, record.title);
  write(verdict, result);
  const tone = tones[record.severity];
  if (verdict.dataset.tone !== tone) verdict.dataset.tone = tone;
  const tip = [subject, record.title, result].join(" · ");
  if (row.dataset.sdTip !== tip) row.dataset.sdTip = tip;
}

function logs(dirtyStreams) {
  const query = $("filter").value.trim().toLowerCase();
  let total = 0;
  for (const [stream, kind] of store.panels) {
    if (kind !== "log" || (frozen && !frozen.logs.has(stream))) continue;
    const existing = panels.get(stream);
    if (dirtyStreams && existing?.count !== undefined && !dirtyStreams.has(stream.key)
      && existing.query === query && existing.id === selected?.id) {
      total += existing.count;
      continue;
    }
    const events = frozen?.logs.get(stream) ?? stream.events;
    const matches = events.filter((r) => {
      if (selected && ![r.subject, r.source, stream.key, r.from, r.to].includes(selected.id)) return false;
      return !query || [r.title, r.subject, r.status, r.severity, r.stream, times.format(r.at),
        ...r.fields].some((v) => v.toLowerCase().includes(query));
    });
    total += matches.length;
    const view = panel(stream, stream.name, "logs", count(matches.length, "event"));
    if (view.first === matches[0] && view.count === matches.length && view.query === query && view.id === selected?.id) continue;
    const { body } = view;
    body.className = "def-scroll";
    body.style.setProperty("--rows", Math.max(1, matches.length));
    body.tabIndex = 0;
    const reset = view.query !== query || view.id !== selected?.id || !view.count;
    if (reset) body.replaceChildren();
    if (!matches.length) body.replaceChildren(element("div", "def-muted", "No matching events"));
    const head = reset ? -1 : matches.indexOf(view.first);
    const limit = Math.min(40, matches.length);
    if (head > 4) {
      const countToFill = Math.min(limit, body.childElementCount);
      for (let i = 0; i < countToFill; i++) fillRow(body.children[i], matches[i]);
    } else if (head > 0) {
      body.prepend(...matches.slice(0, head).map(logRow));
    } else if (matches.length && head !== 0) {
      body.replaceChildren(...matches.slice(0, 4).map(logRow));
    }
    while (body.childElementCount > limit && limit) body.lastChild.remove();
    Object.assign(view, { first: matches[0], count: matches.length, query, id: selected?.id, rows: matches.slice(0, limit) });
    if (body.childElementCount < limit) schedule();
  }
  write($("matches"), count(total, "match", "matches"));
}

function select(node) {
  selected = node;
  $("clear").hidden = !node;
  write($("selection"), node ? "Clear " + node.label : "");
  logs();
}
const graph = mountGraph($("graph"), {
  onFocus: (name) => write($("focus"), name),
  onSelect: select,
  onView: ({ az, el }) => write($("turn"), "Az " + az + "° · El " + el + "°"),
  paused: () => !!frozen,
});
const checkSeverity = { fail: "high", warn: "medium", pass: "info", pending: "info", unknown: "info" };

function pulsePath(record, stream) {
  if (record.type === "event") {
    if (record.from && record.to) return [record.from, record.to, stream];
    if (record.subject) return [record.subject, stream];
    if (record.source) return [record.source, stream];
  }
  return [stream];
}

function pulseSeverity(record) {
  if (record.type === "check") return checkSeverity[record.state] ?? "info";
  if (record.type === "doc") return "info";
  return record.severity ?? "info";
}

function computeStreamRates(now) {
  const rates = new Map();
  for (const source of store.sources.values()) {
    for (const [key, entry] of source.streams) {
      rates.set(key, (rates.get(key) ?? 0) + rate(entry, now));
    }
  }
  return rates;
}

function scene(now = clock()) {
  const nodes = frozen?.nodes ?? [...store.nodes.values()];
  const links = frozen?.links ?? [...store.links.values()];
  const streams = frozen?.streams ?? [...store.streams.keys()];
  const streamRates = frozen?.streamRates ?? computeStreamRates(now);
  graph.setScene({ nodes, links, streams, streamRates, selected: selected?.id });
  write($("stats"), count(nodes.length, "node") + " · " + count(links.length, "link"));
  if (!frozen) {
    write($("traffic"), "In " + rate(store.traffic.inbound, now).toFixed(1) + "/s · Out " + rate(store.traffic.outbound, now).toFixed(1) + "/s");
  }
  $("graph").setAttribute("aria-label", "Network map with " + count(nodes.length, "node") + " and " + count(store.sources.size, "source"));
}

function render() {
  frame = 0;
  const now = clock();
  const dirty = new Set();
  const dirtyStreams = new Set();
  const pendingPulses = [];
  const prevRev = store.topologyRev;
  if (pendingStatuses.size) {
    for (const { record: statusRecord, arrivedAt } of pendingStatuses.values()) {
      store.apply(statusRecord, arrivedAt);
      dirty.add("status");
    }
    pendingStatuses.clear();
  }
  for (const { record, arrivedAt, wallAt } of queue) {
    const stream = store.apply(record, arrivedAt);
    dirty.add(record.type);
    if (stream) {
      if (record.type === "event") dirtyStreams.add(stream);
      pendingPulses.push([pulsePath(record, stream), pulseSeverity(record), wallAt]);
    } else if (record.type === "check" && record.source) {
      pendingPulses.push([[record.source], pulseSeverity(record), wallAt]);
    }
  }
  queue.length = 0;
  for (const { rows, body } of panels.values()) {
    const offset = body.childElementCount;
    if (!rows || offset >= rows.length) continue;
    body.append(...rows.slice(offset, offset + 4).map(logRow));
    if (offset + 4 < rows.length) schedule();
  }
  if (frozen) return;
  const topologyChanged = store.topologyRev !== prevRev;
  const refresh = !lastUpdate || now - lastUpdate >= 1000;
  if (topologyChanged || refresh || dirty.has("status")) scene(now);
  for (const [path, severity, wallAt] of pendingPulses) graph.pulse(path, severity, wallAt);
  if (refresh || dirty.has("status")) {
    lastUpdate = now;
    const { level, alert } = store.posture(now);
    const role = roles[level];
    graph.setPosture(level);
    for (const item of document.querySelectorAll(".def-steps li")) {
      if (item.dataset.tone === role) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    }
    const live = [...store.sources.values()].filter((s) => s.status === "live").length;
    const speed = [...store.sources.values()].reduce((sum, entry) => sum + rate(entry, now), 0);
    history.push(speed);
    if (history.length > 24) history.shift();
    bars($("activity"), history);
    for (const id of ["shield", "callout", "status", "activity"]) $(id).dataset.tone = role;
    write($("status"), level[0].toUpperCase() + level.slice(1));
    write($("alert"), alert ? alert.severity + " · " + times.format(alert.at) : "Last minute");
    write($("headline"), alert?.title ?? "No high-severity events in the last minute");
    write($("clock"), times.format(now));
    write($("rate"), speed.toFixed(1) + " events/s");
    write($("live"), (sources.length ? "" : "Sample feed · ") + live + " of " + count(store.sources.size, "source") + " live");
    write($("pool"), count(store.streams.size, "stream"));
    write($("scope"), count(store.checks.size, "check") + " · " + count(store.metrics.size, "metric"));
    renderHealth(now);
  }
  if (dirty.has("metric") || refresh) renderMetrics();
  if (dirty.has("check") || !panels.has("checks")) renderChecks();
  for (const [key, kind] of store.panels) if (kind === "doc") renderDoc(key);
  if (dirtyStreams.size) logs(dirtyStreams);
  let index = 0;
  for (const wing of ["health", "logs"]) {
    for (const el of $(wing).querySelectorAll(".def-index")) write(el, String(++index).padStart(2, "0"));
  }
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(render);
}
function enqueue(record) {
  const arrivedAt = clock();
  if (record.type === "status") {
    pendingStatuses.set(record.id, { record, arrivedAt });
    schedule();
    return;
  }
  if (queue.length >= 4096) queue.shift();
  queue.push({ record, arrivedAt, wallAt: performance.now() });
  schedule();
}

function showSources() {
  const saved = $("saved");
  saved.replaceChildren();
  if (!sources.length) saved.append(element("p", "def-muted", "Sample feed"));
  for (const source of sources) {
    const row = element("div", "def-saved");
    const remove = element("button", "sd-btn", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => save(sources.filter((item) => item !== source)));
    row.append(element("span", "def-cut", source.label), remove);
    saved.append(row);
  }
}

function start() {
  connection?.abort();
  connection = new AbortController();
  queue.length = history.length = 0;
  pendingStatuses.clear();
  $("activity").replaceChildren();
  store = createStore();
  graph.reset();
  lastUpdate = frozen = null;
  $("follow").setAttribute("aria-pressed", "true");
  $("health").replaceChildren();
  $("logs").replaceChildren();
  panels.clear();
  select(null);
  clock = Date.now;
  write($("mode"), sources.length ? "Live sources" : "Sample feed");
  for (const source of sources.length ? sources : [sample]) {
    const options = {
      onRecord: enqueue, signal: connection.signal,
      onClock: (fn) => { clock = fn; },
      onStatus: (status, error) => enqueue({ type: "status", id: source.id, label: source.label, status, error }),
    };
    if (source === sample) clock = playSample(options);
    else connect(source, options);
  }
  showSources();
  schedule();
}

function error(message) {
  $("error").hidden = !message;
  write($("error"), message);
}
function save(next) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    error("Storage is unavailable. Allow site storage to save sources.");
    return false;
  }
  sources = next;
  error("");
  start();
  return true;
}
$("source-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const source = { id: crypto.randomUUID(), ...Object.fromEntries(new FormData(e.target)) };
  source.label = source.label.trim();
  if (!source.label) return error("Enter a label.");
  if (!validSource(source)) return error("Use HTTP or HTTPS for feeds and WS or WSS for WebSocket. Leave credentials out of the URL.");
  if (sources.length >= 24) return error("Remove a source before adding another.");
  if (save([...sources, source])) {
    e.target.reset();
    $("connect").close();
  }
});
$("filter").addEventListener("input", () => logs());
$("clear").addEventListener("click", () => {
  select(null);
  scene();
  $("graph").focus();
});
$("follow").addEventListener("click", () => {
  frozen = frozen ? null : {
    nodes: [...store.nodes.values()], links: [...store.links.values()],
    streams: [...store.streams.keys()],
    streamRates: computeStreamRates(clock()),
    logs: new Map([...store.streams.values()].map((s) => [s, s.events.slice()])),
  };
  if (!frozen) {
    renderChecks();
    logs();
  }
  $("follow").setAttribute("aria-pressed", String(!frozen));
  write($("mode"), (sources.length ? "Live sources" : "Sample feed") + (frozen ? " · Paused" : ""));
  lastUpdate = null;
  schedule();
});
start();
setInterval(schedule, 250);
