// The Decisions view: every change to modes, placement, lanes and caps, who made it and why. AI sets policy and proposes; the queue places jobs.
import "./decisions.css";
import { DAY_END, DAY_START, DECISIONS, JOBS, NEEDS, NOW, clock, machineOf } from "./data.js";
import { breakout, change, esc, expanded, need, pageHead, region, schedule, whoBadge, zone } from "./parts.js";
import { decide, redraw, register } from "./app.js";

const WHO = ["all", "owner", "AI", "governor"];
const NEED_OPENS = { n1: "lanes:device", n2: "machine:ember-1", n3: "machine:heron" };

const QUEUE_RULE = "AI sets the mode; the queue places each job and records why";
export const ASKS = [
  {
    id: "render", text: "Keep kestrel out of builds while I render", match: /\brender(s|ing)?\b|kestrel/i,
    subject: "kestrel when a render runs", from: "yield", to: "rest",
    effect: "aerie · check finishes on kestrel, then it takes no job. 5 queued jobs go to heron and Nimbus pods, about 2 min more queue wait.",
    rules: ["Sealed repos stay home, so cellar stays on heron", "A private repo goes only to the outside services it names, so marlin stays home", "kestrel returns to yield when the render ends"],
  },
  {
    id: "night", text: "Let the Embers rest at night", match: /\b(ember|embers|night|rest|sleep)\b/i,
    subject: "Ember probe", from: "every 2 minutes", to: "paused 01:00 to 07:00",
    effect: "Both Embers rest for 6 h a night, and time resting rises from 31% to about 38%.",
    rules: ["cellar is locked to local AI, so its agent runs wait until 07:00", "Egress stays through the gate only", "The probe resumes at 07:00 and the Embers wake for it"],
  },
  {
    id: "pods", text: "Stop using Nimbus pods for private repos", match: /\bpods?\b|\bnimbus\b/i,
    subject: "Outside services parley names", from: "Nimbus", to: "none",
    effect: "Private builds wait on owned slots, about 1.5 min more queue wait. The 159 failed runs stop costing 118 pod-hours.",
    rules: ["Public repos keep using Nimbus pods", "Private repos run on owned machines only", "Sealed repos already run on owned machines only"],
  },
];

const build = (ask, text = ask.text) => ({ subject: ask.subject, from: ask.from, to: ask.to, why: `Asked: "${text.trim()}".`, effects: [ask.effect, ...ask.rules] });

/** The proposal AI makes for a typed request, or null when the request matches none of the known changes. */
export function proposalFor(text) {
  const typed = String(text ?? "").trim();
  const ask = ASKS.find((a) => a.text.toLowerCase() === typed.toLowerCase()) ?? ASKS.find((a) => a.match.test(typed));
  return ask ? build(ask, typed) : null;
}

let who = "all";
let pick = null;
let shown = false;
let applied = null;
let focusKey = null;
let seen = DECISIONS.length;
let seenAt = clock(NOW);

/** Call when the owner leaves the page: every row now in the log counts as seen. */
export function leave() {
  seen = DECISIONS.length;
  seenAt = clock(NOW);
}

/** Approve a proposal from `proposalFor` or an Ask option as a commit: logged as AI, approved by the owner, with an Undo. */
export function applyAsk(proposal) {
  const before = applied;
  applied = { at: clock(NOW), subject: proposal.subject };
  decide(
    { who: "AI", subject: proposal.subject, from: proposal.from, to: proposal.to, why: `${proposal.why} Approved by the owner.` },
    { say: "Approved: the commit lands through the flow", tone: "success", undo: () => { applied = before; } },
  );
}

const countOf = (w) => (w === "all" ? DECISIONS.length : DECISIONS.filter((d) => d.who === w).length);
const indexOf = (d) => DECISIONS.length - 1 - DECISIONS.indexOf(d);
const hours = (at) => {
  const [h, m] = at.split(":").map(Number);
  return h + m / 60;
};

const occurrence = (d) => DECISIONS.slice(DECISIONS.indexOf(d) + 1).filter((x) => x.at === d.at && x.subject === d.subject && x.to === d.to).length;

const placed = () => JOBS.filter((j) => j.state === "running").sort((a, b) => b.at[2] - a.at[2]).slice(0, 4);

function logLine(d) {
  const key = `log:${d.at}:${d.subject}:${d.to}:${occurrence(d)}`;
  return change(d, { key, open: `decision:${indexOf(d)}` });
}

function placements() {
  return placed().map((j) => {
    const line = { at: clock(j.at[2]), who: "queue", repo: j.repo, subject: `${j.repo} · ${j.name}`, from: "queued", to: j.place, why: j.reason };
    return change(line, { key: `place:${j.id}`, open: `job:${j.id}` });
  }).join("");
}

const WHO_ROWS = [
  ["owner", "Modes, pins, max windows, caps, and the answer to every proposal"],
  ["AI", "Policy and proposals, applied only after the owner approves. Places no job"],
  ["governor", "A machine's own limits: battery, heat, a running render"],
  ["queue", "Where each job runs, from the rules, with a recorded reason"],
];

function ask() {
  const a = ASKS.find((x) => x.id === pick);
  const p = a && build(a);
  const options = `<div class="sd-field"><span class="sd-field-label" id="cp-decisions-ask-l">Request</span>
    <div class="sd-options" role="radiogroup" aria-labelledby="cp-decisions-ask-l" style="--min: 15rem">${ASKS.map((x) => `<label class="sd-option"><input type="radio" name="cp-decisions-ask" value="${x.id}" data-cp-dec-key="ask-${x.id}"${x.id === pick ? " checked" : ""}><span class="sd-option-title">${esc(x.text)}</span></label>`).join("")}</div></div>`;
  const proposal = p && shown
    ? `<div class="cp-decisions-proposal" data-key="ask:proposal" role="group" aria-labelledby="cp-decisions-prop-l">
        <span class="sd-label sd-label-strong" id="cp-decisions-prop-l">Proposed commit, not landed</span>
        <ul class="sd-changes">${change({ at: "now", who: "AI", subject: p.subject, from: p.from, to: p.to, why: p.why }, { key: "ask:change" })}</ul>
        <dl class="sd-kv"><dt>Effect now</dt><dd>${esc(p.effects[0])}</dd><dt>Limited by</dt><dd><ul class="cp-decisions-rules">${[QUEUE_RULE, ...p.effects.slice(1)].map((r) => `<li>${esc(r)}</li>`).join("")}</ul></dd></dl>
        <div class="cp-actions"><button class="sd-btn sd-btn-primary" type="button" data-cp-dec-apply data-cp-dec-key="apply">Approve the commit</button><button class="sd-btn sd-btn-ghost" type="button" data-cp-dec-discard>Discard</button></div>
      </div>`
    : `<div class="cp-actions" data-key="ask:show"><button class="sd-btn" type="button" data-cp-dec-show data-cp-dec-key="show"${a ? "" : " disabled"}>Show the change</button></div>`;
  const done = applied ? `<p class="sd-status" data-key="ask:done" data-tone="success">Approved at ${esc(applied.at)}: ${esc(applied.subject)}. The commit lands through the flow. Logged below as AI, approved by the owner.</p>` : "";
  return `<div class="cp-decisions-ask">${options}${proposal}${done}</div>`;
}

const needRow = (n) => need({ ...n, opens: NEED_OPENS[n.id] });

const nothingWaits = `<div class="sd-empty" data-key="needs:empty" data-sd-ornaments="none"><span class="sd-mascot" data-sd-mascot="eagle" data-mood="calm" data-tone="success" role="img" aria-label="Eagle, calm" data-drawn></span><p class="sd-empty-title">Nothing waits on you.</p></div>`;

export const live = true;

export function render() {
  const rows = DECISIONS.filter((d) => who === "all" || d.who === who);
  const fresh = DECISIONS.length - seen;
  const freshShown = rows.filter((d) => DECISIONS.indexOf(d) < fresh).length;
  const lines = rows.map(logLine);
  if (freshShown && freshShown < rows.length) lines.splice(freshShown, 0, `<li class="sd-marker" data-key="marker:new" data-tone="pending" role="separator"><span>New since ${esc(seenAt)}</span></li>`);
  const seg = `<div class="sd-seg sd-seg-wrap" role="group" aria-label="Filter by who">${WHO.map((w) => `<button type="button" aria-pressed="${w === who}" data-cp-dec-who="${w}" data-cp-dec-key="who-${w}">${w} ${countOf(w)}</button>`).join("")}</div>`;
  return `${pageHead(`${DECISIONS.length} changes today.`, `${NEEDS.length} wait on you.`)}
  <div class="sd-regions">
    ${region("Ask AI", "", ask())}
    ${region("Waiting on you", String(NEEDS.length), zone("needs", NEEDS.length ? `<div class="cp-decisions-needs" data-key="needs:list">${NEEDS.map(needRow).join("")}</div>` : nothingWaits))}
    ${region("Log", `${rows.length} of ${DECISIONS.length}, newest first`, zone("log", `${seg}<ul class="sd-changes">${lines.join("")}</ul>`))}
    <div class="cp-split">
      ${region("Who decides", "", `<table class="sd-table" data-stack><thead><tr><th>Who</th><th>Decides</th></tr></thead><tbody>${WHO_ROWS.map(([w, text]) => `<tr><th scope="row">${whoBadge(w)}</th><td data-label="Decides">${esc(text)}</td></tr>`).join("")}</tbody></table>`)}
      ${region("Placed by the queue", "Every placement records its reason", zone("queue", `<ul class="sd-changes">${placements()}</ul>`))}
    </div>
  </div>`;
}

const wired = new WeakSet();

function listen(root) {
  root.addEventListener("click", (e) => {
    const on = (sel) => e.target.closest(sel);
    let el;
    if ((el = on("[data-cp-dec-who]"))) {
      who = el.dataset.cpDecWho;
      focusKey = `who-${who}`;
      redraw();
    } else if (on("[data-cp-dec-show]")) {
      shown = true;
      applied = null;
      focusKey = "apply";
      redraw();
    } else if (on("[data-cp-dec-discard]")) {
      shown = false;
      focusKey = "show";
      redraw();
    } else if (on("[data-cp-dec-apply]")) {
      const a = ASKS.find((x) => x.id === pick);
      shown = false;
      focusKey = "show";
      applyAsk(build(a));
    }
  });
  root.addEventListener("change", (e) => {
    const input = e.target.closest('input[name="cp-decisions-ask"]');
    if (!input) return;
    pick = input.value;
    shown = false;
    applied = null;
    focusKey = `ask-${pick}`;
    redraw();
  });
}

export function wire(root) {
  if (!wired.has(root)) {
    wired.add(root);
    listen(root);
  }
  if (focusKey) root.querySelector(`[data-cp-dec-key="${focusKey}"]`)?.focus();
  focusKey = null;
}

register("decision", (idx) => {
  const d = DECISIONS[DECISIONS.length - 1 - Number(idx)];
  if (!d) return "";
  const t = hours(d.at);
  const m = machineOf(d.subject);
  const mark = `<span class="sd-schedule-now cp-decisions-mark" style="--at: ${t}" data-label="${esc(d.at)} ${esc(d.who)}" aria-hidden="true"></span><div class="sd-schedule-row">`;
  const after = /retired|zero|rest|paused|none/.test(d.to) ? "completed" : "driving";
  const decision = { name: "Decision", sub: `${d.who} at ${d.at}`, blocks: [] };
  const board = m
    ? schedule({ title: `${m.id}, 08:00 to 08:00`, start: DAY_START, end: DAY_END, step: 3, now: NOW, minW: "36rem", rows: [{ name: "Mode", sub: `${m.mode}, set by ${m.modeBy}`, blocks: m.day }, decision] })
    : schedule({
      title: `${d.subject}, 08:00 to 08:00`, start: DAY_START, end: DAY_END, step: 3, now: NOW, minW: "36rem",
      rows: [{ name: d.subject, sub: `${d.who} at ${d.at}`, blocks: [[DAY_START, t, d.from === "waiting" ? "proposed" : "completed", d.from], [t, DAY_END, after, d.to]] }, decision],
      legend: ["completed", "driving", "proposed"], words: { completed: "Before, or resting", driving: "In effect", proposed: "Waiting for the owner" },
    });
  return breakout({
    key: `decision:${idx}`, title: d.subject, marks: whoBadge(d.who),
    meta: [`${esc(d.at)} today`, `${esc(d.from)} to ${esc(d.to)}`],
    factList: [
      ["When", `${esc(d.at)} today`],
      ["Who", whoBadge(d.who)],
      ["Change", `${esc(d.from)} to ${esc(d.to)}`],
      ["Why", esc(d.why)],
      d.who === "AI" ? ["Scope", "Policy or a proposal. AI places no job; the queue does and records why"] : null,
      m ? ["Now", `${esc(m.mode)}, set by ${esc(m.modeBy)} at ${esc(m.modeSince)}`] : null,
    ],
    actions: m ? `<button class="sd-btn sd-btn-ghost" type="button"${expanded(`machine:${m.id}`)}>Open ${m.id}</button>` : "",
    body: board.replace('<div class="sd-schedule-row">', mark),
  });
});
