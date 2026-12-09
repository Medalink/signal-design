// Machines on the Runners page: the fleet at a glance, one machine in detail, and enrolling a new one.
import "./machines.css";
import { createChart } from "../../src/js/charts/index.js";
import { DAY_END, DAY_START, DECISIONS, ENROLL, JOBS, MACHINES, NAS, NOW, TAGS, TAG_TEXT, BOTS, asks as asksFor, clock, machineOf, repoOf, takesJobs } from "./data.js";
import { breakout, change, esc, expanded, facts, ic, meterRow, modeBadge, modeSeg, pageHead, passStrip, region, classed, schedule, titled, tone, whoBadge, zone } from "./parts.js";
import { decide, redraw, register } from "./app.js";
import { botFacts, passView, startPass } from "./bots.js";

const ENROLL_TAGS = ["builder", "windows", "macos", "gpu", "emulators", "local-ai"];

const run = (repo, name, at, min, ok, why) => ({ repo, name, at, min, ok, why });
const RUNS = {
  heron: [
    run("parley", "clippy", 20.0, 6, true, "Free slot, warm cache"),
    run("depot", "check", 19.6, 9, true, "Free slot, warm cache"),
    run("lander", "batch 411 gates", 19.4, 21, false, "The lander runs on heron"),
    run("cellar", "build", 19.1, 23, true, "Sealed code runs on owned machines only"),
    run("parley", "build", 18.4, 31, false, "Free slot, ran while the CPU was at 93°C"),
    run("gauge", "bench", 17.6, 18, true, "Free slot, warm cache"),
    run("marlin", "build", 16.9, 22, true, "Free slot, warm cache"),
    run("aerie", "check", 16.2, 8, true, "Free slot, warm cache"),
  ],
  kestrel: [
    run("parley", "windows build", 19.0, 38, true, "Open mode, before the render started"),
    run("inkwell", "check", 18.2, 7, true, "Open mode, free slot"),
    run("marlin", "windows build", 17.1, 29, true, "Needs Windows, open mode"),
    run("parley", "clippy", 15.4, 6, true, "Open mode, warm cache"),
    run("gauge", "check", 14.2, 11, false, "Open mode, free slot"),
  ],
  wren: [
    run("parley", "ios simulator tests", 13.3, 41, true, "Only runner with the macos tag, yield mode"),
    run("marlin", "ios build", 12.4, 48, true, "Only runner with the macos tag, yield mode"),
    run("parley", "ios build", 11.1, 52, true, "Only runner with the macos tag, yield mode"),
  ],
  "ember-1": [
    run("cellar", "agent run", 20.3, 14, true, "Local AI only, so it runs on an Ember"),
    run("parley", "judge run", 19.8, 9, true, "Free model slot"),
    run("depot", "fixer run", 18.9, 12, true, "Free model slot"),
  ],
  "ember-2": [
    run("cellar", "judge run", 20.1, 11, true, "Local AI only, so it runs on an Ember"),
    run("aerie", "agent run", 19.3, 16, true, "Free model slot"),
    run("parley", "fixer run", 18.2, 10, false, "Free model slot"),
  ],
};
const runsOf = (id) => RUNS[id] ?? [];

let enroll = null;
let focusEnroll = false;

const profileFacts = (profile) => `<div class="cp-machines-facts">${facts(Object.entries(profile).map(([k, v]) => [k, esc(v)]))}</div>`;
const short = (j) => `${j.repo} ${j.name}`;
const modeOf = (m) => (m.max ? "max" : m.mode);
const runningOn = (m) => JOBS.filter((j) => j.state === "running" && j.place === m.id);
const hot = (m) => m.tone === "warning" || m.tone === "danger";

const tempMeter = (m) => meterRow("Temperature", (m.temp / m.tempLimit) * 100, `${m.temp} of ${m.tempLimit}°C`, { warn: Math.round(((m.tempLimit - 4) / m.tempLimit) * 100), crit: 100 });
const cpuMeter = (m) => meterRow("CPU", m.cpu, `${m.cpu}%`, { warn: null });
const memMeter = (m) => meterRow("Memory", m.mem, `${m.mem}%`, { warn: 85, crit: 95 });
const meters = (m) => [cpuMeter(m), memMeter(m), tempMeter(m)].join("");

function workLine(m) {
  if (m.resting) return `<span class="sd-status" data-tone="success">Resting</span>`;
  if (m.serves) return `<span>Serving ${esc(m.serves.join(", "))}</span>`;
  const now = runningOn(m);
  if (now.length) return `<span>Running ${esc(now.map(short).join(", "))}</span>`;
  if (m.tags.includes("local-ai")) return `<span>Running local AI models</span>`;
  return `<span>${m.probation ? "Waiting for its first job" : "Nothing running"}</span>`;
}

const tagLinks = (m) => m.tags.map((t) => `<button class="sd-btn-link" type="button"${expanded(`tag:${t}`)}>${t}</button>`).join("");

function tile(m) {
  const dot = m.resting ? `<span class="sd-dot" data-tone="success" data-shape="hollow"></span>` : `<span class="sd-dot"${tone(m.tone ?? "success")}></span>`;
  const slots = m.serves ? "" : m.slots[1] ? `<span>${m.slots[0]} of ${m.slots[1]} ${m.slots[1] === 1 ? "slot" : "slots"}</span>` : "";
  const queue = m.serves ? "" : `<span>${m.queued ? `${m.queued} waiting` : "Nothing waiting"}</span>`;
  const note = m.max ? `${m.max.job}, ${m.max.minutes} min, then ${m.max.back}` : m.fault;
  const id = esc(m.id);
  return `<div class="sd-host" data-key="machine:${id}"${tone(m.tone)}${hot(m) ? " data-alert" : ""}${m.resting ? " data-resting" : ""} data-sd-contextmenu="cp-menu-${id}">
    <span class="sd-host-head">${dot}<button class="sd-host-press" type="button"${expanded(`machine:${m.id}`)}>${id}</button><a class="sd-btn-link cp-machines-page" href="#runners/${id}" aria-label="Machine page for ${id}">Machine page</a></span>
    <span class="sd-host-line cp-tags">${tagLinks(m)}</span>
    <span class="sd-host-line">${modeBadge(modeOf(m))}${slots}${queue}</span>
    <span class="sd-host-line">${workLine(m)}</span>
    ${m.owner ? `<span class="sd-host-line"><span class="sd-status" data-tone="extra">Owner: ${esc(m.owner.toLowerCase())}</span></span>` : ""}
    <span class="cp-machines-meters">${meters(m)}</span>
    ${note ? `<span class="sd-host-note">${esc(note)}</span>` : ""}
  </div>`;
}

function nasTile() {
  return `<a class="sd-host" href="#storage" data-key="nas:${esc(NAS.id)}">
    <span class="sd-host-head"><span class="sd-dot" data-tone="success"></span><b class="sd-host-name">${NAS.id}</b><span class="sd-host-role">storage</span></span>
    <span class="sd-host-line"><span>${NAS.model}</span><span>${NAS.free} free</span><span>${NAS.link}</span></span>
    <span class="cp-machines-meters">${meterRow("Used", NAS.used, `${NAS.used}%`, { warn: 85, crit: 95 })}</span>
    <span class="sd-host-note">${NAS.backup}</span>
  </a>`;
}

const tagOption = (tag, suggested, checked) =>
  `<label class="sd-option"><input type="checkbox" name="cp-enroll-tag" value="${tag}"${checked ? " checked" : ""}><span class="sd-option-title">${tag}${suggested ? ` <span class="sd-badge" data-tone="success">suggested</span>` : ""}</span><span class="sd-option-desc">${esc(TAG_TEXT[tag])}</span></label>`;

function enrollRegion() {
  if (!enroll) return "";
  const { found } = ENROLL;
  const stepMeta = `Step ${enroll.step} of 3`;
  if (enroll.step === 1)
    return region("Enroll a machine", stepMeta, `<div class="cp-machines-step">
      <p>Run this on the machine you are adding.</p>
      <div class="sd-snippet"><span class="sd-snippet-prompt" aria-hidden="true">$</span><code class="sd-snippet-text" id="cp-enroll-cmd" tabindex="0">${esc(ENROLL.command)}</code><button type="button" class="sd-btn sd-btn-ghost sd-btn-sm sd-snippet-copy" data-sd-copy="#cp-enroll-cmd">Copy</button></div>
      <p><span class="sd-status" data-tone="pending">Waiting for the machine to check in</span></p>
      <div class="cp-actions"><button class="sd-btn sd-btn-primary" type="button" data-cp-enroll-checkin>Simulate the machine checking in</button><button class="sd-btn sd-btn-ghost" type="button" data-cp-enroll-cancel>Cancel</button></div>
    </div>`, "cp-enroll");
  if (enroll.step === 2)
    return region("Enroll a machine", stepMeta, `<div class="cp-machines-step">
      <div class="cp-machines-group"><h3 class="sd-label sd-label-strong">${esc(found.id)} checked in</h3>${profileFacts(found.profile)}</div>
      <div class="sd-field"><span class="sd-field-label" id="cp-enroll-role-l">Tags</span><div class="sd-options cp-machines-roles" role="group" aria-labelledby="cp-enroll-role-l">${ENROLL_TAGS.map((t) => tagOption(t, found.suggests.includes(t), enroll.tags.includes(t))).join("")}</div></div>
      <div class="cp-actions"><button class="sd-btn sd-btn-primary" type="button" data-cp-enroll-join>Add ${esc(found.id)} to the fleet</button><button class="sd-btn sd-btn-ghost" type="button" data-cp-enroll-cancel>Cancel</button></div>
    </div>`, "cp-enroll");
  return region("Enroll a machine", stepMeta, `<div class="cp-machines-step">
      <p><span class="sd-status" data-tone="success">${esc(enroll.id)} is in the fleet</span></p>
      ${facts([["Tags", esc(enroll.tags.join(", "))], ["Mode", "yield, until its first job passes"], ["Limits", "Copied from the other machines"], ["Decision log", `Added at ${enroll.at}`]])}
      <div class="cp-actions"><a class="sd-btn" href="#runners/${esc(enroll.id)}">Machine page</a><button class="sd-btn sd-btn-ghost" type="button" data-cp-enroll-done>Done</button></div>
    </div>`, "cp-enroll");
}

const jobState = (j) => (j.state === "running" ? ["success", "Running"] : j.waits ? ["pending", `Waiting for ${j.waits}`] : [null, "Queued"]);
const jobProgress = (j) => (j.state === "running" ? `${j.value ?? 0}%` : j.at[2] != null ? `starts ${clock(j.at[2])}` : "no slot yet");
const byStart = (a, b) => (b.state === "running") - (a.state === "running") || a.at[1] - b.at[1];

function jobRow(j, withMachine) {
  const [t, word] = jobState(j);
  const running = j.state === "running";
  return `<tr data-key="job:${esc(j.id)}"${tone(t === "pending" ? "pending" : null)}>
    <th scope="row">${titled(j.repo, j.name)}</th>
    ${withMachine ? `<td data-label="Machine">${esc(j.place)}</td>` : ""}
    <td data-label="State"><span class="sd-status"${tone(t)}>${esc(word)}</span></td>
    <td class="sd-num" data-label="Progress">${jobProgress(j)}</td>
    <td data-label="Matched because">${esc(j.reason)}</td>
  </tr>`;
}

function jobsTable(list, withMachine) {
  return `<div class="sd-table-wrap"><table class="sd-table" data-stack><thead><tr><th scope="col">Job</th>${withMachine ? `<th scope="col">Machine</th>` : ""}<th scope="col">State</th><th scope="col" class="sd-num">Progress</th><th scope="col">Matched because</th></tr></thead><tbody>${list.map((j) => jobRow(j, withMachine)).join("")}</tbody></table></div>`;
}

const jobsMeta = (list) => `${list.filter((j) => j.state === "running").length} running, ${list.filter((j) => j.state !== "running").length} waiting`;

export const enrollButton = () => `<button class="sd-btn" type="button" data-cp-enroll>${ic("plus")}Enroll a machine</button>`;
export const hotCount = () => MACHINES.filter(hot).length;
export const machineRegion = (meta) => `${enrollRegion()}${region("Machines", meta, zone("machines", `<div class="sd-hosts cp-machines-hosts">${MACHINES.map(tile).join("")}</div>`))}`;
export function machineJobs() {
  const placed = JOBS.filter((j) => machineOf(j.place)).sort(byStart);
  return placed.length ? region("Jobs on machines", jobsMeta(placed), jobsTable(placed, true)) : "";
}
export const storageRegion = () => region("Storage", "Takes no jobs", `<div class="sd-hosts cp-machines-hosts">${nasTile()}</div>`);

function tempSeries(m) {
  const blocks = m.day.filter(([from]) => from <= NOW);
  const last = blocks.at(-1);
  const target = (h) => {
    const b = blocks.find(([from, to]) => h >= from && h < to) ?? last;
    if (b === last || b[2] === "conflict") return m.temp;
    if (b[2] === "completed") return Math.min(m.temp, 34 + (m.id.length % 3));
    return Math.max(m.temp * 0.92, 54);
  };
  const points = [];
  let v = target(DAY_START);
  for (let h = DAY_START, i = 0; h < NOW; h += 0.25, i += 1) {
    v += (target(h) - v) * 0.4;
    points.push([h, Math.round(v + Math.sin(i * 1.7 + m.id.length) * 1.1)]);
  }
  return points;
}

const traces = new Map();
const KNOT = 0.25;

function trace(m) {
  let past = traces.get(m.id);
  if (!past) traces.set(m.id, (past = tempSeries(m)));
  const end = past.at(-1)?.[0] ?? DAY_START;
  if (NOW - end >= KNOT) {
    past.push([NOW, m.temp]);
    return past;
  }
  return NOW > end ? [...past, [NOW, m.temp]] : past;
}

function chartOptions(m) {
  const points = trace(m);
  const peak = Math.max(m.tempLimit, ...points.map((p) => p[1]));
  return {
    type: "area",
    unit: "°C",
    beginAtZero: false,
    yMax: Math.ceil((peak + 8) / 10) * 10,
    labels: points.map(([h]) => clock(h)),
    series: [{ label: "Temperature", data: points.map((p) => p[1]), tone: m.tone === "danger" ? "critical" : m.tone === "warning" ? "warning" : undefined }],
    markers: [{ axis: "y", value: m.tempLimit, label: `Limit ${m.tempLimit}°C`, tone: "warning" }],
  };
}

const charts = new Set();

function disposeCharts(only) {
  for (const entry of [...charts]) {
    if (only && !only(entry)) continue;
    entry.api.destroy();
    charts.delete(entry);
  }
}
addEventListener("hashchange", () => {
  if (!location.hash.startsWith("#runners")) disposeCharts();
});

function mountCharts(root) {
  disposeCharts((entry) => !entry.canvas.isConnected);
  for (const host of root.querySelectorAll("[data-temp-chart]")) {
    const m = machineOf(host.dataset.tempChart);
    if (!m) continue;
    const options = chartOptions(m);
    let canvas = host.querySelector("canvas:not(.sd-chart-fx)");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.setAttribute("role", "img");
      host.append(canvas);
      charts.add({ canvas, api: createChart(canvas, options) });
    } else if (canvas.sdChart) {
      canvas.sdChart.chart.options.scales.y.max = options.yMax;
      canvas.sdChart.setData({ labels: options.labels, series: options.series });
    }
    canvas.setAttribute("aria-label", `Temperature of ${m.id} today, ${m.temp}°C now of a ${m.tempLimit}°C limit`);
  }
}

const temperature = (m) => `<figure class="sd-chart cp-machines-chart" data-chart-theme="mono" data-key="temp:${esc(m.id)}">
    <div class="sd-chart-bar"><span class="sd-label sd-label-strong">Temperature, ${clock(DAY_START)} to now</span></div>
    <div class="sd-chart-plot" data-drawn data-temp-chart="${esc(m.id)}"></div>
  </figure>`;

function daySchedule(m) {
  const used = new Set(m.day.map((b) => b[2]));
  return schedule({
    title: `${m.id}, ${clock(DAY_START)} to ${clock(DAY_END)}`, start: DAY_START, end: DAY_END, now: NOW, step: 2, minW: "44rem",
    rows: [{ name: "Mode", sub: `${modeOf(m)} since ${m.modeSince}`, state: m.tone === "danger" ? "conflict" : undefined, blocks: m.day }],
    legend: ["driving", "completed", "planned", "proposed", "conflict"].filter((s) => used.has(s)),
  });
}

function tagsRegion(m) {
  const chips = `<div class="cp-tags-set" role="group" aria-label="Tags of ${esc(m.id)}">${TAGS.map((t) => `<button class="sd-chip" type="button" aria-pressed="${m.tags.includes(t)}" data-cp-tag="${t}" data-cp-machine="${esc(m.id)}">${ic("check")}${t}</button>`).join("")}</div>`;
  const list = `<dl class="sd-kv">${m.tags.map((t) => `<dt><button class="sd-btn-link" type="button"${expanded(`tag:${t}`)}>${t}</button></dt><dd>${esc(TAG_TEXT[t])}</dd>`).join("")}</dl>`;
  return region("Tags", `${m.tags.length} of ${TAGS.length}`, zone("tags", `<div class="cp-machines-stack">${chips}${list}</div>`));
}

function modeRegion(m) {
  const mode = m.max ? `max for ${m.max.job}, ${m.max.minutes} min, then ${m.max.back}` : m.mode;
  const rows = [["Mode", m.max ? esc(mode) : modeBadge(m.mode)], ["Why", esc(m.modeWhy)], ["Set by", whoBadge(m.modeBy)], ["Since", esc(m.modeSince)]];
  const maxButton = takesJobs(m) ? `<button class="sd-btn" type="button" data-max="machine:${esc(m.id)}">${ic("timer")}Start max</button>` : "";
  return region("Mode", "", `<div class="cp-machines-stack">${facts(rows)}<div class="cp-actions">${modeSeg(m)}${maxButton}</div></div>`);
}

function limitsRegion(m) {
  const rows = [cpuMeter(m), memMeter(m), m.gpu ? meterRow("GPU", m.gpu, `${Math.round(m.gpu)}%`, { warn: null }) : "", tempMeter(m)].join("");
  return region("Limits", "Held by the governor", `<div class="cp-machines-stack">
    <div class="cp-machines-group"><span class="sd-label">Headroom now</span><div class="cp-machines-meters">${rows}</div></div>
    <dl class="sd-kv">${m.limits.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
  </div>`);
}

const resultOf = (r) => `<span class="sd-status" data-tone="${r.ok ? "success" : "danger"}">${r.ok ? "Passed" : "Failed"}</span>`;

function jobsRegion(m) {
  const runs = runsOf(m.id);
  const empty = m.serves ? `${m.id} takes no jobs. It serves ${m.serves.join(", ")}.` : m.probation ? `No jobs yet. ${m.id} takes one small job at a time until its first passes.` : "No jobs yet.";
  if (!runs.length) return region("Recent jobs", "", `<p class="sd-muted">${esc(empty)}</p>`);
  const passed = runs.filter((r) => r.ok).length;
  const strip = passStrip([...runs].reverse().map((r) => ({ state: r.ok ? "pass" : "fail", title: `${r.repo} ${r.name}, ${clock(r.at)}, ${r.ok ? "passed" : "failed"}` })), `${m.id}: ${passed} of ${runs.length} recent jobs passed`);
  const rows = runs.map((r, i) => `<tr><th scope="row"><button class="sd-btn-link" type="button"${expanded(`ran:${m.id}:${i}`)}>${titled(r.repo, r.name)}</button></th><td class="sd-num" data-label="Started">${clock(r.at)}</td><td class="sd-num" data-label="Took">${r.min} min</td><td data-label="Result">${resultOf(r)}</td></tr>`).join("");
  const table = `<div class="sd-table-wrap"><table class="sd-table" data-stack><thead><tr><th scope="col">Job</th><th scope="col" class="sd-num">Started</th><th scope="col" class="sd-num">Took</th><th scope="col">Result</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  return region("Recent jobs", `${runs.length} today`, zone("runs", `<div class="cp-machines-pass">${strip}<span>${passed} of ${runs.length} passed</span></div>${table}`));
}

export function detail(id) {
  const m = machineOf(id);
  const back = `<a class="sd-btn sd-btn-ghost" href="#runners">${ic("chevron-left")}Runners</a>`;
  if (!m) return `${pageHead("No machine called that.", id, back)}<div class="sd-regions">${region("Machines", "", `<p>Pick one on <a class="sd-btn-link" href="#runners">Runners</a>.</p>`)}</div>`;
  const state = m.resting ? "resting" : hot(m) ? "running hot" : m.serves ? "serving" : m.probation ? "waiting for its first job" : "taking work";
  const own = DECISIONS.filter((d) => d.subject === m.id).slice(0, 5);
  const placed = JOBS.filter((j) => j.place === m.id).sort(byStart);
  const head = pageHead(`${m.id} is ${state}.`, `${modeOf(m)} mode.`, back);
  return `${head}
  <div class="sd-regions">
    <div class="sd-grid cp-machines-split">${tagsRegion(m)}${modeRegion(m)}</div>
    ${region("Today", "24 hours", `<div class="cp-machines-stack">${daySchedule(m)}${temperature(m)}</div>`)}
    <div class="sd-grid cp-machines-split">${limitsRegion(m)}${region("Profile", "Detected on the machine, not typed", profileFacts(m.profile))}</div>
    ${placed.length ? region("Jobs now", jobsMeta(placed), jobsTable(placed, false)) : ""}
    ${jobsRegion(m)}
    ${region("Decisions", `<a class="sd-btn-link" href="#decisions">All ${DECISIONS.length} today</a>`, own.length ? `<ul class="sd-changes">${own.map(change).join("")}</ul>` : `<p class="sd-muted">Nothing changed on ${esc(m.id)} today.</p>`)}
  </div>`;
}

register("ran", (key) => {
  const at = key.lastIndexOf(":");
  const m = machineOf(key.slice(0, at));
  const r = runsOf(m.id)[Number(key.slice(at + 1))];
  const end = r.at + r.min / 60;
  const mode = m.day.find(([from, to]) => r.at >= from && r.at < to)?.[3] ?? m.mode;
  return breakout({
    key: `ran:${key}`, title: `${r.repo} · ${r.name}`, html: titled(r.repo, r.name), t: r.ok ? null : "danger",
    meta: [`on ${esc(m.id)}`, `${clock(r.at)}, ${r.min} min`],
    factList: [["Result", r.ok ? "Passed" : "Failed"], ["Started", clock(r.at)], ["Took", `${r.min} min`], ["Machine then", esc(mode)], ["Matched because", esc(r.why)], ["Repo class", classed(repoOf(r.repo).cls)]],
    body: schedule({
      title: `${r.repo} · ${r.name} and the mode of ${m.id}`, start: Math.max(DAY_START, r.at - 1.5), end: Math.min(DAY_END, end + 1.5), now: NOW, step: 1,
      rows: [{ name: "This job", sub: r.ok ? "passed" : "failed", selected: true, blocks: [[r.at, end, r.ok ? "completed" : "conflict", `${r.repo} ${r.name}`]] }, { name: "Mode", sub: m.id, blocks: m.day }],
      words: { completed: "Passed, resting or done", conflict: "Failed or over a limit" },
    }),
  });
});

register("tag", (tag) => {
  const carriers = MACHINES.filter((m) => m.tags.includes(tag));
  const wanted = JOBS.filter((j) => asksFor(j).includes(tag));
  const base = { key: `tag:${tag}`, title: tag, meta: [esc(TAG_TEXT[tag])] };
  const carried = ["Carried by", carriers.length ? carriers.map((m) => `<a class="sd-btn-link" href="#runners/${esc(m.id)}">${esc(m.id)}</a>`).join(", ") : "No runner"];
  if (tag !== "bots") {
    return breakout({ ...base, t: carriers.length ? null : "warning", factList: [carried, ["Jobs asking for it now", wanted.length ? `${wanted.filter((j) => j.state === "running").length} running, ${wanted.filter((j) => j.state !== "running").length} waiting` : "None"], tag === "engine" ? ["At rest", "No activity. It waits for a flag, a landed change or a window; it runs no timers and no polls"] : null] });
  }
  const { last, pass } = BOTS;
  return breakout({
    ...base, t: pass ? "accent" : last.flagged.length ? "warning" : null,
    factList: [carried, ...botFacts()],
    actions: `<button class="sd-btn" type="button" data-cp-pass${pass ? " disabled" : ""}>${ic("play")}Run a pass now</button>`,
    body: passView(),
  });
});

const freeId = (id) => {
  let n = 1;
  let out = id;
  while (machineOf(out)) out = `${id}-${(n += 1)}`;
  return out;
};

function join() {
  const { found } = ENROLL;
  const id = freeId(found.id);
  const tags = [...enroll.tags];
  MACHINES.push({
    id, tags, profile: { ...found.profile }, probation: true,
    mode: "yield", modeBy: "policy", modeWhy: "New machine: yield until its first job passes", modeSince: clock(NOW), owner: null,
    slots: [0, 1], queued: 0, cpu: 2, mem: 14, temp: 41, tempLimit: 95, tone: "pending",
    fault: "Yield until its first job passes",
    limits: [["Jobs", "One small job at a time"], ["Limits", "Copied from the other machines"], ["After its first job passes", "Goes to open"]],
    day: [[NOW - 0.1, NOW, "completed", "enrolled, no job yet"], [NOW, NOW + 1.5, "planned", "yield, one small job at a time"]],
    disk: { name: "/", used: 6, free: "1.8 TB", reclaim: "0 GB", worktrees: 0, cache: "0 GB" },
  });
  enroll = { step: 3, tags, id, at: clock(NOW) };
  focusEnroll = true;
  decide(
    { subject: id, from: "not enrolled", to: `${tags.join(", ")}; yield`, why: "Enrolled. Mirrors the others: yield until its first job passes." },
    {
      say: `${id} joined the fleet`, tone: "success",
      undo: () => {
        const at = MACHINES.findIndex((x) => x.id === id);
        if (at >= 0) MACHINES.splice(at, 1);
        traces.delete(id);
        if (enroll?.id === id) enroll = null;
      },
    },
  );
}

function toggleTag(id, tag) {
  const m = machineOf(id);
  const before = [...m.tags];
  const had = before.includes(tag);
  m.tags = had ? before.filter((t) => t !== tag) : [...before, tag];
  decide(
    { subject: `${m.id} tags`, from: had ? tag : `without ${tag}`, to: had ? `without ${tag}` : tag, why: `${had ? "Removed" : "Added"} on the control plane. ${TAG_TEXT[tag]}.` },
    { say: `${m.id} ${had ? "no longer carries" : "now carries"} ${tag}`, undo: () => { m.tags = before; } },
  );
}

function onClick(e) {
  const on = (sel) => e.target.closest(sel);
  let el;
  if (on("[data-cp-enroll]")) {
    enroll = { step: 1, tags: [...ENROLL.found.suggests] };
    focusEnroll = true;
    return redraw();
  }
  if (on("[data-cp-enroll-cancel], [data-cp-enroll-done]")) {
    enroll = null;
    return redraw();
  }
  if (on("[data-cp-enroll-checkin]")) {
    enroll.step = 2;
    focusEnroll = true;
    return redraw();
  }
  if (on("[data-cp-enroll-join]")) return join();
  if ((el = on("[data-cp-tag]"))) return toggleTag(el.dataset.cpMachine, el.dataset.cpTag);
  if (on("[data-cp-pass]")) return startPass();
}

const wired = new WeakSet();

export function wire(root) {
  if (!wired.has(root)) {
    wired.add(root);
    root.addEventListener("click", onClick);
    root.addEventListener("change", (e) => {
      if (enroll && e.target.name === "cp-enroll-tag") enroll.tags = e.target.checked ? [...enroll.tags, e.target.value] : enroll.tags.filter((t) => t !== e.target.value);
    });
  }
  mountCharts(root);
  if (focusEnroll) {
    focusEnroll = false;
    const el = root.querySelector("#cp-enroll");
    if (el) {
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }
}
