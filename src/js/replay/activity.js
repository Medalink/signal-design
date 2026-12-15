import { createScene } from "./scene.js";
import { prepareRun } from "./run.js";
import { count, field, pressed } from "./format.js";
import { modelLabel, metricSections } from "./stats.js";
import { drawSpark } from "../inputs.js";
import { icon } from "../icons.js";

const clock = ms => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const label = (...parts) => parts.filter(Boolean).join(" · ");
const amount = n => n == null ? "—" : count(n);
const percentage = n => Number.isFinite(n) ? n.toFixed(1) + "%" : "—";

function intervals(buckets, width) {
  const target = matchMedia("(pointer: coarse), (max-width: 640px)").matches ? 44 : 24;
  const capacity = Math.max(1, Math.floor(width / target));
  let size = Math.ceil(buckets.length / capacity);
  while (buckets.length % size !== 0) size++;
  const groups = [];
  for (let i = 0; i < buckets.length; i += size) {
    const bars = buckets.slice(i, i + size);
    const sum = key => bars.reduce((n, b) => n + (b[key] ?? 0), 0);
    groups.push({ start: bars[0].start, end: bars.at(-1).end, bars,
      requests: sum("requests"), output: sum("output"), failures: sum("failures") });
  }
  return groups;
}

function hardware(unit) {
  const node = field("section", null, "rp-device");
  const heading = field("div", null, "rp-line");
  heading.append(field("h2", unit.id), field("span", unit.state));
  node.append(heading);
  const device = unit.device;
  if (!device) return node;
  const gpu = field("div", null, "rp-device-rate");
  gpu.append(field("strong", percentage(device.gpuPct)), " GPU");
  const values = unit.history ?? device.recentGpuPct;
  if (values?.length > 1 && values.every(Number.isFinite)) {
    const plot = field("span", null, "sd-spark");
    plot.dataset.values = values.join(",");
    plot.dataset.min = "0";
    plot.dataset.max = "100";
    plot.setAttribute("role", "img");
    plot.setAttribute("aria-label", "GPU · " + (unit.window || "Recent samples") + " · Peak " + percentage(Math.max(...values)));
    plot.dataset.sdTip = plot.getAttribute("aria-label");
    drawSpark(plot);
    gpu.append(plot);
  }
  node.append(gpu);
  if (device.memoryUsedGiB != null && device.memoryTotalGiB > 0) {
    const track = field("div", null, "sd-meter");
    track.setAttribute("aria-hidden", "true");
    track.style.setProperty("--value", Math.min(100, 100 * device.memoryUsedGiB / device.memoryTotalGiB));
    node.append(track, field("p", device.memoryUsedGiB.toFixed(1) + " / " + device.memoryTotalGiB.toFixed(1) + " GiB"));
  }
  node.append(field("p", label(device.tempC != null && Math.round(device.tempC) + " °C", device.powerW != null && device.powerW.toFixed(1) + " W")));
  return node;
}

function tableRow(data, activate) {
  const row = field(data ? "button" : "div", null, "rp-request");
  const labels = ["Time", "Model", "Client", "Input", "Cached", "Output", "Duration", "Status"];
  const cells = data ? [data.time, data.title, data.client, amount(data.input), amount(data.cached), amount(data.output),
    data.latencyMs == null ? "—" : data.latencyMs < 1000 ? count(data.latencyMs) + " ms" : (data.latencyMs / 1000).toFixed(1) + " s", data.status] : labels;
  for (const value of cells) row.append(field("span", value || "—"));
  if (data) {
    row.type = "button";
    row.setAttribute("aria-description", labels.slice(2).map((name, i) => name + " " + (cells[i + 2] || "—")).join(", "));
    row.toggleAttribute("data-failed", !!data.failed);
    row.onclick = activate;
  }
  return row;
}

function preview(canvas, slider, signal) {
  let run, layer, current;
  const stage = createScene(canvas, {
    signal, onHover() {}, onDrag() {},
    onPick(hit) { if (hit.layer != null) draw(hit.layer); },
  });
  function draw(next) {
    if (!run) return;
    layer = next;
    slider.value = String(layer + 1);
    const caption = `Layer ${layer + 1} of ${run.model.nLayer}`;
    slider.setAttribute("aria-valuetext", caption);
    slider.nextElementSibling.textContent = caption;
    canvas.setAttribute("aria-label", label(run.model.modelDesc, run.tokens.length ? "Recorded routing" : "Architecture", caption));
    stage.update({ view: "model", run, token: run.tokens[0], layer, reduce: true, labels: false, fibers: true });
  }
  slider.oninput = () => draw(slider.valueAsNumber - 1);
  canvas.ondblclick = stage.reset;
  return (model, recording) => {
    const signature = model?.nLayer && [model.modelDesc, model.nLayer, model.nExpert, recording?.id, recording?.token?.step].join("/");
    if (signature === current) return;
    current = signature;
    if (!signature) {
      run = null;
      return stage.clear();
    }
    run = prepareRun({ model, tokens: recording?.token ? [recording.token] : [] });
    slider.max = String(model.nLayer);
    stage.reset();
    draw(Math.floor(model.nLayer / 2));
  };
}

export function createActivity({ el, signal, shell, activity, browse, select, showHistory }) {
  const root = el("activity");
  root.innerHTML = `
    <div class="rp-line rp-now">
      <div class="rp-heading"><h1 data-a="name">Loading activity…</h1><p data-a="subtitle"></p></div>
      <div class="rp-line">
        <span data-a="updated"></span>
        <button class="sd-btn sd-btn-ghost sd-btn-icon" data-a="refresh" aria-label="Refresh activity">${icon("sync")}</button>
        <button class="sd-btn" data-a="stats" aria-pressed="false" hidden>Stats</button>
      </div>
    </div>
    <p data-a="status" role="status" class="rp-status" hidden></p>
    <div class="rp-current">
      <div class="rp-summary">
        <dl class="rp-readings" data-a="metrics"></dl>
        <div data-a="context" class="rp-context" hidden>
          <div class="rp-line"><span>Context</span><strong></strong></div>
          <div class="sd-meter" aria-hidden="true"></div>
        </div>
        <div class="rp-units" data-a="units"></div>
      </div>
      <section class="rp-preview" data-a="preview" hidden>
        <div class="rp-line">
          <h2 data-a="model"></h2>
          <button class="sd-btn sd-btn-sm" data-a="play" hidden>Open recording</button>
          <button class="sd-btn sd-btn-ghost sd-btn-icon" data-a="expand" aria-label="Expand model" aria-expanded="false">${icon("expand")}</button>
        </div>
        <canvas data-a="canvas" role="img"></canvas>
        <div class="rp-line"><input type="range" min="1" step="1" aria-label="Preview layer" data-a="layer"><span></span></div>
      </section>
    </div>
    <section class="rp-metrics" data-a="details" hidden></section>
    <div class="rp-line rp-history-head">
      <h2>Request history</h2>
      <div class="sd-seg" role="group" aria-label="Activity period" data-a="period">
        <button data-hours="1" aria-pressed="false">1h</button><button data-hours="6" aria-pressed="false">6h</button><button data-hours="24" aria-pressed="true">24h</button>
      </div>
      <button class="sd-btn" data-a="history">Date range</button>
      <button class="sd-btn" data-a="recordings">Recordings</button>
    </div>
    <p data-a="notice" role="status" class="rp-status" hidden></p>
    <div data-a="series" hidden>
      <div class="rp-line">
        <div class="sd-seg" data-a="metric" role="group" aria-label="Activity metric">
          <button aria-pressed="true" data-key="requests">Requests</button>
          <button aria-pressed="false" data-key="output">Output tokens</button>
        </div>
        <span data-a="total"></span>
      </div>
      <div class="rp-histogram" role="group" aria-label="Select a time interval" data-a="plot"></div>
      <div class="rp-line rp-axis" data-a="axis"></div>
    </div>
    <div class="rp-line rp-recent" data-a="caption">
      <h2 data-a="scope">Recent requests</h2>
      <button class="sd-btn sd-btn-ghost" data-a="clear" hidden>Clear interval</button>
      <button class="sd-btn" data-a="open" hidden></button>
    </div>
    <div data-a="requests"></div>`;
  const get = name => root.querySelector(`[data-a="${name}"]`);
  const plot = get("plot");
  const draw = preview(get("canvas"), get("layer"), signal);
  let hours = 24, metric = "requests", timeline, selected, request, intervalRequest, timer, status;
  const notice = (target, text) => {
    get(target).hidden = !text;
    get(target).textContent = text || "";
  };

  function stats() {
    const details = get("details");
    if (!details.hidden && status?.model) metricSections(details, status);
    pressed(get("stats"), !details.hidden);
  }

  function current(data) {
    status = data;
    const { model, runtime, recording, units = [] } = data;
    get("name").textContent = data.title;
    get("subtitle").textContent = label(data.subtitle, model && modelLabel(model, "model"));
    get("updated").textContent = data.observedAt ? "Updated " + new Date(data.observedAt).toLocaleTimeString() : "";
    get("stats").hidden = !model || !(runtime || model.specs);
    if (get("stats").hidden) get("details").hidden = true;
    stats();
    notice("status", data.notice);
    const metrics = get("metrics");
    metrics.replaceChildren();
    for (const [title, value] of [
      ["Running", runtime?.requestsRunning], ["Queued", runtime?.requestsWaiting],
      ["Slots", runtime?.slotsActive != null && runtime.slotsTotal ? runtime.slotsActive + " / " + runtime.slotsTotal : null],
      ["Tokens/s", runtime?.genTps?.toFixed(1)],
    ]) {
      if (value == null) continue;
      const pair = field("div");
      pair.append(field("dt", title), field("dd", value));
      metrics.append(pair);
    }
    const limit = runtime?.contextLength ?? model?.specs?.maxContext;
    const pct = runtime?.busiestStreamPct;
    const context = get("context");
    context.hidden = !limit;
    if (limit) {
      context.querySelector("span").textContent = pct == null ? "Context limit" : "Fullest stream";
      context.querySelector("strong").textContent = pct == null ? count(limit) + " tokens" : percentage(pct) + " of " + count(limit) + " tokens";
      context.lastElementChild.hidden = pct == null;
      if (pct != null) context.lastElementChild.style.setProperty("--value", pct);
    }
    get("units").replaceChildren(...units.map(hardware));
    const capture = model?.nLayer ? null : recording;
    const diagram = capture?.model ?? model;
    get("preview").hidden = !diagram?.nLayer;
    get("model").textContent = capture ? "Saved · " + capture.title : "Model architecture";
    get("play").hidden = !recording || !capture && recording.model.modelDesc !== diagram.modelDesc;
    get("play").onclick = () => select({
      mode: "recordings", id: recording.id, previewLayer: get("layer").valueAsNumber - 1,
    }, recording.token?.step);
    draw(diagram, capture);
  }

  function rows(page, scope) {
    const filter = { ...scope, snapshot: page.snapshot };
    get("scope").textContent = selected ? clock(scope.start) + " – " + clock(scope.end) : "Recent requests";
    get("clear").hidden = !selected;
    const open = get("open");
    open.hidden = !page.total;
    open.textContent = "Open " + count(page.total) + (page.total === 1 ? " request" : " requests");
    open.onclick = () => select(filter);
    const list = get("requests");
    const focus = [...list.children].indexOf(document.activeElement);
    if (!page.items.length) {
      list.replaceChildren(field("p", page.notice ? "Request history unavailable." : "No requests during this period."));
      return;
    }
    list.replaceChildren(tableRow(), ...page.items.map(item => tableRow(item, () => select({ ...filter, id: item.id }))));
    if (focus > 0) list.children[focus]?.focus({ preventScroll: true });
  }

  function chart() {
    const buckets = timeline?.page.buckets ?? [];
    get("series").hidden = !buckets.length;
    if (!buckets.length) return;
    const total = key => buckets.reduce((n, b) => n + (b[key] ?? 0), 0);
    get("total").textContent = label(count(total("requests")) + " requests", count(total("output")) + " output", count(total("failures")) + " failed");
    const high = Math.max(1, ...buckets.map(b => b[metric]));
    const groups = intervals(buckets, plot.clientWidth);
    const focus = [...plot.children].indexOf(document.activeElement);
    const index = focus < 0 ? groups.findIndex(g => g.start === selected?.start) : Math.floor(focus * groups.length / plot.childElementCount);
    const buttons = groups.map((group, i) => {
      const button = field("button");
      button.type = "button";
      const text = label(clock(group.start) + " – " + clock(group.end), count(group.requests) + " requests", count(group.output) + " output tokens", count(group.failures) + " failed");
      button.setAttribute("aria-label", text);
      button.dataset.sdTip = text;
      const active = selected?.start === group.start && selected.end === group.end;
      pressed(button, active);
      button.tabIndex = i === Math.max(0, index) ? 0 : -1;
      for (const b of group.bars) {
        const fill = field("i");
        fill.style.height = 100 * b[metric] / high + "%";
        if (!b[metric]) fill.dataset.zero = "";
        if (selected && b.start >= selected.start && b.end <= selected.end) fill.dataset.selected = "";
        if (b.failures && metric === "requests") {
          const failed = field("i");
          failed.style.height = 100 * b.failures / b.requests + "%";
          fill.append(failed);
        }
        button.append(fill);
      }
      button.onclick = () => choose(active ? null : group);
      return button;
    });
    plot.replaceChildren(...buttons);
    if (focus >= 0) buttons[index].focus({ preventScroll: true });
    get("axis").replaceChildren(...[0, .25, .5, .75, 1].map(p => field("span", clock(p === 1 ? buckets.at(-1).end : buckets[Math.floor(buckets.length * p)].start))));
  }

  const resize = new ResizeObserver(() => {
    if (plot.clientWidth && timeline?.page.buckets?.length) chart();
  });
  resize.observe(plot);
  signal.addEventListener("abort", () => resize.disconnect(), { once: true });

  plot.onkeydown = event => {
    const buttons = [...plot.children];
    const i = buttons.indexOf(event.target);
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (next == null) return;
    event.preventDefault();
    if (buttons[next]) {
      event.target.tabIndex = -1;
      buttons[next].tabIndex = 0;
      buttons[next].focus();
    }
  };

  async function choose(bucket) {
    intervalRequest?.abort();
    selected = bucket;
    chart();
    if (!selected) {
      notice("notice", timeline.page.notice);
      return rows(timeline.page, timeline.filter);
    }
    const { start, end } = bucket;
    intervalRequest = new AbortController();
    const signal = intervalRequest.signal;
    const filter = { mode: "requests", start, end, snapshot: timeline.page.snapshot };
    get("scope").textContent = clock(start) + " – " + clock(end);
    get("clear").hidden = false;
    get("open").hidden = true;
    get("requests").replaceChildren(field("p", "Loading requests…"));
    try {
      const page = await browse({ ...filter, offset: 0, limit: 12 }, signal);
      if (signal.aborted) return;
      notice("notice", page.notice);
      rows(page, filter);
    } catch (error) {
      if (!signal.aborted) get("requests").replaceChildren(field("p", error.message));
    }
  }

  function stop() {
    clearTimeout(timer);
    request?.abort();
    intervalRequest?.abort();
  }

  async function refresh() {
    if (root.hidden || signal.aborted) return false;
    clearTimeout(timer);
    request?.abort();
    request = new AbortController();
    const abort = request.signal;
    const end = activity.now?.() ?? Date.now();
    const filter = { mode: "requests", start: end - hours * 3600000, end };
    const read = async () => {
      try {
        const data = await activity.current(abort);
        if (!abort.aborted) current(data);
      } catch (error) {
        if (!abort.aborted) current({ title: "Status unavailable", notice: error.message });
      }
    };
    const recent = async () => {
      if (selected) return;
      try {
        const page = await browse({ ...filter, offset: 0, limit: 12, bins: 48 }, abort);
        if (abort.aborted || selected) return;
        timeline = { page, filter };
        notice("notice", page.notice);
        chart();
        rows(page, filter);
      } catch (error) {
        if (abort.aborted || selected) return;
        timeline = null;
        chart();
        notice("notice", error.message);
        rows({ total: 0, items: [], notice: error.message }, filter);
      }
    };
    await Promise.all([read(), recent()]);
    if (abort.aborted) return false;
    if (activity.interval && !document.hidden) timer = setTimeout(refresh, activity.interval);
    return true;
  }
  get("clear").onclick = () => choose(null);
  get("history").onclick = () => showHistory("requests");
  get("recordings").onclick = () => showHistory("recordings");
  get("stats").onclick = () => {
    get("details").hidden = !get("details").hidden;
    stats();
    if (!get("details").hidden) get("details").scrollIntoView({ block: "nearest" });
  };
  get("expand").onclick = () => {
    const expanded = get("preview").toggleAttribute("data-expanded");
    get("expand").innerHTML = icon(expanded ? "contract" : "expand");
    get("expand").setAttribute("aria-expanded", String(expanded));
    get("expand").setAttribute("aria-label", expanded ? "Collapse model" : "Expand model");
    get("preview").scrollIntoView({ block: "nearest" });
  };
  get("refresh").onclick = () => {
    intervalRequest?.abort();
    selected = null;
    refresh();
  };
  for (const name of ["period", "metric"]) {
    const group = get(name);
    for (const button of group.children) button.onclick = () => {
      for (const peer of group.children) pressed(peer, peer === button);
      if (name === "metric") {
        metric = button.dataset.key;
        chart();
      } else {
        hours = Number(button.dataset.hours);
        selected = null;
        stop();
        refresh();
      }
    };
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearTimeout(timer);
    else if (activity.interval) refresh();
  }, { signal });
  signal.addEventListener("abort", stop, { once: true });
  el("open").firstElementChild.outerHTML = icon("history");
  return {
    open() {
      shell.dataset.activity = "";
      root.hidden = false;
      el("return").hidden = true;
      el("source").textContent = activity.label;
      el("sample").hidden = !activity.badge;
      el("sample").textContent = activity.badge || "";
      selected = null;
      return refresh();
    },
    close() {
      stop();
      delete shell.dataset.activity;
      root.hidden = true;
      el("return").hidden = false;
    },
    refresh,
  };
}
