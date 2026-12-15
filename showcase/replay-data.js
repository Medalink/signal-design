export const spark = {
  modelDesc: "GLM-5.3-Flash", host: "2 × DGX Spark", precision: "EXL3", engine: "TensorFold",
  nLayer: 45, nExpert: 288, dense: 3, streams: 4, shared: true, kinds: ["KDA", "MLA"],
};

export const gpu = {
  modelDesc: "Qwen4-35B-A3B", host: "RTX 5090", precision: "NVFP4", engine: "qwengine",
  nLayer: 40, nExpert: 256, dense: 0, streams: 4, shared: true, kinds: ["GDN", "Sparse attention"],
};

const deepseek = {
  modelDesc: "DeepSeek-V4.1-Flash-1214", host: spark.host, precision: "EXL3", engine: "TensorFold",
  nLayer: 40, nExpert: 384, dense: 0, shared: true, kinds: ["MoE"], top: 6,
  specs: {
    bpw: 2.92, maxContext: 1048576, headBits: 6, draftBits: 4, codebook: "mul1", quantizerVersion: "1.7.1",
    parameters: 763205318994, routedParameters: 543581798400, sharedParameters: 1415577600,
    draftParameters: 14225362146, visionParameters: 485268480, engramParameters: 196613849600,
    parametersPerExpert: 35389440, hiddenSize: 5120, vocabulary: 129280, attentionHeads: 64, kvHeads: 1,
    headDim: 512, expertWidth: 2304, expertsPerToken: 6, sharedExperts: 1, draftLayers: 3,
    weightBytes: 212843367044, engramBytes: 202758032400, weightFiles: 41, matrices: 47887,
  },
};

export function sampleRuntime(step = 0) {
  const t = Math.floor(step / 6);
  return {
    observedAt: new Date(Date.UTC(2026, 11, 14, 16, 6, t)).toISOString(), contextLength: 1048576,
    slotsActive: 3, slotsTotal: 8, requestsRunning: 3, requestsWaiting: 0, genTps: 34 + Math.sin(t),
    prefillTps: 0, prefillActive: false, decodeActive: true, kvCachePct: 28.7 + t / 100,
    busiestStreamPct: 14.1, perStreamTps: 11.35, acceptancePct: 63.4,
    totalPromptTokens: 1483620, totalCachedTokens: 1103270, totalOutputTokens: 23570 + step,
    mtpDraftedTotal: 18640 + t * 12, mtpAcceptedTotal: 11818 + t * 8, decodeRoundsTotal: 6236 + t * 4,
    meanFirstMs: 618.7, firstTokenSamples: 82,
    devices: [1, 2].map(i => ({
      id: "Spark 0" + i, name: "NVIDIA GB10", gpuPct: 92 + Math.sin(t + i) * 7,
      recentGpuPct: Array.from({ length: 12 }, (_, n) => {
        const age = 11 - n;
        return age > 7 + t ? 4 + i : 92 + Math.sin(t + i - age) * 7;
      }),
      memoryTotalGiB: 121.7, memoryUsedGiB: 117 - i, memoryAvailableGiB: 4.7 + i,
      tempC: 67 + i, powerW: 65 + Math.cos(t + i) * 12, powerLimitW: 120,
      clockMHz: 2090 + i * 21, rxMbps: 1040 + t + i, txMbps: 1043 + t - i, errors: 0,
    })),
  };
}

export const runs = [
  {
    model: spark, thread: "prefix", title: "Prefix cache reuse", date: "2026-12-14", time: "10:42", seed: 278,
    input: 24576, cached: 22528, stepMs: 16.8, firstMs: 318, source: "Sample trace",
    prompt: "Why is the next response faster when the beginning of the prompt stays the same?",
    answer: "The engine keeps the keys and values for the shared prefix. When the next request arrives, each layer can reuse that context and process only the new tokens. The router still selects eight experts for every new token at each mixture of experts layer. A cache hit saves work during the prompt phase. It does not skip the forward pass that produces each new token.",
  },
  {
    model: gpu, thread: "terrain", title: "Draw a terrain map", date: "2026-12-14", time: "11:08", seed: 411, drafts: true,
    input: 8192, cached: 4096, stepMs: 6.74, firstMs: 227, source: "Sample trace",
    prompt: "Describe how to draw a ridge with contour lines on a topographic map.",
    answer: "Begin with a grid of elevations. Choose a contour interval, then interpolate between neighboring samples to find where each line crosses a cell. Connect those crossings in order. Tight spacing marks a steep slope. Around the ridge, bend the lines downhill and separate them where the surface flattens.",
  },
  {
    model: spark, thread: "latency", title: "Lower decode latency", date: "2026-12-13", time: "17:24", seed: 221,
    input: 63488, cached: 60928, stepMs: 19.1, firstMs: 740, source: "Partial sample", offset: 1248,
    prompt: "How does speculative decoding change the time between tokens?",
    answer: "The verifier checks several draft tokens together. On each step the engine keeps the matching prefix and starts the next round from the last accepted token.",
  },
  {
    model: gpu, thread: "archive", title: "Search the archive", date: "2026-12-12", time: "15:07", seed: 22,
    input: 12288, cached: 8192, output: 342, source: "Sample totals",
    prompt: "Find the earliest local record for this thread.",
  },
  {
    model: gpu, thread: "terrain", title: "Draw a terrain map", date: "2026-12-14", time: "11:10", seed: 157, drafts: true,
    input: 8336, cached: 8192, stepMs: 7.12, firstMs: 89, source: "Sample trace",
    prompt: "Which way do contour lines point when the ridge meets a stream?",
    answer: "At the stream the contours bend upstream, toward higher ground. Where they cross the ridge, the bends point downhill. Look for a change in direction where the drainage meets the slope.",
  },
  {
    model: spark, thread: "notes", title: "Compare two recordings", date: "2026-12-12", time: "10:20",
    source: "Sample messages", prompt: "Can I recover the route from the saved answer?",
    reply: "The answer preserves the words. To identify the selected experts you also need a recording from the model.",
  },
  {
    model: spark, thread: "notes", title: "Compare two recordings", date: "2026-12-12", time: "10:21",
    source: "Sample messages", input: 2048, output: 32, prompt: "What do the totals tell me?",
    reply: "This turn used 2,048 input tokens and produced 32 output tokens. It has no saved cache split.",
  },
  {
    model: gpu, thread: "gaps", title: "Inspect a gap", date: "2026-12-11", time: "15:06", seed: 89,
    source: "Partial sample", stepMs: 6.8, offset: 108, sparse: true,
    answer: "A few steps are missing here. Follow the recorded steps to the end.",
  },
  {
    model: { modelDesc: "TensorFold", host: spark.host, nLayer: 5, nExpert: 64 },
    thread: "routes", title: "Decode windows", date: "2026-12-11", time: "09:44", seed: 103,
    source: "Sample routes", windows: true, note: "This example uses four layers for prompt and decode windows. Multi-token prediction (MTP) uses layer 5. Hits include repeated selections.",
  },
  {
    model: gpu, thread: "output", title: "Read saved output", date: "2026-12-10", time: "16:03", seed: 59,
    source: "Sample tokens", stepMs: 9.6, textOnly: true,
    answer: "These are the pieces the model produced. The recording has no layer data.",
  },
  {
    model: deepseek, thread: "pruning", title: "Compare expert routes", date: "2026-12-14", time: "10:06", seed: 361,
    input: 148254, cached: 120320, stepMs: 41, firstMs: 236, source: "Sample trace", runtime: sampleRuntime(),
    traceObservedAt: "2026-12-14T16:06:03Z",
    prompt: "Why do some layers show fewer experts for the same token?",
    answer: "Each layer scores its own experts. In this example, a router picks six candidates, then keeps the strongest contributors. If four experts already account for most of the weight, the other two can drop out. Select a layer and move one token forward to compare the choices.",
  },
];

const layerKind = (model, i) => model.kinds[Number((i + 1) % 4 === 0)] ?? model.kinds[0];
const piece = text => text.trim() || "␣";

function generator(seed) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

function routes(model, random) {
  const selected = new Set();
  while (selected.size < (model.top ?? 8)) selected.add(Math.floor(random() * model.nExpert));
  const weights = Array.from(selected, id => ({ id, weight: 0.18 + random() ** 2 })).sort((a, b) => b.weight - a.weight);
  let total = weights.reduce((sum, e) => sum + e.weight, 0);
  if (model === deepseek) {
    const threshold = total * 0.85;
    while (total - weights.at(-1).weight >= threshold) total -= weights.pop().weight;
  }
  return weights.map(({ id, weight }) => ({ id, weight: weight / total }));
}

function sampleDrafts(tokens) {
  const guesses = [["map", "with"], ["below"], ["top", "of"], ["north", "and", "east"], ["grid"], ["the", "slope"]];
  const lengths = [3, 2, 4, 0, 3, 1];
  for (let start = 0, number = 1; start < tokens.length; number++) {
    const turn = (number - 1) % lengths.length;
    const stop = Math.min(tokens.length - 1, start + lengths[turn]);
    const accepted = tokens.slice(start, stop).map((token) => piece(token.text));
    const verified = piece(tokens[stop].text);
    const rejected = guesses[turn][0] === verified ? ["up", "to"] : guesses[turn];
    const context = start === 0 ? "Prompt" : piece(tokens[start - 1].text);
    for (let i = start; i <= stop; i++) tokens[i].draft = { number, context, accepted, verified, rejected, position: i - start };
    start = stop + 1;
  }
}

export function sampleTokens(run) {
  if (run.windows) return Array.from({ length: 18 }, (_, step) => {
    const random = generator(run.seed + step);
    const kind = step === 0 ? "Prompt" : step % 4 === 3 ? "MTP" : "Decode";
    const layers = (kind === "MTP" ? [4] : [0, 1, 2, 3]).map(layer => ({
      layer, kind,
      experts: routes(run.model, random).map(({ id }) => ({ id, hits: 1 + Math.floor(random() * 5) })),
    }));
    return { step, text: `W${step} · ${kind}`, layers };
  });
  if (!run.answer) return [];
  const words = run.answer.match(/ ?[\w]+|[^\w\s]/g);
  const tokens = words.map((text, index) => {
    const random = generator(run.seed * 10007 + index * 2939);
    const stepMs = run.stepMs * (0.75 + random() * 0.54);
    const layers = Array.from({ length: run.model.nLayer }, (_, layer) => ({
      layer, kind: layerKind(run.model, layer),
      residNorm: 2 + random() * 10 + 9 * layer / run.model.nLayer,
      experts: layer < run.model.dense ? [] : routes(run.model, random),
    }));
    if (run.sparse) {
      layers[17].residNorm = null;
      layers[17].experts = undefined;
      layers.splice(18, 3);
    }
    return { text, step: (run.offset || 0) + index + 1, stepMs: run.sparse ? null : stepMs, layers: run.textOnly ? [] : layers };
  });
  if (run.sparse) tokens.splice(4, 3);
  if (run.drafts) sampleDrafts(tokens);
  return tokens;
}
