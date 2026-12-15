import { drawSpark } from "../inputs.js";
import { count, field } from "./format.js";

const unit = (n, suffix, precision = 1) => Number.isFinite(n) ? n.toFixed(precision) + suffix : null;
const pct = n => unit(n, "%");
const tps = n => unit(n, " tok/s");

function gauge(node, label, value, limit, text) {
  if (!Number.isFinite(value) || !Number.isFinite(limit) || limit <= 0) return;
  const group = field("div", null, "rp-gauge");
  const heading = field("div", null, "rp-line");
  heading.append(field("span", label), field("strong", text));
  const track = field("div", null, "sd-meter");
  track.setAttribute("aria-hidden", "true");
  track.style.setProperty("--value", 100 * value / limit);
  group.append(heading, track);
  node.append(group);
}

function trend(node, samples) {
  const values = samples?.slice(-12);
  if (!values || values.length < 2 || !values.every(Number.isFinite)) return;
  const heading = field("div", null, "rp-line");
  heading.append(field("span", "Last " + values.length + " readings"), field("span", "Peak " + pct(Math.max(...values))));
  const spark = field("span", null, "sd-spark");
  spark.dataset.min = "0";
  spark.dataset.max = "100";
  spark.dataset.values = values.join(",");
  spark.setAttribute("role", "img");
  spark.setAttribute("aria-label", "GPU utilization, oldest to newest. " + values.map(pct).join(", "));
  drawSpark(spark);
  node.append(heading, spark);
}

function machine(device, block, rows) {
  const node = block(device.id, device.name);
  const { gpuPct, memoryUsedGiB, memoryTotalGiB, powerW, powerLimitW } = device;
  gauge(node, "GPU", gpuPct, 100, pct(gpuPct));
  trend(node, device.recentGpuPct);
  gauge(node, "Unified memory", memoryUsedGiB, memoryTotalGiB,
    unit(memoryUsedGiB, "") + " / " + unit(memoryTotalGiB, " GiB"));
  gauge(node, "Power", powerW, powerLimitW, unit(powerW, "") + " / " + unit(powerLimitW, " W", 0));
  rows(node, [
    ["Memory available", unit(device.memoryAvailableGiB, " GiB")],
    ["Temperature", unit(device.tempC, " °C", 0)], ["Core clock", unit(device.clockMHz, " MHz", 0)],
    ["RoCE in", unit(device.rxMbps, " Mb/s")], ["RoCE out", unit(device.txMbps, " Mb/s")],
    ["Link errors", device.errors],
  ]);
  return node;
}

function serverTotals(runtime, block, rows) {
  const { totalPromptTokens: input, totalCachedTokens: prefix, totalOutputTokens: output,
    mtpDraftedTotal: drafted, mtpAcceptedTotal: accepted, firstTokenSamples, decodeRoundsTotal } = runtime;
  if ([input, prefix, output, drafted, accepted, firstTokenSamples, decodeRoundsTotal].every(n => n == null)) return;
  const tokens = block("Server totals", output == null ? null : count(output) + " output");
  if (input > 0 && prefix != null) gauge(tokens, "Reused input", prefix, input, pct(100 * prefix / input));
  if (drafted > 0 && accepted != null) gauge(tokens, "Drafts accepted", accepted, drafted, pct(100 * accepted / drafted));
  rows(tokens, [
    ["Input tokens", input], ["Cached tokens", prefix],
    ["Draft proposals", drafted], ["Accepted", accepted], ["Decode rounds", decodeRoundsTotal],
    ["Mean first token", unit(runtime.meanFirstMs, " ms", 0)], ["Timed requests", firstTokenSamples],
  ]);
  return tokens;
}

export function machineSections(runtime, block, rows, waiting) {
  if (!runtime) return [];
  const { slotsActive, slotsTotal, prefillActive, decodeActive, kvCachePct } = runtime;
  const stamp = new Date(runtime.observedAt);
  const observed = Number.isNaN(stamp.getTime()) ? null : stamp.toLocaleTimeString();
  const node = block("Server sample", observed);
  const phase = [prefillActive && "Prefill", decodeActive && "Decode"].filter(Boolean).join(" + ");
  gauge(node, "Busy slots", slotsActive, slotsTotal, count(slotsActive) + " / " + count(slotsTotal));
  gauge(node, "Fullest stream", runtime.busiestStreamPct, 100, pct(runtime.busiestStreamPct));
  gauge(node, "KV pool usage", kvCachePct, 100, pct(kvCachePct));
  rows(node, [
    ["Phase", phase || (runtime.requestsRunning === 0 ? "Idle" : null)],
    ["Context limit", waiting ? runtime.contextLength : null],
    ["Running", runtime.requestsRunning], ["Queued", runtime.requestsWaiting],
    ["Decode", tps(runtime.genTps)], ["Prefill", tps(runtime.prefillTps)],
    ["Last per stream", tps(runtime.perStreamTps)], ["Drafts accepted", pct(runtime.acceptancePct)],
  ]);
  const devices = runtime.devices?.map(device => machine(device, block, rows)) ?? [];
  const totals = serverTotals(runtime, block, rows);
  if (!devices.length) return [node, totals];
  const pair = field("div", null, "rp-machines");
  if (waiting) pair.append(node);
  pair.append(...devices);
  if (totals) pair.append(totals);
  return waiting ? [pair] : [node, pair];
}
