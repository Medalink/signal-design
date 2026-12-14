import "./repos.css";
import { JOBS, LANES, LEFT_NETWORK, NOW, PUBLIC_REPO_COUNT, REPOS, RULES, repoOf } from "./data.js";
import { decide, isOpen, register } from "./app.js";
import { breakout, classed, colored, esc, expanded, facts, pageHead, region, repoName, schedule, tone, zone } from "./parts.js";

export const live = true;

const AI = [["any", "any model"], ["local", "local AI only"]];
const AI_WORDS = Object.fromEntries(AI);
const AI_EFFECT = {
  any: "Agents, the judge and fixer runs can use any model.",
  local: "Agents, the judge and fixer runs use only the models on the two Embers.",
};
const CELL_TONE = { Source: "success" };
const OWNED = ["kestrel", "heron", "wren"];
const EMBERS = ["ember-1", "ember-2"];
const JOB_NAMES = ["check", "build", "clippy", "e2e"];
const NAMED_PUBLIC = ["wow-addons", "quire-site"];
const OTHER_PUBLIC = `${PUBLIC_REPO_COUNT - REPOS.filter((r) => r.cls === "public").length} other public repos`;

const group = { id: "public", cls: "public", ai: "any" };
const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const entryOf = (id) => (id === "public" ? group : REPOS.find((r) => r.id === id));
const hours = (at) => {
  const [h, m] = at.split(":").map(Number);
  return h + m / 60;
};
const megabytes = (text) => {
  const [n, unit] = text.split(" ");
  return parseFloat(n) * (unit === "GB" ? 1000 : 1);
};
const sized = (mb) => (mb >= 1000 ? `${(mb / 1000).toFixed(1)} GB` : `${Math.round(mb)} MB`);
const newestFirst = () => [...LEFT_NETWORK].sort((a, b) => hours(b.at) - hours(a.at));
const leftNetwork = () => LEFT_NETWORK.filter((e) => !e.home);

function allowed(cls, names = []) {
  if (cls === "public") return "Anywhere";
  if (cls === "sealed") return "Home only";
  return names.length ? `Home and ${list(names)}, the outside service it names` : "Home only. It names no outside service";
}

function setAi(id, value) {
  const entry = entryOf(id);
  if (!entry || entry.ai === value) return;
  const before = entry.ai;
  const name = id === "public" ? OTHER_PUBLIC : id;
  entry.ai = value;
  decide(
    { subject: `${name} AI`, from: AI_WORDS[before], to: AI_WORDS[value], why: "Set on the Repos page" },
    { say: `${name}: ${AI_WORDS[value]}`, tone: "success", undo: () => { entry.ai = before; } },
  );
}

const aiSeg = (id, value) =>
  `<div class="sd-seg sd-seg-inline" role="group" aria-label="AI for ${esc(id === "public" ? OTHER_PUBLIC : id)}">${AI.map(([v, text]) => `<button type="button" aria-pressed="${v === value}" data-ai="${id}:${v}">${text}</button>`).join("")}</div>`;

function rules() {
  const columns = Object.keys(RULES.destinations);
  const matrix = `<table class="sd-matrix"><thead><tr><td></td>${Object.values(RULES.destinations).map((k) => `<th scope="col">${k}</th>`).join("")}</tr></thead>
    <tbody>${RULES.rows.map((r) => `<tr><th scope="row">${classed(r.cls)}</th>${columns.map((key) => `<td${tone(CELL_TONE[r[key]])}>${esc(r[key])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  return `<div class="cp-repos-rules"><div class="sd-table-wrap">${matrix}</div>${facts([
    ["Home", "heron, kestrel, wren and the two Embers"],
    ["Named by a repo", REPOS.filter((r) => r.names?.length).map((r) => `${repoName(r.id)} names ${esc(list(r.names))}`).join(". ") || "No repo names a service"],
    ["Outside services", esc(LANES.filter((l) => l.kind === "rented" || l.kind === "hosted").map((l) => l.name).join(", "))],
    ["Signing keys", "Never leave owned hardware"],
    ["Sealed repos", "Plain bare git on the home network"],
    ["Sealed backup", `Encrypted nightly to Vault at 01:30, restore drill passed 4 days ago`],
  ])}</div>`;
}

const repoRow = (r) => `<article class="sd-row" data-wrap data-key="repo:${r.id}"><div class="sd-row-body"><p class="sd-row-title"><button class="sd-btn-link" type="button"${expanded(`repo:${r.id}`)}>${repoName(r.id)}</button></p><p class="sd-muted">${esc(allowed(r.cls, r.names))}.</p></div><div class="sd-row-end">${aiSeg(r.id, r.ai)}</div></article>`;

const groupRow = () => `<article class="sd-row" data-wrap data-key="repo:public"><div class="sd-row-body"><p class="sd-row-title"><button class="sd-btn-link" type="button"${expanded("repo:public")}>${repoName("public", OTHER_PUBLIC, group)}</button></p><p class="sd-muted">${esc(allowed("public"))}. Such as ${list(NAMED_PUBLIC)}.</p></div><div class="sd-row-end">${aiSeg("public", group.ai)}</div></article>`;

const logRow = (e, link) => `<tr data-key="log:${e.at}:${e.repo}:${esc(e.to)}"><td data-label="Time">${e.at}</td><td data-label="Repo"><span>${link ? `<button class="sd-btn-link" type="button" data-open="repo:${e.repo}" aria-expanded="${isOpen(`repo:${e.repo}`)}">${repoName(e.repo)}</button>` : repoName(e.repo)}</span></td><td data-label="What left">${esc(e.what)}</td><td data-label="To"><span>${esc(e.to)}${e.home ? ` <span class="sd-badge" data-tone="success">Not leaving</span>` : ""}</span></td><td class="sd-num" data-label="Size">${esc(e.size)}</td><td data-label="Job">${colored(e.job)}</td></tr>`;

const logTable = (entries, link) => `<div class="sd-table-wrap cp-repos-log"><table class="sd-table" data-stack><thead><tr><th>Time</th><th>Repo</th><th>What left</th><th>To</th><th class="sd-num">Size</th><th>Job</th></tr></thead><tbody>${entries.map((e) => logRow(e, link)).join("")}</tbody></table></div>`;

export function render() {
  const counts = { public: PUBLIC_REPO_COUNT, private: 0, sealed: 0 };
  for (const r of REPOS) if (r.cls !== "public") counts[r.cls] += 1;
  const total = counts.public + counts.private + counts.sealed;
  const locked = REPOS.filter((r) => r.ai === "local").map((r) => r.id);
  const left = leftNetwork();
  return `${pageHead(`${total} repos: ${counts.public} public, ${counts.private} private, ${counts.sealed} sealed.`, locked.length ? `${list(locked)} ${locked.length === 1 ? "is" : "are"} locked to local AI.` : "No repo is locked to local AI.")}
  <div class="sd-regions">
    ${region("Where code may go", "", zone("rules", rules()))}
    ${region("Repos", `${total} repos`, zone("repos", `<div class="cp-repos-rows">${REPOS.map(repoRow).join("")}${groupRow()}</div>`))}
    ${region("Left the home network", `${left.length} today, ${sized(left.reduce((n, e) => n + megabytes(e.size), 0))}`, zone("left", logTable(newestFirst(), true)))}
  </div>`;
}

const wired = new WeakSet();
export function wire(root) {
  if (wired.has(root)) return;
  wired.add(root);
  root.addEventListener("click", (e) => {
    const button = e.target.closest("[data-ai]");
    if (button) setAi(...button.dataset.ai.split(":"));
  });
}

const jobWord = (text) => text.split(" · ").at(-1);

function spread(seed, from, until, names) {
  const out = [];
  let t = from + ((seed * 7) % 5) / 5;
  let i = seed;
  while (t + 1.5 < until) {
    const end = Math.min(until, t + 1.5 + ((i * 7) % 4) / 2);
    out.push([t, end, "completed", jobWord(names[i % names.length])]);
    t = end + 0.6 + ((i * 5) % 3) / 2;
    i += 1;
  }
  return out;
}

const laneBlocks = (entries) =>
  entries.map((e) => {
    const job = JOBS.find((j) => `${j.repo} · ${j.name}` === e.job);
    if (job?.at[2] != null) return [job.at[2], job.at[3], job.state === "running" ? "driving" : "planned", job.name, `job:${job.id}`];
    return [hours(e.at), hours(e.at) + 1.5, "completed", jobWord(e.job)];
  });

function runRows(entry, label) {
  const row = RULES.rows.find((r) => r.cls === entry.cls);
  const seed = [...label].reduce((n, c) => n + c.charCodeAt(0), 0);
  const isGroup = entry.id === "public";
  const names = JOB_NAMES;
  const sparse = (i, from) => spread(seed + i * 3, from, NOW - 0.4, names).filter((_, k) => (k + seed + i) % 3 !== 1);
  const mine = isGroup ? [] : LEFT_NETWORK.filter((e) => e.repo === entry.id);
  const jobsOn = (place) => (isGroup ? [] : JOBS.filter((j) => j.repo === entry.id && j.place === place && j.at[2] != null).map((j) => [j.at[2], j.at[3], j.state === "running" ? "driving" : "planned", j.name, `job:${j.id}`]));
  const rows = OWNED.map((id, i) => ({ name: id, sub: "owned", open: `machine:${id}`, blocks: [...sparse(i, 0), ...jobsOn(id)] }));
  if (entry.ai === "local") rows.push(...EMBERS.map((id, i) => ({ name: id, sub: "agent, judge and fixer runs", open: `machine:${id}`, blocks: sparse(i + 4, 6) })));
  const home = mine.filter((e) => e.home);
  if (home.length) rows.push({ name: "Vault", sub: "home network, not leaving", blocks: home.map((e) => [hours(e.at), hours(e.at) + 1, "completed", "backup"]) });
  for (const { name, kind, service } of LANES) {
    if (!service) continue;
    const cell = entry.names?.includes(service) ? row.named : row.other;
    if (cell !== "Source") continue;
    const history = laneBlocks(mine.filter((e) => !e.home && name.startsWith(e.to)));
    rows.push({ name, sub: `${kind}, ${cell.toLowerCase()}`, open: `lanes:${kind}`, blocks: [...history, ...jobsOn(name)] });
  }
  return rows;
}

register("repo", (id) => {
  const entry = entryOf(id) ?? repoOf(id);
  const isGroup = id === "public";
  const title = isGroup ? OTHER_PUBLIC : id;
  const mine = isGroup ? [] : newestFirst().filter((e) => e.repo === id);
  const left = mine.filter((e) => !e.home);
  return breakout({
    key: `repo:${id}`, title, html: isGroup ? repoName("public", OTHER_PUBLIC, group) : repoName(id),
    meta: [isGroup ? `such as ${list(NAMED_PUBLIC)}` : null],
    factList: [
      ["Class", classed(entry.cls)],
      ["Code may go to", esc(allowed(entry.cls, entry.names))],
      entry.cls === "sealed" ? ["Stored", "Plain bare git on the home network, encrypted nightly backup to Vault"] : null,
      ["AI setting", `${esc(AI_WORDS[entry.ai])}. ${esc(AI_EFFECT[entry.ai])}`],
      ["Left the home network today", isGroup ? "Nothing" : left.length ? `${left.length} ${left.length === 1 ? "time" : "times"}, ${sized(left.reduce((n, e) => n + megabytes(e.size), 0))}` : "Nothing"],
    ],
    actions: `<span class="sd-field-label">AI setting</span>${aiSeg(id, entry.ai)}`,
    body: `${schedule({ title: `Where ${isGroup ? "their" : "its"} jobs and agent runs went, 00:00 to now`, start: 0, end: NOW + 1.5, now: NOW, step: 2, rows: runRows(entry, id), legend: ["driving", "completed", "planned"], words: { driving: "Running", completed: "Done", planned: "Planned" } })}
    ${mine.length ? logTable(mine, false) : `<p class="sd-muted">Nothing for ${isGroup ? "these repos" : "this repo"} is in the log of what left the home network today.</p>`}`,
  });
});
