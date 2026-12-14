import { expertName, percent, piece } from "./format.js";

const ink = "var(--sd-fg)";
const muted = "var(--sd-fg-muted)";
const edge = "var(--sd-line-strong)";
const accent = "var(--sd-accent)";
const dim = "var(--sd-tone-2)";

function explain(page, { model, layer, token, input, rank }) {
  const current = token.layers[layer];
  const next = token.layers[layer + 1];
  const expert = current.experts[rank];
  const n = layer + 1;
  const count = current.experts.length;
  const word = piece(token.text);
  if (page === 0) {
    const start = input === "Uncaptured" ? "The recording starts after the input token." :
      input === "Prompt" ? "The prompt’s last token starts this prediction." : `“${input}” is the last piece of text, or token.`;
    return ["The input becomes numbers", `${start} The model looks up a list of numbers for it and passes that state into layer 1.`];
  }
  if (page === 1) {
    if (["GDN", "KDA"].includes(current.kind)) {
      const source = layer === 0 ? "the input" : `layer ${n - 1}`;
      return [`Layer ${n} uses earlier text`, `${current.kind} updates a running summary of earlier tokens. The layer mixes that context into the state it received from ${source}.`];
    }
    if (current.missing) return [`Layer ${n} is missing`, "The recording has no measurements for this layer. You can move to a neighboring layer below."];
    const text = current.kind === "Sparse attention" ? "Sparse attention reads selected parts of the earlier text." :
      current.kind === "MLA" ? "Multi-head latent attention reads compressed information from earlier tokens." :
      "Attention lets this position use information from earlier tokens.";
    return [`Layer ${n} uses context`, text + " The lines illustrate the operation. They do not identify the positions it used."];
  }
  if (page === 2) {
    if (!count && !current.dense) return [`Layer ${n} has no saved routes`, "The trace does not identify which networks processed this token here."];
    if (!count) return [`Layer ${n} uses one network`, "Every token passes through this layer’s feed-forward network."];
    if (expert && expert.weight == null) return [`Layer ${n} selected ${expertName(expert.id)}`, "The recording identifies this expert but contains no routing weight for it."];
    if (expert) return [`Layer ${n} selected ${expertName(expert.id)}`, `Its ${percent(expert.weight)} share of the routing weight scales its output here. The probability of “${word}” depends on scores computed after all ${model.nLayer} layers.`];
    const shared = model.shared ? " The shared expert always runs." : "";
    return [`Layer ${n} chooses ${count} of ${model.nExpert} experts`, "The router reads the state and picks small networks called experts. Each weight scales one output." + shared];
  }
  if (page === 3) {
    const change = count ? "The layer mixes the expert outputs back into its state." : "The state carries information forward.";
    const across = !next ? "The model then scores possible next tokens." : next.experts.length ? `Layer ${n + 1} reads context again and picks from its own experts.` : `Layer ${n + 1} uses the updated state.`;
    return [next ? `What reaches layer ${n + 1}?` : "The final layer updates the state", `${change} ${across}`];
  }
  return [`The decoder chose “${word}”`, `After ${model.nLayer} layers, the model uses the final state to score possible next tokens. The chosen token becomes the next input.`];
}

function illustrate(svg, page, { model, layer, token, rank, input }) {
  const { width: w, height: h } = svg.getBoundingClientRect();
  if (w < 1 || h < 1) return;
  const compact = w < 520;
  const mid = h / 2;
  const step = Math.max(8, Math.min(15, h / 19));
  const current = token.layers[layer];
  const streams = model.streams ?? 1;
  const centerLane = (streams - 1) / 2;
  const fragment = document.createDocumentFragment();
  function add(name, attributes, parent = fragment) {
    const item = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attributes)) item.setAttribute(key, value);
    parent.append(item);
    return item;
  }
  function text(x, y, value, color = ink, anchor = "middle", style = "", parent) {
    const item = add("text", {x, y, fill: color, "text-anchor": anchor, "dominant-baseline": "central", class: style}, parent);
    item.textContent = value;
    return item;
  }
  function rect(x, y, width, height, fill, opacity = 1, parent) {
    return add("rect", {x, y, width, height, fill, opacity}, parent);
  }
  function stroke(d, color = muted, width = 1.4, opacity = 1, parent) {
    return add("path", { d, fill: "none", stroke: color, "stroke-width": width, opacity }, parent);
  }
  function connect(x, y, end, to, color = accent, width = 1.5, opacity = .9, parent) {
    const m = (x + end) / 2;
    stroke(`M${x} ${y} C${m} ${y} ${m} ${to} ${end} ${to}`, color, width, opacity, parent);
  }
  function arrow(x, y, color = ink) {
    stroke(`M${x - 6} ${y - 5}l5 5-5 5`,color,1.8);
  }
  function rail(x, end, y, gap = step) {
    for (let i = 0; i < streams; i++) {
      const r = y + gap * (i - centerLane);
      connect(x, r, end, r, accent, 1.6);
      rect(x-2.5, r-2.5, 5, 5, accent);
      rect(end-2.5, r-2.5, 5, 5, accent);
    }
  }
  function grid(cx, cy, columns, rows, pitch, color, experts) {
    const selected = new Set(experts?.map((e) => e.id));
    const size = Math.max(1.1,pitch * .74);
    const left = cx - (columns - 1) * pitch / 2, top = cy - (rows - 1) * pitch / 2;
    let base = "", active = "";
    for (let j = 0; j < rows; j++) {
      for (let k = 0; k < columns; k++) {
        const cell = `M${left + k * pitch - size / 2} ${top + j * pitch - size / 2}h${size}v${size}h-${size}z`;
        if (experts && j * columns + k >= model.nExpert) continue;
        if (selected.has(j * columns + k)) active += cell;
        else base += cell;
      }
    }
    add("path", { d: base, fill: color });
    if (active) add("path", { d: active, fill: accent });
    if (experts?.[rank] && experts === current.experts) {
      const id = experts[rank].id;
      const x = left + id % columns * pitch, y = top + Math.floor(id / columns) * pitch;
      rect(x - pitch * .85, y - pitch * .85, pitch * 1.7, pitch * 1.7, ink);
    }
  }
  function tokenBox(x, y, width, tokenText, color) {
    const lines = [];
    const fit = Math.max(5, Math.floor((width - 6) / (compact ? 9 : 12)));
    for (let i = 0; i < tokenText.length; i += fit) lines.push(tokenText.slice(i,i+fit));
    const bh = Math.max(50, lines.length * 23 + 12);
    rect(x - width/2, y - bh/2, width, bh, dim).setAttribute("rx",4);
    for (const [i,line] of lines.entries()) text(x, y + (i - (lines.length - 1)/2) * 23, line, color, "middle", compact ? "rp-figure" : "rp-token-text");
  }
  function inputOrOutput(output) {
    const pitch = Math.min(14, h / 17, w / 49);
    const offset = 5.5 * pitch;
    const x = output ? w * .84 : w * .16;
    const width = Math.min(w * .294, 184);
    const embed = output ? w * .57 : w * .43;
    const from = output ? w * .07 : w * .60;
    const end = output ? w * .40 : w * .93;
    const gap = Math.min(h / 7,w / 17);
    const y = mid - 12;
    const labelY = y + Math.max(1.5 * gap,offset) + 36;
    const sign = output ? -1 : 1;
    const a = x + sign * (width / 2 + 3), b = embed - sign * pitch * 2.5;
    connect(a,y,b,y,muted);
    arrow(output ? a - 3 : b - 3,y);
    const startOfLines = output ? end : from;
    for (let i = 0; i < streams; i++) {
      const lane = i - centerLane;
      const iy = y + gap * lane;
      connect(embed + sign * 2.4 * pitch,y + lane * pitch * 1.7,startOfLines,iy,accent,1.8);
      const s = Math.min(10, (end - from)/12);
      const n = Math.floor((end - from)/s);
      grid((from + end)/2,iy,n,1,s,accent);
    }
    tokenBox(x,y,width,output ? piece(token.text) : input,output ? accent : ink);
    grid(embed,y,4,11,pitch,muted);
    text(x,labelY,output ? "Next token" : "Input",muted);
    text(embed,labelY,output ? "Scores" : "Embedding",muted);
    text((from + end)/2,labelY,model.streams > 1 ? `${streams} streams` : "State",accent);
  }
  function memory() {
    const sparse = !["KDA", "GDN"].includes(current.kind);
    const y = h * .68, x = w / 2;
    const height = Math.min(110, h * .32), width = Math.min(190,w * .34);
    const margin = Math.min(w * .18,146);
    const top = h * .19;
    const gap = Math.min(step, height / 5);
    const size = Math.min(10,w/44);
    text(x,top - 24,sparse ? "Cached positions" : "Memory of earlier tokens",muted);
    grid(x,top,sparse ? 21 : 13,sparse ? 1 : 3,size,muted);
    const base = y - height/2;
    for (let j = -1; j <= 1; j++) {
      const sx = x + j * 4 * size, ex = x + j * 2 * size;
      stroke(`M${sx} ${top + 2 * size} C${sx} ${(top+base)/2} ${ex} ${(top+base)/2} ${ex} ${base}`, muted, 1.45);
    }
    rail(.04*w,margin,y,gap);
    rail(w - margin,.96*w,y,gap);
    for (let j = 0; j < streams; j++) {
      const t = y + (j - centerLane) * gap;
      connect(margin,t,x-width/2,y + (j - centerLane)*2,accent);
      connect(x+width/2,y + (j - centerLane)*2,w-margin,t,accent);
    }
    rect(x-width/2,base,width,height,dim).setAttribute("rx",5);
    text(x,y,current.kind === "Sparse attention" && compact ? "Sparse" : current.kind,ink);
    text(.14*w,y+height/2+18,"State",muted);
    text(.858*w,y+height/2+18,"Updated",accent);
  }
  function routing() {
    const { experts } = current;
    const cy = mid - 15;
    if (!experts.length && !current.dense) return text(w / 2, cy, "Routes not recorded", muted);
    if (!experts.length) {
      rail(w * .04,w * .32,cy);
      rail(w * .68,w * .96,cy);
      const pitch = Math.min(12,w/38,h/22);
      grid(w*.5,cy,12,15,pitch,muted);
      text(w*.5,cy+pitch*7.5+22,"Dense network");
      return;
    }
    const delta = Math.min(36,(h - 26)/experts.length);
    const x = w * .15, y = mid - delta / 2;
    const pitch = Math.min(11, w * .266 / model.columns, (h * .62) / model.rows);
    const right = x + model.columns * pitch/2;
    const rowLeft = Math.max(w*.36, right + 12);
    const rowRight = w * .82, merge = w * .946;
    const barA = rowLeft + 42, barB = rowRight - 51;
    const top = y - delta * (experts.length - 1) / 2;
    const shared = top + delta * experts.length;
    grid(x,y,model.columns,model.rows,pitch,edge,experts);
    text(x,y+pitch*model.rows/2+18,"Experts",muted);
    const chosen = rank != null;
    experts.forEach(({ id, weight }, i) => {
      const lineY = top + i * delta;
      const hot = rank === i, color = hot ? ink : accent;
      const g = add("g", {
        "data-rank":i, tabindex:0, role:"button", "aria-pressed":hot,
        "aria-label":weight == null ? `${expertName(id)}, routing weight unavailable` : `${expertName(id)}, ${percent(weight)} routing weight`,
      });
      const a = x + ((id % model.columns) - (model.columns-1)/2) * pitch;
      const b = y + (Math.floor(id/model.columns) - (model.rows-1)/2) * pitch;
      connect(a,b,rowLeft - 5,lineY,color,hot ? 2 : 1.1,hot ? .98 : chosen ? .16 : .47,g);
      connect(rowRight + 2,lineY,merge,y,color,1 + 9 * (weight ?? 0),chosen && !hot ? .21 : .78,g);
      rect(rowLeft - 4,lineY - delta/2,rowRight - rowLeft + 8,delta,hot ? dim : "transparent",1,g);
      text(rowLeft,lineY,expertName(id),ink,"start","rp-figure",g);
      if (barB > barA && weight != null) {
        rect(barA,lineY - 2,barB - barA,4,edge,.8,g);
        rect(barA,lineY - 2,(barB - barA) * weight,4,color,chosen && !hot ? .32 : 1,g);
      }
      text(rowRight,lineY," " + percent(weight),hot ? ink : muted,"end","rp-figure",g);
    });
    rect(merge-4,y-4,8,8,ink);
    if (w >= 535) text(merge,y-29,"Mix",muted);
    if (!model.shared) return;
    const center = (rowRight+rowLeft)/2;
    const sharedW = 54;
    connect(w * .05,shared,center-sharedW,shared,muted,1.4);
    const turn = merge + Math.min(30,w*.034);
    stroke(`M${center + sharedW} ${shared}H${merge}Q${turn} ${shared} ${turn} ${shared - 18}V${y + 12}Q${turn} ${y} ${merge} ${y}`,muted,1.4);
    rect(w*.05-2.5,shared-2.5,5,5,muted);
    text(center,shared,"Shared expert",muted);
  }
  function update() {
    const after = token.layers[layer+1];
    const pitch = Math.min(11,w * .272 / model.columns,h / (model.rows + 9));
    const y = mid - 10;
    const xs = [w*.16,w*.84];
    const gap = Math.min(step, w / 27);
    const left = w*.36, right = w*.64;
    const labelY = y+pitch*model.rows/2+24;
    [current, after].forEach((slice,i) => {
      const cx = xs[i];
      const experts = slice?.experts;
      const cols = experts?.length ? model.columns : 10;
      grid(cx,y,cols,model.rows,pitch,experts?.length ? edge : muted,experts);
      text(cx,labelY,slice ? `Layer ${slice.layer + 1}` : "Output",muted);
      for (let k = 0; k < streams; k++) {
        connect(cx + (i ? -1 : 1)*cols*pitch/2,y+(k - centerLane)*gap*.46,i ? right : left,y+(k - centerLane)*gap,accent,1.3);
      }
    });
    text(w/2,y-Math.max(36, gap*1.5+24),compact?"State":"Updated state",accent);
    rail(left,right,y,gap);
    arrow(w/2, y + Math.max(38,gap*1.5+22),ink);
  }
  [() => inputOrOutput(false), memory, routing, update, () => inputOrOutput(true)][page]();
  const focused = svg.contains(document.activeElement) ? document.activeElement.dataset.rank : undefined;
  const interactive = page === 2 && current.experts.length > 0;
  svg.setAttribute("viewBox",`0 0 ${w} ${h}`);
  svg.setAttribute("aria-hidden", String(!interactive));
  svg.replaceChildren(fragment);
  if (focused !== undefined) svg.querySelector(`[data-rank="${focused}"]`)?.focus({ preventScroll: true });
}

export function createLesson({ el, signal, onLayer, onExpert, onNextToken, onClose }) {
  const svg = el("lesson-graphic");
  const steps = [...el("lesson-steps").children];
  let page = 0, state;
  function render() {
    if (!state) return;
    const { layer, model, input, token, hasNext } = state;
    const [title, body] = explain(page,state);
    el("lesson-title").textContent = title;
    el("lesson-body").textContent = body;
    el("lesson-in").textContent = input;
    el("lesson-prefix").textContent = state.prefix;
    el("lesson-prefix").hidden = !state.prefix;
    el("lesson-out").textContent = piece(token.text);
    el("lesson-kind").textContent = `L${layer + 1} of ${model.nLayer}`;
    el("lesson-layer").hidden = page === 0 || page === 4;
    el("earlier").disabled = layer === 0;
    el("later").disabled = layer === model.nLayer - 1;
    el("lesson-prev").disabled = page === 0;
    el("lesson-action").textContent = page !== 4 ? "Next" : hasNext ? "Next token" : "Done";
    for (const [i,button] of steps.entries()) {
      if (i === page) button.setAttribute("aria-current","step");
      else button.removeAttribute("aria-current");
    }
    illustrate(svg, page, state);
  }
  function choose(index) {
    page = index;
    render();
    el("replay").scrollTop = 0;
  }
  steps.forEach((button,i) => button.addEventListener("click", () => choose(i)));
  const resize = new ResizeObserver(() => {
    if (state) requestAnimationFrame(() => {
      if (state) illustrate(svg, page, state);
    });
  });
  resize.observe(svg);
  signal.addEventListener("abort", () => {
    state = null;
    resize.disconnect();
  }, { once: true });
  svg.addEventListener("click", (event) => {
    const row = event.target.closest("[data-rank]");
    if (row) onExpert(Number(row.dataset.rank));
  });
  svg.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const row = event.target.closest("[data-rank]");
    if (!row) return;
    event.preventDefault();
    if (!event.repeat) onExpert(Number(row.dataset.rank));
  });
  el("earlier").onclick = () => onLayer(-1);
  el("later").onclick = () => onLayer(1);
  el("lesson-prev").onclick = () => choose(Math.max(0,page - 1));
  el("lesson-next").onclick = () => {
    if (page < 4) choose(page + 1);
    else if (state.hasNext) {
      page = 0;
      onNextToken();
    } else onClose();
  };
  el("lesson-close").onclick = onClose;
  return {
    update(next) {
      if (!state) page = 0;
      state = next;
      render();
    },
    close() { state = null; },
  };
}
