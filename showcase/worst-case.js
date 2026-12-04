/**
 * Worst-case data for the data-heavy library pages, driven by `?data=worst`
 * (issue #86). Each data-heavy page calls `mountWorstData(pageId)` from its
 * `pages/<id>.js`; it no-ops unless the flag is on, so the normal showcase is
 * untouched. Every part gets its own `demo-block` whose id starts `worst-`,
 * and the scorecard reports overflow and clipping per block. The blocks are
 * appended after mountLibrary() has snapshotted the page, so they hold no
 * Preview/Code flip of their own: they are fixtures to measure, not docs.
 */
import { mountLivingTable } from "../src/js/index.js";
import { WORST, worstData } from "./fixtures.js";

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function block(id, title, html, usage) {
  const el = document.createElement("div");
  el.className = "demo-block";
  el.id = id;
  el.innerHTML = `<h2 class="sd-label">${esc(title)}</h2><div class="grid gap-6 items-start" style="grid-template-columns: repeat(auto-fill, minmax(18rem, 1fr))">${html}</div><p class="demo-usage">${usage}</p>`;
  return el;
}

const panel = (inner, style = "") =>
  `<div class="border border-line" style="background: var(--sd-surface); min-width: 0; ${style}">${inner}</div>`;

const avatar = (initials, tone = "extra") =>
  `<span class="sd-avatar" data-tone="${tone}">${initials ?? ""}</span>`;
const who = (i) => `var(--sd-${["accent", "success", "warning", "extra", "pending"][i % 5]})`;


function worstPeople() {
  const rows = WORST.names
    .map((name, i) => {
      const noExtras = i === 1;
      return `<a class="sd-item" href="#worst-people"><span class="sd-avatar" data-tone="${["extra", "warning", "accent", "success", "pending"][i]}">${name.slice(0, 2)}</span><span class="sd-item-body"><span class="sd-item-title">${esc(name)}</span>${noExtras ? "" : `<span class="sd-item-sub">${esc(WORST.emails[i % WORST.emails.length])}</span>`}</span>${noExtras ? "" : `<span class="sd-item-end"><time>2m</time></span>`}</a>`;
    })
    .join("");
  const missing = `<a class="sd-item" href="#worst-people"><span class="sd-avatar" data-tone="extra"></span><span class="sd-item-body"><span class="sd-item-title">${esc(WORST.nonLatin[3])}</span></span><span class="sd-item-end"><span class="sd-badge-count" data-tone="danger">1284</span></span></a>`;
  const roster = WORST.names
    .map((name, i) => `<li><button class="sd-roster-row" data-presence="online" style="--who: ${who(i)}"><span class="sd-roster-avatar"><span class="sd-avatar sd-avatar-sm" data-tone="${["extra", "warning", "accent", "success", "pending"][i]}">${name.slice(0, 2)}</span></span><span class="sd-roster-name">${esc(name)}</span></button></li>`)
    .join("");
  const empty = `<section class="sd-roster-group"><h3 class="sd-roster-head"><button aria-expanded="false"><span class="sd-roster-label">Guests</span><span class="sd-roster-count"><b>0</b> / 0</span><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg></button></h3></section>`;
  const emailRows = WORST.emails
    .map((email) => `<li><button class="sd-roster-row"><span class="sd-roster-avatar" data-unresolved>7f</span><span class="sd-roster-name">${esc(email)}<span class="sd-roster-sub">${esc(email)}</span></span></button></li>`)
    .join("");
  const counts = WORST.counts.map((n) => `<span class="sd-badge-count" data-tone="danger">${n}</span>`).join("");
  return [
    block("worst-people-items", "Worst data · items, presence, counts", `${panel(`<div class="sd-item-group">Online <span>5</span></div>${rows}${missing}`)}${panel(`<div class="sd-cluster" style="--gap: 18px">${counts}</div>`)}`, "Long, one-letter and non-Latin names; a sub that is an unbreakable email; a missing sub and time; an empty avatar. Nothing here should spill out of its row."),
    block("worst-people-roster", "Worst data · roster", panel(`<div class="sd-roster"><section class="sd-roster-group"><h3 class="sd-roster-head"><button aria-expanded="true"><span class="sd-roster-label">Members</span><span class="sd-roster-count"><b>5</b> / 1284</span><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg></button></h3><ul>${roster}${emailRows}</ul></section>${empty}</div>`), "Long names and an unresolved row whose name and sub are both a long email; a group with no rows."),
  ];
}


function worstRows() {
  const rows = WORST.names
    .map((name, i) => `<article class="sd-row"${i === 1 ? ' data-tone="danger"' : ""}><div class="sd-row-body"><p class="sd-row-title">${esc(name)} — ${esc(WORST.nonLatin[i % WORST.nonLatin.length])}</p><p class="sd-meta"><span>${esc(WORST.emails[i % WORST.emails.length])}</span><span>07:57</span><span data-tone="${i === 1 ? "danger" : "pending"}">${WORST.counts[i % WORST.counts.length]}</span></p></div></article>`)
    .join("");
  const unbreakable = `<article class="sd-row"><div class="sd-row-body"><p class="sd-row-title">${esc(WORST.unbreakable[0])}</p><p class="sd-meta"><span>Support</span></p></div></article>`;
  return [block("worst-rows", "Worst data · rows", `${panel(`<div class="sd-checks">${rows}</div>`)}${panel(`<div class="sd-checks">${unbreakable}</div>`)}`, "Titles that mix a long name with non-Latin text, a meta line that is an unbreakable email, counts of 0, 1 and 1284, and a title that is one long token.")];
}


function message(name, i, text, extra = "") {
  return `<article class="sd-message" style="--who: ${who(i)}"${extra}><time class="sd-message-time">09:10</time><div class="sd-message-body"><div class="sd-message-text"><b class="sd-message-author">${esc(name)}</b>${text}</div></div></article>`;
}

function worstFeed() {
  const feed = panel(`<div class="flex flex-col" style="height: 18rem; --sd-feed-bg: var(--sd-surface); background: var(--sd-surface)"><div class="flex-1 overflow-y-auto pb-2" tabindex="0" role="log" aria-label="Worst-case messages" style="min-height: 0"><div class="sd-divider sd-feed-day">Today</div>${message(WORST.names[0], 0, WORST.nonLatin[0])}${message(WORST.names[2], 2, WORST.nonLatin[3], ' data-grouped')}${message(WORST.names[4], 4, WORST.unbreakable[0], ' data-grouped')}${message("李", 1, WORST.emails[0], ' data-grouped')}${message(WORST.names[1], 3, WORST.nonLatin[2], ' data-grouped')}</div></div>`);
  return [block("worst-feed", "Worst data · feed", feed, "Author names from one letter to a double-barrelled name, non-Latin bodies, emoji, and a body that is one unbreakable token.")];
}

function worstMessages() {
  const list = panel(`<div class="flex flex-col gap-3">${message(WORST.names[0], 0, `${esc(WORST.emails[0])}`)}${message(WORST.names[3], 3, `${esc(WORST.nonLatin[1])} <code>${esc(WORST.unbreakable[0])}</code>`, ' data-grouped')}${message("A", 1, "Missing avatar and time on the next row.")}${`<article class="sd-message" style="--who: ${who(2)}"><div class="sd-message-body"><div class="sd-message-text"><b class="sd-message-author">${esc(WORST.names[4])}</b>No time column at all, and a name that wraps three lines.</div></div></article>`}</div>`);
  return [block("worst-messages", "Worst data · messages", list, "Authors with long and non-Latin names, an unbreakable token in the body, and a row without its avatar or time.")];
}


function worstBadges() {
  const chips = WORST.names.map((name, i) => `<span class="sd-badge">${esc(name)}</span>`).join("");
  const pills = WORST.nonLatin.map((text) => `<span class="sd-pill">${esc(text)}</span>`).join("");
  const chipped = WORST.emails.map((email) => `<span class="sd-chip">${esc(email)}<button class="sd-btn sd-btn-icon" aria-label="Remove ${esc(email)}">×</button></span>`).join("");
  return [block("worst-badges", "Worst data · badges, chips, pills", `${panel(`<div class="sd-cluster" style="--gap: 12px">${chips}${pills}</div>`)}${panel(`<div class="sd-cluster" style="--gap: 12px">${chipped}</div>`)}`, "Long, non-Latin and emoji labels in badges and pills; chips whose label is an unbreakable email.")];
}

function worstStats() {
  const stats = panel(`<div class="grid gap-6" style="grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr))"><div class="sd-stat"><span class="sd-stat-value">0</span><span class="sd-stat-label">Open</span></div><div class="sd-stat"><span class="sd-stat-value">1</span><span class="sd-stat-label">Done</span></div><div class="sd-stat"><span class="sd-stat-value">1284<small>/1284</small></span><span class="sd-stat-label">Closed</span></div><div class="sd-stat"><span class="sd-stat-value">${esc(WORST.names[2].slice(0, 2))}<small>/${esc(WORST.names[2])}</small></span><span class="sd-stat-label">Assigned</span></div><div class="sd-stat"><span class="sd-stat-value">1284<small>ms</small></span><span class="sd-stat-label">${esc(WORST.nonLatin[0])}</span><span class="sd-stat-delta" data-tone="danger">+${esc(WORST.nonLatin[2])}</span></div></div>`);
  const tableRows = WORST.names
    .map((name, i) => `<tr><td>${esc(name)}</td><td>${esc(WORST.nonLatin[i % WORST.nonLatin.length])}</td><td class="sd-num">${WORST.counts[i % WORST.counts.length]}</td><td><span class="sd-status" data-tone="success">live</span></td></tr>`)
    .join("");
  const table = panel(`<table class="sd-table"><thead><tr><th>Team</th><th>Latest event</th><th class="sd-num">Items</th><th>Status</th></tr></thead><tbody>${tableRows}</tbody></table>`);
  const kv = panel(`<dl class="sd-kv"><dt>Owner</dt><dd>${esc(WORST.names[2])}</dd><dt>Contact</dt><dd>${esc(WORST.emails[0])}</dd><dt>Error</dt><dd><code>${esc(WORST.unbreakable[0])}</code></dd></dl>`);
  const empty = panel(`<table class="sd-table"><thead><tr><th>Team</th><th class="sd-num">Items</th></tr></thead><tbody><tr><td colspan="2">No rows yet</td></tr></tbody></table>`);
  return [
    block("worst-stats", "Worst data · stats", `${stats}${kv}`, "Counts of 0, 1 and 1284; a stat whose label and delta are non-Latin; a key-value list with an unbreakable value."),
    block("worst-tables", "Worst data · tables", `${table}${empty}`, "Cells with long, non-Latin and unbreakable content, and a table with no rows."),
  ];
}


function worstLivingTables() {
  const el = block("worst-living-table", "Worst data · living table", panel(""), "A living table fed the worst-case fixture: long names, non-Latin text, an unbreakable token and counts of 0, 1 and 1284. The columns are the demo's own schema.");
  const root = document.getElementById("living-table-demo")?.cloneNode(true);
  if (!worstData()) return [el];
  if (!root) return [el];
  root.removeAttribute("id");
  const fill = [
    [WORST.names[0], WORST.nonLatin[0], 1],
    [WORST.names[2], WORST.nonLatin[2], 1284],
    [WORST.names[4], WORST.unbreakable[0], 0],
    ["李", WORST.nonLatin[1], 1],
  ];
  const rows = [...root.querySelectorAll("tbody tr")];
  for (let i = 0; i < rows.length; i++) {
    const values = fill[i % fill.length];
    const cells = [...rows[i].querySelectorAll("td")];
    for (let j = 0; j < cells.length; j++) cells[j].textContent = String(values[j % values.length]);
  }
  el.querySelector(".grid")?.insertAdjacentHTML("beforeend", panel(""));
  el.querySelector(".grid")?.lastElementChild?.append(root);
  try {
    mountLivingTable(root);
  } catch (error) {
      console.warn(`[worst-case] living table: ${error.message}`);
  }
  return [el];
}

const WORST_DEMOS = {
  people: worstPeople,
  rows: worstRows,
  feed: worstFeed,
  messages: worstMessages,
  badges: worstBadges,
  stats: worstStats,
  "living-tables": worstLivingTables,
};

/**
 * Appends the page's worst-case blocks when the flag is on. Returns the
 * blocks so a page can mount a living table into them afterwards.
 */
export function mountWorstData(pageId) {
  const make = WORST_DEMOS[pageId];
  if (!make || !worstData()) return [];
  const blocks = make();
  const canvas = document.querySelector(".doc-canvas");
  for (const el of blocks) (canvas ?? document.body).append(el);
  return blocks;
}
