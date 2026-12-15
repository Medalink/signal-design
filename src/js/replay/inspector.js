import { amount, contextCounts, count, expertName, field, fixed, percent, piece, pressed, runDate, strongLayer } from "./format.js";

function showFields(node, entries) {
  node.replaceChildren(...entries.filter(([, v]) => v != null).flatMap(([name, value]) => [field("dt", name), field("dd", value)]));
}

export function inspector(el, { preview, choose, select }) {
  const bars = el("bars");
  const matrix = el("matrix");
  const weights = el("weights");
  const content = (id, value) => { el(id).textContent = value; };
  let cells = [], run;

  function highlight(index) {
    for (const [i, cell] of cells.entries()) {
      weights.children[i]?.toggleAttribute("data-preview", index === i);
      cell.toggleAttribute("data-preview", index === i);
    }
  }

  function set(next, continuing) {
    const previous = run;
    run = next;
    const { model, input, cached, output, tokens, hasLayers } = run;
    el("input").hidden = !run.prompt;
    content("prompt-count", input == null ? "" : count(input) + " input");
    content("prompt", run.prompt ?? "");
    content("note", run.note || "Movement between layers is illustrative.");
    content("token-title", run.windows ? "Route window" : "Generated token");
    const entries = [
      ["Started", run.date && [runDate(run.date), run.time].filter(Boolean).join(", ")],
      ["Engine", model.engine], ["Hardware", model.host],
      ["Cached input", cached == null ? null : count(cached)],
      [cached == null ? "Input" : "New input", input == null ? null : count(input - (cached ?? 0))],
      ["Output", output == null ? null : count(output)],
    ];
    if (tokens.length) entries.push([run.windows ? "Window IDs" : "Saved steps", `${count(tokens[0].step)}–${count(tokens.at(-1).step)}`]);
    if (run.gaps) entries.push(["Missing steps", count(run.gaps)]);
    if (run.absent) entries.push(["Missing layer records", count(run.absent)]);
    showFields(el("record"), [...entries, ...(run.details ?? [])]);
    el("related").hidden = !run.related?.length;
    el("links").replaceChildren(...(run.related ?? []).map(({ label, id }) => {
      const button = field("button", label, "sd-btn");
      button.onclick = () => select({ id, mode: "dates" });
      return button;
    }));
    const rate = run.rate ?? run.traceTps ?? run.runtime?.genTps;
    const label = run.rate != null ? "Decode" : run.traceTps != null ? "Trace rate" : "Server decode";
    content("rate-name", label);
    content("rate", rate == null ? "—" : rate.toFixed(1));
    content("first", run.firstMs == null ? "—" : count(run.firstMs));
    content("cache", input && cached != null ? percent(cached / input) : "—");
    for (const id of ["rate", "first", "cache"]) el(id).closest("div").hidden = el(id).textContent === "—";
    el("activation").hidden = el("routing").hidden = !hasLayers;
    content("word", "");
    content("step", "");
    content("latency", "");
    if (!hasLayers) return;
    content("state-title", run.maxNorm ? "Residual norm" : "Layers");
    el("state-title").dataset.sdTip = run.maxNorm ? "Size of the state vector at each layer" : "Choose a recorded layer";
    content("end-layer", "L" + model.nLayer);
    bars.setAttribute("aria-valuemax", model.nLayer);
    if (continuing && previous.hasLayers && previous.model.nLayer === model.nLayer &&
        previous.model.nExpert === model.nExpert && previous.maxExperts === run.maxExperts) return;
    cells = [];
    bars.style.setProperty("--layers", model.nLayer);
    bars.replaceChildren(...tokens[0].layers.map(() => field("i")));
    matrix.style.setProperty("--cols", model.columns);
    matrix.style.setProperty("--rows", model.rows);
    matrix.replaceChildren(...Array.from({ length: model.nExpert }, () => field("i")));
    weights.replaceChildren(...Array.from({ length: run.maxExperts }, (_, i) => {
      const button = field("button");
      button.append(field("b"), field("i"), field("span"));
      button.onpointerenter = event => { if (event.pointerType === "mouse") preview(i); };
      button.onpointerleave = () => preview(null);
      button.onclick = () => choose(i);
      return button;
    }));
  }

  function update(token, layer, rank) {
    const slice = token.layers[layer];
    content("word", piece(token.text));
    content("step", (run.windows ? "Window ID " : "Token ") + count(token.step));
    content("latency", token.stepMs == null ? "" : fixed(token.stepMs) + " ms");
    if (!slice) return;
    content("norm", run.maxNorm ? fixed(slice.residNorm) : "");
    content("layer", `Layer ${layer + 1} · ${slice.kind}`);
    el("prev-layer").disabled = layer === 0;
    el("next-layer").disabled = layer === run.model.nLayer - 1;
    const norm = slice.residNorm == null ? "" : ", state vector norm " + fixed(slice.residNorm);
    bars.setAttribute("aria-valuenow", layer + 1);
    bars.setAttribute("aria-valuetext", `Layer ${layer + 1}, ${slice.kind}${norm}`);
    token.layers.forEach((s, i) => {
      const bar = bars.children[i];
      const height = s.missing ? 5 : s.residNorm == null ? (run.maxNorm ? 10 : 68) : Math.max(4, s.residNorm / run.maxNorm * 100 || 0);
      bar.style.setProperty("--h", height + "%");
      bar.toggleAttribute("data-alt", strongLayer(run, s));
      bar.toggleAttribute("data-active", i === layer);
    });
    const { experts } = slice;
    weights.hidden = matrix.hidden = !experts.length;
    el("dense").hidden = !!experts.length;
    const absent = run.windows ? "This window covers other layers." : "This layer was not recorded.";
    content("dense", slice.missing ? absent : slice.dense ?
      "Dense layer. The same feed-forward network processes every token." : "No expert selections were saved for this layer.");
    const hits = experts.some(e => e.hits != null);
    const weighted = experts.some(e => e.weight != null);
    const heading = hits ? "Expert hits" : weighted ? "Routing weights" : "Experts";
    content("weights-title", heading);
    el("weights-title").dataset.sdTip = hits ? "Occurrences in this window" : weighted ? "Each expert’s share of the routed weight" : "Saved expert selections";
    weights.setAttribute("aria-label", heading);
    content("routed", experts.length ? `${experts.length} of ${run.model.nExpert}` : slice.dense ? "None" : "—");
    for (const cell of cells) {
      cell.removeAttribute("data-active");
      cell.removeAttribute("data-picked");
      cell.removeAttribute("data-preview");
    }
    for (let i = 0; i < weights.children.length; i++) weights.children[i].hidden = i >= experts.length;
    const sum = hits ? experts.reduce((n, e) => n + e.hits, 0) : 1;
    cells = experts.map((expert, j) => {
      const cell = matrix.children[expert.id];
      cell.setAttribute("data-active", "");
      cell.toggleAttribute("data-picked", rank === j);
      const row = weights.children[j];
      row.firstElementChild.textContent = expertName(expert.id);
      row.children[1].style.setProperty("--weight", percent(hits ? expert.hits / sum : expert.weight ?? 0));
      row.lastElementChild.textContent = amount(expert);
      row.setAttribute("aria-description", `Show expert ${expert.id} in layer ${layer + 1}, ${j + 1} of ${experts.length}`);
      pressed(row, j === rank);
      return cell;
    });
    matrix.setAttribute("aria-label", "Active experts " + experts.map(e => e.id).join(", "));
  }

  function details(view, token) {
    el("draft-detail").hidden = view !== "draft";
    el("context-detail").hidden = view !== "context";
    if (view === "draft") {
      const { number, accepted, rejected, verified } = token.draft;
      content("round", "Round " + number);
      content("acceptance", `${accepted.length} of ${accepted.length + rejected.length} accepted`);
      showFields(el("branches"), [["Accepted", accepted.join(" ") || "None"], ["Verified", verified], ["Pruned", rejected.join(" ") || "None"]]);
    }
    if (view !== "context") return;
    const { fresh, output, total } = contextCounts(run, token);
    content("context-size", total == null ? "" : count(total) + " tokens");
    for (const [key, value] of [["reuse", run.cached], ["fresh", fresh], ["generated", output]]) {
      el(key + "-size").hidden = !value;
      el(key + "-size").style.flexGrow = value || 0;
    }
    showFields(el("context-stats"), [
      ["Reused input", run.cached == null ? null : count(run.cached)],
      [run.cached == null ? "Input" : "New input", count(fresh)],
      [token && run.firstStep != null ? "Output so far" : "Output", count(output)],
    ]);
  }
  return { set, update, highlight, details };
}
