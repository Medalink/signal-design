import { contextCounts, count, field } from "./format.js";
import { machineSections } from "./telemetry.js";

const positive = value => Number.isFinite(value) && value > 0;
const compact = n => n.toLocaleString("en", { notation: "compact", maximumFractionDigits: 2 });
const gib = bytes => (bytes / 2 ** 30).toFixed(2) + " GiB";

function textCount(specs) {
  const { parameters, draftParameters, visionParameters } = specs;
  if (parameters == null || draftParameters == null || visionParameters == null) return;
  return parameters - draftParameters - visionParameters;
}

export function modelLabel(model, view) {
  const { specs = {} } = model;
  const text = textCount(specs);
  const main = view === "model" || view === "stats";
  return [
    !main && model.modelDesc, model.host,
    [model.precision, specs.bpw && specs.bpw + " bpw"].filter(Boolean).join(" "),
    text ? compact(text) + " text params" : specs.parameters && compact(specs.parameters) + " params",
    main && model.nLayer && model.nLayer + " layers",
  ].filter(Boolean).join(" · ");
}

function context(run, token) {
  const { output, total, fresh } = contextCounts(run, token);
  const limit = run.runtime?.contextLength ?? run.model.specs?.maxContext;
  return { output, total, fresh, limit };
}

export function capacity(el, run, token) {
  const { total, limit } = context(run, token);
  el("capacity").hidden = !positive(limit);
  if (!positive(limit)) return;
  const used = total != null && total >= 0;
  const track = el("capacity-track");
  track.hidden = !used;
  el("capacity-label").textContent = used ? "Context" : "Context limit";
  el("capacity-count").textContent = used ? count(total) + " / " + count(limit) : count(limit) + " tokens";
  const pct = 100 * total / limit;
  el("capacity-pct").textContent = !used ? "" : pct > 0 && pct < 0.1 ? "<0.1%" : pct.toFixed(1) + "%";
  if (!used) return;
  track.setAttribute("aria-valuemax", limit);
  track.setAttribute("aria-valuenow", Math.min(total, limit));
  track.setAttribute("aria-valuetext", `${count(total)} of ${count(limit)} tokens used`);
  track.style.setProperty("--value", Math.min(100, pct));
  track.toggleAttribute("data-over", total > limit);
}

function block(title, value) {
  const node = field("section");
  const header = field("div", null, "rp-line");
  header.append(field("h2", title));
  if (value != null) header.append(field("b", value));
  node.append(header);
  return node;
}

function rows(node, pairs) {
  const dl = field("dl", null, "sd-kv sd-kv-plain");
  for (const [name, value, tone] of pairs) {
    if (value == null) continue;
    const term = field("dt", name);
    if (tone) term.dataset.part = tone;
    dl.append(term, field("dd", typeof value === "number" ? count(value) : value));
  }
  if (dl.childElementCount) node.append(dl);
}

function parts(node, items, total) {
  if (!positive(total)) return;
  const track = field("div", null, "rp-allocation");
  track.setAttribute("aria-hidden", "true");
  for (const [, size, tone] of items) {
    if (!positive(size)) continue;
    const part = field("i");
    part.dataset.part = tone;
    part.style.width = Math.min(100, size * 100 / total) + "%";
    track.append(part);
  }
  node.append(track);
}

function request(run, token) {
  const { total, limit, output, fresh } = context(run, token);
  if (run.input == null && output == null) return;
  const node = block("Request", total == null ? null : count(total) + " tokens");
  const values = [
    ["Reused input", run.cached, "reused"],
    [run.cached == null ? "Input" : "New input", fresh, "input"],
    ["Generated", output, "output"],
  ];
  if (total != null && positive(limit)) values.push([total > limit ? "Over limit" : "Available", Math.abs(limit - total)]);
  if (total != null) parts(node, values.slice(0, 3), total);
  if (Number.isFinite(run.traceTps)) values.push(["Trace rate", run.traceTps.toFixed(1) + " tok/s"]);
  if (Number.isFinite(Date.parse(run.traceObservedAt))) {
    values.push(["Trace observed", new Date(run.traceObservedAt).toLocaleTimeString()]);
  }
  rows(node, values);
  return node;
}

function parameters(specs) {
  if (!positive(specs.parameters)) return;
  const text = textCount(specs);
  const node = block("Parameters", compact(specs.parameters));
  const { routedParameters, sharedParameters, engramParameters } = specs;
  const rest = text - routedParameters - sharedParameters - engramParameters;
  const values = [
    ["Routed experts", routedParameters, "reused"],
    ["Shared experts", sharedParameters, "shared"],
    ["Other text weights", rest >= 0 ? rest : null, "input"],
    ["Engram tables", engramParameters, "output"],
    ["Draft model", specs.draftParameters, "draft"],
    ["Vision and aligner", specs.visionParameters, "vision"],
  ];
  if (values.every(([, value]) => value != null)) parts(node, values, specs.parameters);
  rows(node, [...values, ["Text model", text], ["All components", specs.parameters]]);
  return node;
}

function weights(model) {
  const s = model.specs;
  if (!s?.weightBytes && !s?.bpw) return;
  const node = block("Weights", s.bpw && s.bpw + " bpw");
  const files = [["Weight tensors", s.weightBytes, "reused"], ["External Engram", s.engramBytes, "output"]];
  if (s.weightBytes && s.engramBytes) parts(node, files, s.weightBytes + s.engramBytes);
  rows(node, [
    ...files.map(([label, n, tone]) => [label, n == null ? null : gib(n), tone]),
    ["Combined storage", s.weightBytes && s.engramBytes && gib(s.weightBytes + s.engramBytes)],
    ["Weight files", s.weightFiles], ["Quantized matrices", s.matrices],
    ["Quantizer", [model.precision, s.quantizerVersion, s.codebook].filter(Boolean).join(" ") || null],
    ["Output head", s.headBits && s.headBits + " bpw"], ["Draft layers", s.draftBits && s.draftBits + " bpw"],
  ]);
  return node;
}

function architecture(model) {
  const s = model.specs;
  if (!s) return;
  const node = block("Architecture", model.engine);
  rows(node, [
    ["Layers", model.nLayer || null], ["Experts per layer", model.nExpert || null],
    ["Router top K", s.expertsPerToken], ["Shared per layer", s.sharedExperts],
    ["Expert width", s.expertWidth], ["Hidden width", s.hiddenSize],
    ["Attention heads", s.attentionHeads], ["KV heads", s.kvHeads],
    ["Head dimension", s.headDim], ["Vocabulary", s.vocabulary],
    ["Draft layers", s.draftLayers], ["Model context limit", s.maxContext],
  ]);
  return node.childElementCount > 1 ? node : null;
}

function routes(run, token) {
  if (!token || run.windows || !run.model.nExpert) return;
  const layers = token.layers.filter(l => !l.dense);
  const measured = layers.filter(l => l.experts.length);
  if (!measured.length) return;
  const used = measured.reduce((sum, l) => sum + l.experts.length, 0);
  const s = run.model.specs;
  const maximum = s?.expertsPerToken ?? run.maxExperts;
  const node = block("Routing", "Token " + count(token.step));
  const bars = field("div", null, "rp-distribution");
  bars.setAttribute("role", "img");
  bars.setAttribute("aria-label", "Selected experts by layer. " + layers.map(l =>
    `${l.layer + 1}: ${l.experts.length || "unrecorded"}`).join(", "));
  for (const layer of layers) {
    const bar = field("i");
    bar.style.height = Math.min(100, layer.experts.length / maximum * 100) + "%";
    bar.dataset.sdTip = `Layer ${layer.layer + 1} · ${layer.experts.length || "No recorded"} experts`;
    bars.append(bar);
  }
  node.append(bars);
  const active = s?.parametersPerExpert && measured.length === layers.length ? s.parametersPerExpert * used : null;
  rows(node, [
    ["Measured layers", count(measured.length) + " / " + count(layers.length)],
    ["Expert selections", used], ["Mean per layer", (used / measured.length).toFixed(2)],
    ["Parameters per expert", s?.parametersPerExpert],
    ["Routed parameters used", active == null ? null : compact(active)],
  ]);
  return node;
}

export function metricSections(node, run, token) {
  const { model, runtime } = run;
  const [server, machines] = machineSections(runtime, block, rows, !token && run.input == null && run.output == null);
  const sections = [
    request(run, token), server, routes(run, token), machines,
    parameters(model.specs ?? {}), weights(model), architecture(model),
  ].filter(Boolean);
  const top = node.scrollTop;
  node.replaceChildren(...sections);
  node.scrollTop = top;
}
