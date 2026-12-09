// The Accounts view: the Lumen accounts the proxy on finch pools, their quota windows, and how a plan tier sets each budget.
import "./accounts.css";
import { ACCOUNTS, LANDING, NOW, PROXY, clock } from "./data.js";
import { breakout, repoName, esc, expanded, facts, history, meterRow, pageHead, region, schedule, tone, zone } from "./parts.js";
import { decide, redraw, register } from "./app.js";

export const live = true;

const WEIGHT = { Solo: 1, Team: 5, Studio: 20 };
const TIERS = Object.keys(WEIGHT);
const POOL_REQUESTS = 50000;
const POOL_CREDITS = 400;
const QUOTA = { warn: 80, crit: 95 };
const WEEK_RESET = { "lumen-1": "Mon 06:00", "lumen-2": "Mon 09:00", "lumen-3": "Tue 02:00", "lumen-4": "Tue 14:00" };
const FULL_AT = { "lumen-1": 19.7, "lumen-2": 20 };
const PEAKS = { "lumen-1": [92, 100], "lumen-2": [85, 100], "lumen-3": [66, 78], "lumen-4": [51, 44] };
const USE = {
  "lumen-1": [["parley", "chat:b28e, chat:19fa", 2940], ["marlin", "chat:60d7", 1830], ["gauge", "fixer:31, lander", 1554], ["aerie", "chat:c3f0", 960]],
  "lumen-2": [["parley", "pod:204, chat:5d19", 2610], ["depot", "chat:5d19", 1880], ["marlin", "fixer:31", 1340], ["inkwell", "issue runs", 800]],
  "lumen-3": [["inkwell", "issue runs", 1720], ["courier", "issue runs", 1210], ["parley", "chat:b28e", 980], ["depot", "chat:5d19", 500]],
  "lumen-4": [["gauge", "lander", 1296], ["parley", "fixer:31", 940], ["aerie", "chat:c3f0", 560], ["depot", "chat:5d19", 340]],
};

const count = (n) => n.toLocaleString("en-US");
const accountOf = (id) => ACCOUNTS.find((a) => a.id === id);
const resetHour = (a) => {
  const h = Number(a.resets.slice(0, 2)) + Number(a.resets.slice(3)) / 60;
  return h < 8 ? h + 24 : h;
};
const agentsOf = (text) => text.split(", ");
const atLimit = (a) => a.five >= 100 || a.week >= 100;
const limitTone = (a) => (atLimit(a) ? tone("warning") : "");

function shares(tiers = Object.fromEntries(ACCOUNTS.map((a) => [a.id, a.tier]))) {
  const total = Object.values(tiers).reduce((sum, t) => sum + WEIGHT[t], 0);
  return Object.fromEntries(Object.entries(tiers).map(([id, t]) => [id, Math.round((WEIGHT[t] / total) * 1000) / 10]));
}
const percent = (n) => `${n}%`;
const requestsFor = (share) => Math.round((share / 100) * POOL_REQUESTS);
const creditsFor = (share) => Math.round((share / 100) * POOL_CREDITS);

const draft = { id: "lumen-4", tier: "Team" };
const draftTiers = () => ({ ...Object.fromEntries(ACCOUNTS.map((a) => [a.id, a.tier])), [draft.id]: draft.tier });
const changed = () => accountOf(draft.id).tier !== draft.tier;

const was = (from, to) => (from === to ? esc(to) : `<span class="sd-muted"><s>${esc(from)}</s></span> → <b>${esc(to)}</b>`);

function tierPanel() {
  const now = shares();
  const next = shares(draftTiers());
  const rows = ACCOUNTS.map((a) => {
    const tier = a.id === draft.id ? draft.tier : a.tier;
    return `<tr data-key="tier:${a.id}"><th scope="row">${a.id}</th><td data-label="Tier">${was(a.tier, tier)}</td><td class="sd-num" data-label="Share of the pool">${was(percent(now[a.id]), percent(next[a.id]))}</td><td class="sd-num" data-label="Requests a day">${was(count(requestsFor(now[a.id])), count(requestsFor(next[a.id])))}</td><td class="sd-num" data-label="API credits">${was(`$${creditsFor(now[a.id])}`, `$${creditsFor(next[a.id])}`)}</td></tr>`;
  });
  return `<div class="cp-accounts-form">
      <div><label class="sd-field-label" for="cp-acc-pick">Account</label><select id="cp-acc-pick" class="cp-select">${ACCOUNTS.map((a) => `<option value="${a.id}"${a.id === draft.id ? " selected" : ""}>${a.id}, ${a.tier} now</option>`).join("")}</select></div>
      <div><span class="sd-field-label" id="cp-acc-tier-l">Tier</span><div class="sd-seg sd-seg-inline" role="group" aria-labelledby="cp-acc-tier-l">${TIERS.map((t) => `<button type="button" aria-pressed="${t === draft.tier}" data-tier-pick="${t}">${t}</button>`).join("")}</div></div>
    </div>
    <span class="sd-label sd-label-strong">${changed() ? `Budget shares if ${draft.id} moves to ${draft.tier}` : "Budget shares now"}</span>
    <div class="sd-table-wrap"><table class="sd-table" data-stack><thead><tr><th>Account</th><th>Tier</th><th class="sd-num">Share of the pool</th><th class="sd-num">Requests a day</th><th class="sd-num">API credits</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>
    <div class="cp-actions"><button class="sd-btn sd-btn-primary" type="button" data-tier-apply${changed() ? "" : " disabled"}>Apply</button><button class="sd-btn sd-btn-ghost" type="button" data-tier-reset${changed() ? "" : " disabled"}>Reset</button></div>`;
}

function applyTier() {
  const a = accountOf(draft.id);
  const from = a.tier;
  const to = draft.tier;
  const before = shares();
  const after = shares(draftTiers());
  const budgets = ACCOUNTS.map((x) => [x, x.budget]);
  a.tier = to;
  draft.tier = to;
  for (const x of ACCOUNTS) x.budget = `${percent(after[x.id])} of the pool`;
  decide(
    { subject: `${a.id} plan`, from, to, why: `Its budget share goes from ${percent(before[a.id])} to ${percent(after[a.id])}; the other four share the rest.` },
    {
      say: `${a.id} is now ${to}. Budgets follow.`,
      tone: "success",
      undo: () => {
        a.tier = from;
        for (const [x, budget] of budgets) x.budget = budget;
        draft.id = a.id;
        draft.tier = from;
      },
    },
  );
}

function liveAgents() {
  const agents = new Map();
  for (const a of LANDING.overlap.agents) {
    const last = a.blocks.at(-1);
    if (last && last[2] !== "completed") agents.set(a.id, last[0]);
  }
  for (const b of LANDING.batches) {
    if (b.state === "running") agents.set("lander", b.at[0]);
    if (b.fixer?.state === "running") agents.set(b.fixer.agent, b.fixer.at[0]);
  }
  return agents;
}

function accountFor(agent) {
  const homes = ACCOUNTS.filter((a) => USE[a.id].some(([, who]) => agentsOf(who).includes(agent)));
  return homes.find((a) => a.five < 100) ?? homes[0] ?? [...ACCOUNTS].sort((a, b) => a.five - b.five)[0];
}

function liveRuns() {
  return [...liveAgents()].map(([agent, since]) => {
    const account = accountFor(agent);
    const repo = USE[account.id].find(([, who]) => agentsOf(who).includes(agent))?.[0] ?? "various";
    return { agent, since, account, repo, waits: account.five >= 100 };
  }).sort((a, b) => a.account.id.localeCompare(b.account.id) || a.agent.localeCompare(b.agent));
}

const arcs = (run) => `<span class="sd-arcs sd-arcs-sm" data-sd-arcs data-state="${run.waits ? "wait" : "work"}" role="status" aria-label="${esc(run.agent)} ${run.waits ? "waits for the 5-hour window" : "is working"}" data-drawn></span>`;

function runRow(run) {
  const a = run.account;
  return `<article class="sd-row" data-wrap data-key="airun:${esc(run.agent)}"${limitTone(a)}><div class="sd-row-body"><p class="sd-row-title">${arcs(run)}<span>${esc(run.agent)}</span><span>${repoName(run.repo)}</span>${run.waits ? `<span class="sd-badge" data-tone="warning">Waits for the 5-hour window</span>` : ""}</p><p class="sd-meta"><span>Spends ${a.id}</span><span>Since ${clock(run.since)}</span><button class="sd-btn-link" type="button"${expanded(`account:${a.id}`)}>Show it over time</button></p></div></article>`;
}

function runningNow() {
  const runs = liveRuns();
  return runs.length ? `<div>${runs.map(runRow).join("")}</div>` : `<p class="sd-muted">No AI runs in progress.</p>`;
}

const full = (a) => [a.five >= 100 && ["5-hour", a.five, a.resets], a.week >= 100 && ["weekly", a.week, WEEK_RESET[a.id]]].filter(Boolean);

function accountCard(a) {
  const share = shares()[a.id];
  const windows = full(a);
  return `<div class="sd-host cp-accounts-card" data-key="acct:${a.id}"${tone(a.tone ?? (windows.length ? "warning" : null))}${windows.length ? " data-alert" : ""}>
    <span class="sd-host-head"><b class="sd-host-name"><button class="sd-host-press" type="button"${expanded(`account:${a.id}`)}>${a.id}</button></b><span class="sd-badge">${a.tier}</span>${windows.map(([name]) => `<span class="sd-badge" data-tone="warning">${name === "weekly" ? "Weekly" : "5-hour"} window full</span>`).join("")}</span>
    <div class="cp-accounts-window">${meterRow("5 hours", a.five, percent(a.five), QUOTA)}<span class="sd-host-line"><span>Resets ${a.resets}</span></span></div>
    <div class="cp-accounts-window">${meterRow("Week", a.week, percent(a.week), QUOTA)}<span class="sd-host-line"><span>Resets ${WEEK_RESET[a.id]}</span></span></div>
    ${facts([["Requests today", `${count(a.requests)} of ${count(requestsFor(share))}`], ["Budget share", `${percent(share)} of the pool`]])}
  </div>`;
}

function wrongNow() {
  return ACCOUNTS.flatMap((a) => full(a).map(([name, value, resets]) => `<article class="sd-row" data-wrap data-alert data-tone="warning" data-key="wrong:${a.id}:${name}"><span class="sd-dot"></span><div class="sd-row-body"><p class="sd-row-title">${a.id}: ${name} window at ${value}%, resets ${resets}</p><p class="sd-meta"><span>${count(a.requests)} requests today</span><button class="sd-btn-link" type="button"${expanded(`account:${a.id}`)}>Show it over time</button></p></div></article>`));
}

function pool() {
  const used = ACCOUNTS.reduce((sum, a) => sum + a.requests, 0);
  const [embers, models] = PROXY.local.split(", ");
  const busy = PROXY.busyMinutes.split(" of ");
  return `<div class="sd-hosts" style="--min: 13rem">
    <div class="sd-stat-box"><span class="sd-stat-label">Requests a day</span><span class="sd-stat-value">${PROXY.requests}</span><span class="sd-stat-sub">across ${ACCOUNTS.length} accounts</span></div>
    <div class="sd-stat-box"><span class="sd-stat-label">Busy minutes</span><span class="sd-stat-value">${busy[0]}<small>of ${busy[1]}</small></span><span class="sd-stat-sub">the proxy always has work</span></div>
    <div class="sd-stat-box"><span class="sd-stat-label">Pool budget used</span><span class="sd-stat-value">${Math.round((used / POOL_REQUESTS) * 100)}<small>%</small></span><span class="sd-stat-sub">of ${count(POOL_REQUESTS)} requests a day</span></div>
    <div class="sd-stat-box"><span class="sd-stat-label">Local models</span><span class="sd-stat-value">${models.split(" ")[0]}<small>models</small></span><span class="sd-stat-sub">on ${embers}, no Lumen account</span></div>
  </div>`;
}

export function render() {
  const windows = ACCOUNTS.flatMap(full);
  const firstReset = ACCOUNTS.filter((a) => full(a).length).sort((a, b) => resetHour(a) - resetHour(b))[0];
  const runs = liveRuns();
  return `${pageHead(`${windows.length} of ${ACCOUNTS.length * 2} quota windows are at 100%.`, firstReset ? `${firstReset.id} resets ${firstReset.resets}.` : "")}
  <div class="sd-regions">
    ${windows.length ? region("Wrong now", String(windows.length), zone("wrong", `<div>${wrongNow().join("")}</div>`)) : ""}
    ${region("Pool", "Proxy on finch", zone("pool", pool()))}
    ${region("Accounts", `${ACCOUNTS.length} pooled`, zone("accounts", `<div class="sd-grid" style="--min: 22rem; --gap: var(--sd-space-item)">${ACCOUNTS.map(accountCard).join("")}</div>`), "accounts-list")}
    ${region("AI running now", String(runs.length), zone("runs", runningNow()), "accounts-runs")}
    ${region("Change a tier", "Budgets follow the tier", `<div class="cp-accounts-tier" id="cp-acc-tier">${tierPanel()}</div>`, "accounts-tier")}
  </div>`;
}

const wired = new WeakSet();

export function wire(root) {
  const pick = root.querySelector("#cp-acc-pick");
  if (pick && pick.value !== draft.id) pick.value = draft.id;
  if (wired.has(root)) return;
  wired.add(root);
  root.addEventListener("change", (e) => {
    if (!e.target.matches("#cp-acc-pick")) return;
    draft.id = e.target.value;
    redraw();
  });
  root.addEventListener("click", (e) => {
    const on = (sel) => e.target.closest(sel);
    let el;
    if ((el = on("[data-tier-pick]"))) {
      draft.tier = el.dataset.tierPick;
      redraw();
    } else if (on("[data-tier-reset]")) {
      draft.tier = accountOf(draft.id).tier;
      redraw();
      root.querySelector("#cp-acc-pick")?.focus();
    } else if (on("[data-tier-apply]")) {
      applyTier();
      root.querySelector("#cp-acc-pick")?.focus();
    } else if ((el = on("[data-tier-for]"))) {
      draft.id = el.dataset.tierFor;
      if (!changed()) draft.tier = TIERS.find((t) => t !== accountOf(draft.id).tier);
      redraw();
      const panel = root.querySelector("#cp-acc-tier");
      root.querySelector("#cp-acc-pick")?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: "center" });
    }
  });
}

function windowRows(a) {
  const r = resetHour(a);
  const [older, last] = PEAKS[a.id];
  const past = (from, to, peak) => [from, to, peak >= 100 ? "conflict" : "completed", `Window ended, peak ${peak}%`];
  const fullAt = FULL_AT[a.id];
  const current = fullAt
    ? [[r - 5, fullAt, "driving", "Filling"], [fullAt, r, "conflict", "Full"]]
    : [[r - 5, NOW, "driving", `${a.five}% used`], [NOW, r, "planned", `Room until ${clock(r)}`]];
  return [
    { name: "5-hour window", sub: `${a.five}%, resets ${a.resets}`, blocks: [past(r - 15, r - 10, older), past(r - 10, r - 5, last), ...current, [r, r + 5, "proposed", "Next window"]] },
    { name: "Week", sub: `${a.week}%, resets ${WEEK_RESET[a.id]}`, blocks: [[12, 27, a.week >= 100 ? "conflict" : "driving", `${a.week}% of the week used`]] },
  ];
}

function userRows(a) {
  const until = FULL_AT[a.id] ?? NOW - 0.05;
  return USE[a.id].slice(0, 3).map(([repo, agents], i) => ({ name: repo, sub: agents, blocks: history(i + a.id.length, 12, until, [repo]).map(([f, t, , label]) => [f, t, "driving", label]) }));
}

function runBy(a, agents, running) {
  return agentsOf(agents).map((agent) => {
    const run = running.find((r) => r.agent === agent);
    return run ? `<span class="cp-accounts-agent">${arcs(run)}${esc(agent)}</span>` : esc(agent);
  }).join(", ");
}

function useTable(a) {
  const listed = USE[a.id];
  const other = a.requests - listed.reduce((sum, u) => sum + u[2], 0);
  const rows = [...listed, ...(other > 0 ? [["Other agents", "various", other]] : [])];
  const pctOf = (n) => `${Math.round((n / a.requests) * 100)}%`;
  const running = liveRuns().filter((r) => r.account === a);
  const body = rows.map(([repo, agents, n]) => {
    return `<tr data-key="use:${a.id}:${esc(repo)}"${limitTone(a)}><th scope="row">${repoName(repo)}</th><td data-label="Run by">${runBy(a, agents, running)}</td><td class="sd-num" data-label="Requests today">${count(n)}</td><td class="sd-num" data-label="Share">${pctOf(n)}</td></tr>`;
  });
  return `<div class="sd-table-wrap"><table class="sd-table" data-stack><thead><tr><th>Repo or agent</th><th>Run by</th><th class="sd-num">Requests today</th><th class="sd-num">Share</th></tr></thead><tbody>${body.join("")}<tr data-key="use:${a.id}:cellar"><th scope="row">${repoName("cellar")}</th><td data-label="Run by">Runs on the Embers</td><td class="sd-num" data-label="Requests today">0</td><td class="sd-num" data-label="Share">0%</td></tr></tbody></table></div>`;
}

register("account", (id) => {
  const a = accountOf(id);
  const share = shares()[id];
  const rows = [...windowRows(a), ...userRows(a)];
  const windows = full(a);
  return breakout({
    key: `account:${id}`, title: id, t: windows.length ? "warning" : null, marks: `<span class="sd-badge">${a.tier}</span>`,
    meta: [`${count(a.requests)} requests today`, windows.length ? `5-hour window full until ${a.resets}` : `5-hour window resets ${a.resets}`],
    factList: [
      ["Tier", a.tier],
      ["5-hour window", `${a.five}%, resets ${a.resets}`],
      ["Week", `${a.week}%, resets ${WEEK_RESET[id]}`],
      ["Requests today", `${count(a.requests)} of ${count(requestsFor(share))}`],
      ["Budget share", `${percent(share)} of the pool`],
      ["cellar", "Local AI only. It never uses a Lumen account."],
    ],
    actions: `<button class="sd-btn" type="button" data-tier-for="${id}">Change tier</button>`,
    body: `${schedule({ title: `${id} quota windows and who used it, 12:00 to 03:00`, start: 12, end: 27, now: NOW, step: 3, minW: "40rem", rows, legend: ["driving", "completed", "conflict", "planned", "proposed"], words: { driving: "In use", completed: "Window ended", conflict: "Full", planned: "Room left", proposed: "Next window" } })}
    <span class="sd-label">Repos and agents using it</span>
    ${useTable(a)}`,
  });
});
