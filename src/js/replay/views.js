import { amount, contextCounts, count, expertName, field, piece, pressed } from "./format.js";
import { capacity, metricSections, modelLabel } from "./stats.js";

const swatches = {
  mixer: "var(--mixer)", route: "var(--route)", fg: "var(--sd-fg)",
  success: "var(--sd-success)", danger: "var(--sd-danger)",
};

export function views(el) {
  const transcript = el("transcript");
  const scene = el("scene");
  const content = (id, text) => { el(id).textContent = text; };
  let run, pieces;

  function set(next) {
    run = next;
    content("source", run.title);
    content("sample", run.source);
    el("sample").hidden = !run.source;
    el("views").hidden = run.views.length < 2;
    for (const button of el("views").children) {
      button.hidden = !run.views.includes(button.dataset.view);
      if (button.dataset.view === "messages") button.textContent = !run.messages.length && run.tokens.length ? "Output" : "Messages";
    }
    el("no-trace").hidden = !!run.tokens.length;
    const hasTotals = run.views.includes("context");
    content("availability", run.messages.length ? "Saved messages" : hasTotals ? "Token totals only" : "Run details only");
    content("reason", run.reason || "This turn has no layer trace to replay.");
    transcript.replaceChildren();
    pieces = null;
    if (run.views.includes("messages")) {
      for (const { role, text, time } of run.messages) {
        const article = field("article");
        article.append(field("h2", [role, time].filter(Boolean).join(" · ")), field("p", text));
        transcript.append(article);
      }
      if (!run.hasLayers && run.tokens.length) {
        pieces = field("p");
        transcript.append(field("h2", "Saved output"), pieces);
      }
      if (!transcript.childElementCount) transcript.append(field("p", run.reason || "No messages or token measurements were saved for this turn."));
    }
  }

  function select(view, token, layer) {
    const { model } = run;
    const slice = token?.layers[layer];
    const showLayers = view === "model" || view === "layer";
    content("camera-keys", (run.hasLayers ? "Arrow keys select a layer. Enter opens the layer. " : "") + "Use plus and minus to zoom and R to reset the view.");
    el("follow").hidden = !showLayers || !!run.windows || run.maxExperts > 10 || (model.streams ?? 1) > 4;
    el("world").hidden = el("viewbar").hidden = view === "messages" || view === "stats";
    el("statistics").hidden = view !== "stats";
    transcript.hidden = view !== "messages";
    el("cinema").hidden = el("world").hidden;
    for (const button of el("views").children) pressed(button, button.dataset.view === view);
    const key = {
      model: run.windows ? [["In window", "fg"], ["Selected experts", "route"]] : [
        ...model.kinds.slice(0, 2).map((kind, i) => [kind, i ? "fg" : "mixer"]),
        [model.streams > 1 ? model.streams + " state streams" : "State", "route"],
      ],
      layer: slice?.experts.length ? [["Routed", "route"], ...(model.shared ? [["Shared", "mixer"]] : [])] :
        [[slice?.missing ? slice.kind : slice?.dense ? "Dense FFN" : "No saved routes", "fg"]],
      draft: [["Accepted", "success"], ["Verified", "fg"], ["Pruned", "danger"]],
      context: [
        ...(run.cached != null ? [["Reused", "route"]] : []),
        ...(run.input != null ? [[run.cached == null ? "Input" : "New input", "fg"]] : []),
        ...(run.output != null || run.firstStep != null ? [["Output", "mixer"]] : []),
      ],
      messages: [], stats: [],
    }[view];
    el("key").replaceChildren(...key.map(([name, color]) => {
      const item = field("span");
      const swatch = field("i");
      swatch.style.setProperty("--ink", swatches[color]);
      item.append(swatch, name);
      return item;
    }));
    const title = {
      model: model.modelDesc, stats: model.modelDesc, layer: `Layer ${layer + 1} · ${slice?.kind}`,
      draft: "Speculative decoding", context: run.cached == null ? "Token counts" : "Context reuse",
      messages: run.messages.length ? "Messages" : run.tokens.length ? "Recorded tokens" : "Run details",
    }[view];
    content("model", title);
    content("hardware", modelLabel(model, view));
  }

  function describe(view, token, layer, rank, index) {
    capacity(el, run, token);
    if (view === "stats") {
      metricSections(el("statistics"), run, token);
      return;
    }
    if (view === "messages") {
      if (pieces) {
        const start = Math.max(0, index - 120);
        const preceding = run.tokens.slice(start, index);
        const before = (start > 0 ? "… " : "") + preceding.map((t, i) =>
          t.text + (run.tokens[start + i + 1].step > t.step + 1 ? " […] " : "")).join("");
        pieces.replaceChildren(before, field("mark", piece(token.text)));
        pieces.scrollIntoView({ block: "nearest" });
      }
      return;
    }
    const slice = token?.layers[layer];
    const e = slice?.experts[rank];
    const selected = e && (view === "model" || view === "layer") ? ` ${expertName(e.id)}, ${amount(e)}.` : "";
    const { fresh, output } = contextCounts(run, token);
    const desc = {
      model: `${run.model.nLayer} layers. Layer ${layer + 1} selected.`,
      layer: slice && `${slice.kind}. ${slice.experts.length ? slice.experts.map(e => expertName(e.id)).join(", ") : slice.dense ? "Dense feed-forward network" : "No routes saved"}.`,
      draft: token?.draft && `Draft round ${token.draft.number}. Accepted ${token.draft.accepted.join(" ") || "none"}. Verified ${token.draft.verified}. Pruned ${token.draft.rejected.join(" ") || "none"}.`,
      context: `${run.cached == null ? "" : count(run.cached) + " reused, "}${count(fresh)} ${run.cached == null ? "" : "new "}input, ${count(output)} output tokens.`,
    }[view];
    scene.setAttribute("aria-label", (token ? piece(token.text) + ". " : "") + desc + selected);
  }

  function waiting(message) {
    const { status = "", detail, snapshot } = message ?? {};
    if (el("wait-title").textContent !== status) content("wait-title", status);
    const label = snapshot && modelLabel({ ...snapshot.model, host: undefined }, "model");
    content("wait-detail", [detail, label].filter(Boolean).join(" · "));
    const node = el("waiting-stats");
    node.hidden = !snapshot;
    if (snapshot) metricSections(node, snapshot);
    else node.replaceChildren();
    if (message) {
      el("world").hidden = el("viewbar").hidden = !snapshot?.model.nLayer;
      content("camera-keys", "Arrow keys select a layer. Use plus and minus to zoom and R to reset the view.");
    }
  }

  function architecture(model, layer) {
    el("idle-prev").disabled = layer === 0;
    el("idle-next").disabled = layer === model.nLayer - 1;
    const label = `Layer ${layer + 1} of ${model.nLayer}`;
    if (el("idle-layer").textContent !== label) content("idle-layer", label);
    const experts = layer < model.dense ? "Dense layer" : model.nExpert ? count(model.nExpert) + " experts" : "";
    scene.setAttribute("aria-label", [model.modelDesc, label, experts].filter(Boolean).join(". "));
  }

  return { set, select, describe, waiting, architecture };
}
