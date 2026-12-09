// Lanes on the Runners page: where work can run besides the machines, what each lane may take, what it costs and how often it passes.
import "./lanes.css";
import { DECISIONS, JOBS, LANES, LEASES, MACHINES, NEEDS, NOW, laneOf } from "./data.js";
import { breakout, colored, esc, expanded, facts, history, meterRow, need, passStrip, region, runsOf, schedule, titled, tone, zone } from "./parts.js";
import { isOpen, register } from "./app.js";

const KIND = { owned: "Owned", rented: "Rented", hosted: "Hosted", device: "Devices" };
const KIND_ORDER = ["owned", "rented", "hosted", "device"];
const BASIS = { owned: 0, hosted: 1, rented: 2 };
const NOT_RETIRED = (l) => !l.retired;
const EMULATORS = parseInt(laneOf("emulators").cap, 10);

const hours = (s) => {
  const [h, m] = s.split(":").map(Number);
  return h + m / 60 + (h < 8 ? 24 : 0);
};
const passPct = (l) => (l.pass[1] ? Math.round((l.pass[0] / l.pass[1]) * 100) : null);
const rate = (l) => (l.pass[1] ? `${passPct(l)}% (${l.pass[0]} of ${l.pass[1]} runs)` : "No runs");
const dollars = (text) => parseFloat(text.replace("$", ""));
const seedOf = (id) => [...id].reduce((n, c) => n + c.charCodeAt(0), 0);
const strip = (l, shown) => passStrip(runsOf(l.pass[0], l.pass[1], shown, seedOf(l.id)), `${l.name}: ${rate(l)}`);

const HANDSET_ASK = "The test phone is plugged";
const handsetAnswer = () => DECISIONS.find((d) => d.why.startsWith(HANDSET_ASK));
const handsetState = () => (NEEDS.some((n) => n.id === "n1") ? "waiting" : handsetAnswer()?.to === "decline" ? "declined" : "allowed");

function handsetOutcome() {
  const answer = handsetAnswer();
  const allowed = handsetState() === "allowed";
  return `<article class="sd-row"${tone(allowed ? "success" : null)}><span class="sd-dot"></span><div class="sd-row-body"><p class="sd-row-title">${allowed ? "The test phone is armed for device tests for 1 hour" : "No device tests run on the test phone"}</p><p class="sd-meta"><span>${allowed ? "Armed" : "Declined"} by the owner${answer ? ` at ${esc(answer.at)}` : ""}</span><span>${allowed ? "It disarms by itself when the hour ends" : "Plugged into kestrel and left alone"}</span></p></div></article>`;
}

function handsetAsk(opens) {
  const n1 = NEEDS.find((n) => n.id === "n1");
  return n1 ? need({ ...n1, opens }) : handsetOutcome();
}

function laneTone(l) {
  if (l.id === "handset") return { waiting: "pending", allowed: "success", declined: null }[handsetState()];
  return l.retired ? null : (l.tone ?? null);
}

const isResting = (l) => !l.retired && !l.asks && l.pct === 0;

function laneBadge(l) {
  if (l.retired) return `<span class="sd-badge">rest</span>`;
  if (l.id === "handset") {
    const state = handsetState();
    return state === "waiting" ? `<span class="sd-badge" data-tone="pending">Waiting for you</span>` : state === "allowed" ? `<span class="sd-badge" data-tone="success">Armed</span>` : `<span class="sd-badge">Declined</span>`;
  }
  if (isResting(l)) return `<span class="sd-badge" data-tone="success">Resting</span>`;
  if (l.pct >= 100) return `<span class="sd-badge" data-tone="pending">All leased</span>`;
  const p = passPct(l);
  return p != null && p < 50 ? `<span class="sd-badge" data-tone="warning">Passes ${p}%</span>` : "";
}

const retireSwitch = (l) => `<label class="sd-check"><input type="checkbox" role="switch" data-retire="${l.id}" aria-label="${esc(l.name)} takes work"${l.retired ? "" : " checked"}><span class="sd-check-text">Takes work</span></label>`;

function useMeter(l) {
  if (l.retired) return meterRow("Used", 0, "Off");
  if (l.id === "handset") return meterRow("Used", 0, "Free", { warn: null });
  if (l.pct >= 100) return meterRow("Used", l.pct, `${l.pct}%`, { crit: 101, t: "pending" });
  return meterRow("Used", l.pct, `${l.pct}%`);
}

const laneFacts = (l) => facts([["Cap", esc(l.cap)], ["Spend", esc(l.spend)], l.pass[1] ? null : ["Passes", "No runs"], ["Takes", esc(l.takes)]]);

const passBlock = (l) => (l.pass[1] ? `<div class="cp-lanes-pass"><span class="sd-label">Passes</span>${strip(l, 48)}<span class="sd-meta">${esc(rate(l))}</span></div>` : "");

function laneCard(l) {
  const t = laneTone(l);
  const alerting = t === "warning" || t === "danger" || t === "pending";
  return `<div class="sd-host cp-lanes-card" data-key="lane-card:${l.id}"${tone(t)}${alerting ? " data-alert" : ""}${isResting(l) ? " data-resting" : ""}${l.retired ? " data-retired" : ""}>
    <span class="sd-host-head"><b class="sd-host-name"><button class="sd-host-press" type="button"${expanded(`lane:${l.id}`)}>${esc(l.name)}</button></b>${laneBadge(l)}</span>
    ${useMeter(l)}
    <span class="sd-host-line"><span>${esc(l.used)}</span></span>
    ${laneFacts(l)}
    ${passBlock(l)}
    ${retireSwitch(l)}
  </div>`;
}

const grid = (lanes) => `<div class="sd-grid" style="--min: 22rem; --gap: var(--sd-space-item)">${lanes.map(laneCard).join("")}</div>`;

const takenTone = (l) => (l.pct >= 100 ? "pending" : l.pass[1] >= 30 && passPct(l) < 50 ? "warning" : null);
const rowTone = (l, t) => tone(t ?? takenTone(l));

function laneOfJob(j) {
  if (j.needs?.Device) return laneOf("emulators");
  if (j.place === "Nimbus pods") return laneOf("pods");
  return MACHINES.some((m) => m.id === j.place) ? laneOf("home") : null;
}

function runningNow() {
  const rows = JOBS.filter((j) => j.state === "running").map((j) => [j, laneOfJob(j)]).filter(([, l]) => l && l.kind !== "owned");
  if (!rows.length) return `<p class="sd-muted">Nothing runs now.</p>`;
  return `<div class="sd-table-wrap"><table class="sd-table" data-stack><thead><tr><th>Job</th><th>Lane</th><th>Where</th><th class="sd-num">Progress</th></tr></thead><tbody>${rows.map(([j, l]) => `<tr data-key="took:${j.id}"${rowTone(l)}><th scope="row">${titled(j.repo, j.name)}</th><td data-label="Lane">${esc(l.name)}</td><td data-label="Where">${esc(j.place)}</td><td class="sd-num" data-label="Progress">${j.value ?? 0}%</td></tr>`).join("")}</tbody></table></div>`;
}

function ranked() {
  const byPass = (l) => passPct(l) ?? -1;
  return LANES.filter((l) => l.kind !== "device").sort((a, b) => Number(a.retired) - Number(b.retired) || BASIS[a.kind] - BASIS[b.kind] || byPass(b) - byPass(a));
}

function costText(l) {
  if (l.kind !== "rented" || !l.pass[0]) return l.spend;
  return `${l.spend}, $${(dollars(l.spend) / l.pass[0]).toFixed(2)} a pass`;
}

function rankTable() {
  let n = 0;
  const rows = ranked().map((l) => {
    const p = passPct(l);
    const low = !l.retired && p != null && p < 50;
    const passes = p == null ? "No runs" : `<div class="cp-lanes-passes">${strip(l, 32)}<span><span class="sd-status"${tone(low ? "warning" : null)}>${p}%</span> ${l.pass[0]} of ${l.pass[1]}</span></div>`;
    return `<tr data-key="rank:${l.id}"><td class="sd-num" data-label="Rank">${l.retired ? "–" : ++n}</td><th scope="row"><button class="sd-btn-link" type="button"${expanded(`lane:${l.id}`)}>${esc(l.name)}</button> <span class="sd-badge">${KIND[l.kind].toLowerCase()}</span>${l.retired ? ` <span class="sd-badge">rest</span>` : ""}</th><td data-label="Cost">${esc(costText(l))}</td><td data-label="Passes">${passes}</td><td data-label="Takes">${esc(l.takes)}</td></tr>`;
  });
  return `<div class="sd-table-wrap"><table class="sd-table" data-stack><thead><tr><th class="sd-num">Rank</th><th>Lane</th><th>Cost</th><th>Passes</th><th>Takes</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}

const EMULATOR_PAST = ["parley e2e android", "marlin smoke", "gauge e2e android"];

function waitingRow() {
  const waiting = JOBS.filter((j) => j.state === "queued" && j.needs?.Device);
  if (!waiting.length) return [];
  return [{ name: "Waiting", sub: `${waiting.length} ${waiting.length === 1 ? "job" : "jobs"}`, blocks: waiting.map((j) => [Math.min(j.at[1], NOW - 0.05), NOW, "proposed", `${j.repo} · ${j.name} waits for an emulator`, `job:${j.id}`]) }];
}

function leaseRows(from) {
  const rows = LEASES.map((x, i) => {
    const s = hours(x.since);
    return { name: x.device, sub: x.by, open: "lane:emulators", blocks: [...history(i + 2, from, s - 0.05, EMULATOR_PAST), [s, hours(x.until), "driving", x.by]] };
  });
  const allFrom = Math.max(...LEASES.map((x) => hours(x.since)));
  const allTo = Math.min(...LEASES.map((x) => hours(x.until)));
  const allLeased = LEASES.length >= EMULATORS && allFrom < allTo;
  return [
    { name: "Pool", sub: `${LEASES.length} of ${EMULATORS} leased`, open: "lane:emulators", state: allLeased ? "conflict" : undefined, blocks: allLeased ? [[allFrom, allTo, "conflict", `${LEASES.length} of ${EMULATORS} leased`]] : [] },
    ...rows,
    ...waitingRow(),
  ];
}

const simulatorRows = () => [
  { name: "simulator 1", sub: "free, on wren", open: "lane:simulators", blocks: [[11.2, 13.9, "completed", "parley ios smoke"]] },
  { name: "simulator 2", sub: "free, on wren", open: "lane:simulators", blocks: [[12, 13, "completed", "marlin ios smoke"]] },
];

const handsetRow = () => {
  const state = handsetState();
  return { name: "Test phone", sub: state === "waiting" ? "waits for you" : state === "allowed" ? "armed for 1 hour" : "declined", open: "lane:handset", blocks: state === "waiting" ? [[NOW, NOW + 0.75, "proposed", "Waits for your answer"]] : [] };
};

const DEVICE_WORDS = { driving: "Leased", completed: "Earlier lease", proposed: "Waiting", conflict: "All leased" };

function leaseTable() {
  const emulators = laneOf("emulators");
  return `<span class="sd-label">Leases</span>
    <div class="sd-table-wrap"><table class="sd-table" data-stack><thead><tr><th>Device</th><th>Taken by</th><th>From</th><th>Until</th></tr></thead><tbody>${LEASES.map((x) => `<tr data-key="lease:${x.device}"${rowTone(emulators)}><th scope="row">${esc(x.device)}</th><td data-label="Taken by">${esc(x.by)}</td><td data-label="From">${x.since}</td><td data-label="Until">${x.until}</td></tr>`).join("")}</tbody></table></div>`;
}

function deviceSection() {
  const lanes = LANES.filter((l) => l.kind === "device");
  const rows = [...leaseRows(19), ...simulatorRows(), handsetRow()].map((r) => (r.open && isOpen(r.open) ? { ...r, selected: true } : r));
  return `${grid(lanes)}
    <div>${handsetAsk("lane:handset")}</div>
    ${schedule({ title: "Device leases, 19:00 to 22:00", start: 19, end: 22, now: NOW, step: 0.5, minW: "36rem", rows, legend: ["driving", "completed", "proposed", "conflict"], words: DEVICE_WORDS })}
    ${leaseTable()}`;
}

const kindRegion = (kind) => {
  const lanes = LANES.filter((l) => l.kind === kind);
  const meta = `${lanes.filter(NOT_RETIRED).length} of ${lanes.length} on · <button class="sd-btn-link" type="button"${expanded(`lanes:${kind}`)}>Compare</button>`;
  return region(KIND[kind], meta, zone(kind, kind === "device" ? deviceSection() : grid(lanes)), `lanes-${kind}`);
};

/** The home machines as one lane: slots in use, pass rate, and its day. */
export function homeMeta() {
  const home = laneOf("home");
  return `${esc(home.used)} · passes ${esc(rate(home))} · <button class="sd-btn-link" type="button"${expanded("lane:home")}>Over the day</button>`;
}
export const lowLane = () => LANES.filter((l) => l.pass[1] >= 30 && passPct(l) < 50).sort((a, b) => passPct(a) - passPct(b))[0];
export const laneKinds = () => KIND_ORDER.filter((kind) => kind !== "owned").map(kindRegion).join("");
export const laneJobs = () => region("Jobs on lanes", `${JOBS.filter((j) => j.state === "running" && laneOfJob(j) && laneOfJob(j).kind !== "owned").length} running`, runningNow(), "lanes-running");
export const laneRank = () => region("Order the system prefers", `${ranked().filter(NOT_RETIRED).length} runners that build, cheapest first, then by pass rate`, zone("rank", rankTable()), "lanes-rank");

export function wire(root) {
  for (const input of root.querySelectorAll("[data-retire]")) input.checked = !laneOf(input.dataset.retire).retired;
}

const POD_JOBS = ["inkwell diff", "courier lint", "quire lint"];
const judge = (blocks, passRate, seed) => blocks.map(([f, t, s, label], k) => ((k * 37 + seed * 11) % 100 < passRate ? [f, t, s, label] : [f, t, "conflict", `${label}, failed`]));
const sparse = (blocks, every, at) => blocks.filter((_, k) => k % every === at);

function orbRows(p) {
  const jobs = JOBS.filter((j) => j.state === "running" && j.place === "Nimbus pods");
  return [20.3, 20.25, NOW - 0.2, NOW - 0.4].map((idle, i) => {
    const j = jobs[i];
    const end = j ? j.at[2] - 0.05 : idle;
    return { name: `pod ${i + 1}`, sub: j ? "running" : "idle", blocks: [...judge(history(i + 1, 8 + i * 0.3, end, POD_JOBS), p, i), ...(j ? [[j.at[2], j.at[3], "driving", `${j.repo} · ${j.name}`, `job:${j.id}`]] : [])] };
  });
}

function useRows(l) {
  const p = passPct(l) ?? 100;
  switch (l.id) {
    case "home":
      return MACHINES.map((m) => ({ name: m.id, sub: m.serves ? "serving" : m.mode, open: `machine:${m.id}`, blocks: m.day }));
    case "pods":
      return orbRows(p);
    case "servers":
      return [0, 1].map((i) => ({ name: `server ${i + 1}`, sub: "public repos", blocks: judge(sparse(history(i + 5, 8, NOW - 0.3, ["courier relay soak", "inkwell build"]), 4, i), p, i) }));
    case "lumen-cloud":
      return [0, 1, 2].map((i) => ({ name: `session ${i + 1}`, sub: "Lumen cloud", blocks: judge(sparse(history(i + 9, 8, NOW - 0.3, ["inkwell issue run", "courier issue run"]), 5, i), p, i) }));
    case "lumen-api":
      return ["parley", "marlin", "fixer runs"].map((name, i) => ({ name, repo: true, sub: "API credits", blocks: judge(sparse(history(i + 3, 8, NOW - 0.2, [`${name} call batch`]), 2, i), p, i) }));
    case "trial":
      return [{ name: "Trial credits", sub: "rest since 09:30", blocks: [] }];
    case "emulators":
      return leaseRows(8);
    case "simulators":
      return simulatorRows();
    default:
      return [handsetRow()];
  }
}

const RUNS = {
  home: [["lander · batch 412 gates", "20:12", "running"], ["marlin · clippy", "20:06", "running"], ["parley · clippy", "19:48", "6 min", true], ["depot · check", "19:31", "4 min", true], ["gauge · bench test", "19:05", "18 min", false, "e2e timed out"], ["parley · build", "18:40", "14 min", true]],
  pods: [["inkwell · diff", "20:21", "running"], ["courier · lint", "20:17", "running"], ["quire · lint", "20:02", "9 min", false, "the pod ran out of memory"], ["inkwell · check", "19:40", "20 min", false, "timed out"], ["courier · smoke test", "19:12", "3 min", true], ["inkwell · diff", "18:55", "11 min", false, "the pod ran out of disk"]],
  servers: [["courier · relay soak", "19:02", "41 min", true], ["inkwell · build", "16:20", "22 min", true], ["courier · soak", "14:05", "55 min", false, "the server lost its network"], ["courier · relay soak", "11:30", "38 min", true]],
  "lumen-cloud": [["inkwell · issue run", "16:40", "31 min", true], ["courier · issue run", "15:12", "12 min", true], ["inkwell · issue run", "13:00", "44 min", false, "ran out of session time"], ["courier · issue run", "10:25", "9 min", true]],
  "lumen-api": [["fixer:31 · batch 411", "19:45", "running"], ["aerie · review", "18:20", "6 min", true], ["parley · review", "17:02", "8 min", true], ["depot · review", "15:41", "5 min", false, "rate limited on lumen-2"]],
  trial: [],
  emulators: [["parley · e2e android", "20:03", "running"], ["marlin · smoke", "19:51", "running"], ["gauge · e2e android", "18:30", "34 min", true], ["parley · e2e android", "17:10", "6 min", false, "the emulator did not boot"]],
  simulators: [["parley · ios smoke", "13:20", "18 min", true], ["marlin · ios smoke", "12:05", "11 min", true], ["parley · ios build", "11:20", "4 min", false, "no signing profile on wren"]],
  handset: [],
};

const resultCell = ([, , took, ok, reason]) => (took === "running" ? `<span class="sd-status" data-tone="accent">Running</span>` : ok ? `<span class="sd-status" data-tone="success">Passed</span>` : `<span class="sd-status" data-tone="danger">Failed</span> ${esc(reason)}`);

function runsTable(l) {
  const runs = RUNS[l.id] ?? [];
  if (!runs.length) return `<p class="sd-muted">${l.id === "handset" ? "No runs yet." : "No runs in 30 days."}</p>`;
  return `<div class="sd-table-wrap"><table class="sd-table" data-stack><thead><tr><th>Run</th><th>Started</th><th>Took</th><th>Result</th></tr></thead><tbody>${runs.map((r, i) => `<tr data-key="lane-run:${l.id}:${i}"${rowTone(l, r[2] !== "running" && !r[3] ? "danger" : undefined)}><th scope="row">${colored(r[0])}</th><td data-label="Started">${r[1]}</td><td data-label="Took">${r[2]}</td><td data-label="Result">${resultCell(r)}</td></tr>`).join("")}</tbody></table></div>`;
}

const STATUS_WORDS = { driving: "Running", completed: "Done", planned: "Planned", proposed: "Waiting", conflict: "Failed or at a limit" };
const present = (rows) => {
  const seen = ["driving", "completed", "planned", "proposed", "conflict"].filter((s) => rows.some((r) => r.blocks.some((b) => b[2] === s)));
  return seen.length ? seen : ["completed"];
};

register("lane", (id) => {
  const l = laneOf(id);
  const rows = useRows(l);
  const state = l.id === "handset" ? handsetState() : null;
  return breakout({
    key: `lane:${id}`, title: l.name, t: laneTone(l), marks: laneBadge(l), meta: [KIND[l.kind], rate(l)],
    factList: [["Cap", esc(l.cap)], ["Used", esc(l.used)], ["Spend", esc(l.spend)], ["Passes", esc(rate(l))], ["Takes", esc(l.takes)], l.note ? ["Note", esc(l.note)] : null, l.retired ? ["State", "Retired, takes no work. Switch it on to bring it back."] : null],
    actions: retireSwitch(l),
    body: `<div class="cp-lanes-meter">${useMeter(l)}${passBlock(l)}${state === "waiting" ? handsetAsk() : state ? handsetOutcome() : ""}</div>
    ${schedule({ title: `${l.name}, 08:00 to 22:00`, start: 8, end: 22, now: NOW, step: 2, minW: "40rem", rows, legend: present(rows), words: l.kind === "device" ? DEVICE_WORDS : STATUS_WORDS })}
    <span class="sd-label">Recent runs</span>
    ${runsTable(l)}`,
  });
});
