// Cables of an sd-topo board. The board lays its nodes out in rows with CSS; this reads where the ports and
// uplinks ended up and draws one right-angled cable per link in the gutters between the rows.
//
//   <div class="sd-topo"><svg class="sd-topo-cables" data-drawn aria-hidden="true"></svg> rows… </div>
//   [data-spot="id"] a node or zone · [data-port="node:port"] a socket · [data-up="id"] where a node's uplink lands
//
// link: { id, from: "node:port" | "node", to, speed, kind, state, nets: [color], flow: -1 | 0 | 1, weight, label, on, off }
// A link goes down to the uplink of `to`. With `side` it runs level to the neighbour on its right, and `arrow`
// ("end" | "start") says which way it points. With `back` it returns up the trunk on the board's right edge and
// enters `to` from the right (the board needs data-trunk). Links with `bus` share one lane into `to`.

const NS = "http://www.w3.org/2000/svg";
const BEND = 4;
const LANE = 12;
const GUTTER_PAD = 12;
const LABEL_CHAR = 5.5;
const PACKET_SPEED = 360;
const TRUNK_PAD = 12;
const TRUNK_LANE = 8;
const TRUNK_ENTRY = 46;

const el = (name, attrs, parent) => {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) node.setAttribute(k, v === true ? "" : v);
  parent?.append(node);
  return node;
};

function boxOf(node, board) {
  let x = 0;
  let y = 0;
  for (let n = node; n && n !== board; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight, r: x + node.offsetWidth, b: y + node.offsetHeight };
}

function pathOf(points) {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i += 1) {
    const [x, y] = points[i];
    const next = points[i + 1];
    if (!next) {
      d += `L${x} ${y}`;
      break;
    }
    const [px, py] = points[i - 1];
    const r = Math.min(BEND, Math.hypot(x - px, y - py) / 2, Math.hypot(next[0] - x, next[1] - y) / 2);
    const from = [x - Math.sign(x - px) * r, y - Math.sign(y - py) * r];
    const to = [x + Math.sign(next[0] - x) * r, y + Math.sign(next[1] - y) * r];
    d += `L${from[0]} ${from[1]}Q${x} ${y} ${to[0]} ${to[1]}`;
  }
  return d;
}

const headOf = (x, y, dir) => `M${x - dir * 6} ${y - 4}L${x} ${y}L${x - dir * 6} ${y + 4}`;

const speedWidth = (gbit) => (gbit >= 100 ? 6 : gbit >= 10 ? 4 : gbit >= 2.5 ? 3 : gbit >= 1 ? 2 : 1.25);

function ends(board, link) {
  const find = (sel) => board.querySelector(sel);
  const [node, port] = link.from.split(":");
  const source = find(`[data-spot="${CSS.escape(node)}"]`);
  const socket = port ? find(`[data-port="${CSS.escape(link.from)}"]`) : source;
  const target = find(link.side || link.back ? `[data-spot="${CSS.escape(link.to)}"]` : `[data-up="${CSS.escape(link.to)}"]`);
  if (!source || !socket || !target) return null;
  const row = source.closest(".sd-topo-row");
  const band = row.nextElementSibling ? null : row.parentElement.closest(".sd-topo-top");
  return { a: boxOf(socket, board), b: boxOf(target, board), row: band ?? row };
}

function lanes(routes) {
  const groups = new Map();
  for (const r of routes) {
    if (!r.back && Math.abs(r.x2 - r.x1) < 1) continue;
    const key = r.back ? `back:${r.link.id}` : r.link.bus ? `bus:${r.link.to}` : r.link.from;
    const g = groups.get(key) ?? { x1: r.x1, to: [], routes: [], back: Boolean(r.back) };
    g.to.push(r.x2);
    g.routes.push(r);
    groups.set(key, g);
  }
  const list = [...groups.values()].map((g) => ({ ...g, left: !g.back && g.to.reduce((s, x) => s + x, 0) / g.to.length < g.x1 }));
  const rightward = (p, q) => q.x1 - p.x1;
  const order = [
    ...list.filter((g) => g.left).sort((p, q) => p.x1 - q.x1),
    ...list.filter((g) => !g.left && !g.back).sort(rightward),
    ...list.filter((g) => g.back).sort(rightward),
  ];
  order.forEach((g, i) => { for (const r of g.routes) r.lane = i; });
  return order.length;
}

function trunk(board, routes) {
  const backs = routes.filter((r) => r.back).sort((p, q) => p.top - q.top || q.x1 - p.x1);
  const edge = board.offsetWidth - TRUNK_PAD;
  backs.forEach((r, i) => {
    const out = backs.length - 1 - i;
    r.trunk = edge - out * TRUNK_LANE;
    r.enter = Math.round(r.target.y + TRUNK_ENTRY + out * TRUNK_LANE);
  });
}

/**
 * Draw every link. `links` may carry what the page decided: `on` lights a cable, `off` quiets it,
 * `nets` (colors) splits it into one stripe a network, `flow` and `weight` draw the traffic on it.
 */
export function drawCables(board, links) {
  const svg = board.querySelector(".sd-topo-cables");
  if (!svg) return;
  const routes = [];
  for (const link of links) {
    const at = ends(board, link);
    if (!at) continue;
    if (link.side) {
      const y = Math.round(Math.max(at.b.y + 12, Math.min(at.a.y + at.a.h / 2, at.b.b - 12)));
      const head = link.arrow === "end" ? [at.b.x, y, 1] : link.arrow === "start" ? [at.a.r, y, -1] : null;
      routes.push({ link, side: true, head, points: () => [[at.a.r, y], [at.b.x, y]], mid: [(at.a.r + at.b.x) / 2, y], fits: at.b.x - at.a.r > (link.label ?? "").length * LABEL_CHAR + 8 });
      continue;
    }
    const rowBox = boxOf(at.row, board);
    const from = { link, gutter: at.row, top: rowBox.b, x1: Math.round(at.a.x + at.a.w / 2), y1: at.a.b - 2 };
    if (link.back) routes.push({ ...from, back: true, x2: Infinity, target: at.b, room: Infinity });
    else routes.push({ ...from, x2: Math.round(at.b.x + at.b.w / 2), y2: at.b.y + 1, room: at.b.y - rowBox.b });
  }
  trunk(board, routes);
  for (const gutter of new Set(routes.filter((r) => !r.side).map((r) => r.gutter))) {
    const mine = routes.filter((r) => r.gutter === gutter);
    const count = lanes(mine);
    const room = Math.min(...mine.map((r) => r.room));
    const step = Number.isFinite(room) ? Math.min(LANE, Math.max(4, (room - GUTTER_PAD * 2) / Math.max(1, count - 1))) : LANE;
    for (const r of mine) {
      const laneY = Math.round(r.top + GUTTER_PAD + (r.lane ?? 0) * step);
      const turn = Math.sign(r.x2 - r.x1);
      if (r.back) {
        r.head = [r.target.r + 1, r.enter, -1];
        r.points = () => [[r.x1, r.y1], [r.x1, laneY], [r.trunk, laneY], [r.trunk, r.enter], [r.target.r + 1, r.enter]];
      } else {
        r.points = (d = 0) => (turn === 0 ? [[r.x1 + d, r.y1], [r.x2 + d, r.y2]] : [[r.x1 + d, r.y1], [r.x1 + d, laneY - turn * d], [r.x2 + d, laneY - turn * d], [r.x2 + d, r.y2]]);
      }
    }
  }
  const drawn = JSON.stringify(routes.map((r) => [r.link, r.points(0)]));
  if (svg.drawn === drawn) return;
  svg.drawn = drawn;
  svg.replaceChildren();
  for (const r of routes) {
    const { link } = r;
    const g = el("g", { class: "sd-cable", "data-link": link.id, "data-kind": link.kind, "data-state": link.state ?? "up", "data-on": link.on, "data-off": link.off }, svg);
    const w = link.weight ?? speedWidth(link.speed);
    const d = pathOf(r.points(0));
    const striped = !r.back && link.nets?.length > 1;
    if (link.nets?.length) {
      const n = striped ? link.nets.length : 1;
      const each = striped ? 2 : w;
      link.nets.slice(0, n).forEach((color, i) => el("path", { class: "sd-cable-net", d: pathOf(r.points(r.side ? 0 : (i - (n - 1) / 2) * 4)), transform: r.side && n > 1 ? `translate(0 ${(i - (n - 1) / 2) * 4})` : null, style: `--w: ${each}; --net: ${color}` }, g));
    } else {
      el("path", { class: "sd-cable-line", d, style: `--w: ${w}` }, g);
      if (link.kind === "direct") el("path", { class: "sd-cable-core", d, style: `--w: ${Math.max(1, w - 4)}` }, g);
    }
    if (r.head) el("path", { class: `${link.nets?.length ? "sd-cable-net" : "sd-cable-line"} sd-cable-head`, d: headOf(...r.head), style: `--w: 1.5${link.nets?.length ? `; --net: ${link.nets[0]}` : ""}` }, g);
    if (link.flow) el("path", { class: "sd-cable-flow", d, "data-back": link.flow < 0, style: `--w: ${Math.max(1, w - 2)}` }, g);
    if (r.side && link.label && r.fits) el("text", { class: "sd-cable-label", x: r.mid[0], y: r.mid[1] - 10, "text-anchor": "middle" }, g).textContent = link.label;
    el("path", { class: "sd-cable-hit", d, "data-pick": `link:${link.id}` }, g);
  }
}

/** One square travels a cable once, for one thing that really moved. `back` sends it against the way the cable was drawn. */
export function sendPacket(board, id, { delay = 0, back = false } = {}) {
  const path = board.querySelector(`.sd-cable[data-link="${CSS.escape(id)}"] > .sd-cable-hit`);
  if (!path || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ms = Math.max(500, Math.round((path.getTotalLength() / PACKET_SPEED) * 1000));
  const packet = el("rect", { class: "sd-cable-packet", x: -3.5, y: -3.5, width: 7, height: 7, "data-back": back, style: `offset-path: path("${path.getAttribute("d")}"); animation-duration: ${ms}ms; animation-delay: ${delay}ms` }, path.ownerSVGElement);
  packet.addEventListener("animationend", () => packet.remove());
}
