// Network: the home network as a board. Every device is a node with its ports on its bottom edge, every link a
// cable whose weight is its speed. A lens changes what the cables and the readouts say; pressing a node, a port,
// a cable or a network lights its path to the internet.
import { MACHINES, NAS, machineOf } from "./data.js";
import { LINKS, NETS, NODES, OUTSIDE, ROWS, SPINE, WATCH, endOf, linkOf, netOf, nodeOf, pathUp, rateText, speedText, uplinkOf } from "./network-data.js";
import { esc, meterRow, modeBadge, pageHead, tone } from "./parts.js";
import { boardOf, cableKeyHtml, factsHtml, idOf, keyHtml, kindOf, lensSeg, mark, nodeHtml, panelHtml, pathHtml, pickLink, portSample, rowHtml, sampleHtml, zoneHtml } from "./topo-parts.js";

export const live = true;

const LENSES = [
  ["health", "Health", "What is wrong, in a signal color"],
  ["networks", "Networks", "Each network in a color of its own"],
  ["traffic", "Traffic", "What moves over each cable now"],
  ["reporting", "Reporting", "How Aerie hears from each device, and when it last did"],
];
let lens = "health";
let pick = null;

const netColor = (id) => `var(--sd-${netOf(id).role})`;
const linksFrom = (id) => LINKS.filter((l) => endOf(l.from) === id);
const [inOf, outOf] = [(link) => link.mbps[0], (link) => link.mbps[1]];

function lit() {
  if (!pick) return null;
  const id = idOf(pick);
  if (kindOf(pick) === "net") return { links: new Set(LINKS.filter((l) => l.nets.includes(id)).map((l) => l.id)), nodes: new Set(NODES.filter((n) => n.nets.includes(id)).map((n) => n.id)) };
  if (kindOf(pick) === "link") {
    const link = linkOf(id);
    return { links: new Set([id]), nodes: new Set([endOf(link.from), link.to, ...(link.to === OUTSIDE.zone ? OUTSIDE.nodes : [])]) };
  }
  const up = pathUp(id);
  const down = linksFrom(id);
  return { links: new Set([...up, ...down].map((l) => l.id)), nodes: new Set([id, ...up.map((l) => endOf(l.from)), ...down.map((l) => l.to)]) };
}

const heat = (m) => (m.temp >= m.tempLimit ? "danger" : m.temp >= m.tempLimit - 4 ? "warning" : null);
const toneOf = (n, m = machineOf(n.id)) => (m ? (m.quiet != null ? "pending" : m.tone) : n.tone) ?? null;

function healthLine(n, m) {
  if (m) return `${modeBadge(m.max ? "max" : m.mode)}<span${tone(heat(m))}>${m.temp}°C</span><span>CPU ${m.cpu}%</span>`;
  if (n.kind === "switch") return `<span>${linksFrom(n.id).length + 1} of ${n.ports.length} ports in use</span>`;
  if (n.kind === "nas") return `<span>${NAS.free} free, ${NAS.used}% used</span>`;
  return n.health ? `<span>${esc(n.health)}</span>` : "";
}
function reportLine(n) {
  const [how, age] = n.report;
  const when = age === 0 ? "" : age < 90 ? `${age} s ago` : `${Math.round(age / 60)} min ago`;
  return `<span class="sd-topo-report"><span class="sd-dot"${age <= 60 ? ' data-tone="success"' : ' data-shape="hollow"'}></span>${esc(how)}${when ? `, ${when}` : ""}</span>`;
}
function trafficLine(n) {
  const up = LINKS.find((l) => l.to === n.id && !l.side);
  if (n.kind === "internet") return `<span>${rateText(LINKS[0].mbps[0])} down</span><span>${rateText(LINKS[0].mbps[1])} up</span>`;
  return up ? `<span>${rateText(inOf(up))} in</span><span>${rateText(outOf(up))} out</span>` : "";
}
const netMarks = (nets) => nets.map((id) => `<span class="sd-net-mark" style="--net: ${netColor(id)}"><i></i>${esc(netOf(id).name)}</span>`).join("");
const READ = {
  health: healthLine,
  networks: (n) => `<span class="font-data">${esc(n.addr)}</span>${netMarks(n.nets)}`,
  traffic: trafficLine,
  reporting: reportLine,
};

function upLabel(link) {
  if (lens === "traffic") return inOf(link) >= outOf(link) ? `${rateText(inOf(link))} in` : `${rateText(outOf(link))} out`;
  return `${link.label ?? speedText(link.speed)}${link.via ? ` on ${link.via}` : ""}${link.poe ? " PoE" : ""}`;
}

function port(n, p, on) {
  const ref = `${n.id}:${p.n}`;
  const links = p.up ? [uplinkOf(n.id)] : LINKS.filter((l) => l.from === ref);
  if (p.down) return { n: p.n, state: "down", peer: p.down };
  if (!links.length) return { n: p.n, state: "free" };
  const [first] = links;
  const peer = p.up ? endOf(first.from) : links.length > 1 ? `${links.length} devices` : first.to;
  const key = links.length > 1 ? `node:${n.id}` : `link:${first.id}`;
  return {
    ref, n: p.n, state: "up", uplink: p.up, peer, key, pressed: pick === key,
    colors: [...new Set(links.flatMap((l) => l.nets))].map(netColor),
    lit: on && links.some((l) => on.links.has(l.id)),
    label: `Port ${p.n}, ${p.up ? "uplink to" : "to"} ${peer}, ${speedText(first.speed)}`,
  };
}

function node(id, on) {
  const n = nodeOf(id);
  const m = machineOf(id);
  const up = uplinkOf(id);
  return nodeHtml({
    id, kind: n.kind, icon: n.icon, role: n.role, t: toneOf(n, m), pressed: pick === `node:${id}`, mark: mark(on, id),
    up: up && !up.side ? upLabel(up) : null,
    spec: m ? `${m.profile.CPU}, ${m.profile.Memory}` : n.spec,
    read: READ[lens](n, m),
    note: lens === "health" ? (m?.quiet != null ? "No report. These numbers are old." : m?.fault) : null,
    rows: n.services,
    meters: n.radios?.map(([name, , busy]) => meterRow(name, busy, `${busy}% busy`, { warn: 70, crit: 95 })).join(""),
    ports: n.ports?.map((p) => port(n, p, on)),
  });
}

const zone = (z, on) => zoneHtml({ id: z.zone, title: z.title, meta: z.meta, inner: z.nodes.map((id) => node(id, on)).join("") });
const row = (items, on) => rowHtml(items.map((it) => (typeof it === "string" ? node(it, on) : zone(it, on))).join(""));

const netKey = () => keyHtml({ id: "cp-net-nets-h", title: "Networks", items: NETS.map((n) => ({ key: `net:${n.id}`, name: n.name, tag: n.tag, line: n.cidr, rule: n.rule, color: netColor(n.id), pressed: pick === `net:${n.id}` })) });
const cableKey = () => cableKeyHtml({ id: "cp-net-key-h", title: "Cables", rows: [
  [sampleHtml("", 4), "10G"],
  [sampleHtml("", 3), "2.5G"],
  [sampleHtml("", 2), "1G"],
  [sampleHtml(' data-kind="wifi"', 2), "Wi-Fi"],
  [sampleHtml(' data-kind="internet"', 2), "Over the internet"],
  [sampleHtml(' data-kind="direct"', 6, '<path class="sd-cable-core" d="M0 6H44" style="--w: 2"/>'), "Direct, machine to machine"],
  [sampleHtml(" data-on", 3), "On the path of what is pressed"],
  [portSample("up"), "A port in use"],
  [portSample("down"), "A port that lost its link"],
] });

const busiest = () => [...LINKS].sort((a, b) => Math.max(...b.mbps) - Math.max(...a.mbps)).find((l) => l.kind !== "direct");

function watching() {
  const top = busiest();
  const stale = [...NODES].sort((a, b) => b.report[1] - a.report[1])[0];
  const hot = MACHINES.filter((m) => m.tone === "danger" || m.tone === "warning");
  return panelHtml({ title: "Watching", body: factsHtml([
    ["Running hot", hot.length ? hot.map((m) => pickLink(`node:${m.id}`, `${m.id} ${m.temp}°C`, m.tone)).join(", ") : "Nothing"],
    ["Busiest cable", `${pickLink(`link:${top.id}`, `${endOf(top.from)} to ${top.to}`)}, ${rateText(Math.max(...top.mbps))}`],
    ["Blocked today", `${WATCH.blocked}, nearly all by ${esc(WATCH.blockedBy)}`],
    ["Intrusion blocks", `${WATCH.threats} today`],
    ["New devices", WATCH.newDevices ? String(WATCH.newDevices) : "None"],
    ["Oldest report", `${esc(stale.id)}, ${Math.round(stale.report[1] / 60)} min`],
  ]) });
}

function pickedNode(id) {
  const n = nodeOf(id);
  const m = machineOf(id);
  const up = pathUp(id);
  const slowest = up.length ? up.reduce((a, b) => (b.speed < a.speed ? b : a)) : null;
  return panelHtml({ title: id, sub: n.role, t: toneOf(n, m), clear: pick, body: `${up.length ? pathHtml([id, ...up.map((l) => endOf(l.from))], "Path to the internet") : ""}
    ${factsHtml([
      ["Address", `<span class="font-data">${esc(n.addr)}</span>`],
      ["Networks", n.nets.map((x) => esc(netOf(x).name)).join(", ")],
      slowest && ["Slowest hop", `${speedText(slowest.speed)}, ${esc(endOf(slowest.from))} to ${esc(slowest.to)}`],
      m && ["Now", `${m.max ? "max" : m.mode}, ${m.temp}°C, CPU ${m.cpu}%`],
      ["Reports", reportLine(n)],
    ])}
    ${m ? `<div class="sd-topo-panel-actions"><a class="sd-btn sd-btn-sm" href="#runners/${m.id}">Machine page</a><a class="sd-btn sd-btn-sm sd-btn-ghost" href="#work" data-jump="machine:${m.id}">Over time</a></div>` : ""}` });
}

const LINK_KINDS = { trunk: "Carries several networks, tagged", access: "Carries one network", wifi: "Wi-Fi, shared with every device on the channel", direct: "Machine to machine, never crosses a switch", internet: "Not a cable of ours" };
function pickedLink(id) {
  const link = linkOf(id);
  return panelHtml({ title: `${endOf(link.from)} to ${link.to}`, sub: LINK_KINDS[link.kind], clear: pick, body: factsHtml([
    ["Speed", `${link.label ?? speedText(link.speed)}${link.poe ? ", powers the device" : ""}`],
    ["Port", esc(link.from.includes(":") ? `${endOf(link.from)} ${idOf(link.from)}` : endOf(link.from))],
    ["Networks", link.nets.map((x) => esc(netOf(x).name)).join(", ")],
    ["Now", `${rateText(inOf(link))} to ${esc(link.to)}, ${rateText(outOf(link))} back`],
  ]) });
}

function pickedNet(id) {
  const net = netOf(id);
  const on = NODES.filter((n) => n.nets.includes(id));
  return panelHtml({ title: net.name, sub: net.rule, clear: pick, body: factsHtml([
    ["Range", `<span class="font-data">${esc(net.cidr)}</span>`],
    ["Tag", esc(net.tag)],
    ["Devices", `${on.length}: ${on.map((n) => pickLink(`node:${n.id}`, n.id)).join(", ")}`],
    ["Cables", String(LINKS.filter((l) => l.nets.includes(id)).length)],
  ]) });
}

const picked = () => (!pick ? watching() : kindOf(pick) === "node" ? pickedNode(idOf(pick)) : kindOf(pick) === "link" ? pickedLink(idOf(pick)) : pickedNet(idOf(pick)));

function headline() {
  const down = NODES.flatMap((n) => (n.ports ?? []).filter((p) => p.down).map((p) => `${n.id}'s ${p.n} port has ${p.down}`));
  const hot = MACHINES.filter((m) => m.tone === "danger" || m.tone === "warning").map((m) => `${m.id} is at ${m.temp}°C`);
  return [`${NODES.length} devices on ${LINKS.length} links.`, [...hot, ...down].map((s) => `${s}.`).join(" ")];
}

export function render() {
  const on = lit();
  const [display, faint] = headline();
  return `${pageHead(display, faint, lensSeg(LENSES, lens))}
  <div class="sd-topo-scroll">
    <div class="sd-topo" data-lens="${lens}"${lens === "networks" ? " data-colors" : ""}>
      <svg class="sd-topo-cables" data-drawn aria-hidden="true"></svg>
      <div class="sd-topo-top">
        <div class="sd-topo-side">${netKey()}${cableKey()}</div>
        <div class="sd-topo-spine">${SPINE.map((id) => row([id], on)).join("")}</div>
        <div class="sd-topo-side">${zone(OUTSIDE, on)}${picked()}</div>
      </div>
      ${ROWS.map((items) => row(items, on)).join("")}
    </div>
  </div>`;
}

const cableList = () => {
  const on = lit();
  return LINKS.map((l) => {
    const total = l.mbps[0] + l.mbps[1];
    return {
      id: l.id, from: l.from, to: l.to, side: l.side, speed: l.speed, kind: l.kind, state: l.state ?? "up",
      on: on?.links.has(l.id) || null,
      off: (on && !on.links.has(l.id)) || null,
      nets: lens === "networks" ? l.nets.map(netColor) : null,
      flow: lens === "traffic" ? (l.mbps[0] >= l.mbps[1] ? 1 : -1) : 0,
      weight: lens === "traffic" ? Math.min(7, 1 + Math.log10(total + 1) * 1.6) : undefined,
      label: l.side ? (lens === "traffic" ? rateText(total) : l.label ?? "") : "",
    };
  });
};

export const { wire, leave } = boardOf({ setLens: (id) => { lens = id; }, togglePick: (key) => { pick = pick === key ? null : key; }, links: cableList });
