// Markup for the parts of an sd-topo board, shared by the Flow and Network views. Each returns a string.
import "./topo.css";
import { esc, ic, tone } from "./parts.js";
import { redraw } from "./app.js";
import { drawCables } from "./topo.js";

/** A pick is "kind:id": what is pressed on the board. */
export const kindOf = (key) => key.slice(0, key.indexOf(":"));
export const idOf = (key) => key.slice(key.indexOf(":") + 1);
/** `lit` is { nodes, links } while something is pressed: what is on its path is on, the rest is off. */
export const mark = (lit, id) => (lit ? (lit.nodes.has(id) ? " data-on" : " data-off") : "");

/**
 * One socket. state: up | free | down | run | fail. `key` makes it a button that picks; `ref` is where a cable leaves.
 * `colors` draws one pip a network or machine under the socket; `peer` is the word under it.
 */
export function portHtml(p) {
  const pips = (p.colors ?? []).map((c) => `<i style="--net: ${c}"></i>`).join("");
  const inner = `<span class="sd-port-n">${esc(p.n)}</span><i class="sd-port-socket"></i> ${p.state === "free" ? `<span class="sd-sr-only">free</span>` : `<span class="sd-port-nets">${pips}</span><span class="sd-port-peer">${esc(p.peer ?? "")}</span>`}`;
  const ref = p.ref ? ` data-port="${esc(p.ref)}"` : "";
  if (!p.key) return `<span class="sd-port"${ref} data-state="${p.state}">${inner}</span>`;
  return `<button class="sd-port" type="button"${ref} data-state="${p.state}"${p.uplink ? " data-uplink" : ""}${p.lit ? " data-on" : ""} data-pick="${esc(p.key)}" aria-pressed="${Boolean(p.pressed)}" aria-label="${esc(p.label ?? (p.peer ? `${p.n} ${p.peer}` : `${p.n}`))}">${inner}</button>`;
}

/** Rows inside a node: [name, detail, tone]. A row without a tone has a hollow mark. */
export const rowsHtml = (list) => `<ul class="sd-node-rows">${list.map(([name, detail, t]) => `<li><span class="sd-dot"${t ? tone(t) : ' data-shape="hollow"'}></span><b>${esc(name)}</b><span>${esc(detail)}</span></li>`).join("")}</ul>`;

/** Live rows inside a node, one line each: { key, t, lead, text, end }. A row without a tone has a hollow mark. */
export const listHtml = (items) => `<ul class="sd-node-list">${items.map((x) => `<li data-key="${esc(x.key)}"><span class="sd-dot"${x.t ? tone(x.t) : ' data-shape="hollow"'}></span>${x.lead ? `<b>${esc(x.lead)}</b>` : ""}<span>${esc(x.text ?? "")}</span>${x.end ? `<i>${esc(x.end)}</i>` : ""}</li>`).join("")}</ul>`;
/** One square an agent. cells: [{ state: think | run | wait | fail | idle, beat }]. */
export const cellsHtml = (cells, label) => `<div class="sd-node-cells" role="img" aria-label="${esc(label)}">${cells.map((c) => `<i data-state="${c.state}"${c.beat ? " data-beat" : ""}></i>`).join("")}</div>`;

/**
 * One node. `up` is the label beside where its uplink lands; leave it out for a node no cable comes down to.
 * `read`, `cells` and `meters` are markup; `list` is for listHtml and `ports` for portHtml. `after` marks a
 * node a level cable arrives at, so the row leaves room for it.
 */
export function nodeHtml(n) {
  return `<article class="sd-node" data-spot="${esc(n.id)}" data-kind="${n.kind}"${n.after ? " data-after" : ""}${tone(n.t)}${n.mark ?? ""}>
    <header class="sd-node-head">
      <button class="sd-node-tab" type="button" data-pick="node:${esc(n.id)}" aria-pressed="${Boolean(n.pressed)}">${n.t ? `<span class="sd-dot"${tone(n.t)}></span>` : ""}${ic(n.icon)}<b>${esc(n.name ?? n.id)}</b>${n.role ? `<span>${esc(n.role)}</span>` : ""}</button>
      ${n.up == null ? "" : `<span class="sd-node-up"><i data-up="${esc(n.id)}"></i><span>${esc(n.up)}</span></span>`}
    </header>
    <div class="sd-node-body">
      ${n.spec ? `<p class="sd-node-spec">${esc(n.spec)}</p>` : ""}
      ${n.read ? `<p class="sd-node-read">${n.read}</p>` : ""}
      ${n.note ? `<p class="sd-node-note">${esc(n.note)}</p>` : ""}
      ${n.rows ? rowsHtml(n.rows) : ""}
      ${n.cells ?? ""}
      ${n.list?.length ? listHtml(n.list) : ""}
      ${n.meters ? `<div class="sd-node-meters">${n.meters}</div>` : ""}
      ${n.ports ? `<div class="sd-ports" role="group" aria-label="${esc(n.portsLabel ?? `Ports of ${n.name ?? n.id}`)}">${n.ports.map(portHtml).join("")}</div>` : ""}
    </div>
  </article>`;
}

/** How many cables turn in the gutter under a row of these ids: one lane a socket, a bus or a return. */
export function lanesUnder(ids, links) {
  const lanes = new Set();
  for (const l of links) if (!l.side && ids.includes(l.from.split(":")[0])) lanes.add(l.back ? l.id : l.bus ? `bus:${l.to}` : l.from);
  return lanes.size;
}

export const zoneHtml = ({ id, title, meta, inner }) => `<section class="sd-zone" data-spot="${esc(id)}" aria-label="${esc(title)}">
    <div class="sd-zone-nodes">${inner}</div>
    <p class="sd-zone-head"><b>${esc(title)}</b><span>${esc(meta)}</span></p>
  </section>`;
/** lay: "foot" stands the nodes on the row's bottom edge, "center" gathers them in the middle. `lanes` is how many cables turn under the row. */
export const rowHtml = (inner, lay, lanes) => `<div class="sd-topo-row"${lay ? ` data-lay="${lay}"` : ""}${lanes == null ? "" : ` style="--lanes: ${lanes}"`}>${inner}</div>`;

/** A list to press: networks, machines. items: [{ key, name, tag, line, rule, color, pressed }]. `across` lays it out in columns. */
export const keyHtml = ({ id, title, items, across }) => `<section class="sd-topo-panel" aria-labelledby="${id}">
    <h2 class="sd-label sd-label-strong" id="${id}">${esc(title)}</h2>
    <div class="sd-netkey"${across ? " data-across" : ""}>${items.map((x) => `<button class="sd-netkey-row" type="button" data-pick="${esc(x.key)}" aria-pressed="${Boolean(x.pressed)}" style="--net: ${x.color}">
      <i class="sd-netkey-pip"></i><b>${esc(x.name)}</b><span class="sd-netkey-tag">${esc(x.tag)}</span>${x.line ? `<span class="sd-netkey-cidr">${esc(x.line)}</span>` : ""}<span class="sd-netkey-rule">${esc(x.rule)}</span>
    </button>`).join("")}</div>
  </section>`;

/** A short piece of cable for a key. attrs go on the sd-cable group. */
export const sampleHtml = (attrs, w, extra = "") => `<svg class="sd-topo-sample" viewBox="0 0 44 12" aria-hidden="true"><g class="sd-cable"${attrs}><path class="sd-cable-line" d="M0 6H44" style="--w: ${w}"/>${extra}</g></svg>`;
export const portSample = (state) => `<span class="sd-port" data-state="${state}"><i class="sd-port-socket"></i></span>`;
/** The key of cables and ports. rows: [sample markup, text]. `across` lays it out in columns under a board. */
export const cableKeyHtml = ({ id, title, rows, across }) => `<section class="sd-topo-panel" aria-labelledby="${id}">
    <h2 class="sd-label sd-label-strong" id="${id}">${esc(title)}</h2>
    <dl class="sd-topo-key"${across ? " data-across" : ""}>${rows.map(([sample, text]) => `<div><dt>${sample}</dt><dd>${esc(text)}</dd></div>`).join("")}</dl>
  </section>`;

export const fact = (k, v) => (v ? `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>` : "");
export const factsHtml = (pairs) => `<dl class="sd-topo-facts">${pairs.filter(Boolean).map(([k, v]) => fact(k, v)).join("")}</dl>`;
export const pathHtml = (names, label) => `<ol class="sd-topo-path" aria-label="${esc(label)}">${names.map((x, i) => `<li>${i ? ic("arrow-right") : ""}${esc(x)}</li>`).join("")}</ol>`;
export const pickLink = (key, text, t) => `<button class="sd-btn-link" type="button" data-pick="${esc(key)}"${tone(t)}>${esc(text)}</button>`;
/** The card that says what is pressed. `clear` is the pick its Clear button drops. */
export const panelHtml = ({ title, sub, body, t, clear }) => `<section class="sd-topo-panel sd-topo-card"${tone(t)} aria-labelledby="sd-topo-pick-h">
    <div class="sd-topo-panel-head"><h2 class="sd-label sd-label-strong" id="sd-topo-pick-h">${esc(title)}</h2>${clear ? `<button class="sd-btn sd-btn-ghost sd-btn-sm" type="button" data-pick="${esc(clear)}">${ic("close")}Clear</button>` : ""}</div>
    ${sub ? `<p class="sd-topo-panel-sub">${esc(sub)}</p>` : ""}${body}
  </section>`;
export const lensSeg = (lenses, lens) => `<div class="sd-seg sd-seg-inline sd-seg-wrap max-w-full max-sm:[&>button]:px-2" role="group" aria-label="Lens">${lenses.map(([id, label, tip]) => `<button type="button" data-lens-set="${id}" aria-pressed="${lens === id}" data-sd-tip="${esc(tip)}" data-sd-tip-side="bottom">${label}</button>`).join("")}</div>`;

/**
 * The wiring every board shares: a press on a lens button or on anything with data-pick tells the view, which
 * draws again, and the cables follow the board whenever it changes size. `links()` returns what drawCables takes.
 */
export function boardOf({ setLens, togglePick, links }) {
  let host = null;
  let watch = null;
  const cables = () => {
    const el = host?.querySelector(".sd-topo");
    if (el) drawCables(el, links());
  };
  const press = (e) => {
    const lens = e.target.closest("[data-lens-set]");
    const target = e.target.closest("[data-pick]");
    if (lens) setLens(lens.dataset.lensSet);
    else if (target) togglePick(target.dataset.pick);
    else return;
    redraw();
  };
  return {
    wire(root) {
      host = root;
      root.onclick = press;
      watch ??= new ResizeObserver(cables);
      watch.disconnect();
      watch.observe(root.querySelector(".sd-topo"));
      cables();
    },
    leave() {
      watch?.disconnect();
      if (host) host.onclick = null;
    },
  };
}
