// The Devices lens of Flow: every device at once. Each is a node that says what runs on it now: its mode and
// heat, the agents on it, the parts of the flow it hosts and the jobs it is running. Cables are the hops
// between devices.
import { AGENTS, JOBS, PLACES as SPOTS, machineOf } from "./data.js";
import { DEVICE_LINKS, DEVICE_ROWS, NODES, endOf, placeOf } from "./flow-data.js";
import { esc, meterRow, modeBadge, tone } from "./parts.js";
import { idOf, lanesUnder, mark, nodeHtml, rowHtml } from "./topo-parts.js";

const JOBS_SHOWN = 3;
const heat = (m) => (m.temp >= m.tempLimit ? "danger" : m.temp >= m.tempLimit - 4 ? "warning" : null);
const homeOf = (id) => NODES.filter((n) => n.on[0] === id || (n.on.length <= 2 && n.on.includes(id)));
const spotOf = (id) => SPOTS.find((s) => s.id === id);

function lit(pick) {
  if (!pick) return null;
  const id = idOf(pick);
  const links = DEVICE_LINKS.filter((l) => endOf(l.from) === id || l.to === id);
  return { links: new Set(links.map((l) => l.id)), nodes: new Set([id, ...links.flatMap((l) => [endOf(l.from), l.to])]) };
}

function reading(machines) {
  if (!machines.length) return `<span>Rented and hosted, reached over the internet</span>`;
  return machines.map((m) => `<span class="sd-node-read-set">${machines.length > 1 ? `<span>${esc(m.id)}</span>` : ""}${modeBadge(m.max ? "max" : m.mode)}<span${tone(heat(m))}>${m.temp}°C</span><span>CPU ${m.cpu}%</span></span>`).join("");
}

function meters(place, machines, here) {
  if (machines.length === 1) {
    const [m] = machines;
    const [used, total] = m.slots;
    return `${meterRow("CPU", m.cpu, `${m.cpu}%`)}${total ? meterRow("Slots", (used / total) * 100, `${used} of ${total}`, { warn: null }) : ""}`;
  }
  return place.spots.map(spotOf).filter((s) => s.max).map((s) => {
    const n = here.filter((a) => a.place === s.id).length;
    return meterRow(s.name, (n / s.max) * 100, `${n} of ${s.max} ${s.unit}`, { warn: null });
  }).join("");
}

function device(id, { pick, on, nowOf, cellsOf }) {
  const place = placeOf(id);
  const machines = place.machines.map(machineOf);
  const here = AGENTS.filter((a) => place.spots.includes(a.place));
  const jobs = JOBS.filter((j) => place.jobs.includes(j.place));
  const running = jobs.filter((j) => j.state === "running");
  const up = DEVICE_LINKS.find((l) => l.to === id && !l.side && !l.back);
  const quiet = machines.find((m) => m.quiet != null);
  return nodeHtml({
    id, name: place.name, kind: "device", icon: place.icon, role: place.tag, pressed: pick === `node:${id}`, mark: mark(on, id),
    t: quiet ? "pending" : machines.map((m) => m.tone).find(Boolean) ?? null,
    after: DEVICE_LINKS.some((l) => l.side && l.to === id),
    up: up ? up.say : null,
    spec: `${here.length} agents here. ${running.length} jobs run, ${jobs.length - running.length} wait`,
    read: reading(machines),
    note: quiet ? `${quiet.id} sent no report. These numbers are old.` : machines.map((m) => m.fault).find(Boolean),
    cells: here.length ? cellsOf(here, `agents on ${place.name}`) : "",
    list: [
      ...homeOf(id).map((n) => ({ key: `${id}:${n.id}`, t: nowOf[n.id]().t, lead: n.name ?? n.id, text: nowOf[n.id]().spec })),
      ...running.slice(0, JOBS_SHOWN).map((j) => ({ key: `${id}:${j.id}`, t: "accent", lead: j.repo, text: j.name, end: j.value == null ? "running" : `${Math.round(j.value)}%` })),
    ],
    meters: meters(place, machines, here),
    ports: place.ports.map(([n, to]) => ({ ref: `${id}:${n}`, n, state: n === "ios" ? "down" : "up", peer: to })),
    portsLabel: `What leaves ${place.name}`,
  });
}

/** The board of the Devices lens. `nowOf` gives a flow part's live state and `cellsOf` draws agents as squares. */
export function devicesHtml(pick, { nowOf, cellsOf }) {
  const on = lit(pick);
  return `<div class="sd-topo" data-lens="devices" data-dense data-trunk>
    <svg class="sd-topo-cables" data-drawn aria-hidden="true"></svg>
    ${DEVICE_ROWS.map((row) => rowHtml(row.map((id) => device(id, { pick, on, nowOf, cellsOf })).join(""), null, lanesUnder(row, DEVICE_LINKS))).join("")}
  </div>`;
}

export function deviceCables(pick) {
  const on = lit(pick);
  return DEVICE_LINKS.map((l) => ({
    id: l.id, from: l.from, to: l.to, side: l.side, back: l.back, arrow: l.arrow, bus: l.bus, kind: "hop", state: "up", weight: 2,
    on: on?.links.has(l.id) || null,
    off: (on && !on.links.has(l.id)) || null,
    label: l.side ? l.say : "",
  }));
}
