// The Scorecard view: a few numbers over eight weeks, and the weekly review where AI proposes and the owner decides.
import "./scorecard.css";
import { drawSpark } from "../../src/js/index.js";
import { DECISIONS, NEEDS, NOW, REVIEW, SCORE, clock, machineOf } from "./data.js";
import { breakout, change, esc, expanded, history, pageHead, region, schedule, tone, zone } from "./parts.js";
import { decide, register } from "./app.js";

const WEEKS = ["Oct 19", "Oct 26", "Nov 2", "Nov 9", "Nov 16", "Nov 23", "Nov 30", "Dec 7"];
const NEED_OF = { p2: "n2", p3: "n3" };
const NOTE = { rest: "Less AI work ran, so the machines cooled down", cost: "Nimbus pods cap raised from 500 to 600 pod-hours" };

const MOVES = {
  land: [
    { w: 3, at: "Nov 10", who: "AI", subject: "Lander batch size", from: "3 commits", to: "5 commits", why: "Batches of 3 left the lander idle between runs. Approved by the owner." },
    { w: 5, at: "Nov 24", who: "AI", subject: "Failed batches", from: "wait for the owner", to: "fix forward", why: "Each failed ship waited for a person. Approved by the owner." },
    { w: 7, at: "Dec 8", who: "AI", subject: "Lander gates", from: "one after another", to: "fmt and clippy together", why: "Neither gate needs the other. Approved by the owner." },
  ],
  wait: [
    { w: 3, at: "Nov 11", who: "AI", subject: "heron slots", from: "2", to: "3", why: "Slots sat free while jobs waited. Approved by the owner." },
    { w: 6, at: "Dec 1", who: "AI", subject: "Queue order", from: "first in, first out", to: "short jobs first", why: "The median job takes 4 min and long jobs held it up. Approved by the owner." },
    { w: 7, at: "Dec 9", who: "AI", subject: "Nimbus pods cap", from: "500 pod-hours", to: "600 pod-hours", why: "Queue wait over 6 min for 3 days. Approved by the owner." },
  ],
  fail: [
    { w: 4, at: "Nov 17", who: "AI", subject: "Duplicate commits", from: "all run", to: "same tree runs once", why: "2 of 3 parley commits had the same tree. Approved by the owner." },
    { w: 5, at: "Nov 24", who: "AI", subject: "Failed batches", from: "wait for the owner", to: "fix forward", why: "Each failed ship waited for a person. Approved by the owner." },
    { w: 7, at: "Dec 8", who: "AI", subject: "Lander batches", from: "changes in commit order", to: "changes that touch different files", why: "7 of 9 parley worktrees touch a file another one touches. Approved by the owner." },
  ],
  cost: [
    { w: 2, at: "Nov 3", who: "AI", subject: "Outside services parley names", from: "none", to: "Nimbus", why: "Owned slots were full for 2 h a day. Approved by the owner." },
    { w: 7, at: "Dec 9", who: "AI", subject: "Nimbus pods cap", from: "500 pod-hours", to: "600 pod-hours", why: "Queue wait over 6 min for 3 days. Approved by the owner." },
  ],
  rest: [
    { w: 3, at: "Nov 12", who: "AI", subject: "Night rest", from: "off", to: "kestrel rests 01:00 to 06:00", why: "Nothing ran there overnight. Approved by the owner." },
    { w: 5, at: "Nov 24", who: "AI", subject: "Idle machines", from: "stay awake", to: "rest after 15 min", why: "Idle machines held full clocks for no work. Approved by the owner." },
    { w: 7, at: "Dec 9", who: "governor", subject: "wren", from: "yield", to: "rest", why: "On battery at 41%" },
  ],
  cache: [
    { w: 1, at: "Oct 28", who: "AI", subject: "Cache size", from: "20 GB", to: "40 GB a machine", why: "Evictions removed warm builds. Approved by the owner." },
    { w: 3, at: "Nov 11", who: "AI", subject: "Placement", from: "any free slot", to: "warm cache first", why: "Rust builds ran 3 times faster on a machine with the cache. Approved by the owner." },
  ],
};

const EARLIER = [
  { week: "Week of Nov 30", items: [
    { at: "Nov 30", text: "Run the shortest queued job first", to: "approved", result: "Queue wait fell from 6.1 to 4.0 min" },
    { at: "Nov 30", text: "Park 80 idle parley worktrees on Vault", to: "approved", result: "64 GB reclaimed, nothing lost" },
    { at: "Nov 30", text: "Hold kestrel in yield mode all night", to: "declined", result: "Overnight runs need it" },
  ] },
  { week: "Week of Nov 23", items: [
    { at: "Nov 23", text: "Fix failed batches forward with fixer agents", to: "approved", result: "Failed ships fell from 21% to 19%" },
    { at: "Nov 23", text: "Let idle machines rest after 15 min", to: "approved", result: "Time resting rose from 18% to 22%" },
    { at: "Nov 23", text: "Raise heron to 4 slots", to: "declined", result: "Its CPU was at 93°C" },
  ] },
];

const CHANGES = {
  p1: ["Outside services parley names", "Nimbus", "none"],
  p2: ["Ember probe", "every 2 minutes", "paused 01:00 to 07:00"],
  p3: ["heron above 90°C", "3 slots", "2 slots"],
  p4: ["kestrel idle worktrees", "164 worktrees", "46 left, 96 GB reclaimed"],
};
const MOVES_SCORES = { p1: ["wait", "cost"], p2: ["rest"], p3: ["wait", "fail"], p4: [] };

const PROPOSAL_ROWS = {
  p1: () => [
    { name: "Nimbus pods", sub: "parley", blocks: [...history(3, 8, NOW - 0.4, ["parley lint", "marlin diff", "gauge test"]), [NOW, 32, "proposed", "no longer named by parley"]] },
    { name: "heron", sub: "open, 3 slots", open: "machine:heron", blocks: [[NOW, 32, "proposed", "takes the private builds, about 1.5 min more wait"]] },
    { name: "kestrel", sub: "yield, 1 slot", open: "machine:kestrel", blocks: [[NOW, 32, "proposed", "takes them when the render ends"]] },
  ],
  p2: () => ["ember-1", "ember-2"].map((id) => ({ name: id, sub: "accelerator", open: `machine:${id}`, blocks: [...machineOf(id).day, [31, 32, "planned", "07:00"]] })).concat({ name: "cellar runs", sub: "local AI only", blocks: [[25, 31, "conflict", "agent runs wait until 07:00"]] }),
  p3: () => {
    const m = machineOf("heron");
    return [
      { name: "Mode", sub: "open, pinned", open: "machine:heron", blocks: m.day },
      { name: "Slots", sub: "3 of 3 now", blocks: [[8, 18.2, "driving", "3 slots"], [18.2, NOW, "conflict", "3 slots at 93°C"], [NOW, 24, "proposed", "2 slots while over 90°C"], [24, 32, "proposed", "3 slots again under 90°C"]] },
    ];
  },
  p4: () => [
    { name: "kestrel D:", sub: "61% used", open: "machine:kestrel", blocks: [[NOW, 22, "proposed", "park 118 idle worktrees"], [22, 23.2, "proposed", "reclaim 96 GB"]] },
    { name: "Vault", sub: "9.4 TB free", blocks: [[NOW, 22, "proposed", "receive 118 bundles"], [25.5, 26.1, "planned", "sealed backup 01:30"]] },
  ],
};

const status = {};
let focusKey = null;

const first5 = (t) => t.split(" ").slice(0, 5).join(" ");
function stateOf(p) {
  if (status[p.id]) return status[p.id];
  if (NEEDS.some((n) => n.id === NEED_OF[p.id])) return { kind: "open" };
  const d = DECISIONS.find((x) => x.subject === "AI proposal" && x.why.startsWith(first5(p.text)));
  if (d) return { kind: d.to.startsWith("approve") ? "approved" : "declined", at: d.at };
  return { kind: "open" };
}

function answer(id, kind) {
  const p = REVIEW.proposals.find((x) => x.id === id);
  const needAt = NEEDS.findIndex((n) => n.id === NEED_OF[id]);
  const [removed] = needAt >= 0 ? NEEDS.splice(needAt, 1) : [];
  const before = status[id];
  status[id] = { kind, at: clock(NOW) };
  const undo = () => {
    if (removed) NEEDS.splice(needAt, 0, removed);
    if (before) status[id] = before;
    else delete status[id];
  };
  if (kind === "approved") {
    const [subject, from, to] = CHANGES[id];
    decide({ who: "AI", subject, from, to, why: `${p.why}. Approved by the owner.` }, { say: "Approved: the commit lands through the flow", tone: "success", undo });
  } else {
    decide({ subject: "AI proposal", from: "waiting", to: "declined", why: p.text }, { say: "Declined: logged as the owner", undo });
  }
}

const tOf = (s) => (s.good ? "success" : "warning");
const fmt = (s, v) => `${s.value.startsWith("$") ? "$" : ""}${v}${s.unit === "%" ? "%" : ""}`;
const unitText = (s) => (s.unit === "%" ? "" : ` ${s.unit}`);
const better = (s) => {
  const rising = s.weeks.at(-1) > s.weeks.at(-2);
  return (s.good ? rising : !rising) ? "up" : "down";
};

const W = 800;
const H = 200;
function points(values) {
  const lo = Math.min(...values);
  const span = Math.max(...values) - lo || 1;
  return values.map((v, i) => [(i + 0.5) / values.length, 0.18 + (1 - (v - lo) / span) * 0.64]);
}

function plot(s, { height, as = "div", marks = [], dots = false }) {
  const pts = points(s.weeks);
  const xy = pts.map(([x, y]) => `${(x * W).toFixed(1)},${(y * H).toFixed(1)}`);
  const edge = (i) => (pts[i][0] * W).toFixed(1);
  const grid = [0.25, 0.5, 0.75].map((f) => `M0 ${H * f}H${W}`).join("");
  const svg = `<${as} class="sd-plot"${tone(tOf(s))} style="--h: ${height}px"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <path class="grid" d="${grid}"/>
    ${marks.map((i) => `<path class="mark" d="M${edge(i)} 0V${H}"/>`).join("")}
    <polygon class="area" points="${edge(0)},${H} ${xy.join(" ")} ${edge(pts.length - 1)},${H}"/>
    <polyline class="line" points="${xy.join(" ")}"/>
  </svg></${as}>`;
  if (!dots) return svg;
  return `<div class="cp-score-chart" role="img" aria-label="${esc(s.name)}, ${s.weeks.map((v) => fmt(s, v)).join(", ")}">${svg}${pts.map(([x, y]) => `<span class="sd-dot cp-score-dot"${tone(tOf(s))} style="left: ${(x * 100).toFixed(2)}%; top: ${(y * 100).toFixed(2)}%"></span>`).join("")}</div>`;
}

function tile(s) {
  const key = `score:${s.id}`;
  const t = tOf(s);
  return `<button class="sd-host" type="button" data-key="tile:${s.id}"${tone(t)}${expanded(key)}>
    <span class="sd-host-head"><span class="sd-dot"${tone(t)}${s.id === "rest" ? ' data-shape="hollow"' : ""}></span><b class="sd-host-name">${esc(s.name)}</b></span>
    <span class="sd-stat"><span class="sd-stat-value">${esc(s.value)}<small>${s.unit === "%" ? "%" : ` ${esc(s.unit)}`}</small></span></span>
    <span class="sd-host-line"><span class="sd-status"${tone(t)}>${esc(s.delta)}</span><span>against last week</span></span>
    <span class="sd-spark"${tone(t)} data-drawn data-values="${s.weeks.join(" ")}" aria-hidden="true" style="--w: 100%; --h: 56px"></span>
    ${NOTE[s.id] ? `<span class="sd-host-note">${esc(NOTE[s.id])}</span>` : ""}
  </button>`;
}

function proposalRow(p) {
  const st = stateOf(p);
  const key = `proposal:${p.id}`;
  const t = st.kind === "open" ? "pending" : st.kind === "approved" ? "success" : null;
  const end = st.kind === "open"
    ? `<button class="sd-btn sd-btn-sm" type="button" data-cp-score-prop="approve:${p.id}" data-cp-score-key="approve-${p.id}">Approve</button><button class="sd-btn sd-btn-sm sd-btn-ghost" type="button" data-cp-score-prop="decline:${p.id}">Decline</button>`
    : `<span class="sd-status"${tone(t)}>${st.kind === "approved" ? "Approved" : "Declined"} at ${esc(st.at)}</span>`;
  const moves = MOVES_SCORES[p.id].map((m) => SCORE.find((s) => s.id === m));
  const moved = moves.length ? `<dt>Moves</dt><dd class="cp-score-moves">${moves.map((s) => `<button class="sd-btn-link" type="button"${tone(tOf(s))}${expanded(`score:${s.id}`)}>${esc(s.name)}</button>`).join("")}</dd>` : "";
  return `<article class="sd-row" data-wrap data-key="row:${p.id}"${tone(t)}>
    <span class="sd-dot"></span>
    <div class="sd-row-body">
      <p class="sd-row-title"><button class="sd-btn-link" type="button"${expanded(key)}>${esc(p.text)}</button></p>
      <dl class="sd-kv"><dt>Why</dt><dd>${esc(p.why)}</dd><dt>Expected</dt><dd>${esc(p.effect)}</dd>${moved}</dl>
    </div>
    <div class="sd-row-end cp-actions">${end}</div>
  </article>`;
}

const earlier = (r) => `<div class="cp-score-week"><span class="sd-label sd-label-strong">${r.week}, ${r.items.filter((i) => i.to === "approved").length} of ${r.items.length} approved</span><ul class="sd-changes">${r.items.map((i) => change({ at: i.at, who: "AI", subject: i.text, from: "proposed", to: i.to, why: i.result })).join("")}</ul></div>`;

export const live = true;

export function render() {
  const open = REVIEW.proposals.filter((p) => stateOf(p).kind === "open").length;
  const good = SCORE.filter((s) => s.good).length;
  return `${pageHead(`${good} of ${SCORE.length} numbers improved.`, `${open} of ${REVIEW.proposals.length} proposals wait on you.`)}
  <div class="sd-regions">
    ${region("The loop, week by week", "Last 8 weeks, to the week of Dec 7", zone("score", `<div class="sd-hosts" style="--min: 17rem">${SCORE.map(tile).join("")}</div>`))}
    ${region("Weekly review", esc(REVIEW.week), zone("review", `<div class="cp-score-rows">${REVIEW.proposals.map(proposalRow).join("")}</div>`))}
    ${region("Earlier reviews", "", EARLIER.map(earlier).join(""))}
  </div>`;
}

const wired = new WeakSet();

export function wire(root) {
  if (!wired.has(root)) {
    wired.add(root);
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cp-score-prop]");
      if (!b) return;
      const [kind, id] = b.dataset.cpScoreProp.split(":");
      answer(id, kind === "approve" ? "approved" : "declined");
    });
  }
  for (const el of root.querySelectorAll(".sd-spark[data-values]")) if (!el.firstElementChild) drawSpark(el);
  if (focusKey) root.querySelector(`[data-cp-score-key="${focusKey}"]`)?.focus();
  focusKey = null;
}

function weeksRow(s, moves) {
  return `<div class="cp-score-weeks">${WEEKS.map((w, i) => {
    const n = moves.filter((m) => m.w === i).length;
    const [month, day] = w.split(" ");
    return `<span><b>${fmt(s, s.weeks[i])}</b><span>${month}</span><span>${day}</span>${n ? `<span class="sd-badge">${n}</span>` : ""}</span>`;
  }).join("")}</div>`;
}

const restToday = () => schedule({
  title: "Where the rest went today, 08:00 to 08:00",
  start: 8, end: 32, step: 3, now: NOW, minW: "36rem",
  rows: ["kestrel", "heron", "wren", "ember-1", "ember-2"].map((id) => ({ name: id, sub: machineOf(id).tags.join(", "), open: `machine:${id}`, blocks: machineOf(id).day })),
  words: { completed: "Resting", driving: "Working", proposed: "Proposed rest", planned: "Planned max window" },
});

const moveLine = (d, s) => change(d, { key: `move:${s.id}:${d.at}:${d.subject}`, attrs: tone(tOf(s)) });

register("score", (id) => {
  const s = SCORE.find((x) => x.id === id);
  const t = tOf(s);
  const moves = MOVES[id] ?? [];
  const at = (i) => `${fmt(s, s.weeks[i])}${unitText(s)}`;
  return breakout({
    key: `score:${id}`, title: s.name, t,
    marks: `<span class="sd-badge"${tone(t)}>${s.good ? "Better" : "Worse"} than last week</span>`,
    meta: [`${at(7)} this week`, `${esc(s.delta)} against last week`],
    factList: [
      ["This week", at(7)],
      ["Last week", at(6)],
      ["8 weeks ago", at(0)],
      ["Better when it goes", better(s)],
      ["Moved by", `${moves.length} decisions`],
      id === "rest" ? ["Reads as", "A result: with less AI work running, machines cool down and rest"] : null,
    ],
    actions: `<a class="sd-btn sd-btn-ghost" href="#decisions">All decisions</a>`,
    body: `<div class="cp-score-block">
      <span class="sd-label sd-label-strong">${esc(s.name)}, 8 weeks</span>
      ${plot(s, { height: 200, as: "div", marks: [...new Set(moves.map((m) => m.w))], dots: true })}
      ${weeksRow(s, moves)}
      <p class="cp-score-key"><i></i>A decision changed it that week</p>
    </div>
    <div class="cp-score-block"><span class="sd-label sd-label-strong">Decisions that moved it</span><ul class="sd-changes">${moves.map((m) => moveLine(m, s)).join("")}</ul></div>
    ${id === "rest" ? restToday() : ""}`,
  });
});

register("proposal", (id) => {
  const p = REVIEW.proposals.find((x) => x.id === id);
  const st = stateOf(p);
  const t = st.kind === "open" ? "pending" : st.kind === "approved" ? "success" : null;
  const label = st.kind === "open" ? "Waits on you" : `${st.kind === "approved" ? "Approved" : "Declined"} at ${st.at}`;
  const moves = MOVES_SCORES[id];
  return breakout({
    key: `proposal:${id}`, title: p.text, t,
    marks: `<span class="sd-badge"${tone(t)}>${label}</span>`,
    meta: [`Proposed by AI in the weekly review, ${esc(REVIEW.week.replace("Week of", "week of"))}`],
    factList: [
      ["Why", esc(p.why)],
      ["Expected effect", esc(p.effect)],
      ["Moves", moves.length ? moves.map((m) => `<button class="sd-btn-link" type="button"${expanded(`score:${m}`)}>${esc(SCORE.find((s) => s.id === m).name)}</button>`).join(", ") : "No score"],
    ],
    actions: st.kind === "open"
      ? `<button class="sd-btn" type="button" data-cp-score-prop="approve:${id}">Approve</button><button class="sd-btn sd-btn-ghost" type="button" data-cp-score-prop="decline:${id}">Decline</button>`
      : "",
    body: schedule({ title: "What it would change, 17:00 to 08:00", start: 17, end: 32, step: 3, now: NOW, minW: "36rem", rows: PROPOSAL_ROWS[id](), words: { planned: "Planned", proposed: "Proposed" } }),
  });
});
