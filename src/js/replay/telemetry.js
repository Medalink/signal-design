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

function machine(device, block, rows) {
  const node = block(device.id, device.name);
  const { gpuPct, memoryUsedGiB, memoryTotalGiB, powerW, powerLimitW } = device;
  gauge(node, "GPU", gpuPct, 100, pct(gpuPct));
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

export function machineSections(runtime, block, rows) {
  if (!runtime) return [];
  const { slotsActive, slotsTotal, prefillActive, decodeActive, kvCachePct } = runtime;
  const stamp = new Date(runtime.observedAt);
  const observed = Number.isNaN(stamp.getTime()) ? null : stamp.toLocaleTimeString();
  const node = block("Server", observed);
  const phase = [prefillActive && "Prefill", decodeActive && "Decode"].filter(Boolean).join(" + ");
  gauge(node, "Busy slots", slotsActive, slotsTotal, count(slotsActive) + " / " + count(slotsTotal));
  gauge(node, "KV pool usage", kvCachePct, 100, pct(kvCachePct));
  rows(node, [
    ["Phase", phase || (runtime.requestsRunning === 0 ? "Idle" : null)],
    ["Running", runtime.requestsRunning], ["Queued", runtime.requestsWaiting],
    ["Decode", tps(runtime.genTps)], ["Prefill", tps(runtime.prefillTps)],
    ["Drafts accepted", pct(runtime.acceptancePct)],
  ]);
  const devices = runtime.devices?.map(device => machine(device, block, rows)) ?? [];
  if (!devices.length) return [node];
  const pair = field("div", null, "rp-machines");
  pair.append(...devices);
  return [node, pair];
}
