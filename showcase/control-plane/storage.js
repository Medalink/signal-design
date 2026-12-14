// Storage: every volume as managed or forbidden, every bucket against its cap, storage flags, and what is safe to reclaim.
import "./storage.css";
import { BUCKETS, FLAGS, MACHINES, NAS, NOW, VOLUMES, clock, machineOf } from "./data.js";
import { decide, register } from "./app.js";
import { breakout, esc, expanded, facts, ic, meterRow, pageHead, region, schedule, tone, zone } from "./parts.js";
import { closeDialog, openDialog } from "../../src/js/index.js";
import { createChart } from "../../src/js/charts/index.js";

export const live = true;

const toGB = (text) => {
  const [n, unit] = String(text).split(" ");
  return parseFloat(n) * (unit === "TB" ? 1000 : 1);
};
const fmt = (gb) => (gb >= 1000 ? `${(gb / 1000).toFixed(1)} TB` : `${Math.round(gb)} GB`);
const gbs = (n) => `${Math.round(n).toLocaleString("en-US")} GB`;
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const volumeOf = (machine, name) => VOLUMES.find((v) => v.machine === machine && v.name === name) ?? { state: "unlisted" };
const space = new WeakMap();
function spaceOf(id) {
  const { disk } = machineOf(id);
  if (!space.has(disk)) {
    const free = toGB(disk.free);
    const cap = volumeOf(id, disk.name).size ?? free / (1 - disk.used / 100);
    space.set(disk, { cap, used: cap - free, cache: toGB(disk.cache) });
  }
  return space.get(disk);
}
const nasFree = toGB(NAS.free);
const nas = { cap: nasFree / (1 - NAS.used / 100) };
nas.used = nas.cap - nasFree;

const HIT = { kestrel: 79, heron: 77, wren: 71 };
const WARN_AT = 75;
const BLOCKS_AT = 90;
const MANY_WORKTREES = 100;

const ITEMS = [
  { id: "kestrel-images", machine: "kestrel", bucket: "k-images", short: "unused container images", name: "Container images that no container uses", gb: 14, why: "The container tool counts them as reclaimable itself." },
  { id: "kestrel-vm", machine: "kestrel", bucket: "k-vm", short: "Linux containers over their cap", name: "Linux containers over their 35 GB cap", gb: 39, why: "The cap in depot's registry is 35 GB and pruning left 74 GB. This takes the bucket back to its cap." },
  { id: "kestrel-release", machine: "kestrel", bucket: "k-scratch", short: "one release build folder", name: "One release build folder in scratch", gb: 58, why: "It is build output of a release that shipped. This one is your call." },
  { id: "kestrel-emulators", machine: "kestrel", bucket: "k-emu", short: "emulator images", name: "Android emulator images", gb: 44, why: "Emulators run on heron. This one is your call." },
  { id: "kestrel-editor", machine: "kestrel", bucket: "k-editor", short: "old editor data", name: "Old editor data", gb: 17, why: "Its provider is off. This one is your call." },
  { id: "heron-downloads", machine: "heron", bucket: "h-tools", short: "leftover tool downloads", name: "Leftover downloads of tool versions", gb: 11, why: "They are installer archives of tools that are already installed." },
];

const TREND = {
  kestrel: [46, 47, 48, 50, 51, 52, 53, 55, 56, 57, 58, 59, 60],
  heron: [62, 64, 65, 67, 68, 70, 71, 73, 74, 76, 77, 79, 80],
  wren: [62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 72, 73],
  finch: [22, 22, 23, 23, 23, 24, 24, 25, 25, 26, 26, 27, 27],
  "ember-1": [40, 41, 41, 42, 42, 43, 43, 44, 44, 45, 45, 46, 46],
  "ember-2": [36, 36, 37, 37, 38, 38, 39, 39, 40, 40, 41, 41, 41],
  vault: [29, 30, 30, 31, 32, 32, 33, 34, 34, 35, 35, 36, 36],
};
const DAYS = Array.from({ length: 14 }, (_, i) => (i === 13 ? "Today" : i < 5 ? `${26 + i} Nov` : `${i - 4} Dec`));

const pct = (id) => {
  const { used, cap } = spaceOf(id);
  return Math.round((used / cap) * 100);
};
const nasPct = () => Math.round((nas.used / nas.cap) * 100);
const usedNow = (id) => (id === "vault" ? nasPct() : pct(id));
const todo = (id) => ITEMS.filter((i) => !i.done && (id ? i.machine === id : true));
const sum = (items) => items.reduce((n, i) => n + i.gb, 0);
const hasCache = (id) => spaceOf(id).cache > 0;
const overWarn = (id) => pct(id) >= WARN_AT;

const bucketsOn = (machine) => BUCKETS.filter((b) => b.machine === machine && b.gb > 0).sort((a, b) => b.gb - a.gb);
const stateOf = (b) => (b.cap ? (b.gb > b.cap ? "over" : "within") : b.by === "none" ? "none" : "nocap");
const STATE_TONE = { over: "danger", within: "success", nocap: "warning", none: "pending" };
function stateSays(b) {
  const s = stateOf(b);
  if (s === "over") return `Over its cap by ${b.gb - b.cap} GB`;
  if (s === "within") return b.gb === b.cap ? "At its cap" : "Within its cap";
  if (s === "none") return "In no bucket";
  return b.by === "age" ? "No size cap, pruned by age" : b.by === "partly" ? "No cap, partly pruned" : "No cap";
}
const tally = (list) => ({ over: list.filter((b) => stateOf(b) === "over").length, nocap: list.filter((b) => stateOf(b) === "nocap").length, none: list.filter((b) => stateOf(b) === "none").length, within: list.filter((b) => stateOf(b) === "within").length });
const capCell = (b) => (b.cap ? `${b.cap} GB` : b.proposed ? `<span class="sd-status" data-tone="accent">${b.proposed} GB proposed</span>` : `<span class="cp-storage-nocap">None</span>`);

function bucketRow(b) {
  const s = stateOf(b);
  const fill = b.cap ? `<span class="sd-meter" role="img" aria-label="${Math.round((b.gb / b.cap) * 100)}% of its cap"${tone(s === "over" ? "danger" : b.gb >= b.cap * 0.9 ? "warning" : "success")} style="--value: ${Math.min(100, Math.round((b.gb / b.cap) * 100))}"></span>` : `<span class="cp-storage-open" aria-hidden="true"></span>`;
  return `<tr data-key="bucket:${b.id}"${s === "over" ? tone("danger") : ""}>
    <th scope="row"><button class="sd-btn-link" type="button"${expanded(`bucket:${b.id}`)}>${esc(b.name)}</button>${b.note ? `<span class="sd-muted cp-storage-note">${esc(b.note)}</span>` : ""}</th>
    <td data-label="Tool">${esc(b.tool)}</td>
    <td class="sd-num" data-label="Size"><span class="cp-storage-size"><b>${b.gb} GB</b>${fill}</span></td>
    <td class="sd-num" data-label="Cap">${capCell(b)}</td>
    <td class="sd-num" data-label="A day">${b.fast ? `<span class="sd-status" data-tone="warning">+${b.grow} GB</span>` : b.grow ? `+${b.grow} GB` : "0 GB"}</td>
    <td data-label="Last prune">${esc(b.pruned)}</td>
    <td data-label="State"><span class="sd-status"${tone(STATE_TONE[s])}>${stateSays(b)}</span></td>
  </tr>`;
}

function bucketGroup(m) {
  const list = bucketsOn(m.id);
  const v = volumeOf(m.id, m.disk.name);
  const held = list.reduce((n, b) => n + b.gb, 0);
  const t = tally(list);
  const counted = v.counted ? `${gbs(held)} in ${count(list.length, "row")} of ${gbs(v.counted)} counted. On disk ${gbs(v.onDisk)}${v.why ? `: ${v.why}` : ""}.` : `${gbs(held)} in ${count(list.length, "row")}.`;
  const parts = [t.over ? `${t.over} over cap` : "", `${t.within} within cap`, `${t.nocap} with no cap`, `${t.none} in no bucket`].filter(Boolean).join(", ");
  return `<div class="cp-storage-group" data-key="buckets:${m.id}">
    <div class="cp-storage-head"><b>${m.id} ${esc(m.disk.name)}</b><span class="sd-muted">${counted}</span><span class="sd-muted">${parts}</span></div>
    ${zone(`buckets-${m.id}`, `<div class="sd-table-wrap"><table class="sd-table" data-stack><thead><tr><th scope="col">Name</th><th scope="col">Tool</th><th scope="col" class="sd-num">Size</th><th scope="col" class="sd-num">Cap</th><th scope="col" class="sd-num">A day</th><th scope="col">Last prune</th><th scope="col">State</th></tr></thead><tbody>${list.map(bucketRow).join("")}</tbody></table></div>`)}
  </div>`;
}

function proposeCap(id) {
  const b = BUCKETS.find((x) => x.id === id);
  if (!b || !b.suggest || b.proposed) return;
  b.proposed = b.suggest;
  decide(
    { repo: "depot", subject: `depot · ${b.machine} ${b.name} cap`, from: b.by === "none" ? "in no bucket" : "no cap", to: `${b.suggest} GB, proposed commit`, why: "Caps live in depot's bucket registry. The commit lands through the flow once you approve it." },
    { say: `Proposed a ${b.suggest} GB cap as a commit to depot`, undo: () => { delete b.proposed; } },
  );
}

const storageFlags = () => FLAGS.filter((f) => f.source === "storage");
const flagRow = (f) => `<article class="sd-row" data-wrap data-key="storage-flag:${f.id}"${tone(f.state === "claimed" ? "accent" : "warning")}><span class="sd-dot"></span><div class="sd-row-body"><p class="sd-row-title">${esc(f.text)}</p><p class="sd-muted">${esc(f.evidence)}</p><p class="sd-meta"><span>raised ${clock(f.at)} by ${esc(f.by)}</span><span>${f.state === "claimed" ? "claimed by a run" : `${f.urgency}, waits for a window`}</span></p></div><div class="sd-row-end"><a class="sd-btn sd-btn-sm" href="#flags/flag:${f.id}">Open the flag</a></div></article>`;

function reclaimed(item) {
  const m = machineOf(item.machine);
  const s = spaceOf(item.machine);
  const b = BUCKETS.find((x) => x.id === item.bucket);
  const v = volumeOf(item.machine, m.disk.name);
  const from = pct(item.machine);
  const before = { disk: { ...m.disk }, used: s.used, gb: b?.gb, free: v.free };
  item.done = true;
  s.used -= item.gb;
  if (b) b.gb -= item.gb;
  if (v.free != null) v.free += item.gb;
  Object.assign(m.disk, { used: pct(item.machine), free: fmt(s.cap - s.used) });
  decide(
    { subject: `${item.machine} ${item.short}`, from: `${from}% used`, to: `${pct(item.machine)}% used`, why: `Reclaimed ${item.gb} GB.` },
    {
      say: `Reclaimed ${item.gb} GB on ${item.machine}`,
      tone: "success",
      undo: () => {
        item.done = false;
        Object.assign(m.disk, before.disk);
        s.used = before.used;
        if (b) b.gb = before.gb;
        if (v.free != null) v.free = before.free;
      },
    },
  );
}

let pending = null;

function ensureDialog() {
  if (document.getElementById("cp-reclaim")) return;
  document.body.insertAdjacentHTML("beforeend", `<dialog class="sd-dialog" id="cp-reclaim" aria-labelledby="cp-reclaim-h">
    <header class="sd-dialog-head"><span id="cp-reclaim-h"></span><button class="sd-btn sd-btn-icon sd-btn-sm sd-btn-ghost" type="button" data-sd-close aria-label="Close">${ic("close")}</button></header>
    <div class="sd-dialog-body" id="cp-reclaim-body"></div>
    <footer class="sd-dialog-foot">
      <button class="sd-btn sd-btn-ghost" type="button" data-sd-close>Cancel</button>
      <button class="sd-btn sd-btn-primary" type="button" id="cp-reclaim-go"></button>
    </footer>
  </dialog>`);
  document.getElementById("cp-reclaim-go").addEventListener("click", () => {
    const item = pending;
    pending = null;
    closeDialog(document.getElementById("cp-reclaim"));
    if (item && !item.done) reclaimed(item);
  });
}

function askReclaim(id) {
  const item = ITEMS.find((i) => i.id === id);
  if (!item || item.done) return;
  const m = machineOf(item.machine);
  const s = spaceOf(item.machine);
  pending = item;
  document.getElementById("cp-reclaim-h").textContent = `Reclaim ${item.gb} GB on ${item.machine}?`;
  document.getElementById("cp-reclaim-go").textContent = `Reclaim ${item.gb} GB`;
  document.getElementById("cp-reclaim-body").innerHTML = facts([
    ["Removes", esc(item.name)],
    ["Why", esc(item.why)],
    ["Disk after", `${m.disk.name} goes from ${pct(item.machine)}% to ${Math.round(((s.used - item.gb) / s.cap) * 100)}% used, ${fmt(s.cap - s.used)} free to ${fmt(s.cap - s.used + item.gb)} free`],
  ]);
  openDialog(document.getElementById("cp-reclaim"));
}

function reclaimRows() {
  const groups = MACHINES.filter((m) => todo(m.id).length);
  if (!groups.length) return `<article class="sd-row" data-key="reclaim:none" data-tone="success"><span class="sd-dot"></span><div class="sd-row-body"><p class="sd-row-title">Nothing is left to reclaim</p></div></article>`;
  return groups.map((m) => {
    const items = todo(m.id);
    const over = overWarn(m.id) ? "warning" : null;
    return `<div class="cp-storage-group" data-key="reclaim-group:${m.id}">
      <div class="cp-storage-head"><b><button class="sd-btn-link" type="button"${expanded(`disk:${m.id}`)}>${m.id}</button></b><span class="sd-muted">${fmt(sum(items))} on ${esc(m.disk.name)}, ${pct(m.id)}% used</span></div>
      ${items.map((i) => `<article class="sd-row" data-wrap data-key="reclaim:${i.id}"${tone(over)}><div class="sd-row-body"><p class="sd-row-title">${esc(i.name)}</p><p class="sd-muted">${esc(i.why)}</p></div><div class="sd-row-end"><b class="sd-num">${i.gb} GB</b><button class="sd-btn sd-btn-sm" type="button" data-reclaim="${i.id}">Reclaim</button></div></article>`).join("")}
    </div>`;
  }).join("");
}

const VOLUME_BADGE = { managed: ["success", "managed"], forbidden: ["danger", "forbidden"], unlisted: [null, "not listed"] };
const badge = (state) => `<span class="sd-badge"${tone(VOLUME_BADGE[state][0])}>${VOLUME_BADGE[state][1]}</span>`;
const usedMeter = (value) => meterRow("Used", value, `${value}%`, { warn: WARN_AT, crit: BLOCKS_AT });

function problems(id) {
  const d = machineOf(id).disk;
  const found = [];
  if (d.worktrees >= MANY_WORKTREES) found.push({ short: `${id} has ${d.worktrees} worktrees`, note: `${d.worktrees} worktrees` });
  if (overWarn(id)) found.push({ short: `${id}'s ${d.name} is ${pct(id)}% full`, note: `${d.name} is ${pct(id)}% full${d.outputs ? `, ${d.outputs} build output folders` : ""}` });
  return found;
}

function volumeTile(m) {
  const id = m.id;
  const d = m.disk;
  const v = volumeOf(id, d.name);
  const t = problems(id).length ? "warning" : null;
  const left = todo(id);
  const list = bucketsOn(id);
  const note = [...problems(id).map((p) => p.note), v.state === "unlisted" && v.holds ? "The registry lists no managed volume for this machine yet" : ""].filter(Boolean).join(". ");
  return `<button class="sd-host" type="button" data-key="disk-tile:${id}"${tone(t)}${t ? " data-alert" : ""}${expanded(`disk:${id}`)}>
    <span class="sd-host-head"><span class="sd-dot"${tone(t ?? "success")}></span><b class="sd-host-name">${id}</b><span class="sd-host-role">${esc(d.name)}</span>${badge(v.state)}</span>
    ${usedMeter(pct(id))}
    <span class="sd-host-line"><span>${d.free} free of ${fmt(spaceOf(id).cap)}</span>${list.length ? `<span>${count(list.filter((b) => stateOf(b) !== "none").length, "bucket")}, ${tally(list).none} places in none</span>` : ""}</span>
    ${v.counted ? `<span class="sd-host-line"><span>${gbs(v.counted)} counted</span><span>${gbs(v.onDisk)} on disk</span></span>` : ""}
    <span class="sd-host-line">${hasCache(id) ? `<span>${d.cache} Rust build cache</span><span>${HIT[id]}% hits</span>` : "<span>No build cache</span>"}</span>
    <span class="sd-host-line">${left.length ? `<span>${fmt(sum(left))} safe to reclaim</span>` : `<span class="sd-status" data-tone="success">Nothing to reclaim</span>`}</span>
    ${note ? `<span class="sd-host-note">${esc(note)}</span>` : ""}
  </button>`;
}

const tooling = (v) => v.tooling.reduce((n, [, gb]) => n + gb, 0);
const forbiddenTile = (v) => `<a class="sd-host" href="#flags/flag:s4" data-key="disk-tile:${v.machine}-${esc(v.name)}" data-tone="danger" data-alert>
    <span class="sd-host-head"><span class="sd-dot" data-tone="danger"></span><b class="sd-host-name">${v.machine}</b><span class="sd-host-role">${esc(v.name)}</span>${badge("forbidden")}</span>
    <span class="sd-host-line"><span><b>${tooling(v)} GB</b> of AI and development tooling is on it</span></span>
    <span class="sd-host-line cp-storage-tooling">${v.tooling.map(([name, gb]) => `<span><code>${esc(name)}</code> ${gb} GB</span>`).join("")}</span>
    <span class="sd-host-note">Nothing AI or development related may write here</span>
  </a>`;

const nasTile = () => `<button class="sd-host" type="button" data-key="disk-tile:vault" data-tone="success"${expanded("disk:vault")}>
    <span class="sd-host-head"><span class="sd-dot" data-tone="success"></span><b class="sd-host-name">Vault</b><span class="sd-host-role">${esc(NAS.model)}</span></span>
    ${usedMeter(nasPct())}
    <span class="sd-host-line"><span>${NAS.free} free</span><span>${NAS.link}</span></span>
    <span class="sd-host-note">${esc(NAS.backup)}</span>
  </button>`;

function volumes() {
  const tiles = MACHINES.flatMap((m) => [volumeTile(m), ...VOLUMES.filter((v) => v.machine === m.id && v.state === "forbidden").map(forbiddenTile)]);
  return `<div class="sd-hosts" style="--min: 18rem">${tiles.join("")}${nasTile()}</div>`;
}

const stat = (label, value, small, sub, t) => `<div class="sd-stat-box"${tone(t)}><span class="sd-stat-label">${esc(label)}</span><span class="sd-stat-value">${value}${small ? `<small>${esc(small)}</small>` : ""}</span><span class="sd-stat-sub">${esc(sub)}</span></div>`;

function fleet() {
  const used = MACHINES.reduce((n, m) => n + spaceOf(m.id).used, 0);
  const cap = MACHINES.reduce((n, m) => n + spaceOf(m.id).cap, 0);
  const all = BUCKETS.filter((b) => b.gb > 0);
  const t = tally(all);
  const loose = all.filter((b) => stateOf(b) === "none").reduce((n, b) => n + b.gb, 0);
  const forbidden = VOLUMES.filter((v) => v.state === "forbidden");
  const left = todo();
  return `<div class="sd-grid" style="--min: 13rem; --gap: var(--sd-space-item)">
    ${stat("Disk in use", fmt(used), `of ${fmt(cap)}`, `${Math.round((used / cap) * 100)}% across ${MACHINES.length} machines`)}
    ${stat("Over their cap", String(t.over), ` of ${t.over + t.within} capped`, `${t.nocap} more have no size cap`, t.over ? "danger" : "success")}
    ${stat("In no bucket", fmt(loose), "", `${t.none} places on managed volumes`, loose ? "pending" : "success")}
    ${stat("On forbidden volumes", fmt(forbidden.reduce((n, v) => n + tooling(v), 0)), "", forbidden.map((v) => `${v.machine} ${v.name}`).join(", "), forbidden.length ? "danger" : "success")}
    ${stat("Safe to reclaim", fmt(sum(left)), "", left.length ? `on ${count(new Set(left.map((i) => i.machine)).size, "machine")}` : "nothing is left")}
  </div>`;
}

const usedSeries = (id) => [...TREND[id], usedNow(id)];

function usedChart(id, title) {
  if (!TREND[id]) return `<p class="sd-muted">No disk history yet for ${esc(id)}.</p>`;
  const series = usedSeries(id);
  return `<figure class="sd-chart cp-storage-chart" data-chart-theme="mono" style="--h: 220px">
    <div class="sd-chart-bar"><h4 class="sd-label sd-label-strong">${esc(title)}</h4></div>
    <div class="sd-chart-plot" data-drawn data-disk-chart="${id}"></div>
    <p class="sd-meta"><span>${series[0]}% on ${DAYS[0]}</span><span>${series.at(-1)}% today</span><span>Builds are blocked at ${BLOCKS_AT}%</span></p>
  </figure>`;
}

const charts = new Map();

function chartOptions(id) {
  const series = usedSeries(id);
  const hot = series.at(-1) >= WARN_AT;
  return {
    type: "area",
    unit: "%",
    yMax: 100,
    labels: DAYS,
    series: [{ label: "Used", data: series, ...(hot ? { tone: "warning" } : {}) }],
    markers: [{ axis: "y", value: BLOCKS_AT, label: `Builds blocked at ${BLOCKS_AT}%`, tone: "critical" }],
  };
}

const chartLabel = (id) => `${id === "vault" ? "Vault" : id} disk used over the last 14 days: ${usedSeries(id).join("%, ")}%. Builds are blocked at ${BLOCKS_AT}%.`;

function sweepCharts() {
  for (const [host, entry] of charts) {
    if (host.isConnected) continue;
    entry.api.destroy();
    charts.delete(host);
  }
}

function mountCharts(root) {
  sweepCharts();
  for (const host of root.querySelectorAll("[data-disk-chart]")) {
    const id = host.dataset.diskChart;
    const options = chartOptions(id);
    const sig = JSON.stringify([options.series, options.labels]);
    let entry = charts.get(host);
    if (entry && !entry.canvas.isConnected) {
      entry.api.destroy();
      charts.delete(host);
      entry = null;
    }
    if (!entry) {
      if (host.firstElementChild) continue;
      const canvas = document.createElement("canvas");
      canvas.setAttribute("role", "img");
      host.append(canvas);
      entry = { canvas, api: createChart(canvas, options), sig };
      charts.set(host, entry);
    } else if (entry.sig !== sig) {
      entry.api.setData({ series: options.series });
      entry.sig = sig;
    }
    entry.canvas.setAttribute("aria-label", chartLabel(id));
  }
}

addEventListener("hashchange", () => setTimeout(sweepCharts, 400));

export function render() {
  const total = sum(todo());
  const t = tally(BUCKETS.filter((b) => b.gb > 0));
  const flags = storageFlags();
  const withBuckets = MACHINES.filter((m) => bucketsOn(m.id).length);
  return `${pageHead(`${count(t.over, "bucket is", "buckets are")} over ${t.over === 1 ? "its" : "their"} cap, ${t.nocap + t.none} have none.`, total ? `${fmt(total)} is safe to reclaim.` : "Nothing to reclaim.")}
  <div class="sd-regions">
    ${region("Fleet", `${MACHINES.length} machines and Vault`, fleet())}
    ${region("Storage flags", `<a class="sd-btn-link" href="#flags">${count(flags.length, "flag")} on Flags</a>`, flags.length ? `<div>${flags.map(flagRow).join("")}</div>` : `<p class="sd-muted">No storage flag is open.</p>`)}
    ${region("Volumes", "forbidden unless depot lists it as managed", zone("disks", volumes()))}
    ${region("Buckets", `${count(BUCKETS.filter((b) => b.gb > 0).length, "row")} on ${count(withBuckets.length, "machine")}, caps from depot's registry`, withBuckets.map(bucketGroup).join(""))}
    ${region("Safe to reclaim", total ? `${fmt(total)} on ${count(new Set(todo().map((i) => i.machine)).size, "machine")}` : "0 GB", zone("reclaim", `<div>${reclaimRows()}</div>`))}
  </div>`;
}

const wired = new WeakSet();
export function wire(root) {
  ensureDialog();
  mountCharts(root);
  if (wired.has(root)) return;
  wired.add(root);
  root.addEventListener("click", (e) => {
    const cap = e.target.closest("[data-propose-cap]");
    if (cap) return proposeCap(cap.dataset.proposeCap);
    const button = e.target.closest("[data-reclaim]");
    if (button) askReclaim(button.dataset.reclaim);
  });
}

register("bucket", (id) => {
  const b = BUCKETS.find((x) => x.id === id);
  const s = stateOf(b);
  const flag = FLAGS.find((f) => f.bucket === id);
  const item = todo(b.machine).find((i) => i.bucket === id);
  const capAction = b.cap ? "" : b.proposed ? `<span class="sd-status" data-tone="accent">A ${b.proposed} GB cap is proposed as a commit to depot</span>` : b.suggest ? `<button class="sd-btn" type="button" data-propose-cap="${b.id}">Propose a ${b.suggest} GB cap</button>` : "";
  return breakout({
    key: `bucket:${id}`, title: `${b.machine} · ${b.name}`, t: STATE_TONE[s] === "success" ? null : STATE_TONE[s], meta: [esc(b.tool), stateSays(b)],
    factList: [
      ["Size", `${b.gb} GB${b.note ? `, ${esc(b.note)}` : ""}`],
      ["Cap", b.cap ? `${b.cap} GB, in depot's bucket registry` : b.proposed ? `${b.proposed} GB, proposed and not landed` : "None"],
      ["Grows", b.grow ? `${b.grow} GB a day` : "It does not grow"],
      ["Last prune", esc(b.pruned)],
      ["Kept in check by", { cap: "The worktree manager on its tick, by size, with the bucket's own prune command", age: "Age only: old files go, the total has no limit", partly: "Parts of it are pruned, the rest is not", nocap: "Nothing: it is in the registry with no cap", none: "Nothing: no bucket in the registry covers it" }[b.by]],
      flag ? ["Flag", `<a class="sd-btn-link" href="#flags/flag:${flag.id}">${esc(flag.text)}</a>`] : null,
      ["A cap changes", "As a commit to depot. Aerie does not edit caps"],
    ],
    actions: `${capAction}${item ? `<button class="sd-btn" type="button" data-reclaim="${item.id}">Reclaim ${item.gb} GB</button>` : ""}`,
  });
});

register("disk", (id) => {
  if (id === "vault") return nasBreakout();
  const m = machineOf(id);
  if (!m) return breakout({ key: `disk:${id}`, title: id, meta: ["No longer enrolled"] });
  const d = m.disk;
  const v = volumeOf(id, d.name);
  const left = todo(id);
  const list = bucketsOn(id);
  const t = tally(list);
  return breakout({
    key: `disk:${id}`, title: `${id}, ${d.name}`, t: problems(id).length ? "warning" : null, meta: [VOLUME_BADGE[v.state][1], v.fs ? esc(v.fs) : "", `${fmt(spaceOf(id).cap)} disk`].filter(Boolean),
    factList: [
      ["Used", `${pct(id)}% of ${fmt(spaceOf(id).cap)}`],
      ["Free", d.free],
      v.counted ? ["Counted and on disk", `${gbs(v.counted)} counted, ${gbs(v.onDisk)} on disk${v.why ? `: ${esc(v.why)}` : ""}`] : null,
      list.length ? ["Buckets", `${list.length - t.none}: ${t.over} over cap, ${t.within} within, ${t.nocap} with no cap. ${t.none} more places are in no bucket`] : null,
      ["Worktrees", String(d.worktrees)],
      ["Rust build cache", hasCache(id) ? `${d.cache}, ${HIT[id]}% hits` : "None"],
      ["Safe to reclaim", fmt(sum(left))],
    ],
    actions: `${left.length ? left.map((i) => `<button class="sd-btn" type="button" data-reclaim="${i.id}">Reclaim ${i.gb} GB of ${esc(i.short)}</button>`).join("") : `<span class="sd-status" data-tone="success">Nothing to reclaim</span>`}<a class="sd-btn sd-btn-ghost" href="#runners/${id}">Machine page</a>`,
    body: usedChart(id, `${id} ${d.name}, used, last 14 days`),
  });
});

function nasBreakout() {
  const rows = [
    { name: "Sealed backup", sub: "encrypted, nightly", blocks: [[2, 2.5, "completed", "2.2 GB"], [25.5, 26, "planned", "01:30"]] },
    { name: "Restore drill", sub: "passed 4 days ago", blocks: [[27, 27.5, "planned", "drill"]] },
  ];
  return breakout({
    key: "disk:vault", title: "Vault", t: "success", meta: [NAS.model, NAS.link],
    factList: [["Free", NAS.free], ["Used", `${nasPct()}% of ${fmt(nas.cap)}`], ["Backup", esc(NAS.backup)]],
    actions: `<a class="sd-btn sd-btn-ghost" href="#repos">Sealed repos</a>`,
    body: `${usedChart("vault", "Vault, used, last 14 days")}
    ${schedule({ title: "Vault, 00:00 to 04:00 tomorrow", start: 0, end: 28, now: NOW, step: 4, rows, legend: ["driving", "completed", "planned"], words: { driving: "Running", completed: "Done", planned: "Planned" } })}`,
  });
}
