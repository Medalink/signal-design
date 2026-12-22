import { normalize } from "./defense-feed.js";

export const sample = { id: "sample", label: "Sample feed" };
const hosts = ["web-1", "vault", "atlas"];
const networks = ["Home LAN", "Guest Wi-Fi", "Lab VLAN"];
const peers = ["203.0.113.9", "198.51.100.7", "192.0.2.28", "203.0.113.84", "192.0.2.61"];
const logs = [
  ["Firewall", [...networks, ...peers], [
    ["HTTPS allowed", "allowed"], ["SSH dropped", "blocked"], ["NTP allowed", "allowed"], ["SMB dropped", "blocked"],
  ]],
  ["Intrusion detection", peers, [
    ["TLS inspected", "clear"], ["Port sweep", "blocked"], ["Flow checked", "clear"], ["Policy match", "logged"],
  ]],
  ["Authentication", hosts, [
    ["SSH key accepted", "granted"], ["Session ended", "closed"], ["Backup login", "granted"], ["Token renewed", "granted"],
  ]],
  ["DNS", [...hosts, ...networks], [
    ["git.home", "local"], ["api.github.com", "cached"], ["nas.home", "local"], ["pool.ntp.org", "cached"],
  ]],
];
const checks = ["File integrity", "SSH keys only", "Firewall enabled", "Log shipping", "Updates", "Backups", "Disk encryption", "Clock sync"];

export function playSample({ onRecord, onStatus, signal }) {
  const start = performance.now();
  const base = new Date().setHours(8, 0, 0, 0);
  const now = () => base + (performance.now() - start) * 4;
  let seed = 826;
  const random = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
  };
  const send = (data) => onRecord(normalize(data, sample));
  function check(group, label, state) {
    send({ type: "check", id: group + ":" + label, group, label, state });
  }
  function event(i, at) {
    const [stream, subjects, messages] = logs[i % logs.length];
    const [title, status] = messages[random(messages.length)];
    send({ type: "event", at, stream, subject: subjects[random(subjects.length)], title, status });
  }
  function metrics() {
    for (const [name, value, unit] of [["Traffic", 20 + random(93), "Mb/s"], ["DNS queries", 8 + random(23), "/s"], ["Drops", random(9), "/s"]]) {
      send({ type: "metric", stream: "Firewall", name, value, unit });
    }
  }
  onStatus("live");
  for (const [kind, names] of [["host", hosts], ["network", networks], ["external", peers]]) {
    for (const id of names) send({ type: "node", kind, id });
  }
  for (const [i, from] of hosts.entries()) send({ type: "link", from, to: networks[i] });
  for (const group of [...hosts, "edge-fw", "resolver"]) {
    for (const label of checks) check(group, label, "pass");
  }
  const rules = { type: "doc", stream: "nftables", title: "nftables.conf", text: [
    "table inet filter {", "  chain input {", "    type filter hook input", "      priority 0;", "    policy drop;",
    "    ct state established accept", '    iif "lo" accept', "    tcp dport 443 accept", "  }", "}",
  ].join("\n") };
  send(rules);
  for (let i = 0; i < 48; i++) {
    event(i, base - (48 - i) * 500);
    metrics();
  }
  let tick = 0;
  const timer = setInterval(() => {
    const phase = tick % 240;
    if (tick && tick % 24 === 0) send(rules);
    if (phase === 0) check("vault", checks[0], "pass");
    if (phase === 60) check("vault", checks[0], "warn");
    if (phase === 120 || phase === 180) {
      const critical = phase === 180;
      check("vault", checks[0], "fail");
      send({ type: "event", at: now(), stream: "Intrusion detection", subject: "vault",
        title: critical ? "Unexpected change to authorized keys" : "File integrity mismatch on vault",
        severity: critical ? "critical" : "high", status: "alert" });
    } else {
      event(tick, now());
      if (random(3) === 0) event(tick + 1, now());
    }
    if (tick++ % 4 === 0) metrics();
  }, 250);
  signal.addEventListener("abort", () => clearInterval(timer), { once: true });
  return now;
}
