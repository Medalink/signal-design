// Flags: what is wrong or wanted, who raised it, and which agent run took it. The engine is the only thing that turns a flag into a run.
import { ACCOUNTS, FLAGS, FLAG_HISTORY, FLAG_SOURCES, FLAG_TOTALS, NOW, URGENCIES, WINDOWS, clock, machineOf, runOf, windowNow } from "./data.js";
import { breakout, change, checklist, esc, expanded, meterRow, pageHead, region, schedule, titled, tone, zone } from "./parts.js";
import { decide, register } from "./app.js";

export const live = true;

const sourceOf = (id) => FLAG_SOURCES.find((s) => s.id === id);
const flagOf = (id) => FLAGS.find((f) => f.id === id);
const subject = (f) => (f.repo ? titled(f.repo, f.text) : esc(f.text));
const plain = (f) => (f.repo ? `${f.repo} · ${f.text}` : f.text);
const waits = (f) => f.state === "open" && f.urgency !== "urgent";
const closedBy = (w) => (w.hot ? `heron is at ${machineOf("heron").temp}°C` : `${w.full} of ${ACCOUNTS.length} accounts are at their limit`);

function stateOf(f) {
  if (f.state === "claimed") return ["accent", `Claimed by <button class="sd-btn-link" type="button"${expanded(`run:${f.run}`)}>${esc(runOf(f.run)?.title ?? f.run)}</button>`];
  if (f.urgency === "urgent") return ["warning", f.promoted ? "Starting now, promoted by the owner" : "Starting now"];
  const w = windowNow();
  if (w.open) return ["pending", `Next in the ${clock(w.at)} window`];
  return ["pending", w.at == null ? `Waits for the ${clock(w.next)} window` : `Waits for the ${clock(w.at)} window to open`];
}

function row(f) {
  const [t, says] = stateOf(f);
  const actions = f.state === "claimed" ? "" : `${waits(f) ? `<button class="sd-btn sd-btn-sm" type="button" data-flag-run="${f.id}">Run now</button>` : ""}<button class="sd-btn sd-btn-sm sd-btn-ghost" type="button" data-flag-dismiss="${f.id}">Dismiss</button>`;
  return `<article class="sd-row" data-wrap data-key="flag:${f.id}"${tone(t === "pending" ? null : t)}${t === "warning" ? " data-alert" : ""}><span class="sd-dot"${tone(t)}></span><div class="sd-row-body"><p class="sd-row-title"><button class="sd-btn-link" type="button"${expanded(`flag:${f.id}`)}>${subject(f)}</button></p><p class="sd-meta"><span class="sd-status"${tone(t)}>${says}</span><span>${esc(sourceOf(f.source).one)} from ${esc(f.by)}, ${clock(f.at)}</span></p></div><div class="sd-row-end cp-actions">${actions}</div></article>`;
}

function group([id, name, rule]) {
  const list = FLAGS.filter((f) => f.urgency === id).sort((a, b) => (a.state === "claimed") - (b.state === "claimed") || b.at - a.at);
  if (!list.length) return "";
  return `<section class="cp-flags-group" aria-label="${name}"><h3 class="sd-label sd-label-strong">${name}: ${rule}</h3><div>${list.map(row).join("")}</div></section>`;
}

function windows() {
  const w = windowNow();
  const m = machineOf("heron");
  const running = FLAGS.filter((f) => f.state === "claimed" && f.windowed).length;
  const blocks = WINDOWS.hours.map((h) => {
    const end = h + WINDOWS.length;
    const used = `${WINDOWS.used[h]} of ${WINDOWS.starts} starts`;
    if (NOW >= end) return [h, end, "completed", used];
    if (NOW >= h) return [h, end, w.open ? "driving" : "conflict", w.open ? `open, ${used}` : `closed, ${closedBy(w)}`];
    return [h, end, "planned", "planned"];
  });
  const at = w.at ?? w.next;
  const conditions = checklist(w.at == null ? `The next window, ${clock(at)} to ${clock(at + WINDOWS.length)}` : `The window now, ${clock(at)} to ${clock(at + WINDOWS.length)}`, [
    { name: `heron under ${WINDOWS.heat}°C`, status: w.hot ? "failed" : "done", result: `${m.temp}°C` },
    { name: "AI quota allows", status: w.quota ? "done" : "failed", result: `${ACCOUNTS.length - w.full} of ${ACCOUNTS.length} accounts open` },
    { name: `Starts, ${WINDOWS.starts} a window`, status: w.open ? "running" : "queued", result: `${WINDOWS.used[at] ?? 0} used`, value: w.open ? Math.round(((WINDOWS.used[at] ?? 0) / WINDOWS.starts) * 100) : null },
    { name: `Runs at once, ${WINDOWS.atOnce} at most`, status: w.open ? "running" : "queued", result: `${running} running`, value: w.open ? Math.round((running / WINDOWS.atOnce) * 100) : null },
  ]);
  return `${schedule({
    title: "Windows for routine runs, today", start: 0, end: 24, now: NOW <= 24 ? NOW : null, step: 2, minW: "44rem",
    rows: [{ name: "Routine runs", sub: `${WINDOWS.hours.length} windows of 90 min`, state: w.at != null && !w.open ? "conflict" : undefined, blocks }, { name: "Urgent flags", sub: "and flags the owner filed", blocks: [[0, Math.min(NOW, 24), "driving", "run at once"]] }],
    legend: ["driving", "completed", "planned", "conflict"], words: { driving: "Open", completed: "Used", planned: "Planned", conflict: "Closed" },
  })}${conditions}`;
}

function raised() {
  const counted = FLAG_SOURCES.filter((s) => s.runs != null);
  const most = Math.max(...counted.map((s) => s.runs));
  const total = counted.reduce((n, s) => n + s.runs, 0);
  const also = FLAG_SOURCES.filter((s) => s.runs == null).map((s) => s.name.toLowerCase());
  return `<div class="cp-split">
    <div class="cp-flags-bars" role="group" aria-label="Agent runs by what raised the flag">${counted.map((s) => meterRow(s.name, (s.runs / most) * 100, `${s.runs} runs`, { warn: null })).join("")}</div>
    <dl class="sd-kv"><dt>Runs from flags</dt><dd>${total}</dd><dt>Raised</dt><dd>${FLAG_TOTALS.raised}</dd><dt>Resolved</dt><dd>${FLAG_TOTALS.resolved}</dd><dt>Dismissed</dt><dd>${FLAG_TOTALS.dismissed}</dd><dt>Also raise flags</dt><dd>${esc(also.join(", "))}</dd></dl>
  </div>`;
}

const SHORT = { dependency: "deps" };
const past = (h) => change({ at: h.at, who: SHORT[h.source] ?? h.source, repo: h.repo, subject: h.repo ? `${h.repo} · ${h.text}` : h.text, from: "open", to: h.to, why: h.result }, { key: `past:${h.at}:${h.text}` });

export function render() {
  const w = windowNow();
  const claimed = FLAGS.filter((f) => f.state === "claimed").length;
  const waiting = FLAGS.filter(waits).length;
  const says = w.at == null ? `The next window opens at ${clock(w.next)}.` : w.open ? `The ${clock(w.at)} window is open.` : `The ${clock(w.at)} window is closed: ${closedBy(w)}.`;
  return `${pageHead(`${FLAGS.length} flags open, ${claimed} claimed by a run.`, says)}
  <div class="sd-regions">
    ${region("Open", `${waiting} wait for a window`, zone("flags", `<div class="cp-flags">${URGENCIES.map(group).join("")}</div>`))}
    ${region("Windows", `${WINDOWS.hours.length} a day, ${WINDOWS.starts} starts each, ${WINDOWS.atOnce} runs at once`, `<div class="cp-flags">${windows()}</div>`)}
    ${region("Last 24 hours", "the engine is the only thing that starts a run", raised())}
    ${region("History", `${FLAG_HISTORY.length} shown`, `<ul class="sd-changes">${FLAG_HISTORY.map(past).join("")}</ul>`)}
  </div>`;
}

const URGENCY_WHY = { urgent: "Runs at once, in a window or not", normal: "Runs in the next window", low: "Runs in the next window, after the normal ones" };

register("flag", (id) => {
  const f = flagOf(id);
  if (!f) return "";
  const [t, says] = stateOf(f);
  const from = Math.min(f.at, NOW - 1) - 0.1;
  const claimedAt = f.claimedAt ?? f.at + 0.03;
  const life = f.state === "claimed" ? [[f.at, claimedAt, "proposed", "open"], [claimedAt, NOW, "driving", `claimed by ${runOf(f.run)?.title ?? f.run}`]] : [[f.at, NOW, f.urgency === "urgent" ? "driving" : "proposed", f.urgency === "urgent" ? "starting" : "waits for a window"]];
  return breakout({
    key: `flag:${id}`, title: plain(f), html: subject(f), t: t === "pending" ? null : t,
    meta: [`${f.urgency} ${esc(sourceOf(f.source).one)}`, `raised ${clock(f.at)}`],
    factList: [
      ["Raised by", esc(f.by)],
      ["Urgency", `${f.urgency}. ${f.owner ? "The owner filed it, so it runs at once" : f.promoted ? "Promoted by the owner" : URGENCY_WHY[f.urgency]}`],
      ["State", says],
      ["Evidence", esc(f.evidence)],
    ],
    actions: f.state === "claimed" ? `<a class="sd-btn sd-btn-ghost" href="#work/run:${f.run}">Its run on Work</a>` : `${waits(f) ? `<button class="sd-btn" type="button" data-flag-run="${f.id}">Run now</button>` : ""}<button class="sd-btn sd-btn-ghost" type="button" data-flag-dismiss="${f.id}">Dismiss</button>`,
    body: schedule({ title: `This flag, ${clock(from)} to now`, start: from, end: NOW + 0.25, now: NOW, step: 0.25, rows: [{ name: "Flag", sub: f.state, blocks: life }], legend: ["proposed", "driving"], words: { proposed: "Open", driving: "A run has it" } }),
  });
});

function promote(id) {
  const f = flagOf(id);
  if (!f) return;
  const before = { urgency: f.urgency, promoted: f.promoted, left: f.left };
  Object.assign(f, { urgency: "urgent", promoted: true, left: 2 });
  decide({ repo: f.repo, subject: plain(f), from: before.urgency, to: "run now", why: "Promoted on the control plane" }, { say: "The engine starts a run for it now", undo: () => Object.assign(f, before) });
}

function dismiss(id) {
  const at = FLAGS.findIndex((f) => f.id === id);
  if (at < 0) return;
  const [f] = FLAGS.splice(at, 1);
  const line = { at: clock(NOW), source: f.source, repo: f.repo, text: f.text, to: "dismissed", result: "Dismissed by the owner" };
  FLAG_HISTORY.unshift(line);
  decide({ repo: f.repo, subject: plain(f), from: "open", to: "dismissed", why: "Dismissed on the control plane" }, { say: "Flag dismissed", undo: () => { FLAGS.splice(at, 0, f); FLAG_HISTORY.splice(FLAG_HISTORY.indexOf(line), 1); } });
}

const wired = new WeakSet();
export function wire(root) {
  if (wired.has(root)) return;
  wired.add(root);
  root.addEventListener("click", (e) => {
    const run = e.target.closest("[data-flag-run]");
    const drop = e.target.closest("[data-flag-dismiss]");
    if (run) promote(run.dataset.flagRun);
    else if (drop) dismiss(drop.dataset.flagDismiss);
  });
}
