// The Work grid: every slot of every lane as a square. A square holds the agent in that slot, and the agents of one run sit together.
import { ACCOUNTS, AGENTS, CHANGES, FLAGS, JOBS, NOW, PLACES, RUNS, clock, machineOf, placeOf, repoOf, runOf, statusOf } from "./data.js";
import { breakout, esc, expanded, history, schedule, titled, tone } from "./parts.js";
import { register } from "./app.js";

const ORDER = ["failed", "waiting", "testing", "building", "working", "thinking", "idle"];
const WORD = { thinking: "thinking", working: "working", building: "building", testing: "testing", waiting: "waiting", failed: "failed", idle: "idle" };
const minutes = (since) => Math.max(0, Math.round((NOW - since) * 60));
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const byUrgency = (a, b) => ORDER.indexOf(a.doing) - ORDER.indexOf(b.doing) || a.since - b.since || a.id.localeCompare(b.id);
const inRun = (run) => AGENTS.filter((a) => a.run === run.id);
const at = (place) => AGENTS.filter((a) => a.place === place);
const doing = (list, what) => list.filter((a) => a.doing === what).length;

function now(a) {
  const place = placeOf(a.place).name;
  if (a.doing === "thinking") return `thinking on ${a.account ?? place}${a.step ? `, ${a.step}` : ""}`;
  if (a.doing === "working") return `working in ${place === "Nimbus pods" ? "a Nimbus pod" : "a Lumen cloud session"}`;
  if (a.doing === "building" || a.doing === "testing") return `${a.step} on ${a.place === "emulators" ? "an emulator" : place}`;
  if (a.doing === "waiting") return `waits for ${a.step}`;
  if (a.doing === "failed") return `${a.step} on ${place}`;
  return `waits for ${a.step || "its next task"}`;
}

const strip = (hist, label) => `<span class="sd-heatmap cp-strip" style="--cols: ${hist.length}" role="img" aria-label="${esc(label)}">${hist.map((v) => `<i style="--v: ${(v / 9).toFixed(2)}"></i>`).join("")}</span>`;

const view = { layout: "blocks", color: "state", lit: null };
export function setGridView(key, value) {
  view[key] = value;
}
/** Light the squares of one run in every lane, without a redraw. */
export function light(root, run) {
  if (view.lit === run) return;
  view.lit = run;
  const figure = root.querySelector(".cp-agents");
  if (!figure) return;
  figure.toggleAttribute("data-lit", !!run);
  for (const el of figure.querySelectorAll("[data-set]")) el.toggleAttribute("data-lit", !!run && el.dataset.set === run);
}

const HUES = [1, 2, 4, 5, 3].map((n) => `var(--sd-chart-${n})`);
const hueOf = (run) => HUES[RUNS.findIndex((r) => r.id === run)] ?? "var(--sd-chart-6)";
const lit = (run) => (view.lit === run ? " data-lit" : "");
const runIndex = (id) => RUNS.findIndex((r) => r.id === id);
const byRun = (a, b) => runIndex(a.run) - runIndex(b.run) || byUrgency(a, b);

function unit(a) {
  const run = runOf(a.run);
  const text = `${a.id} ${a.task}: ${now(a)}, ${minutes(a.since)} min. ${run.repo} · ${run.title}`;
  const heat = a.heat && statusOf(a.doing) === "running" ? ` --v: ${a.heat.toFixed(2)};` : "";
  return `<button class="sd-heatgrid-unit" type="button" data-key="agent:${a.id}" data-set="${a.run}"${lit(a.run)} data-status="${statusOf(a.doing)}" style="--hue: ${hueOf(a.run)};${heat}"${a.beat ? " data-beat" : ""}${expanded(`agent:${a.id}`)} aria-label="${esc(text)}" data-sd-tip="${esc(text)}"></button>`;
}
function changeUnit(c) {
  const run = runOf(c.run);
  const text = `change by ${c.agent}: ${c.step}, ${minutes(c.since)} min. ${run.repo} · ${run.title}`;
  return `<button class="sd-heatgrid-unit" type="button" data-key="change:${c.id}" data-set="${c.run}"${lit(c.run)} data-status="${c.status}" style="--hue: ${hueOf(c.run)}; --v: 0.6" data-open="stage:lander" aria-label="${esc(text)}" data-sd-tip="${esc(text)}"></button>`;
}
function jobUnit(j) {
  const text = `${j.repo} ${j.name}${j.value != null ? `, ${Math.round(j.value)}%` : ""}. Not started by an agent`;
  return `<button class="sd-heatgrid-unit" type="button" data-key="slot:${j.id}" style="--v: 0.5" data-open="job:${j.id}" aria-label="${esc(text)}" data-sd-tip="${esc(text)}"></button>`;
}

const KIND_SAYS = { proven: "Proven limit", theoretical: "Theoretical max", set: "Cap that was set" };
const busy = (list) => list.filter((a) => statusOf(a.doing) === "running").length;

/**
 * Load against the limit of a place: `used` of `max`, of which `closed` cannot be used right now for the reason `why`.
 * A machine counts every job in its slots, not only the ones agents queued.
 */
export function fill(p) {
  const m = machineOf(p.id);
  let used = busy(at(p.id));
  let open = p.max;
  let why = "";
  if (m) {
    used = m.slots[0];
    open = m.slots[1];
    why = m.cooling ? "cooling" : `${m.mode} mode`;
  } else if (p.id === "lumen") {
    const full = ACCOUNTS.filter((x) => x.five >= 100).length;
    open = Math.round((p.max * (ACCOUNTS.length - full)) / ACCOUNTS.length);
    why = `${count(full, "account")} full`;
  } else if (p.id === "simulators") {
    const wren = machineOf("wren");
    open = wren.slots[1] ? p.max : 0;
    why = `wren in ${wren.mode} mode`;
  } else if (p.id === "emulators") {
    used = Math.min(p.max, p.held + used);
  } else if (p.id === "lander") {
    used = CHANGES.length;
  }
  const max = Math.max(p.max, open, used);
  return { used, max, open: Math.max(open, used), closed: max - Math.max(open, used), why };
}

/** How many more agents the fleet can take now: the free sessions on every place an agent thinks on. */
export const room = () => PLACES.filter((p) => p.ai).reduce((n, p) => { const f = fill(p); return n + f.open - f.used; }, 0);

function sets(list, draw) {
  const by = new Map();
  for (const item of list) by.set(item.run, [...(by.get(item.run) ?? []), item]);
  return [...by].sort((a, b) => runIndex(a[0]) - runIndex(b[0])).map(([run, items]) => `<span class="sd-heatgrid-set" data-set-of="${run}">${items.map(draw).join("")}</span>`).join("");
}

const poolCols = (max) => (max <= 4 ? [max, max] : max <= 12 ? [4, 4] : [8, 12]);
const STAGE_GAP = 22;
const LANE_GAP = 12;
const NAME_ROOM = 64;

function lane(p) {
  const f = fill(p);
  const here = p.id === "lander" ? [] : at(p.id);
  const inSlots = here.filter((a) => statusOf(a.doing) === "running").sort(byRun);
  const outside = here.filter((a) => statusOf(a.doing) !== "running").sort((a, b) => ORDER.indexOf(a.doing) - ORDER.indexOf(b.doing) || byRun(a, b));
  const filled = p.id === "lander" ? sets(CHANGES, changeUnit) : sets(inSlots, unit);
  const shown = p.id === "lander" ? CHANGES.length : inSlots.length;
  const jobs = machineOf(p.id) ? JOBS.filter((j) => j.place === p.id && j.state === "running" && !inSlots.some((a) => a.job === j.id)).slice(0, Math.max(0, f.used - shown)) : [];
  const used = Math.max(f.used, shown);
  const held = Math.max(0, used - shown - jobs.length);
  const free = Math.max(0, f.open - used);
  const closed = Math.max(0, f.max - Math.max(f.open, used));
  const waiting = doing(here, "waiting");
  const failed = doing(here, "failed") + (p.id === "lander" ? CHANGES.filter((c) => c.status === "failed").length : 0);
  const idle = outside.length - waiting - doing(here, "failed");
  const t = failed ? "danger" : waiting ? "warning" : null;
  const says = `${f.used} of ${f.max} ${p.unit} in use. ${KIND_SAYS[p.kind]}: ${p.proof}.${closed ? ` ${closed} closed now, ${f.why}.` : ""}`;
  const [cols, wide] = poolCols(f.max);
  const name = `<b>${esc(p.name)}</b><span class="sd-heatgrid-load"><b>${f.used}</b> / ${f.max}</span>`;
  const attrs = `class="sd-heatgrid-lane-name" data-key="col:${p.id}" data-sd-tip="${esc(says)}"`;
  const out = [waiting ? `<span data-tone="warning">${waiting} waiting</span>` : "", doing(here, "failed") ? `<span data-tone="danger">${doing(here, "failed")} failed</span>` : "", idle ? `<span>${idle} idle</span>` : ""].filter(Boolean).join("");
  return `<div class="sd-heatgrid-lane" data-lane="${p.id}"${tone(t)}>
    ${p.href ? `<a ${attrs} href="${p.href}">${name}</a>` : `<button ${attrs} type="button"${expanded(p.opens)}>${name}</button>`}
    <div class="sd-heatgrid-pool" data-sd-check-ignore="target" style="--cols: ${cols}; --cols-wide: ${wide}" role="group" aria-label="${esc(`${p.name}: ${f.used} of ${f.max} ${p.unit} in use`)}">${filled}${jobs.map(jobUnit).join("")}${`<i title="In use by other work"></i>`.repeat(held)}${`<i data-slot="free"></i>`.repeat(free)}${`<i data-slot="closed"></i>`.repeat(closed)}</div>
    ${outside.length ? `<div class="sd-heatgrid-wait"><span>${out}</span><div class="sd-heatgrid-queue" data-sd-check-ignore="target">${sets(outside, unit)}</div></div>` : ""}
  </div>`;
}

function stages() {
  const sum = (at) => PLACES.reduce((n, p) => n + poolCols(fill(p).max)[at], 0);
  const groups = [];
  for (const p of PLACES) {
    if (p.group || !groups.length) groups.push({ name: p.group ?? "", lanes: [] });
    groups.at(-1).lanes.push(p);
  }
  const gaps = STAGE_GAP * (groups.length - 1) + LANE_GAP * (PLACES.length - groups.length) + NAME_ROOM;
  return `<div class="sd-heatgrid-lanes" style="--fit: ${sum(0)}; --fit-wide: ${sum(1)}; --fit-gaps: ${gaps}px">${groups.map((g) => `<div class="sd-heatgrid-stage" role="group" aria-label="${esc(g.name)}"><span>${esc(g.name)}</span><div>${g.lanes.map(lane).join("")}</div></div>`).join("")}</div>`;
}

function entry(run) {
  const agents = inRun(run);
  const failed = doing(agents, "failed");
  const waiting = doing(agents, "waiting");
  const pct = Math.round((run.landed / run.tasks) * 100);
  return `<button class="sd-heatgrid-entry" type="button" data-key="run:${run.id}" data-set="${run.id}"${lit(run.id)} style="--hue: ${hueOf(run.id)}"${expanded(`run:${run.id}`)}>
    <i aria-hidden="true"></i><b>${titled(run.repo, run.title)}</b>
    <span><span>${count(agents.length, "agent")}</span>${failed ? `<span data-tone="danger">${failed} failed</span>` : ""}${waiting ? `<span data-tone="warning">${waiting} waiting</span>` : ""}<span><b>${run.landed}</b> of ${run.tasks}</span></span>
    <span class="sd-meter" role="img" aria-label="${pct}% landed" data-tone="success" style="--value: ${pct}"></span>
  </button>`;
}

const pick = (key, options) => `<div class="sd-seg sd-seg-inline" role="group" aria-label="${key === "layout" ? "Lanes drawn as" : "Squares colored by"}">${options.map(([id, label]) => `<button type="button" aria-pressed="${view[key] === id}" data-grid-${key}="${id}">${label}</button>`).join("")}</div>`;

export function agentGrid() {
  const byState = view.color === "state";
  return `<figure class="sd-heatgrid cp-agents" data-chart-theme="spectrum" data-layout="${view.layout}" data-color="${view.color}"${view.lit ? " data-lit" : ""} aria-labelledby="cp-grid-h">
    <div class="sd-heatgrid-head"><span class="sd-label sd-label-strong" id="cp-grid-h">Where every agent is now</span>
      <div class="cp-agents-picks">${pick("layout", [["blocks", "Blocks"], ["strips", "Strips"]])}${pick("color", [["state", "By state"], ["set", "By run"]])}</div>
      <div class="sd-heatgrid-key">${byState ? `<span data-status="running"><i style="--v: 0.15"></i><i style="--v: 0.45"></i><i style="--v: 0.75"></i><i style="--v: 1"></i>Working, brighter is more requests a minute</span>` : ""}<span data-status="waiting"><i></i>Waiting</span><span data-status="failed"><i></i>Failed</span><span><i style="--v: 0.5"></i>Other work</span><span><i data-slot="free"></i>Free</span><span><i data-slot="closed"></i>Closed now</span></div>
    </div>
    ${stages()}
    <div class="sd-heatgrid-sets" role="group" aria-label="Runs">${RUNS.map(entry).join("")}</div>
  </figure>`;
}

const tally = (agents) => ORDER.map((d) => [doing(agents, d), WORD[d]]).filter(([n]) => n).map(([n, word]) => `${n} ${word}`).join(", ");

function blockedBy(agents) {
  const waits = agents.filter((a) => a.doing === "waiting");
  if (!waits.length) return "Nothing";
  const by = new Map();
  for (const a of waits) by.set(a.step, (by.get(a.step) ?? 0) + 1);
  return [...by].sort((p, q) => q[1] - p[1]).map(([what, n]) => `${n} for ${esc(what)}`).join("; ");
}

register("run", (id) => {
  const run = runOf(id);
  const agents = inRun(run).sort(byUrgency);
  const failed = doing(agents, "failed");
  const inLander = CHANGES.filter((c) => c.run === id);
  const flag = FLAGS.find((x) => x.run === id);
  return breakout({
    key: `run:${id}`, title: `${run.repo} · ${run.title}`, html: titled(run.repo, run.title), t: failed ? "danger" : null,
    meta: [count(agents.length, "agent"), `${run.kind}, started ${clock(run.started)} by ${run.by}`],
    factList: [
      ["Now", tally(agents)],
      flag ? ["Started for", `<a class="sd-btn-link" href="#flags/flag:${flag.id}">${esc(flag.text)}</a>, a flag from ${esc(flag.by)}`] : null,
      ["Landed", `${run.landed} of ${run.tasks} changes, ${run.refused} sent back by the lander`],
      ["In the lander", inLander.length ? `${count(inLander.length, "change")}: ${esc([...new Set(inLander.map((c) => c.step))].join("; "))}` : "Nothing"],
      ["Waiting", blockedBy(agents)],
      ["Code may go to", repoOf(run.repo).cls === "sealed" ? "Home only" : repoOf(run.repo).cls === "private" ? (run.repo === "parley" ? "Home and Nimbus, the outside service parley names" : "Home only; this repo names no outside service") : "Anywhere"],
    ],
    body: `<div class="sd-table-wrap"><table class="sd-table" data-stack><thead><tr><th>Agent</th><th>Task</th><th>Now</th><th class="sd-num">For</th><th>Last hour</th><th class="sd-num">Turns</th><th class="sd-num">Landed</th></tr></thead><tbody>${agents.map((a) => `<tr data-key="row:${a.id}"${tone(a.doing === "failed" ? "danger" : a.doing === "waiting" ? "warning" : null)}>
      <th scope="row"><button class="sd-btn-link" type="button"${expanded(`agent:${a.id}`)}>${esc(a.id)}</button></th><td data-label="Task">${esc(a.task)}</td>
      <td data-label="Now"><span class="sd-status"${tone(a.doing === "failed" ? "danger" : a.doing === "waiting" ? "warning" : a.doing === "idle" ? null : "accent")}>${esc(now(a))}</span></td>
      <td class="sd-num" data-label="For">${minutes(a.since)} min</td><td data-label="Last hour">${strip(a.hist, `${a.id}, turns in each of the last twelve 5 minutes`)}</td>
      <td class="sd-num" data-label="Turns">${a.hist.reduce((n, v) => n + v, 0)}</td><td class="sd-num" data-label="Landed">${a.landed}</td></tr>`).join("")}</tbody></table></div>`,
  });
});

register("agent", (id) => {
  const a = AGENTS.find((x) => x.id === id);
  const run = runOf(a.run);
  const from = NOW - 1.5;
  const past = history(id.length + a.tokens, from, a.since - 0.03, ["check passed", "thinking", "check passed", "submitted a change"]);
  const state = { failed: "conflict", waiting: "proposed", idle: "planned" }[a.doing] ?? "driving";
  return breakout({
    key: `agent:${id}`, title: `${id} · ${a.task}`, t: a.doing === "failed" ? "danger" : a.doing === "waiting" ? "warning" : null,
    meta: [titled(run.repo, run.title), esc(a.model)],
    factList: [
      ["Now", `${esc(now(a))}, for ${minutes(a.since)} min`],
      ["Thinks on", a.account ? `${esc(a.account)}, ${esc(a.model)}` : esc(a.model)],
      ["Worktree", `<code>trees/${esc(run.repo)}/${esc(id.replace(":", "-"))}</code> on ${a.home === "lumen" || a.home === "embers" ? "heron" : esc(placeOf(a.home).name)}`],
      ["Last hour", `${a.hist.reduce((n, v) => n + v, 0)} turns, ${a.tokens}k tokens`],
      ["Changes", `${a.landed} landed, ${a.failed} failed checks`],
    ],
    actions: `<button class="sd-btn sd-btn-ghost" type="button" data-open="run:${run.id}">Its run</button>`,
    body: schedule({ title: `${id}, ${clock(from)} to now`, start: from, end: NOW + 0.25, now: NOW, step: 0.25, rows: [{ name: id, sub: WORD[a.doing], blocks: [...past, [a.since, NOW, state, now(a)]] }], legend: ["driving", "completed", "proposed", "conflict"], words: { driving: "Working", completed: "Done", proposed: "Waiting", conflict: "Failed" } }),
  });
});

/** What the stage tiles above the grid count. */
export const agentCounts = () => ({
  waiting: AGENTS.filter((a) => a.doing === "waiting" && !a.quota).length,
  building: AGENTS.filter((a) => a.doing === "building" || a.doing === "testing").length,
  failed: doing(AGENTS, "failed"),
  thinking: AGENTS.filter((a) => a.doing === "thinking" || a.doing === "working").length,
  quota: AGENTS.filter((a) => a.quota).length,
});
