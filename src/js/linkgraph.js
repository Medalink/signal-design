/**
 * Link graph: a network of who mentions, links to and is cited by one site:
 * a hub in the middle, clusters of links and citations around it and an outer
 * ring of mentions, with search, type and ring filters, pan, zoom and a
 * details readout. The mount draws the SVG and the controls; the CSS owns the
 * colors (series slots, so it follows data-chart-theme) and the states.
 *
 *   import { mountLinkGraph } from "signal-design/js";
 *   mountLinkGraph(el, {
 *     site: "meridian.edu",
 *     nodes: [{ id, label, type, ring: "link" | "cite" | "mention", weight }],
 *   });
 *
 * The layout is deterministic: one ring per relationship, nodes in the order
 * given, so clusters of a type stay together. Nodes answer the pointer; the
 * keyboard reaches them through the search field, whose first match is the
 * selection. Drag pans, the wheel and the buttons zoom.
 */

const SVG = "http://www.w3.org/2000/svg";
const TAU = Math.PI * 2;
const RINGS = { center: 0, link: 132, cite: 196, mention: 262 };
const RELATION = {
  link: "Links to us",
  cite: "Cited by us",
  mention: "Mentions us",
};
const DOT = { center: 16, link: 7, cite: 5, mention: 3 };

let counter = 0;

const el = (tag, attrs = {}, ...kids) => {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  for (const kid of kids) node.append(kid);
  return node;
};
const html = (tag, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const kid of kids) node.append(kid);
  return node;
};

/** One node's place: its ring, its order in it, and a deterministic jitter. */
function place(node, order, count) {
  const angle = -Math.PI / 2 + ((order + 0.5) * TAU) / count;
  const jitter = node.ring === "mention" ? (((order * 37) % 23) - 11) : 0;
  const radius = RINGS[node.ring] + jitter;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, angle };
}

export function mountLinkGraph(root, data) {
  const id = `sd-linkgraph-${++counter}`;
  const center = { id: data.site, label: data.site, type: "This site", ring: "center", weight: 0 };
  const nodes = [center, ...data.nodes];
  const byRing = { link: [], cite: [], mention: [] };
  for (const node of data.nodes) byRing[node.ring].push(node);
  const pos = new Map();
  for (const [ring, list] of Object.entries(byRing)) list.forEach((node, i) => pos.set(node.id, place(node, i, list.length)));
  pos.set(center.id, { x: 0, y: 0, angle: -Math.PI / 2 });

  const typeCounts = new Map();
  for (const node of data.nodes) typeCounts.set(node.type, (typeCounts.get(node.type) ?? 0) + 1);

  const typeOn = new Set(typeCounts.keys());
  const ringOn = new Set(["link", "cite", "mention"]);
  let query = "";
  let selected = null;

  /* ---- the drawing ---- */
  const view = el("g", { class: "sd-linkgraph-view" });
  const edgeLayer = el("g", { class: "sd-linkgraph-edges" });
  const nodeLayer = el("g", { class: "sd-linkgraph-nodes" });
  const svg = el("svg", {
    class: "sd-linkgraph-svg",
    viewBox: "-300 -300 600 600",
    role: "group",
    "aria-label": `Link map: who mentions, links to and is cited by ${data.site}`,
  }, view);
  view.append(edgeLayer, nodeLayer);

  const edges = [];
  for (const node of data.nodes) {
    const p = pos.get(node.id);
    const width = node.ring === "link" ? 0.8 + node.weight * 0.7 : node.ring === "cite" ? 1.2 : 0.8;
    const line = el("line", {
      class: "sd-linkgraph-edge",
      "data-ring": node.ring,
      x1: 0, y1: 0, x2: p.x.toFixed(1), y2: p.y.toFixed(1),
      "stroke-width": width.toFixed(1),
      opacity: node.ring === "link" ? (0.35 + node.weight * 0.15).toFixed(2) : node.ring === "cite" ? 0.35 : 0.25,
    });
    edgeLayer.append(line);
    edges.push({ node, line });
  }

  const nodeEls = [];
  const drawNode = (node) => {
    const p = pos.get(node.id);
    const r = node.ring === "link" ? DOT.link + node.weight : DOT[node.ring];
    const g = el("g", { class: "sd-linkgraph-node", "data-k": node.id, "data-ring": node.ring, "data-type": node.type });
    g.append(el("circle", { class: "sd-linkgraph-hit", cx: p.x, cy: p.y, r: Math.max(12, r + 6) }));
    g.append(el("circle", { class: "sd-linkgraph-dot", cx: p.x, cy: p.y, r }));
    if (node.ring === "center" || node.ring === "link") {
      // The pill sits radially outside its dot, two depths alternating, so
      // neighbours never share a row with it.
      const w = node.label.length * 7.2 + 14;
      const depth = node.ring === "center" ? 40 : 22 + (nodeEls.length % 2) * 22;
      const cx = Math.cos(p.angle) * (RINGS[node.ring] + depth);
      const cy = Math.sin(p.angle) * (RINGS[node.ring] + depth);
      g.append(el("g", { class: "sd-linkgraph-label" },
        el("rect", { x: (cx - w / 2).toFixed(1), y: (cy - 9).toFixed(1), width: w.toFixed(0), height: 18 }),
        Object.assign(el("text", { x: cx.toFixed(1), y: (cy + 4).toFixed(1), "text-anchor": "middle" }), { textContent: node.label }),
      ));
    }
    nodeLayer.append(g);
    nodeEls.push({ node, g });
  };
  for (const node of data.nodes) drawNode(node);
  drawNode(center);

  /* ---- pan and zoom ---- */
  const cam = { x: 0, y: 0, k: 1 };
  const applyCam = () => view.setAttribute("transform", `translate(${cam.x} ${cam.y}) scale(${cam.k})`);
  const toView = (event) => {
    const pt = svg.createSVGPoint();
    pt.x = event.clientX;
    pt.y = event.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };
  const zoomAt = (p, factor) => {
    const k = Math.min(4, Math.max(0.5, cam.k * factor));
    cam.x = p.x - (p.x - cam.x) * (k / cam.k);
    cam.y = p.y - (p.y - cam.y) * (k / cam.k);
    cam.k = k;
    applyCam();
  };
  let dragged = false;
  let pan = null;
  let downNode = null;
  svg.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const p = toView(event);
    pan = { x: p.x, y: p.y, camX: cam.x, camY: cam.y };
    dragged = false;
    // The capture below would retarget the click to the svg, so the node is
    // remembered here and read back on pointerup.
    downNode = event.target.closest?.(".sd-linkgraph-node")?.getAttribute("data-k") ?? null;
    svg.setPointerCapture(event.pointerId);
    svg.setAttribute("data-panning", "");
  });
  svg.addEventListener("pointermove", (event) => {
    if (!pan) return;
    const p = toView(event);
    const dx = p.x - pan.x;
    const dy = p.y - pan.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) dragged = true;
    cam.x = pan.camX + dx;
    cam.y = pan.camY + dy;
    applyCam();
  });
  const endPan = (event) => {
    if (event?.type === "pointerup" && !dragged && downNode) select(downNode);
    pan = null;
    downNode = null;
    svg.removeAttribute("data-panning");
  };
  svg.addEventListener("pointerup", endPan);
  svg.addEventListener("pointercancel", endPan);
  svg.addEventListener("wheel", (event) => {
    event.preventDefault();
    zoomAt(toView(event), Math.exp(-event.deltaY * 0.0015));
  }, { passive: false });

  /* ---- the controls ---- */
  const search = html("input", { id, type: "search", placeholder: "eg. meridian", autocomplete: "off" });
  const searchField = html("div", { class: "sd-field" },
    html("label", { class: "sd-field-label", for: id, text: "Search sites" }),
    search,
  );

  const typeList = html("ul", { class: "sd-linkgraph-list", "aria-label": "Filter by type" });
  for (const [type, count] of typeCounts) {
    const box = html("input", { type: "checkbox", checked: "" });
    box.addEventListener("change", () => {
      if (box.checked) typeOn.add(type);
      else typeOn.delete(type);
      apply();
    });
    typeList.append(html("li", {},
      html("label", { class: "sd-check" }, box, html("span", { class: "sd-check-text", text: type }), html("b", { text: String(count) })),
    ));
  }

  const ringList = html("ul", { class: "sd-linkgraph-list", "aria-label": "Show" });
  for (const ring of ["mention", "link", "cite"]) {
    const box = html("input", { type: "checkbox", checked: "" });
    box.addEventListener("change", () => {
      if (box.checked) ringOn.add(ring);
      else ringOn.delete(ring);
      apply();
    });
    ringList.append(html("li", {},
      html("label", { class: "sd-check" }, box, html("i", { class: "sd-linkgraph-dot", "data-ring": ring }), html("span", { class: "sd-check-text", text: RELATION[ring] })),
    ));
  }

  const detail = html("div", { class: "sd-linkgraph-detail", role: "status" });
  const hint = () => {
    detail.replaceChildren(html("p", { class: "sd-subtle text-sm", text: "Click a site for details. Drag to pan, scroll or pinch to zoom." }));
  };

  const zoomButton = (icon, label, run) => {
    const button = html("button", { class: "sd-btn sd-btn-sm sd-btn-icon", type: "button", "data-icon": icon, "aria-label": label });
    button.addEventListener("click", run);
    return button;
  };
  const zoomBox = html("div", { class: "sd-linkgraph-zoom" },
    zoomButton("plus", "Zoom in", () => zoomAt({ x: 0, y: 0 }, 1.25)),
    zoomButton("minus", "Zoom out", () => zoomAt({ x: 0, y: 0 }, 0.8)),
    zoomButton("undo", "Reset view", () => {
      cam.x = 0;
      cam.y = 0;
      cam.k = 1;
      applyCam();
    }),
  );

  const key = html("div", { class: "sd-linkgraph-key", "aria-hidden": "true" },
    html("span", {}, html("i"), "One site"),
    html("span", {}, html("i", { "data-line": "", style: "--w: 1" }), "1 link"),
    html("span", {}, html("i", { "data-line": "", style: "--w: 3" }), "3 links"),
  );

  const canvas = html("div", { class: "sd-linkgraph-canvas" }, svg, key, zoomBox);
  const side = html("aside", { class: "sd-linkgraph-side" },
    searchField,
    html("div", {}, html("p", { class: "sd-label", text: "Filter by type" }), typeList),
    html("div", {}, html("p", { class: "sd-label", text: "Show" }), ringList),
    detail,
  );
  // The figure keeps its own chrome (a title bar); only the body is the mount's.
  const body = html("div", { class: "sd-linkgraph-body" }, canvas, side);
  const old = root.querySelector(":scope > .sd-linkgraph-body");
  if (old) old.replaceWith(body);
  else root.append(body);

  /* ---- state ---- */
  const label = (node) => node.label;
  function select(id) {
    selected = id;
    apply();
  }
  function apply() {
    const q = query.trim().toLowerCase();
    for (const { node, g } of nodeEls) {
      const off = node.ring !== "center" && (!ringOn.has(node.ring) || !typeOn.has(node.type));
      g.toggleAttribute("data-off", off);
      g.toggleAttribute("data-dim", !!q && !label(node).toLowerCase().includes(q));
      g.toggleAttribute("data-selected", selected === node.id);
    }
    for (const { node, line } of edges) {
      line.toggleAttribute("data-off", node.ring !== "center" && (!ringOn.has(node.ring) || !typeOn.has(node.type)));
    }
    if (selected) {
      const node = nodes.find((n) => n.id === selected);
      const rows = [["Site", node.label], ["Type", node.type], ["Relationship", RELATION[node.ring]]];
      if (node.weight) rows.push(["Links", String(node.weight)]);
      const dl = html("dl", { class: "sd-kv sd-kv-plain" });
      for (const [k, v] of rows) dl.append(html("dt", { text: k }), html("dd", { text: v }));
      detail.replaceChildren(dl);
    } else {
      hint();
    }
  }
  search.addEventListener("input", () => {
    query = search.value;
    apply();
  });
  search.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const q = query.trim().toLowerCase();
    const hit = data.nodes.find((n) => ringOn.has(n.ring) && typeOn.has(n.type) && label(n).toLowerCase().includes(q));
    if (hit) select(hit.id);
  });

  apply();
  return {
    destroy() {
      root.querySelector(":scope > .sd-linkgraph-body")?.remove();
    },
  };
}