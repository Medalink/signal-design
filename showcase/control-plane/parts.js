// Markup helpers shared by every view of the Control plane example. Each returns a string of Signal parts.
import { icon } from "../../src/js/icons.js";
import { MODES, REPOS, clock } from "./data.js";
import { isOpen } from "./app.js";

let seq = 0;

export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const tone = (t) => (t ? ` data-tone="${t}"` : "");
export const ic = (name) => icon(name);

const CLASS_SAYS = { public: "public, its code may go anywhere", private: "private, its code stays home except to the outside services it names", sealed: "sealed, its code stays home" };
/** A class word, or a name, in the color of the class. Public is plain. A lock follows a name held to local AI. */
export const classed = (cls, text = cls, local = false) =>
  `<span class="cp-repo" data-class="${cls}" data-sd-tip="${esc(text === cls ? CLASS_SAYS[cls] : `${text} is ${CLASS_SAYS[cls]}`)}${local ? ". Local AI only" : ""}">${esc(text)}${local ? ic("lock") : ""}${text === cls ? "" : `<span class="sd-sr-only"> (${cls}${local ? ", local AI only" : ""})</span>`}</span>`;
/** A repo's name in the color of its class. A name that is not a repo stays plain. */
export const repoName = (id, text = id, entry = REPOS.find((r) => r.id === id)) => (entry ? classed(entry.cls, text, entry.ai === "local") : esc(text));
/** "repo · rest", the repo's name in its class color. */
export const titled = (repo, rest) => `${repoName(repo)} · ${esc(rest)}`;
/** Text that starts with a repo's name, such as "parley · clippy": the name takes its class color. */
export const colored = (text) => {
  const [, repo, rest] = /^([a-z][a-z0-9-]*)(.*)$/s.exec(text) ?? [];
  return repo && REPOS.some((r) => r.id === repo) ? `${repoName(repo)}${esc(rest)}` : esc(text);
};
export const whoBadge = (who) => `<span class="sd-badge"${who === "owner" ? ' data-tone="extra"' : ""}>${esc(who)}</span>`;
export const modeBadge = (mode) => `<span class="sd-badge"${mode === "max" ? ' data-tone="accent"' : ""}>${esc(mode)}</span>`;

/** What opens a breakout: data-open with the pressed state. */
export const expanded = (key) => ` data-open="${key}" aria-expanded="${isOpen(key)}"`;
/** A part of a page with the place its breakouts open in, right under it. */
export const zone = (id, inner) => `<div class="cp-zone" data-zone="${id}">${inner}<div class="sd-breakouts" data-breakouts="${id}"></div></div>`;

/**
 * A labelled Signal meter. The bar turns amber from `warn` and red from `crit`, the same values its ticks mark.
 * Pass warn: null for a meter where a high value is not a problem, t to set the tone yourself, target for a target tick.
 */
export const meterRow = (label, value, text, { warn = 80, crit = 92, t, target } = {}) => {
  const over = warn != null && value >= crit;
  const state = t ?? (warn != null && value >= warn ? "warning" : null);
  const ticks = warn == null ? "" : `<i data-at="warn"></i><i data-at="crit"></i>`;
  return `<div class="sd-meter-row"${tone(over ? "danger" : state)}><span>${esc(label)}</span><div class="sd-meter" role="img" aria-label="${esc(label)} ${esc(text)}"${tone(state)}${over ? " data-over" : ""} style="--value: ${Math.min(100, Math.round(value))}${warn == null ? "" : `; --warn: ${warn}; --crit: ${crit}`}${target == null ? "" : `; --target: ${target}`}">${ticks}</div><b>${esc(text)}</b></div>`;
};

const RUN_STATE = { pass: "ok", fail: "down", slow: "degraded", none: "none" };
/** A Signal uptime strip, one square per run, oldest first. runs: ["pass" | "fail" | "slow" | "none"] or [{ state, title }]. */
export const passStrip = (runs, label) =>
  `<div class="sd-uptime" role="img" aria-label="${esc(label)}" style="--h: 18px; --gap: 2px">${runs.map((r) => (typeof r === "string" ? { state: r } : r)).map((r) => `<i data-state="${RUN_STATE[r.state] ?? "none"}"${r.title ? ` title="${esc(r.title)}"` : ""}></i>`).join("")}</div>`;
/** The same passes and runs every load: `passes` of `runs` squares pass, with failures in clusters. */
export function runsOf(passes, runs, shown = 48, seed = 3) {
  const fails = Math.round(shown * (1 - passes / runs));
  const out = Array.from({ length: shown }, () => "pass");
  let at = seed % shown;
  for (let left = fails, i = 0; left > 0; i += 1) {
    const burst = Math.min(left, 1 + ((seed + i * 5) % 4));
    for (let k = 0; k < burst; k += 1) {
      while (out[at % shown] === "fail") at += 1;
      out[at % shown] = "fail";
      at += 1;
    }
    left -= burst;
    at += 2 + ((seed * 7 + i * 3) % 5);
  }
  return out;
}

const CHECK_WORD = { done: "Passed", running: "Running", failed: "Failed", queued: "Queued", waiting: "Waiting", skipped: "Skipped" };
/** A Signal checklist. checks: [{ name, status, result, value }]; status is a flow status, value the progress of a running check. */
export const checklist = (title, checks) => {
  const id = `cp-c${++seq}`;
  const count = (s) => checks.filter((c) => c.status === s).length;
  const meta = [[count("done"), "passed"], [count("running"), "running"], [count("failed"), "failed"]].filter(([n]) => n).map(([n, w]) => `<span>${n} ${w}</span>`).join("");
  return `<section class="sd-checklist" aria-labelledby="${id}"><div class="sd-checklist-head"><span class="sd-label sd-label-strong" id="${id}">${esc(title)}</span><span class="sd-meta">${meta}</span></div><ul>${checks.map((c) => `<li data-status="${c.status}"${c.status === "running" && c.value != null ? ` style="--value: ${c.value}"` : ""}><i></i><b>${esc(c.name)}</b><span>${esc(c.result ?? "")}</span><span class="sd-sr-only">${CHECK_WORD[c.status] ?? ""}</span></li>`).join("")}</ul></section>`;
};

/** A Signal preview card for a hover. rows: [label, value, tone] or { label, value, tone, bar } for a row with a share bar. */
export const preview = ({ id, t, title, badge, badgeTone = t, note, rows = [], foot }) =>
  `<div class="sd-hovercard sd-preview" id="${id}" role="tooltip"${tone(t)} hidden>
    <div class="sd-preview-head"><p class="sd-preview-title">${esc(title)}</p>${badge ? `<span class="sd-badge"${tone(badgeTone)}>${esc(badge)}</span>` : ""}</div>
    ${note ? `<p>${esc(note)}</p>` : ""}
    ${rows.length ? `<div class="sd-preview-rows">${rows.map((r) => (Array.isArray(r) ? `<div><span>${esc(r[0])}</span><b${tone(r[2])}>${esc(r[1])}</b></div>` : `<div data-bar><span${tone(r.tone)}>${esc(r.label)}</span><span class="sd-shares"><i style="--v: ${r.bar}%"${r.tone ? tone(r.tone) : " data-quiet"}></i></span><b>${esc(r.value)}</b></div>`)).join("")}</div>` : ""}
    ${foot ? `<p class="sd-preview-foot">${esc(foot)}</p>` : ""}
  </div>`;

export const facts = (pairs) => `<dl class="sd-breakout-facts">${pairs.filter(Boolean).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>`;

export const modeSeg = (machine) =>
  `<div class="sd-seg sd-seg-inline" role="group" aria-label="Mode for ${esc(machine.id)}">${MODES.map((m) => `<button type="button" aria-pressed="${m.id === machine.mode}" data-set-mode="${machine.id}:${m.id}">${m.id}</button>`).join("")}</div>`;

const subject = (d) => (d.repo && d.subject.startsWith(d.repo) ? `${repoName(d.repo)}${esc(d.subject.slice(d.repo.length))}` : esc(d.subject));
/** One line of the decision log. `repo` on a line colors that name at the start of its subject. `open` makes its subject a button that opens that breakout. */
export const change = (d, { key = `change:${d.at}:${d.subject}:${d.to}`, attrs = "", open } = {}) =>
  `<li class="sd-change" data-key="${esc(key)}"${attrs}><time class="sd-change-at">${esc(d.at)}</time><span class="sd-change-who">${whoBadge(d.who)}</span><span class="sd-change-what"><b>${open ? `<button class="sd-btn-link" type="button"${expanded(open)}>${subject(d)}</button>` : subject(d)}</b><s>${esc(d.from)}</s><span>${esc(d.to)}</span></span><span class="sd-change-why">${esc(d.why)}</span></li>`;

export const need = (n) =>
  `<article class="sd-row" data-wrap data-tone="pending" data-alert data-key="need:${n.id}" data-need="${n.id}"><span class="sd-dot"></span><div class="sd-row-body"><p class="sd-row-title">${esc(n.text)}</p><p class="sd-meta"><span>from ${esc(n.from)}</span>${n.opens ? `<button class="sd-btn-link" type="button" data-open="${n.opens}">Show it over time</button>` : n.jump ? `<a class="sd-btn-link" href="#work" data-jump="${n.jump}">Show it over time</a>` : ""}</p></div><div class="sd-row-end cp-actions"><button class="sd-btn sd-btn-sm" type="button" data-answer="${n.yes}">${n.yes}</button><button class="sd-btn sd-btn-sm sd-btn-ghost" type="button" data-answer="${n.no}">${n.no}</button></div></article>`;

const LEGEND = { driving: "Working", completed: "Resting or done", planned: "Planned", proposed: "Proposed", conflict: "Over a limit or overlapping" };
/** Ids restart with every redraw, so a part that did not change keeps its id and is patched in place. */
export const resetIds = () => { seq = 0; };
/**
 * A Signal schedule. rows: [{ name, sub, open, state, selected, blocks: [[from, to, status, label, open]] }].
 * Hours past 24 are tomorrow. A row with `repo` is named after a repo and takes its color. A row with state "conflict" is tinted as over a limit; selected marks the row a breakout is about.
 * labelW widens the name column; minW (a length) lets the board scroll sideways in its own box instead of squeezing.
 */
export function schedule({ title, start, end, now, rows, step = 1, labelW, minW, legend = ["driving", "completed", "planned", "proposed", "conflict"], words = {} }) {
  const id = `cp-s${++seq}`;
  const ticks = [];
  for (let t = Math.ceil(start / step) * step; t <= end; t += step) ticks.push(t);
  const label = (t) => clock(t);
  return `<figure class="sd-schedule" data-chart-theme="spectrum" data-labels="whole" style="--start: ${start}; --end: ${end}${labelW ? `; --label-w: ${labelW}` : ""}" aria-labelledby="${id}">
    <div class="sd-schedule-head"><span class="sd-label sd-label-strong" id="${id}">${esc(title)}</span><div class="sd-schedule-legend">${legend.map((s) => `<span data-status="${s}"><i></i>${esc(words[s] ?? LEGEND[s])}</span>`).join("")}</div></div>
    <div class="sd-schedule-board" data-sd-check-ignore="target"><div class="sd-schedule-canvas"${minW ? ` style="--min-w: ${minW}"` : ""}>
      <div class="sd-schedule-grid" aria-hidden="true">${ticks.map((t) => `<i style="--at: ${t}"></i>`).join("")}</div>
      <div class="sd-schedule-axis" aria-hidden="true"><span></span><div>${ticks.filter((_, i) => ticks.length <= 9 || i % 2 === 0).map((t) => `<span style="--at: ${t}">${label(t)}</span>`).join("")}</div></div>
      ${now != null && now >= start && now <= end ? `<span class="sd-schedule-now" style="--at: ${now}" data-label="${label(now)}" aria-hidden="true"></span>` : ""}
      ${rows.map((r, i) => {
        const rid = `${id}-r${i}`;
        const blocks = r.blocks.filter(([f, t]) => t > start && f < end).map(([f, t, status, text, open]) =>
          `<span class="sd-schedule-block" tabindex="0" aria-describedby="${rid}"${status ? ` data-status="${status}"` : ""}${open ? ` data-open="${open}" role="button"` : ""} style="--from: ${Math.max(f, start)}; --to: ${Math.min(t, end)}" title="${esc(text)}, ${clock(f)} to ${clock(t)}"><span class="sd-schedule-label">${esc(text)}</span><span class="sd-sr-only">, ${clock(f)} to ${clock(t)}</span></span>`).join("");
        const name = r.open ? `<button class="sd-btn-link" type="button" data-open="${r.open}">${esc(r.name)}</button>` : r.repo ? repoName(r.name) : esc(r.name);
        return `<div class="sd-schedule-row"${r.state ? ` data-state="${r.state}"` : ""}${r.selected ? " data-selected" : ""}><div class="sd-schedule-resource" id="${rid}"><b>${name}</b><span>${esc(r.sub ?? "")}</span></div><div class="sd-schedule-track">${blocks}</div></div>`;
      }).join("")}
    </div></div>
  </figure>`;
}

/** Past work that fills a slot row before `until`, the same every load. */
export function history(seed, from, until, names) {
  const out = [];
  let t = from + ((seed * 7) % 5) / 10;
  let i = seed;
  while (t < until - 0.15) {
    const len = 0.25 + ((i * 13) % 7) / 10;
    const end = Math.min(until - 0.05, t + len);
    out.push([t, end, "completed", names[i % names.length]]);
    t = end + 0.05 + ((i * 5) % 4) / 20;
    i += 1;
  }
  return out;
}

/** `html` replaces the escaped title, for a title with a colored repo name. */
export function breakout({ key, title, html, marks = "", meta = [], t, factList, actions, body }) {
  const id = `cp-b-${key.replace(/[^a-z0-9]+/gi, "-")}`;
  return `<section class="sd-breakout"${tone(t)} data-breakout="${esc(key)}" aria-labelledby="${id}" tabindex="-1">
    <header class="sd-breakout-head"><div><h3 class="sd-breakout-title" id="${id}">${html ?? esc(title)}${marks}</h3><p class="sd-breakout-meta">${meta.filter(Boolean).map((m) => `<span>${m}</span>`).join("")}</p></div>
      <button class="sd-btn sd-btn-ghost sd-btn-sm" type="button" data-close-breakout="${esc(key)}">${ic("close")}Close</button></header>
    ${factList ? facts(factList) : ""}
    ${actions ? `<div class="sd-breakout-actions">${actions}</div>` : ""}
    ${body ?? ""}
  </section>`;
}

export const pageHead = (display, faint, end = "", attrs = "") => `<header class="cp-head"${attrs}><h1 class="sd-display">${esc(display)} <em>${esc(faint)}</em></h1><div class="cp-actions">${end}</div></header>`;
export const region = (title, meta, inner, id) => `<section class="sd-region"${id ? ` id="${id}"` : ""}><div class="sd-region-head"><h2 class="sd-region-title">${esc(title)}</h2>${meta ? `<span class="sd-region-meta">${meta}</span>` : ""}</div>${inner}</section>`;
