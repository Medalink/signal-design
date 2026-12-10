// The home network of the Control plane example: what is plugged into what, at which speed, on which network.
// Every address, port, count and rate here is made up for the example.
// A machine's id matches MACHINES in data.js, so its mode, heat and load come from there.

/** `role` is the signal role a network borrows as its own color in the Networks lens. */
export const NETS = [
  { id: "home", name: "Home", tag: "untagged", cidr: "10.20.0.0/24", rule: "Trusted. Machines, storage and the hub", role: "accent" },
  { id: "things", name: "Things", tag: "VLAN 30", cidr: "10.20.30.0/24", rule: "Hubs and cameras, behind the content filter", role: "extra" },
  { id: "embers", name: "Embers", tag: "VLAN 70", cidr: "10.20.70.0/24", rule: "Leaves only through its allow list", role: "warning" },
  { id: "mesh", name: "Mesh", tag: "overlay", cidr: "10.99.0.0/16", rule: "A server answers on its listed ports only", role: "success" },
  { id: "wan", name: "WAN", tag: "public", cidr: "IPv4 and IPv6", rule: "Inbound denied, no port forward", role: "danger" },
];

/**
 * kind: internet | gateway | switch | ap | machine | nas | hub | iot | cloud | phone.
 * ports: the sockets on the bottom edge, in order. A port with `up` is the uplink; one no link names is free.
 * services and radios are rows inside the node: [name, detail, tone].
 * report: [how Aerie hears about it, seconds since the last report].
 */
export const NODES = [
  { id: "internet", kind: "internet", role: "fiber", icon: "globe", spec: "2 Gbit down, 1 Gbit up", addr: "Public IPv4 and IPv6", nets: ["wan"], report: ["Read from the gateway", 18] },
  { id: "relay", kind: "cloud", role: "rented server", icon: "building", spec: "Rented, Frankfurt", addr: "One UDP port public", nets: ["wan", "mesh"], report: ["Tracer", 12] },
  { id: "Nimbus pods", kind: "cloud", role: "rented runners", icon: "container", spec: "9 of 12 pods", addr: "Takes public code only", nets: ["wan"], report: ["Usage API", 240] },
  { id: "Lumen cloud", kind: "cloud", role: "AI provider", icon: "sparkle", spec: "4 accounts through the proxy", addr: "Reached by finch only", nets: ["wan"], report: ["Proxy log", 6] },
  {
    id: "gate", kind: "gateway", role: "gateway", icon: "shield-check", spec: "10G gateway, inspects 2.2 Gbit", health: "1 block this week, not hostile", addr: "10.20.0.1", nets: ["home", "things", "embers", "wan"], report: ["Polled every 30 s", 18],
    ports: [{ n: "WAN 1", up: true }, { n: "WAN 2" }, { n: "1" }, { n: "2" }, { n: "3" }, { n: "4" }, { n: "10G" }],
    services: [["Addresses and names", "One scope a network", null], ["Intrusion prevention", "Block mode, 1 block this week", "success"], ["Port forwards", "None open", "success"], ["Content filter", "Home and Things", null], ["Mesh router", "3 servers, 6 devices", null]],
  },
  {
    id: "core", kind: "switch", role: "core switch", icon: "sliders", spec: "8 ports at 10G", addr: "10.20.0.2", nets: ["home", "things", "embers"], report: ["Read from the gateway", 18],
    ports: [{ n: "1" }, { n: "2" }, { n: "3" }, { n: "4" }, { n: "5" }, { n: "6" }, { n: "7" }, { n: "8", up: true }],
  },
  {
    id: "bench", kind: "switch", role: "bench switch", icon: "sliders", spec: "8 ports at 2.5G, PoE, 1 SFP+", addr: "10.20.0.3", nets: ["home", "things"], report: ["Read from the gateway", 18],
    ports: [{ n: "1" }, { n: "2" }, { n: "3" }, { n: "4" }, { n: "5" }, { n: "6" }, { n: "7" }, { n: "8" }, { n: "SFP+", up: true }],
  },
  { id: "ember-1", kind: "machine", role: "local AI", icon: "sparkle", addr: "10.20.70.21", nets: ["embers"], report: ["Tracer", 9], services: [["Allow list", "Default deny, 9 hosts allowed", "success"], ["Model engine", "Behind the proxy only", null]] },
  { id: "ember-2", kind: "machine", role: "local AI", icon: "sparkle", addr: "10.20.70.22", nets: ["embers"], report: ["Tracer through ember-1", 14] },
  { id: "Vault", kind: "nas", role: "storage", icon: "database", spec: "8 bays, 4 disks in two mirrors", addr: "10.20.0.20", nets: ["home"], report: ["Share check from 4 machines", 22], services: [["Shared folder", "Mounted on 4 machines", "success"], ["Sealed backup", "01:30, drill passed 4 days ago", "success"]] },
  { id: "kestrel", kind: "machine", role: "workstation", icon: "desktop", addr: "10.20.0.31", nets: ["home", "mesh"], report: ["Tracer", 8] },
  { id: "heron", kind: "machine", role: "builder", icon: "terminal", addr: "10.20.0.32", nets: ["home", "mesh"], report: ["Tracer", 11] },
  {
    id: "ap-hall", kind: "ap", role: "Wi-Fi", icon: "megaphone", spec: "4 access points, one wired", health: "Channel 11 is 78% busy at ap-loft", addr: "10.20.0.4", nets: ["home", "things"], report: ["Read from the gateway", 18],
    radios: [["ap-hall", "Wired, channel 44", 19], ["ap-study", "Meshed, channel 44", 58], ["ap-porch", "Meshed, channel 149", 31], ["ap-loft", "Meshed, channel 11", 78]],
    ports: [{ n: "5 GHz" }, { n: "2.4 GHz" }],
  },
  { id: "finch", kind: "hub", role: "hub", icon: "home", addr: "10.20.0.40", nets: ["home", "mesh"], report: ["Receives 7 tracers", 0], services: [["AI proxy", "4 accounts, 2 Embers", "success"], ["Aerie", "This page", "success"], ["Courier", "Release downloads", "success"], ["Device gateway", "Phones and simulators", "success"], ["Sealed repos", "Kept off the git host", "success"]] },
  { id: "home hub", kind: "iot", role: "", icon: "bulb", spec: "6 cameras, 22 switches", addr: "10.20.30.11", nets: ["things"], report: ["Read from the gateway", 18] },
  { id: "wren", kind: "machine", role: "laptop", icon: "desktop", addr: "10.20.0.51", nets: ["home", "mesh"], report: ["Tracer", 37], ports: [{ n: "Wi-Fi", up: true }, { n: "dock", down: "no carrier" }] },
  { id: "phone", kind: "phone", role: "the owner's phone", icon: "phone", spec: "On the device gateway", addr: "10.20.0.62", nets: ["home", "mesh"], report: ["Read from the gateway", 18] },
];

/** The board, top to bottom: the spine from the internet to the core switch, what sits outside the home beside it, then the rows under the core. A zone is a named ground with nodes on it. */
export const SPINE = ["internet", "gate", "core"];
export const OUTSIDE = { zone: "outside", title: "Outside the home", meta: "Over the internet and the mesh", nodes: ["relay", "Nimbus pods", "Lumen cloud"] };
export const ROWS = [
  ["bench", { zone: "embers", title: "Embers", meta: "VLAN 70, out through the allow list", nodes: ["ember-1", "ember-2"] }, "Vault"],
  ["kestrel", "heron", "ap-hall", "finch", { zone: "things", title: "Things", meta: "VLAN 30", nodes: ["home hub"] }],
  [{ zone: "wifi", title: "On Wi-Fi", meta: "4 access points", nodes: ["wren", "phone"] }],
];
const zoneOf = (id) => [OUTSIDE, ...ROWS.flat()].find((z) => z.nodes?.includes(id))?.zone;

/**
 * from: "node:port", or a node for a link that leaves its bottom edge. to: the node whose uplink it is.
 * speed in Gbit. kind: trunk (several networks) | access | wifi | direct (side by side) | internet (not a cable).
 * mbps is the traffic now, out of `from` and into it.
 */
export const LINKS = [
  { id: "wan", from: "internet", to: "gate", speed: 2, kind: "access", nets: ["wan"], mbps: [340, 120], via: "WAN 1" },
  { id: "outside", from: "internet", to: "outside", speed: 2, kind: "internet", side: true, nets: ["wan", "mesh"], mbps: [52, 131] },
  { id: "gate-core", from: "gate:10G", to: "core", speed: 10, kind: "trunk", nets: ["home", "things", "embers"], mbps: [366, 141], via: "port 8" },
  { id: "core-bench", from: "core:2", to: "bench", speed: 10, kind: "trunk", nets: ["home", "things"], mbps: [118, 655], via: "SFP+" },
  { id: "core-ember-1", from: "core:4", to: "ember-1", speed: 10, kind: "access", nets: ["embers"], mbps: [47, 29] },
  { id: "core-ember-2", from: "core:5", to: "ember-2", speed: 10, kind: "access", nets: ["embers"], mbps: [31, 18] },
  { id: "core-vault", from: "core:7", to: "Vault", speed: 2.5, kind: "access", nets: ["home"], mbps: [640, 12] },
  { id: "embers", from: "ember-1", to: "ember-2", speed: 100, kind: "direct", side: true, nets: ["embers"], mbps: [3100, 2900], label: "Direct, 100G" },
  { id: "bench-kestrel", from: "bench:1", to: "kestrel", speed: 2.5, kind: "access", nets: ["home"], mbps: [14, 640] },
  { id: "bench-heron", from: "bench:3", to: "heron", speed: 2.5, kind: "access", nets: ["home"], mbps: [212, 44] },
  { id: "bench-ap", from: "bench:4", to: "ap-hall", speed: 2.5, kind: "trunk", nets: ["home", "things"], mbps: [61, 9], poe: true },
  { id: "bench-finch", from: "bench:6", to: "finch", speed: 1, kind: "access", nets: ["home"], mbps: [88, 141] },
  { id: "bench-hub", from: "bench:8", to: "home hub", speed: 1, kind: "access", nets: ["things"], mbps: [0.4, 9], poe: true },
  { id: "wifi-wren", from: "ap-hall:5 GHz", to: "wren", speed: 0.9, kind: "wifi", nets: ["home"], mbps: [3, 1], label: "Wi-Fi, 0.9G" },
  { id: "wifi-phone", from: "ap-hall:5 GHz", to: "phone", speed: 0.6, kind: "wifi", nets: ["home"], mbps: [1, 0.3], label: "Wi-Fi, 0.6G" },
];

export const WATCH = { blocked: 96, blockedBy: "the Things policy", threats: 0, newDevices: 0, since: "00:00" };

export const nodeOf = (id) => NODES.find((n) => n.id === id);
export const netOf = (id) => NETS.find((n) => n.id === id);
export const linkOf = (id) => LINKS.find((l) => l.id === id);
export const endOf = (ref) => ref.split(":")[0];
/** The link a node hangs from. A node on a zone that is reached as a whole hangs from the zone's link. */
export const uplinkOf = (id) => LINKS.find((l) => l.to === id && l.kind !== "direct") ?? LINKS.find((l) => l.to === zoneOf(id));
/** Every link between a node and the internet, nearest first. */
export function pathUp(id) {
  const out = [];
  for (let link = uplinkOf(id); link && out.length < 12; link = uplinkOf(endOf(link.from))) out.push(link);
  return out;
}
export const speedText = (gbit) => (gbit >= 1 ? `${gbit}G` : `${Math.round(gbit * 1000)}M`);
export const rateText = (mbps) => (mbps >= 1000 ? `${(mbps / 1000).toFixed(1)} Gbit` : mbps >= 10 ? `${Math.round(mbps)} Mbit` : `${mbps.toFixed(1)} Mbit`);
