import { init, mountReplay } from "../src/js/index.js";
import { mountBar, savedScrollbars } from "./viewport.js";
import { runs, sampleRuntime, sampleTokens } from "./replay-data.js";

const now = new Date("2026-12-14T11:00:00").getTime();
const capture = runs.at(-1);
const minute = 60000;
const pad = value => String(value).padStart(2, "0");
const day = at => new Date(at).toLocaleDateString("sv-SE");
const time = at => pad(new Date(at).getHours()) + ":" + pad(new Date(at).getMinutes());

function playback(run) {
  const tokens = sampleTokens(run);
  const messages = run.reply ? [{ role: "Request", text: run.prompt }, { role: "Response", text: run.reply }] : [];
  const source = run.offset && !run.sparse ? `Sample · Last ${tokens.length}` : run.source;
  return { ...run, tokens, messages, source, firstStep: run.windows ? null : 1, output: run.output ?? (run.answer ? tokens.at(-1).step : null) };
}

const requests = Array.from({ length: 288 }, (_, i) => {
  const at = now - Math.round(2 + i * 6.3 + Math.sin(i / 7) * 34) * minute;
  const failed = i % 23 === 6;
  const model = i < 58 ? capture.model : runs[0].model;
  const client = ["OpenCode", "Node", "curl", "OpenCode"][i % 4];
  const input = failed ? null : 3840 + i * 917 % 36242;
  const output = failed ? null : 248 + i * 97 % 1679;
  const cached = failed ? null : Math.floor(input * (.5 + .43 * Math.cos(i)));
  const latencyMs = failed ? 294 : 970 + output * 25;
  const status = failed ? "Failed · 503" : "Complete";
  return { at, id: "request-" + i, date: day(at), time: time(at), title: model.modelDesc, model, client, input, output, cached, latencyMs, status, failed,
    detail: [client, status, failed ? "No usage recorded" : output + " output tokens"].join(" · ") };
});
const recordings = runs.map((run, i) => ({
  at: new Date(run.date + "T" + run.time).getTime(), id: "recording-" + i, date: run.date, time: run.time, title: run.title,
  detail: [run.model.modelDesc, run.model.host, run.source].join(" · "), run,
})).sort((a, b) => b.at - a.at);

function matching({ mode, from, to, start, end, host, query = "" }) {
  const rows = mode === "recordings" ? recordings : requests;
  return rows.filter(row => (!host || host === row.run?.model.host)
    && (!from || row.date >= from) && (!to || row.date <= to)
    && (start == null || row.at >= start) && (end == null || row.at < end)
    && (row.title + " " + row.detail).toLowerCase().includes(query.toLowerCase()));
}

function browse(filter) {
  const rows = matching(filter);
  const { start, end, bins, offset, limit } = filter;
  const boundary = i => start + Math.floor(i * (end - start) / bins);
  const buckets = bins && Array.from({ length: bins }, (_, i) => {
    const entries = rows.filter(row => row.at >= boundary(i) && row.at < boundary(i + 1));
    return {
      start: boundary(i), end: boundary(i + 1), requests: entries.length, failures: entries.filter(row => row.failed).length,
      output: entries.reduce((n, row) => n + (row.output ?? 0), 0),
    };
  });
  return { items: rows.slice(offset, offset + limit), total: rows.length, buckets, noun: "recording", hosts: [...new Set(runs.map(run => run.model.host))] };
}

function open(filter) {
  const recorded = filter.mode === "recordings";
  const queue = matching(filter).filter(row => !recorded || !filter.id || row.id === filter.id).reverse();
  return {
    length: queue.length, unit: recorded ? "runs" : "requests",
    start: filter.id ? queue.findIndex(row => row.id === filter.id) : 0,
    at(i) {
      const row = queue[i];
      if (recorded) return playback(row.run);
      return { ...row, title: row.client + " · " + row.time, source: "Sample request",
        reason: row.failed ? "The request failed before usage was reported." : "The proxy saved counts and timing only.",
        details: [["Client", row.client], ["Status", row.status], ["Duration", row.latencyMs.toLocaleString() + " ms"]] };
    },
  };
}

const activity = {
  label: "Sparks", badge: "Sample", now: () => now,
  current() {
    const { model } = capture;
    const runtime = { ...sampleRuntime(), observedAt: new Date(now).toISOString() };
    return {
      title: model.modelDesc, observedAt: runtime.observedAt, subtitle: "Decoding", model, runtime,
      units: runtime.devices.map(device => ({ id: device.id, state: "Online", device })),
      recording: { id: recordings.find(row => row.run === capture).id, model, title: model.modelDesc },
    };
  },
};

let beginDemo;

async function* samples(signal) {
  let tick, timer, complete;
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    tick?.();
    complete?.();
  }, { once: true });
  const run = playback(capture);
  const { model, runtime } = run;
  const idle = runtime => ({
    ...runtime, slotsActive: 0, requestsRunning: 0, decodeActive: false, busiestStreamPct: 0,
    genTps: 0, perStreamTps: 0, kvCachePct: null,
    devices: runtime.devices.map(device => ({
      ...device, gpuPct: 0, recentGpuPct: [0, 0, 0], powerW: 10, tempC: 44, rxMbps: 0, txMbps: 0,
    })),
  });
  let sequence = 0;
  let update = { status: "Waiting for sample tokens", detail: model.modelDesc + " · Simulated feed", snapshot: { model, runtime: idle(runtime) } };
  while (!signal.aborted) {
    const start = new Promise(resolve => { tick = resolve; });
    beginDemo = () => new Promise(resolve => {
      complete = resolve;
      tick();
    });
    yield { ...update, canDemo: true };
    await start;
    if (signal.aborted) return;
    const id = String(++sequence);
    for (let n = 1; n <= run.tokens.length && !signal.aborted; n++) {
      const tokens = run.tokens.slice(Math.max(0, n - 32), n);
      const runtime = sampleRuntime(n);
      const traceObservedAt = new Date(Date.parse(runtime.observedAt) + 3000).toISOString();
      update = { id, run: { ...run, source: "Sample trace", tokens, output: n, runtime, traceObservedAt } };
      yield update;
      if (signal.aborted) return;
      await new Promise(resolve => {
        tick = resolve;
        timer = setTimeout(resolve, 160);
      });
    }
    update = { id, run: { ...update.run, source: "Last sample", runtime: idle(update.run.runtime) } };
    complete();
  }
}

if (location.protocol !== "file:") mountBar();
const live = { label: "Sparks · Sample", connect: samples, demo: () => beginDemo(), demoHint: "Play a local sample trace" };
mountReplay(document.body, { browse, open, activity, live, dates: { from: "2026-12-13", to: "2026-12-14" } });
init({ scrollbars: savedScrollbars() });
