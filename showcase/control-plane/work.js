// The home view: every agent and where it is now, from commit to landed. Every part opens a breakout over time.
import { AGENTS, BOTS, BUILD, DECISIONS, FLAGS, JOBS, LANDING, LANES, LOOP, MACHINES, NEEDS, NOW, PULSE, QUEUE_TOTAL, RUNS, asks, clock, jobOf, machineOf, repoOf, takesJobs, windowNow } from "./data.js";
import { breakout, checklist, esc, expanded, history, ic, modeBadge, modeSeg, need, pageHead, region, colored, repoName, schedule, titled, tone, zone } from "./parts.js";
import { redraw, register } from "./app.js";
import { needAbout } from "./bar.js";
import { agentCounts, agentGrid, light, room, setGridView } from "./grid.js";
import { botFacts, coverage, coverageTotals, passView, startPass } from "./bots.js";
import { drawSpark } from "../../src/js/index.js";

const jobName = (j) => `${j.repo} · ${j.name}`;
const short = (j) => `${j.repo} ${j.name}`;
const running = () => JOBS.filter((j) => j.state === "running");
const queued = () => JOBS.filter((j) => j.state === "queued");

const heat = (m) => (m.temp >= (m.tempLimit ?? 100) - 4 || m.tone === "danger" ? (m.tone ?? "warning") : m.temp >= 80 ? "warning" : null);
const alerting = (t) => (t === "danger" || t === "warning" ? " data-alert" : "");

function hostTile(m) {
  const mode = m.max ? "max" : m.mode;
  const dot = m.resting ? `<span class="sd-dot" data-tone="success" data-shape="hollow"></span>` : `<span class="sd-dot"${tone(m.tone ?? "success")}></span>`;
  const quiet = m.quiet != null;
  const glow = quiet || !alerting(m.tone) ? "" : `<span class="sd-glow" aria-hidden="true" data-sd-glow="breathe"${tone(m.tone)}></span>`;
  const work = m.resting ? `<span class="sd-status" data-tone="success">Resting</span>` : m.serves ? `<span>Serving ${m.serves.length}</span>` : "";
  return `<button class="sd-host" type="button" data-key="host:${m.id}" data-sd-contextmenu="cp-menu-${m.id}"${tone(quiet ? "pending" : m.tone)}${quiet ? "" : alerting(m.tone)}${m.resting && !quiet ? " data-resting" : ""}${expanded(`machine:${m.id}`)}>
    <span class="sd-host-head">${dot}<b class="sd-host-name">${m.id}</b></span>
    <span class="sd-host-line">${modeBadge(mode)}${work}<span class="sd-host-heat"${tone(heat(m))}>${m.temp}°C</span></span>
    ${m.owner ? `<span class="sd-host-line"><span class="sd-status" data-tone="extra">Owner: ${esc(m.owner.toLowerCase())}</span></span>` : ""}
    ${quiet ? `<span class="sd-host-note">No report since ${clock(m.quiet)}. These numbers are from then.</span>` : m.max ? `<span class="sd-host-note">${esc(m.max.job)}, ${m.max.minutes} min, then ${m.max.back}</span>` : m.fault ? `<span class="sd-host-note">${esc(m.fault)}</span>` : ""}
    <span class="sd-host-load" style="--v: ${m.cpu}%"></span>${glow}
  </button>`;
}

const gateNow = (b) => b.gates.find(([, st]) => st === "running" || st === "failed")?.[0];

const stageTile = (key, label, value, sub, t) =>
  `<button class="sd-stat-box cp-stage" type="button" data-key="stage-tile:${key}"${tone(t)}${expanded(`stage:${key}`)}><span class="sd-stat-label">${label}</span><span class="sd-stat-value">${value}</span><span class="sd-stat-sub">${esc(sub)}</span></button>`;

function stages() {
  const now = agentCounts();
  const commits = LANDING.commits.reduce((n, c) => n + c.count, 0);
  const waiting = FLAGS.filter((x) => x.state === "open" && x.urgency !== "urgent").length;
  const w = windowNow();
  return `<div class="cp-stages">
    <a class="sd-stat-box cp-stage" href="#flags" data-key="stage-tile:flags"${tone(waiting && !w.open ? "pending" : null)}><span class="sd-stat-label">Flags</span><span class="sd-stat-value">${FLAGS.length}</span><span class="sd-stat-sub">${waiting} wait for ${w.open ? "a start" : "a window"}</span></a>
    ${stageTile("committed", "Committed", commits, "wait for the next batch")}
    ${stageTile("queued", "Queued", QUEUE_TOTAL, `${now.waiting} from agents`, queued().some((j) => j.waits) ? "pending" : null)}
    ${stageTile("landed", "Landed in 24 h", LANDING.landed.total, `${LANDING.landed.failed} failed, median ${LANDING.landed.median}`, "success")}
  </div>`;
}

function loop() {
  const stage = (s) => {
    const inner = `<span class="sd-stat-label">${esc(s.name)}</span><span class="sd-stat-value">${esc(s.value)}</span><span class="sd-stat-sub">${esc(s.sub)}</span><span class="sd-spark cp-loop-trend" aria-hidden="true" data-drawn data-tone="success" data-values="${s.weeks.join(" ")}"></span><span class="sd-stat-sub">${esc(s.delta)}</span>`;
    return s.href ? `<a class="sd-stat-box cp-stage" href="${s.href}" data-key="loop:${s.id}">${inner}</a>` : `<button class="sd-stat-box cp-stage" type="button" data-key="loop:${s.id}"${expanded(s.opens)}>${inner}</button>`;
  };
  return `<div class="cp-loop">${LOOP.map(stage).join("")}</div>`;
}

const KINDS = [["owned", "Owned"], ["rented", "Rented"], ["hosted", "Hosted"], ["device", "Device"]];
const WRONG = () => [
  ...LANDING.batches.filter((b) => b.state === "failed").map((b) => ({ id: `batch-${b.id}`, t: "danger", text: `batch ${b.id} failed at ${gateNow(b)}, ${b.fixer.agent} is fixing it`, opens: `batch:${b.id}` })),
  { id: "quota", t: "warning", text: "2 of 8 Lumen quota windows are at 100%", href: "#accounts" },
];

export const live = true;

let caughtUp = false;
function catchUp() {
  if (caughtUp) return "";
  const { since, landed, failed, fixed } = PULSE.away;
  const later = DECISIONS.filter((d) => d.at >= since);
  const by = (who) => later.filter((d) => d.who === who).length;
  const lines = [
    ["publish", `${landed} commits landed. ${failed} batches failed and ${fixed} were fixed forward.`, landed],
    by("governor") ? ["shield-check", `The governor changed a mode ${by("governor") === 1 ? "once" : `${by("governor")} times`}.`, by("governor")] : null,
    by("AI") ? ["sparkle", `AI changed the fleet ${by("AI") === 1 ? "once" : `${by("AI")} times`}, each approved by you.`, by("AI")] : null,
  ].filter(Boolean);
  return `<section class="sd-catchup cp-catchup" aria-labelledby="cp-catchup-h" data-key="catchup">
    <header class="sd-catchup-head"><h2 class="sd-catchup-title" id="cp-catchup-h">Since ${since}</h2><span class="sd-catchup-stat">${later.length} decisions</span></header>
    <ul class="sd-catchup-list">${lines.map(([glyph, text, count]) => `<li><span class="sd-catchup-mark">${ic(glyph)}</span><span class="sd-catchup-text">${esc(text)}</span><span class="sd-catchup-count">${count}</span></li>`).join("")}</ul>
    <div class="sd-catchup-actions"><a class="sd-btn sd-btn-sm" href="#decisions">Show the decisions</a><button class="sd-btn sd-btn-sm sd-btn-ghost" type="button" data-caught-up>Mark as seen</button></div>
  </section>`;
}

const wired = new WeakSet();
export function wire(root) {
  for (const el of root.querySelectorAll(".cp-loop-trend:empty")) drawSpark(el);
  if (wired.has(root)) return;
  wired.add(root);
  const lightFrom = (e) => light(root, e.target.closest?.(".cp-agents [data-set]")?.dataset.set ?? null);
  root.addEventListener("pointerover", lightFrom);
  root.addEventListener("focusin", lightFrom);
  root.addEventListener("pointerleave", () => light(root, null));
  root.addEventListener("click", (e) => {
    const pick = e.target.closest("[data-grid-layout], [data-grid-color]");
    if (pick) {
      if (pick.dataset.gridLayout) setGridView("layout", pick.dataset.gridLayout);
      else setGridView("color", pick.dataset.gridColor);
      return redraw();
    }
    if (e.target.closest("[data-cp-pass]")) return startPass();
    if (!e.target.closest("[data-caught-up]")) return;
    caughtUp = true;
    redraw();
  });
}

export function render() {
  const wrong = WRONG();
  const cover = coverageTotals();
  return `${pageHead(`${AGENTS.length} agents on ${RUNS.length} runs, room for ${room()} more.`, `${NEEDS.length} wait on you.`, `<button class="sd-btn" type="button" data-ask>${ic("sparkle")}Ask AI</button>`)}
  <div class="sd-regions">
    ${region("Machines", `${MACHINES.length} enrolled`, zone("machines", `<div class="sd-hosts" style="--min: 11rem">${MACHINES.map(hostTile).join("")}</div>`))}
    ${region("Work", "", zone("work", `${stages()}${agentGrid()}`))}
    <div class="cp-split">
      ${region("Waiting on you", String(NEEDS.length), zone("needs", NEEDS.length ? `<div>${NEEDS.map((n) => need({ ...n, opens: needAbout(n.id) })).join("")}</div>` : `<div class="sd-empty"><span class="sd-mascot" data-sd-mascot="eagle" data-mood="calm" data-tone="success" data-drawn></span><p class="sd-empty-title">Nothing waits on you</p></div>`))}
      ${region("Wrong now", String(wrong.length), zone("wrong", `<div>${wrong.map((w) => `<article class="sd-row" data-wrap data-key="wrong:${w.id}" data-alert${tone(w.t)}><span class="sd-dot"></span><div class="sd-row-body"><p class="sd-row-title">${esc(w.text)}</p><p class="sd-meta">${w.opens ? `<button class="sd-btn-link" type="button" data-open="${w.opens}">Show it over time</button>` : `<a class="sd-btn-link" href="${w.href}">Accounts</a>`}</p></div></article>`).join("")}</div>`))}
      ${catchUp()}
    </div>
    ${region("The loop", "what each stage takes now, with its last 8 weeks", zone("loop", loop()))}
    ${region("Newest build", `${cover.done} of ${cover.total} exercised, ${cover.left} not yet, ${cover.flagged} flagged`, coverage())}
  </div>`;
}

const PAST = ["parley clippy", "depot check", "marlin build", "gauge bench", "aerie check", "parley build"];

function slotRows(m, from) {
  const mine = (j) => j.place === m.id;
  const live = running().filter(mine);
  const slots = Array.from({ length: Math.max(m.slots[1], live.length, 1) }, (_, i) => ({ name: `${m.id} slot ${i + 1}`, sub: "", blocks: history(i + m.id.length, from, NOW - 0.6, PAST), free: NOW }));
  live.forEach((j, i) => {
    slots[i].blocks.push([j.at[2], j.at[3], "driving", short(j), `job:${j.id}`]);
    slots[i].free = j.at[3];
    slots[i].sub = jobName(j);
  });
  if (m.resting || m.serves) for (const s of slots) Object.assign(s, { blocks: [], sub: m.resting ? "resting" : "serving" });
  for (const j of queued().filter((x) => mine(x) && x.at[2] != null).sort((a, b) => a.at[2] - b.at[2])) {
    const s = [...slots].sort((a, b) => a.free - b.free)[0];
    const start = Math.max(s.free + 0.04, j.at[2]);
    const end = start + (j.at[3] - j.at[2]);
    s.blocks.push([start, end, "planned", short(j), `job:${j.id}`]);
    s.free = end;
  }
  const waiting = queued().filter((j) => mine(j) && j.at[2] == null);
  const rows = slots.map(({ name, sub, blocks }) => ({ name, sub, blocks }));
  if (waiting.length) rows.push({ name: "Waiting", sub: `${waiting.length} ${waiting.length === 1 ? "job" : "jobs"}`, blocks: waiting.map((j) => [j.at[1], NOW, "proposed", `${jobName(j)} waits for ${j.waits ?? m.id}`, `job:${j.id}`]) });
  return rows;
}

register("machine", (id) => {
  const m = machineOf(id);
  if (!m) return breakout({ key: `machine:${id}`, title: id, meta: ["No longer enrolled"] });
  const from = NOW - 1.5;
  const mode = m.max ? "max" : m.mode;
  return breakout({
    key: `machine:${id}`, title: id, t: m.tone, marks: modeBadge(mode),
    meta: [m.tags.join(", "), Object.values(m.profile).slice(0, 4).join(", ")],
    factList: [
      ["Mode", m.max ? `max for ${esc(m.max.job)}, ${m.max.minutes} min, then ${m.max.back}` : `${esc(m.modeWhy)}. Set by ${m.modeBy}, ${m.modeSince}.`],
      ["Slots", m.serves ? `Serves ${esc(m.serves.join(", "))}` : `${m.slots[0]} of ${m.slots[1]} in use, ${m.queued} waiting`],
      ["Temperature", `${m.temp}°C of a ${m.tempLimit}°C limit`],
      ["Load", `CPU ${m.cpu}%, memory ${m.mem}%${m.gpu ? `, GPU ${m.gpu}%` : ""}`],
      m.owner ? ["Owner", esc(m.owner)] : null,
      m.fault ? ["Wrong now", esc(m.fault)] : null,
    ],
    actions: `${modeSeg(m)}<button class="sd-btn" type="button" data-max="machine:${id}">${ic("timer")}Start max</button><a class="sd-btn sd-btn-ghost" href="#runners/${id}">Machine page</a>`,
    body: schedule({ title: `${id}, ${clock(from)} to ${clock(NOW + 1.5)}`, start: from, end: NOW + 1.5, now: NOW, step: 0.5, rows: [{ name: "Mode", sub: `${mode} since ${m.modeSince}`, blocks: m.day }, ...slotRows(m, from)] }),
  });
});

register("job", (id) => {
  const j = jobOf(id);
  if (!j) return breakout({ key: `job:${id}`, title: `Job ${id}`, meta: ["No longer queued or running"] });
  const repo = repoOf(j.repo);
  const m = machineOf(j.place);
  const from = Math.min(j.at[0], NOW - 1) - 0.1;
  const life = [[j.at[0], j.at[1], "completed", "committed, entering the queue"]];
  if (j.at[2] == null) life.push([j.at[1], NOW, "proposed", `queued, waits for ${j.waits ?? j.place}`]);
  else {
    if (j.at[2] > j.at[1]) life.push([j.at[1], j.at[2], "proposed", "queued"]);
    life.push([j.at[2], j.at[3], j.state === "running" ? "driving" : "planned", `${j.state === "running" ? "running" : "planned"} on ${j.place}`]);
  }
  const waited = Math.round(((j.at[2] != null && j.state === "running" ? j.at[2] : NOW) - j.at[1]) * 60);
  return breakout({
    key: `job:${id}`, title: jobName(j), html: titled(j.repo, j.name), t: j.state === "running" ? "accent" : null,
    meta: [j.state, `matched to ${esc(j.place)}`],
    factList: [
      ["Needs", esc(Object.entries(j.needs).map(([k, v]) => `${k} ${v}`).join(", "))],
      ["Asks for", asks(j).join(", ")],
      ["Matched", `${esc(j.place)}: ${esc(j.reason)}`],
      ["Waited", `${waited} min in the queue`],
      ["Code may go to", repo.cls === "sealed" ? "Home only" : repo.cls === "private" ? (repo.names?.length ? `Home and ${repo.names.join(", ")}, the outside service ${repo.id} names` : "Home only; this repo names no outside service") : "Anywhere"],
    ],
    actions: j.max && j.state !== "running" ? `<button class="sd-btn" type="button" data-max="job:${id}">${ic("timer")}Start max for this job</button>` : "",
    body: schedule({ title: `${jobName(j)} and what is ahead of it on ${j.place}`, start: from, end: NOW + 1.5, now: NOW, step: 0.5, rows: [{ name: "This job", sub: j.state, blocks: life }, ...(m ? slotRows(m, from) : laneRows(j.place, from))], words: { completed: "Done", proposed: "Waiting" } }),
  });
});

const laneRows = (name, from) => [{ name, sub: "rented lane", blocks: [...history(name.length, from, NOW - 0.4, ["inkwell check", "courier smoke test", "quire lint"]), ...running().filter((j) => j.place === name).map((j) => [j.at[2], j.at[3], "driving", jobName(j), `job:${j.id}`])] }];

function placement(from, to) {
  return schedule({ title: `Where every job runs, ${clock(from)} to ${clock(to)}`, start: from, end: to, now: NOW, step: 0.5, rows: [...MACHINES.filter(takesJobs).flatMap((m) => slotRows(m, from).map((r) => ({ ...r, open: `machine:${m.id}` }))), ...laneRows("Nimbus pods", from)], words: { completed: "Done", proposed: "Waiting" } });
}

register("stage", (key) => {
  const land = LANDING;
  if (key === "committed") {
    return breakout({
      key: "stage:committed", title: "Committed", meta: ["an agent commits, runs a preflight of a few seconds, submits and is free"],
      factList: [
        ["Waiting for the lander", land.commits.map((c) => `${repoName(c.repo)} ${c.count}`).join(", ")],
        ["Preflight", "Format and a compile check of the files it touched, about 6 s"],
        ["Then", "The lander compile-checks each change by itself, then lands changes that touch different files in one batch"],
        ["A failure goes to", "The thread that wrote it when that thread is on the lander's machine, else one fixer for each distinct failure"],
        ["Grouped as duplicates", `${land.duplicates.length} groups`],
      ],
      body: `<div class="sd-table-wrap"><table class="sd-table"><thead><tr><th>Duplicate group</th><th>Items</th><th>Kept</th></tr></thead><tbody>${land.duplicates.map((d) => `<tr><th scope="row">${d.kind}</th><td>${d.items.map(esc).join("<br>")}</td><td><code>${esc(d.kept)}</code></td></tr>`).join("")}</tbody></table></div>`,
    });
  }
  if (key === "queued") {
    const list = queued();
    const longest = [...queued()].sort((a, b) => a.at[1] - b.at[1])[0];
    return breakout({
      key: "stage:queued", title: "Queued", meta: ["a job asks for tags; the first open runner that carries them takes it, and the match records its reason"],
      factList: [["Jobs", `${QUEUE_TOTAL} queued, ${list.filter((j) => j.at[2] == null).length} without a start time`], ["Longest wait", `${titled(longest.repo, longest.name)}, ${Math.round((NOW - longest.at[1]) * 60)} min`], ["Next to start", colored("gauge · clippy on heron, about 2 min")], ["Blocked by", "wren on battery, the owner's render on kestrel, 4 of 4 emulators leased"]],
      body: placement(NOW - 1.5, NOW + 2),
    });
  }
  if (key === "lander") return builders.lander();
  return breakout({
    key: "stage:landed", title: "Landed", t: "success", meta: ["last 24 h"],
    factList: [["Landed", String(land.landed.total)], ["Failed", `${land.landed.failed}, fixed forward by ${land.landed.fixers} fixer runs`], ["Commit to landed", `median ${land.landed.median}`], ["Issue runs", String(land.landed.issues)]],
    actions: `<a class="sd-btn sd-btn-ghost" href="#scorecard">Scorecard</a>`,
    body: schedule({ title: "Landings by repo, 08:00 to now", start: 8, end: 21, now: NOW, rows: ["parley", "marlin", "gauge", "aerie", "depot", "inkwell"].map((r, i) => ({ name: r, repo: true, sub: `${[46, 19, 12, 17, 11, 27][i]} landed`, blocks: history(i + 3, 8, NOW, [`${r} batch`]).map((b, k) => (k % 6 === 4 ? [b[0], b[1], "conflict", `${r} batch failed, fixed forward`] : b)) })), legend: ["completed", "conflict"], words: { completed: "Landed", conflict: "Failed, fixed forward" } }),
  });
});

const GATE_RESULT = { fmt: "0 files changed", clippy: "0 warnings", build: "4 targets", e2e: "42 of 42", land: "pushed" };
const GATE_FAILED = { build: "strings.json: merge conflict", e2e: "2 of 42 failed", clippy: "3 warnings", fmt: "2 files differ", land: "push rejected" };
const gates = (b) => checklist(`Gates of batch ${b.id}`, b.gates.map(([name, s]) => ({
  name, status: s ?? "queued",
  result: s === "done" ? GATE_RESULT[name] : s === "failed" ? GATE_FAILED[name] : s === "running" ? `${Math.min(95, 20 + (b.age ?? 2) * 15)}%` : "",
  value: s === "running" ? Math.min(95, 20 + (b.age ?? 2) * 15) : null,
})));
const builders = {
  lander() {
    const rows = LANDING.batches.flatMap((b) => [
      { name: `batch ${b.id}`, sub: `${b.commits} commits, ${b.repos}`, open: `batch:${b.id}`, blocks: [[b.at[0], b.at[1], b.state === "failed" ? "conflict" : "driving", b.state === "failed" ? "failed at build" : "gates 3 of 5"]] },
      ...(b.fixer ? [{ name: b.fixer.agent, sub: `fixes batch ${b.id} forward`, blocks: [[b.fixer.at[0], b.fixer.at[1], "driving", b.fixer.note]] }] : []),
    ]);
    return breakout({
      key: "stage:lander", title: "Lander", t: "accent", meta: ["checks each submitted change by itself, then lands changes that touch different files in one batch"],
      factList: [["In the gates", "batch 412, 5 commits"], ["Fixing forward", "fixer:31 on batch 411"], ["Waiting", "6 commits for batch 413"], ["Runs on", "heron"]],
      body: `${LANDING.batches.map(gates).join("")}${schedule({ title: "Batches and fixer runs, 19:00 to 21:30", start: 19, end: 21.5, now: NOW, step: 0.5, rows, legend: ["driving", "conflict"], words: { driving: "Running", conflict: "Failed" } })}`,
    });
  },
};

register("loop", () => breakout({
  key: "loop:exercised", title: "Exercised by bots and e2e", t: BOTS.pass ? "accent" : BOTS.last.flagged.length ? "warning" : null,
  meta: [`${repoName(BUILD.repo)} ${esc(BUILD.sha)}`, "every build is exercised once it runs in the real app"],
  factList: botFacts(),
  actions: `<button class="sd-btn" type="button" data-cp-pass${BOTS.pass ? " disabled" : ""}>${ic("play")}Run a pass now</button><a class="sd-btn sd-btn-ghost" href="#runners/tag:bots">The bots tag</a>`,
  body: passView(),
}));

register("batch", (id) => {
  const b = LANDING.batches.find((x) => x.id === id);
  if (!b) return breakout({ key: `batch:${id}`, title: `Batch ${id}`, meta: ["No longer active"] });
  const failed = b.state === "failed";
  return breakout({
    key: `batch:${id}`, title: `batch ${id}`, t: failed ? "danger" : "accent", meta: [`${b.commits} commits`, b.repos.split(", ").map((r) => repoName(r)).join(", "), `gates on ${b.machine}`],
    factList: [["State", failed ? "Failed at build" : "In the gates, 3 of 5 done"], failed ? ["Fix forward", `${b.fixer.agent}: ${esc(b.fixer.note)}`] : ["Lands in", "about 6 min"], ["Same failure", failed ? "Grouped with batches 409 and 406" : "None"]],
    body: `${gates(b)}${schedule({ title: `batch ${id} over time`, start: 19, end: 21.5, now: NOW, step: 0.5, rows: [{ name: `batch ${id}`, sub: b.repos, blocks: [[b.at[0], b.at[1], failed ? "conflict" : "driving", failed ? "failed at build" : "gates 3 of 5"]] }, ...(b.fixer ? [{ name: b.fixer.agent, sub: "fixer run", blocks: [[b.fixer.at[0], b.fixer.at[1], "driving", b.fixer.note]] }] : []), ...slotRows(machineOf(b.machine), 19)], words: { completed: "Done" } })}`,
  });
});

register("lanes", (kind) => {
  const lanes = LANES.filter((l) => l.kind === kind);
  const label = KINDS.find(([k]) => k === kind)[1];
  const rate = (l) => (l.pass[1] ? `${Math.round((l.pass[0] / l.pass[1]) * 100)}% of ${l.pass[1]} runs` : "no runs");
  return breakout({
    key: `lanes:${kind}`, title: `${label} lanes`, t: lanes.find((l) => l.tone)?.tone, meta: [`${lanes.filter((l) => !l.retired).length} of ${lanes.length} on`],
    actions: lanes.map((l) => `<label class="sd-check"><input type="checkbox" role="switch" data-retire="${l.id}"${l.retired ? "" : " checked"}><span class="sd-check-text">${esc(l.name)}</span></label>`).join("") + `<a class="sd-btn sd-btn-ghost" href="#runners">Runners page</a>`,
    body: `<div class="sd-table-wrap"><table class="sd-table"><thead><tr><th>Lane</th><th>Cap</th><th>Used</th><th>Spend</th><th>Passes</th><th>Takes</th></tr></thead><tbody>${lanes.map((l) => `<tr><th scope="row">${esc(l.name)}${l.retired ? ` <span class="sd-badge">rest</span>` : ""}</th><td>${esc(l.cap)}</td><td>${esc(l.used)}</td><td>${esc(l.spend)}</td><td>${rate(l)}</td><td>${esc(l.takes)}</td></tr>`).join("")}</tbody></table></div>
    ${schedule({ title: `${label} lanes, 08:00 to now`, start: 8, end: 21, now: NOW, rows: lanes.map((l, i) => ({ name: l.name, sub: l.used, blocks: l.retired || !l.pass[1] ? [] : history(i + kind.length, 8 + i, NOW, [l.name]).filter((_, k) => (k + i) % 3 !== 1) })), legend: ["completed"], words: { completed: "In use" } })}`,
  });
});
