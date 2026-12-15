import { init, mountReplay } from "../src/js/index.js";
import { mountBar, savedScrollbars } from "./viewport.js";
import { runs, sampleRuntime, sampleTokens } from "./replay-data.js";

function groups({ mode, from, to, host, query = "" }) {
  const dates = mode === "dates";
  const rows = runs.filter(({ model, date }) => (!host || host === model.host) && (!dates || (date >= from && date <= to)))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (dates) return rows.map(run => ({ id: String(runs.indexOf(run)), queue: [run] }));
  return Array.from(Map.groupBy(rows, item => item.thread), ([id, queue]) => ({ id, queue }))
    .filter(({ queue }) => queue.some(({ title, thread, model }) =>
      [title, thread, model.modelDesc, model.engine, model.host].some(s => s.toLowerCase().includes(query.toLowerCase()))))
    .sort((a, b) => (b.queue.at(-1).date + b.queue.at(-1).time).localeCompare(a.queue.at(-1).date + a.queue.at(-1).time));
}

function browse(filter) {
  const result = groups(filter);
  const items = result.slice(filter.offset, filter.offset + filter.limit).map(({ id, queue }) => {
    const { title, date, time, model, source } = queue.at(-1);
    const scope = queue.length > 1 ? queue.length + " turns" : source;
    return { id, title, date, time, detail: [model.modelDesc, model.host, scope].join(" · ") };
  });
  return { items, total: result.length, hosts: [...new Set(runs.map(run => run.model.host))] };
}

function open(filter) {
  const queue = groups(filter).filter(row => filter.id == null || filter.id === row.id).flatMap(row => row.queue);
  return {
    length: queue.length, unit: filter.mode === "thread" ? "turns" : "runs",
    at(i) {
      const run = queue[i];
      const tokens = sampleTokens(run);
      const messages = run.reply ? [{ role: "You", text: run.prompt }, { role: "Assistant", text: run.reply }] : [];
      const source = run.offset && !run.sparse ? `Sample · Last ${tokens.length}` : run.source;
      return { ...run, tokens, messages, source, firstStep: run.windows ? null : 1, output: run.output ?? (run.answer ? tokens.at(-1).step : null) };
    },
  };
}

async function* samples(signal) {
  let tick, timer;
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    tick?.();
  }, { once: true });
  const delay = ms => new Promise(resolve => {
    tick = resolve;
    timer = setTimeout(resolve, ms);
  });
  const models = ["prefix", "pruning"].map(id => open({ mode: "thread", id }).at(0));
  let sequence = 0;
  while (!signal.aborted) {
    const run = models[sequence % models.length];
    yield { status: "Waiting for sample tokens", detail: run.model.modelDesc + " · Simulated feed",
      snapshot: run.runtime ? { model: run.model, runtime: run.runtime } : undefined };
    await delay(1200);
    const id = String(++sequence);
    for (let n = 1; n <= run.tokens.length && !signal.aborted; n++) {
      const tokens = run.tokens.slice(Math.max(0, n - 32), n);
      const runtime = run.runtime && sampleRuntime(n);
      const traceObservedAt = runtime && new Date(Date.parse(runtime.observedAt) + 3000).toISOString();
      yield { id, run: { ...run, source: "Sample trace", tokens, output: n, runtime, traceObservedAt } };
      await delay(180);
    }
    if (!signal.aborted) await delay(2000);
  }
}

if (location.protocol !== "file:") mountBar();
const step = sampleTokens(runs[0]).find(token => token.text.trim() === "router").step;
const live = { label: "Sparks · Sample", connect: samples };
mountReplay(document.body, { browse, open, live, initial: { mode: "thread", id: "prefix", step }, dates: { from: "2026-12-13", to: "2026-12-14" } });
init({ scrollbars: savedScrollbars() });
