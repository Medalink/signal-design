import { field, pressed, runDate } from "./format.js";
import { openDialog } from "../dialog.js";

export function createHistory({ el, browse, select, signal, defaults, activity }) {
  const dialog = el("history");
  const results = el("results");
  const machine = el("machine");
  const more = el("more-results");
  const open = el("open-range");
  const notice = el("notice");
  let mode = activity ? activity.initialMode ?? "requests" : "thread", pending, debounce, snapshot;
  if (activity) {
    el("history-heading").textContent = activity.label + " history";
    const [requests, recordings] = el("mode").children;
    requests.dataset.mode = "requests";
    requests.textContent = "Requests";
    recordings.dataset.mode = "recordings";
    recordings.textContent = "Recordings";
    el("query").maxLength = 64;
    search();
  }

  function search() {
    const requests = mode === "requests";
    machine.parentElement.hidden = requests;
    el("search-field").querySelector("label").textContent = requests ? "Find a request" : "Find a recording";
    el("query").placeholder = requests ? "Model, client or status" : "Model, hardware or recording";
  }

  function filters() {
    if (mode === "requests") return { mode, from: el("from").value, to: el("to").value, query: el("query").value.trim(), snapshot };
    const host = machine.value === "all" ? "" : machine.value;
    if (mode === "thread" || mode === "recordings") return { mode, query: el("query").value.trim(), host };
    return { mode, from: el("from").value, to: el("to").value, host };
  }

  function report(message) {
    notice.textContent = message || "";
    notice.hidden = !message;
  }

  function row(item, filter) {
    const button = field("button", null, "sd-item");
    button.dataset.wrap = "";
    const body = field("span", null, "sd-item-body");
    body.append(field("span", item.title, "sd-item-title"), field("span", item.detail, "sd-item-sub"));
    const date = item.date ? [runDate(item.date), item.time].filter(Boolean).join(" · ") : "";
    button.append(body, field("span", date, "sd-item-time"));
    button.onclick = () => select({ ...filter, id: item.id });
    return button;
  }

  function stop() {
    clearTimeout(debounce);
    pending?.abort();
  }

  async function refresh(append = false) {
    stop();
    pending = new AbortController();
    const request = pending.signal;
    if (!append) snapshot = undefined;
    const filter = filters();
    const dates = mode === "dates" || mode === "requests";
    el("dates").hidden = el("range-footer").hidden = !dates;
    el("search-field").hidden = mode === "dates";
    if (activity) search();
    for (const button of el("mode").children) pressed(button, button.dataset.mode === mode);
    if (!append) results.replaceChildren();
    more.hidden = true;
    report("");
    open.disabled = true;
    open.textContent = "Open range";
    el("matches").textContent = "Loading…";
    try {
      if (dates && (!filter.from || !filter.to)) throw new Error("Enter both dates.");
      if (dates && filter.from > filter.to) throw new Error("Start date must be on or before the end date.");
      const { items, total, hosts, notice, noun, snapshot: revision } = await browse({ ...filter, offset: results.childElementCount, limit: 50 }, request);
      if (request.aborted) return;
      if (revision != null) filter.snapshot = snapshot = revision;
      if (!append && hosts) {
        const names = new Set(hosts);
        if (filter.host) names.add(filter.host);
        machine.replaceChildren(new Option("All hardware", "all"), ...[...names].map(host => new Option(host, host)));
        machine.value = filter.host || "all";
      }
      report(notice);
      results.append(...items.map(item => row(item, filter)));
      if (!total) results.append(field("p", "No matches for these filters."));
      const label = mode === "requests" ? "request" : dates ? "run" : noun ?? "thread";
      el("matches").textContent = `${total.toLocaleString()} ${label}${total === 1 ? "" : "s"}`;
      more.hidden = !items.length || results.childElementCount >= total;
      open.disabled = !total;
      if (total) open.textContent = `Open ${total.toLocaleString()} ${label}${total === 1 ? "" : "s"}`;
      open.onclick = () => select(filter);
    } catch (error) {
      if (request.aborted) return;
      el("matches").textContent = "History";
      report(error.message);
    }
  }

  function reset() {
    el("query").value = "";
    el("from").value = defaults.from;
    el("to").value = defaults.to;
    machine.selectedIndex = 0;
  }
  for (const button of el("mode").children) button.onclick = () => {
    if (activity && button.dataset.mode !== mode) el("query").value = "";
    mode = button.dataset.mode;
    refresh();
  };
  el("clear").onclick = () => {
    reset();
    refresh();
  };
  more.onclick = () => refresh(true);
  for (const id of ["machine", "from", "to"]) el(id).oninput = () => refresh();
  el("query").oninput = () => {
    stop();
    results.replaceChildren();
    more.hidden = true;
    open.disabled = true;
    debounce = setTimeout(refresh, 140);
  };
  reset();
  dialog.addEventListener("close", stop);
  signal.addEventListener("abort", stop, { once: true });
  return {
    open(requested) {
      if (activity && requested && requested !== mode) {
        mode = requested;
        reset();
      }
      openDialog(dialog);
      refresh();
      if (mode === "thread") el("query").focus();
    },
    refresh() { if (dialog.open) return refresh(); },
    report,
  };
}
