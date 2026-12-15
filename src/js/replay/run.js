import { missingBefore } from "./format.js";

const validCount = value => Number.isSafeInteger(value) && value >= 0;
const measured = value => Number.isFinite(value) && value >= 0;

function routes(entries, model) {
  const ids = new Set();
  return (entries ?? []).map(({ id, weight, hits }) => {
    if (!validCount(id) || id >= model.nExpert || ids.has(id)) throw new Error("Use distinct expert IDs within the recorded model.");
    if (weight != null && (!measured(weight) || weight > 1)) throw new Error("Provide routing shares between zero and one.");
    if (hits != null && !validCount(hits)) throw new Error("Use a nonnegative hit count.");
    ids.add(id);
    return { id, weight, hits };
  });
}

function layers(frame, model, windows) {
  const byIndex = new Map();
  for (const row of frame.layers ?? []) {
    if (!validCount(row.layer) || row.layer >= model.nLayer || byIndex.has(row.layer)) {
      throw new Error("Use a unique zero-based index for each recorded layer.");
    }
    byIndex.set(row.layer, row);
  }
  return Array.from({ length: model.nLayer }, (_, layer) => {
    const row = byIndex.get(layer);
    const experts = routes(row?.experts, model);
    const dense = row?.dense ?? layer < model.dense;
    if (dense && experts.length) throw new Error("A dense layer cannot also have routed experts.");
    return {
      layer, experts, dense, missing: !row,
      kind: row?.kind || (row ? "Layer" : windows ? "Outside window" : "Not recorded"),
      residNorm: measured(row?.residNorm) ? row.residNorm : null,
    };
  });
}

export function prepareRun(source) {
  const model = { nLayer: 0, nExpert: 0, dense: 0, ...source.model };
  if (!validCount(model.nLayer) || model.nLayer > 512 || !validCount(model.nExpert) || model.nExpert > 4096) {
    throw new Error("Choose a recording with up to 512 layers and 4,096 experts per layer.");
  }
  if (model.streams != null && (!validCount(model.streams) || !model.streams || model.streams > 32)) {
    throw new Error("Provide a stream count from 1 to 32 or leave it unspecified.");
  }
  if (!model.nExpert) model.columns = model.rows = 12;
  else {
    model.columns = Math.ceil(Math.sqrt(model.nExpert));
    if (model.nExpert % model.columns && model.nExpert % (model.columns + 1) === 0) model.columns++;
    model.rows = Math.ceil(model.nExpert / model.columns);
  }

  const frames = source.tokens ?? [];
  const hasLayers = frames.some(t => t.layers?.length);
  let maxExperts = 0, maxNorm = 0, gaps = 0, seen = 0;
  const kinds = new Set();
  const tokens = frames.map((frame, i) => {
    if (typeof frame.text !== "string" || !validCount(frame.step) || (i && frame.step <= frames[i - 1].step)) {
      throw new Error("Provide text and strictly increasing step numbers for playback.");
    }
    if (!source.windows && missingBefore(frames, i)) gaps += frame.step - frames[i - 1].step - 1;
    const rows = hasLayers ? layers(frame, model, source.windows) : [];
    for (const row of rows) {
      maxExperts = Math.max(maxExperts, row.experts.length);
      maxNorm = Math.max(maxNorm, row.residNorm ?? 0);
      if (!row.missing) {
        kinds.add(row.kind);
        seen++;
      }
    }
    return { ...frame, stepMs: measured(frame.stepMs) ? frame.stepMs : null, layers: rows };
  });
  model.kinds = [...kinds];
  const drafts = !!tokens.length && tokens.every(t => t.draft);
  const hasContext = validCount(source.input) || validCount(source.output);
  const timed = !gaps && !!tokens.length && tokens.every(t => t.stepMs != null);
  const duration = timed && tokens.reduce((sum, t) => sum + t.stepMs, 0);
  const messages = source.messages ?? [];
  const views = [];
  if (hasLayers) views.push("model", "layer");
  if (drafts) views.push("draft");
  if (hasContext) views.push("context");
  if (model.specs || source.runtime) views.push("stats");
  if (!hasLayers && tokens.length) views.unshift("messages");
  else if (messages.length || !views.length) views.push("messages");

  return {
    ...source, model, tokens, messages, views, timed, gaps, maxExperts, maxNorm, hasLayers,
    absent: hasLayers && !source.windows ? model.nLayer * tokens.length - seen : 0,
    rate: duration ? 1000 * tokens.length / duration : null,
  };
}
