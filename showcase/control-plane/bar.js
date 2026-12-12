// What frames every page of the Control plane example: the rail of page tiles, the status bar in cells with a preview
// card for each, the line that says a machine went quiet, the panel of what waits on the owner, the menu a machine
// opens on right-click, and the mood of the mascot.
import { ACCOUNTS, DECISIONS, FLAGS, JOBS, LANDING, LEFT_NETWORK, MACHINES, MODES, NAS, NEEDS, NOW, PULSE, QUEUE_TOTAL, SCORE, clock } from "./data.js";
import { classed, esc, ic, need, preview, tone } from "./parts.js";

const WORST = { danger: 3, warning: 2, pending: 1 };
const worstOf = (list) => [...list].sort((a, b) => (WORST[b.tone] ?? 0) - (WORST[a.tone] ?? 0))[0];
const loud = (t) => (t === "danger" || t === "warning" ? t : null);

function facts() {
  const running = JOBS.filter((j) => j.state === "running").length;
  const hot = worstOf(MACHINES.filter((m) => loud(m.tone)));
  const full = ACCOUNTS.flatMap((a) => [a.five, a.week]).filter((v) => v >= 100).length;
  const disk = [...MACHINES].sort((a, b) => b.disk.used - a.disk.used)[0];
  const failed = LANDING.batches.find((b) => b.state === "failed");
  const live = LANDING.batches.find((b) => b.state === "running");
  const left = LEFT_NETWORK.filter((l) => !/backup/i.test(l.what));
  const rest = SCORE.find((s) => s.id === "rest");
  return { running, hot, full, disk, failed, live, left, rest };
}

const cell = (attrs, card, align, inner) => `<a class="sd-statusbar-cell" ${attrs} data-card="${card}" data-card-align="${align}" aria-describedby="${card}">${inner}</a>`;
const glyph = (name, t) => `<span class="sd-statusbar-glyph"${tone(t)}${t === "danger" || t === "warning" ? " data-alert" : ""}>${ic(name)}</span>`;
const iconLink = (name, href, card, label, t, jump) =>
  `<a class="sd-btn sd-btn-ghost sd-btn-icon sd-btn-sm" href="${href}"${jump ? ` data-jump="${jump}"` : " data-extra"} data-card="${card}" data-card-align="end" aria-label="${esc(label)}">${glyph(name, t)}</a>`;

export function bar(playing = true) {
  const f = facts();
  const { share } = PULSE;
  return `${cell('href="#work" data-jump="stage:queued"', "cp-card-queue", "start", `<span class="sd-spark" aria-hidden="true" data-drawn data-tone="accent" data-values="${PULSE.queue.join(" ")}"></span><b>${QUEUE_TOTAL} queued</b><span data-extra>${f.running} running</span>`)}
  ${cell('href="#runners" data-hide="44"', "cp-card-machines", "start", `<span class="sd-bars" aria-hidden="true">${MACHINES.map((m) => `<span style="--v: ${Math.max(18, m.cpu)}"${tone(loud(m.tone))}></span>`).join("")}</span>${f.hot ? `<span${tone(f.hot.tone)}>${f.hot.id} ${f.hot.temp}°C</span>` : `<span>${MACHINES.length} machines</span>`}`)}
  ${cell('href="#scorecard" data-grow data-hide="60"', "cp-card-rest", "center", `<span class="sd-shares" role="img" aria-label="Last 24 hours: working ${share.working}%, resting ${share.resting}%, held for you ${share.held}%"><i style="--v: ${share.working}%"></i><i style="--v: ${share.resting}%" data-tone="success"></i><i style="--v: ${share.held}%" data-quiet></i></span><b>${share.resting}% resting</b>`)}
  <a class="sd-statusbar-cell cp-classkey" href="#repos" data-hide="60"><span class="sd-sr-only">A repo's name has the color of its class: </span>${classed("private")}${classed("sealed")}<span class="sd-sr-only">. Open the repos</span></a>
  <div class="sd-statusbar-cell sd-statusbar-icons">
    <button class="sd-btn sd-btn-ghost sd-btn-icon sd-btn-sm" type="button" data-sd-shell="aside" aria-controls="cp-needs" data-card="cp-card-needs" data-card-align="end" aria-label="${NEEDS.length} wait on you. Show them">${glyph("bell", NEEDS.length ? "pending" : null)}</button>
    ${iconLink("publish", "#work", "cp-card-lander", f.failed ? `Lander: batch ${f.failed.id} failed` : "Lander is running", f.failed ? "warning" : f.live ? "accent" : null, "stage:lander")}
    ${iconLink("sparkle", "#accounts", "cp-card-accounts", `${f.full} of ${ACCOUNTS.length * 2} Lumen quota windows are full`, f.full ? "warning" : "success")}
    ${iconLink("database", "#storage", "cp-card-storage", `${f.disk.id} ${f.disk.disk.name} is ${f.disk.disk.used}% full`, f.disk.disk.used >= 75 ? "warning" : "success")}
    ${iconLink("shield-check", "#repos", "cp-card-left", `${f.left.length} left the home network today, all allowed`, "success")}
    <button class="sd-btn sd-btn-ghost sd-btn-icon sd-btn-sm" type="button" data-live-toggle aria-pressed="${playing}" data-card="cp-card-fresh" data-card-align="end" aria-label="${playing ? "The clock is running. Pause it" : "The clock is paused. Run it"}">${glyph(playing ? "pause" : "play", playing ? "accent" : null)}</button>
  </div>`;
}

export function cards(playing = true) {
  const f = facts();
  const { share } = PULSE;
  const gate = (b) => b.gates.find(([, s]) => s === "running" || s === "failed")?.[0];
  const quiet = quietMachines();
  return [
    preview({ id: "cp-card-queue", t: "accent", title: `${QUEUE_TOTAL} queued, ${f.running} running`, badge: `${PULSE.wait} wait`, rows: [["Longest wait", PULSE.longest], ["Landed in 24 h", String(LANDING.landed.total)], ["Median commit to landed", LANDING.landed.median]], foot: "Queue depth over the last 2 hours" }),
    preview({ id: "cp-card-machines", t: f.hot?.tone, title: `${MACHINES.length} machines`, badge: f.hot ? `${f.hot.id} ${f.hot.temp}°C` : "All within limits", rows: MACHINES.map((m) => ({ label: m.id, bar: m.cpu, value: `${m.cpu}%`, tone: loud(m.tone) })), foot: "CPU now" }),
    preview({ id: "cp-card-rest", t: "success", title: `Resting ${share.resting}% of the last 24 h`, badge: f.rest?.delta ?? "", rows: [["Working", `${share.working}%`], ["Resting", `${share.resting}%`, "success"], ["Held for you", `${share.held}%`], ["Longest rest", PULSE.longestRest]], foot: "Change is against last week" }),
    preview({ id: "cp-card-needs", t: NEEDS.length ? "pending" : null, title: "Waiting on you", badge: String(NEEDS.length), rows: NEEDS.map((n) => [n.from, n.yes]), note: NEEDS.length ? NEEDS[0].text : "Nothing waits on you.", foot: "Press to answer them here" }),
    preview({ id: "cp-card-lander", t: f.failed ? "warning" : "accent", title: "Lander", badge: f.failed ? "1 failed" : "Running", rows: LANDING.batches.map((b) => [`Batch ${b.id}`, b.state === "failed" ? `Failed at ${gate(b)}, ${b.fixer.agent} fixing` : `In ${gate(b)} on ${b.machine}`, b.state === "failed" ? "danger" : null]), foot: `${LANDING.landed.fixers} fixer runs in 24 h` }),
    preview({ id: "cp-card-accounts", t: f.full ? "warning" : "success", title: "Lumen accounts", badge: f.full ? `${f.full} windows full` : "All open", rows: ACCOUNTS.map((a) => [`${a.id}, ${a.tier}`, `${a.five}% of 5 h, ${a.week}% of week`, a.five >= 100 || a.week >= 100 ? "warning" : null]) }),
    preview({ id: "cp-card-storage", t: f.disk.disk.used >= 75 ? "warning" : "success", title: "Storage", badge: `${f.disk.id} ${f.disk.disk.used}%`, rows: [...MACHINES.map((m) => ({ label: m.id, bar: m.disk.used, value: `${m.disk.used}%`, tone: m.disk.used >= 75 ? "warning" : null })), { label: NAS.id, bar: NAS.used, value: `${NAS.used}%`, tone: null }], foot: `${NAS.id} has ${NAS.free} free` }),
    preview({ id: "cp-card-left", t: "success", title: "Left the home network", badge: `${f.left.length} today`, rows: f.left.slice(0, 4).map((l) => [`${l.at} ${l.repo}`, `${l.what} to ${l.to}`]), foot: "Every one is allowed by the repo's class" }),
    preview({ id: "cp-card-fresh", t: quiet.length ? "pending" : playing ? "accent" : null, title: clock(NOW), badge: playing ? "Running" : "Paused", rows: [["Data", PULSE.freshness], ["Reporting", quiet.length ? `${MACHINES.length - quiet.length} of ${MACHINES.length} machines` : `All ${MACHINES.length} machines`, quiet.length ? "pending" : null], ["One second here", "20 s of fleet time"]], foot: playing ? "Press to pause the clock" : "Press to run the clock" }),
  ].join("");
}

const quietMachines = () => MACHINES.filter((m) => m.quiet != null);
const quietFor = (m) => Math.max(1, Math.round((NOW - m.quiet) * 60));

export const banner = () =>
  quietMachines().map((m) => `<div class="sd-banner" data-tone="pending" role="status" data-key="quiet:${m.id}"><span class="sd-dot" data-tone="pending"></span><span><b>${m.id} has not reported for ${quietFor(m)} min.</b> Its numbers are from ${clock(m.quiet)}.</span><div class="sd-banner-actions"><a class="sd-btn sd-btn-sm" href="#runners/${m.id}">Machine page</a></div></div>`).join("");

const NEED_ABOUT = { n1: "lanes:device", n2: "machine:ember-1", n3: "machine:heron" };
export const needAbout = (id) => NEED_ABOUT[id];

export const needsPanel = () =>
  NEEDS.length
    ? NEEDS.map((n) => need({ ...n, jump: NEED_ABOUT[n.id] })).join("")
    : `<div class="sd-empty"><span class="sd-mascot" data-sd-mascot="eagle" data-mood="calm" data-tone="success" data-drawn></span><p class="sd-empty-title">Nothing waits on you</p></div>`;

export const menus = () =>
  MACHINES.map((m) => `<div popover id="cp-menu-${m.id}" class="sd-popover"><div class="sd-menu" role="menu" aria-label="${m.id}">
    <div class="sd-menu-label" role="presentation">${m.id} mode</div>
    ${MODES.map((mode) => `<button type="button" role="menuitemradio" aria-checked="${!m.max && mode.id === m.mode}" data-set-mode="${m.id}:${mode.id}">${mode.id}</button>`).join("")}
    <hr class="sd-menu-sep">
    <button type="button" role="menuitem" data-max="machine:${m.id}">${ic("timer")}Start max</button>
    <a role="menuitem" href="#work" data-jump="machine:${m.id}">${ic("history")}Show it over time</a>
    <a role="menuitem" href="#runners/${m.id}">${ic("desktop")}Machine page</a>
  </div></div>`).join("");

const HAPPY_FOR = 6 / 60;
/** [mood, tone of its light]: happy right after a batch lands, alert when something is past a limit, curious while something waits or went quiet. */
export function mood() {
  const worst = worstOf(MACHINES.filter((m) => m.tone));
  if (LANDING.lastLanded != null && NOW - LANDING.lastLanded < HAPPY_FOR) return ["happy", "success"];
  if (worst?.tone === "danger" || LANDING.batches.some((b) => b.state === "failed")) return ["alert", "danger"];
  if (quietMachines().length || NEEDS.length) return ["curious", "pending"];
  if (!QUEUE_TOTAL && !JOBS.some((j) => j.state === "running")) return ["sleepy", "success"];
  if (PULSE.share.resting >= 30) return ["calm", "success"];
  return ["focused", "accent"];
}

let shown = null;
let timer = 0;
const cardOf = (trigger) => document.getElementById(trigger.dataset.card);

function place(trigger, card) {
  card.hidden = false;
  const r = trigger.getBoundingClientRect();
  const w = card.offsetWidth;
  const align = trigger.dataset.cardAlign;
  const left = align === "end" ? r.right - w : align === "center" ? r.left + r.width / 2 - w / 2 : r.left;
  card.style.left = `${Math.max(8, Math.min(left, innerWidth - w - 8))}px`;
  card.style.top = "auto";
  card.style.bottom = `${innerHeight - r.top + 8}px`;
}
function hide() {
  clearTimeout(timer);
  if (shown) cardOf(shown)?.setAttribute("hidden", "");
  shown = null;
}
function show(trigger) {
  clearTimeout(timer);
  if (shown === trigger) return;
  timer = setTimeout(() => {
    hide();
    const card = cardOf(trigger);
    if (!card) return;
    shown = trigger;
    place(trigger, card);
  }, shown ? 0 : 70);
}
const leave = () => {
  clearTimeout(timer);
  timer = setTimeout(hide, 100);
};

export function wireCards() {
  const trigger = (e) => e.target.closest?.("[data-card]");
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const t = trigger(e);
    if (t) show(t);
    else if (e.target.closest?.(".sd-preview")) clearTimeout(timer);
    else if (shown) leave();
  });
  document.addEventListener("focusin", (e) => {
    const t = trigger(e);
    if (t?.matches(":focus-visible")) show(t);
    else if (shown) hide();
  });
  document.addEventListener("keydown", (e) => e.key === "Escape" && hide());
  document.addEventListener("click", hide);
  addEventListener("hashchange", hide);
}
/** After a redraw the open card keeps its place beside its trigger. */
export function keepCard() {
  if (!shown) return;
  if (!shown.isConnected) return hide();
  const card = cardOf(shown);
  if (card) place(shown, card);
}

const TILES = [["flow", "sync", "Flow"], ["work", "home", "Work"], ["flags", "flag", "Flags"], ["runners", "desktop", "Runners"], ["accounts", "account", "Accounts"], ["storage", "database", "Storage"], ["repos", "lock", "Repos"], ["scorecard", "chart", "Scorecard"], ["decisions", "history", "Decisions"], ["network", "globe", "Network"]];
export const PAGES = TILES.map(([id, icon, label], i) => ({ id, icon, label, key: String((i + 1) % 10) }));
const counted = {};
let seenDecisions = DECISIONS.length;
let rose = [];
/** The pages whose count went up in the last draw, once: the page nudges those tiles. */
export const takeNudges = () => rose.splice(0);

export function rail(current) {
  const f = facts();
  const wrong = MACHINES.filter((m) => loud(m.tone));
  if (current === "decisions") seenDecisions = DECISIONS.length;
  const starting = FLAGS.filter((x) => x.state === "open" && x.urgency === "urgent").length;
  const stored = FLAGS.filter((x) => x.source === "storage" && x.state !== "fixed" && x.state !== "dismissed").length;
  const marks = {
    work: NEEDS.length ? [NEEDS.length, "pending", `${NEEDS.length} wait on you`] : null,
    flags: starting ? [starting, "warning", `${starting} starting now`] : null,
    runners: wrong.length ? [wrong.length, worstOf(wrong).tone, `${wrong.length} over a limit`] : null,
    accounts: f.full ? [f.full, "warning", `${f.full} quota windows full`] : null,
    storage: stored ? [stored, "warning", `${stored} storage flags`] : f.disk.disk.used >= 75 ? [1, "warning", `${f.disk.id} is ${f.disk.disk.used}% full`] : null,
    decisions: DECISIONS.length > seenDecisions ? [DECISIONS.length - seenDecisions, null, `${DECISIONS.length - seenDecisions} new`] : null,
  };
  return PAGES.map(({ id, icon, label, key }) => {
    const [count, t, say] = marks[id] ?? [0];
    if (count > (counted[id] ?? count)) rose.push(id);
    counted[id] = count;
    return `<a class="sd-rail-tile" href="#${id}" data-key="rail:${id}" data-sd-key="${key}"${id === current ? ' aria-current="page"' : ""}${count ? " data-unread" : ""} aria-label="${label}${say ? `, ${say}` : ""}" data-sd-tip="${label}${say ? `: ${say}` : ""}" data-sd-tip-side="right">${ic(icon)}${count ? `<span class="sd-badge-count" data-corner${tone(t)}>${count}</span>` : ""}</a>`;
  }).join("");
}
