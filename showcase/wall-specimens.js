/**
 * The home page's specimens: for each library page, one small part that works
 * where it stands. Everything is real Signal markup. Where a part is long, the
 * markup is cut out of the page's own block in ai/components.json (`pick`),
 * so it stays in step with the library; the rest is written here from the
 * same classes. Runs in Node, at page-render time, and returns HTML strings.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { icon } from "../src/js/icons.js";
import { DEPLOY_QUEUE, messageHtml } from "./home-data.js";

const blocks = JSON.parse(readFileSync(resolve(import.meta.dirname, "../ai/components.json"), "utf8"));
const list = Array.isArray(blocks) ? blocks : blocks.components;
const block = (id) => {
  const found = list.find((b) => b.id === id);
  if (!found) throw new Error(`wall specimens: no block "${id}" in ai/components.json`);
  return found.html;
};

/** The element that starts where `open` matches, through its balanced closing tag. */
function element(html, open) {
  const start = open.exec(html);
  if (!start) throw new Error(`wall specimens: nothing matches ${open}`);
  const tag = /^<([a-z0-9-]+)/.exec(start[0])[1];
  const tags = new RegExp(`<(/?)${tag}(?=[\\s>/])`, "g");
  tags.lastIndex = start.index + 1;
  let depth = 1;
  for (let m = tags.exec(html); m; m = tags.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (!depth) return html.slice(start.index, html.indexOf(">", m.index) + 1);
  }
  throw new Error(`wall specimens: ${open} never closes`);
}
const pick = (id, open) => element(block(id), open);

const REFS = /(?<![\w-])(id|for|aria-controls|aria-labelledby|aria-describedby|popovertarget|data-sd-open|data-sd-toggle|data-sd-suggest)="([^"]+)"/g;
/** Give every id a specimen holds, and every reference to one, its page's prefix; point anchors at the page. */
function ns(html, id) {
  return html
    .replace(REFS, (_, attribute, value) => `${attribute}="${value.split(/\s+/).map((token) => `hs-${id}-${token}`).join(" ")}"`)
    .replace(/data-sd-copy="#([^"]+)"/g, `data-sd-copy="#hs-${id}-$1"`)
    .replace(/ data-sd-key="[^"]*"/g, "")
    .replace(/href="#[^"]*"/g, `href="./lib-${id}.html"`);
}

/**
 * The roster page's board, cut to fit a tile: four drivers, only the blocks long enough to
 * hold their label, each labelled by its shipment alone. The page keeps the full roster.
 */
function shortSchedule(figure) {
  let out = figure;
  let search = 0;
  for (let kept = 0; ; ) {
    const next = out.indexOf('<div class="sd-schedule-row"', search);
    if (next < 0) break;
    const row = element(out.slice(next), /^<div class="sd-schedule-row"/);
    if (++kept > 4) out = out.slice(0, next) + out.slice(next + row.length);
    else search = next + row.length;
  }
  return out
    .replace(/<figcaption\b.*?<\/figcaption>/s, "")
    .replace(/<span class="sd-schedule-block"[^>]*--from: ([\d.]+); --to: ([\d.]+)[^>]*>[\s\S]*?<\/span><\/span>/g, (block, from, to) =>
      to - from < 3 ? "" : block.replace(/(SHP-)(\d+)([^<]*)/, '<span class="wall-shipment-prefix">$1</span>$2<span class="wall-shipment-detail">$3</span>'),
    );
}

const traffic = [
  ["24h", "14,208", [14, 17, 13, 21, 19, 26, 23, 35, 34, 50, 39, 42, 29, 41, 33, 47, 52, 45, 62, 57, 78, 70, 74, 88]],
  ["7d", "86,410", [15, 22, 21, 28, 37, 32, 34, 49, 26, 32, 29, 20, 27, 46, 42, 54, 50, 73, 53, 51, 58, 49, 60, 73, 72, 82, 68, 87]],
  ["30d", "312,084", [47, 51, 31, 57, 53, 62, 38, 28, 36, 54, 61, 78, 60, 72, 69, 86, 83, 76, 44, 46, 37, 40, 51, 61, 64, 58, 78, 76, 81, 86]],
];

function requests() {
  const count = Math.max(...traffic.map(([, , values]) => values.length));
  const series = traffic.map(([period, total, values]) => {
    const points = Array.from({ length: count }, (_, i) => {
      const j = Math.round(i * (values.length - 1) / (count - 1));
      return `${Math.round(400 * j / (values.length - 1))},${100 - values[j]}`;
    });
    return { period, total, curve: "M" + points.join("L"), end: 100 - values.at(-1) };
  });
  const first = series[0];
  return `<div class="wall-traffic">
    <div class="sd-seg sd-seg-sm sd-seg-inline" role="radiogroup" aria-label="Request history">
      ${series.map(({ period, total, curve, end }, i) => `<label><input type="radio" name="period" value="${period}" data-total="${total}" data-curve="${curve}" data-end="${end}"${i ? "" : " checked"}>${period}</label>`).join("")}
    </div>
    <div class="sd-stat" role="status"><span class="sd-stat-value">${first.total}</span><span class="sd-stat-label">Requests</span></div>
    <div class="sd-plot" data-series="down" role="img" aria-label="Requests over ${first.period}, trending up" style="--h: 7rem">
      <svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="grid" d="M0 25H400M0 50H400M0 75H400"/>
        <path class="area" d="${first.curve}L400,100H0Z"/>
        <path class="line" d="${first.curve}"/>
        <circle class="dot" cx="400" cy="${first.end}" r="2.5"/>
      </svg>
    </div>
  </div>`;
}

const SPECIMENS = {
  /* ---- Foundations ---- */
  rules: () => `<section class="sd-region" aria-labelledby="update">
  <div class="sd-region-head">
    <h4 class="sd-region-title" id="update">Homepage update</h4>
    <span class="sd-badge" data-tone="pending">In review</span>
  </div>
  <div class="sd-actions">
    <button type="button" class="sd-btn sd-btn-primary" data-sd-toggle="files" aria-controls="files" aria-expanded="false">Review files</button>
    <button type="button" class="sd-btn" data-sd-copy="Homepage update · In review">Copy summary</button>
  </div>
  <div class="sd-expand" id="files"><div><dl class="sd-kv"><dt>index.html</dt><dd>Navigation labels</dd><dt>app.css</dt><dd>Focus styles</dd></dl></div></div>
</section>`,

  color: () => `<div class="wall-swatches">
  ${["accent", "success", "danger", "warning", "pending", "extra"].map((tone) => `<button type="button" class="wall-swatch" aria-label="Copy ${tone} token" data-sd-tip="Copy --sd-${tone}" data-sd-copy="var(--sd-${tone})"><i style="background: var(--sd-${tone})"></i>${tone}</button>`).join("")}
</div>
<div class="sd-seg sd-seg-sm" role="group" aria-label="Theme">${["ink", "graphite", "paper"].map((t) => `<button type="button" data-sd-theme="${t}" aria-pressed="false">${t[0].toUpperCase() + t.slice(1)}</button>`).join("")}</div>`,

  type: () => `<div class="wall-type">
  <span class="sd-display">Aa Bb 09</span>
  <span class="sd-title">Section title</span>
  <span>Body text and <code>inline code</code></span>
</div>
<div class="sd-seg sd-seg-sm" role="group" aria-label="Text face">
  <button type="button" data-sd-font="geist">Geist</button>
  <button type="button" data-sd-font="system">System</button>
  <button type="button" data-sd-font="leon-sans">Leon Sans</button>
</div>`,

  layout: () => `<dl class="wall-measures">
  ${["narrow", "column", "wide"].map((name) => `<div style="--measure: var(--container-${name})"><dt>${name[0].toUpperCase() + name.slice(1)}</dt><dd><code>max-w-${name}</code></dd></div>`).join("")}
</dl>`,

  icons: () => `<div class="wall-icons">${["search", "check", "bell", "calendar", "chart", "bookmark", "bolt", "book"].map((name) =>
    `<button type="button" class="sd-btn sd-btn-ghost" aria-label="Copy ${name} icon name" data-sd-tip="Copy icon name" data-sd-copy="${name}">${icon(name)}${name}</button>`,
  ).join("")}</div>`,

  elements: () => `<div class="grid gap-3">
  <label>Name <input value="Jane Doe"></label>
  <label>Plan <select><option>Team</option><option>Business</option></select></label>
  <details><summary>What is this?</summary><p>No classes on any of it: the base layer styles plain elements.</p></details>
</div>`,

  /* ---- Forms ---- */
  buttons: () => `<div class="wall-actions">
    <div class="sd-actions">
      <button type="button" class="sd-btn sd-btn-primary" data-sd-open="create">${icon("plus")} New project</button>
      <button type="button" class="sd-btn" data-wall-save aria-pressed="false">${icon("bookmark")} Save</button>
    </div>
    <div class="sd-actions">
      <button type="button" class="sd-btn sd-btn-ghost" data-wall-sync>${icon("sync")} Sync</button>
      <button type="button" class="sd-btn" data-tone="danger" data-sd-open="discard">${icon("delete")} Discard</button>
      <button type="button" class="sd-btn sd-btn-icon" aria-label="Project settings" data-sd-tip="Project settings" data-sd-open="settings">${icon("settings")}</button>
    </div>
    <dialog class="sd-dialog sd-dialog-sm" id="create" aria-labelledby="create-title">
      <form method="dialog" class="sd-dialog-body sd-form">
        <h4 class="sd-title" id="create-title">New project</h4>
        <div class="sd-field"><label class="sd-field-label" for="project-name">Name</label><input id="project-name" required maxlength="60" pattern=".*\\S.*" value="Signal" autofocus></div>
        <div class="sd-actions"><button class="sd-btn sd-btn-primary" value="create">Create</button><button class="sd-btn sd-btn-ghost" formnovalidate>Cancel</button></div>
      </form>
    </dialog>
    <dialog class="sd-dialog sd-dialog-sm" id="discard" aria-labelledby="discard-title">
      <form method="dialog" class="sd-dialog-body sd-form">
        <h4 class="sd-title" id="discard-title">Discard changes?</h4>
        <div class="sd-actions"><button class="sd-btn" autofocus>Keep editing</button><button class="sd-btn" value="discard" data-tone="danger">Discard</button></div>
      </form>
    </dialog>
    <dialog class="sd-dialog sd-dialog-sm" id="settings" aria-labelledby="settings-title">
      <form method="dialog" class="sd-dialog-body sd-form">
        <h4 class="sd-title" id="settings-title">Project settings</h4>
        <label class="sd-check"><input type="checkbox" role="switch" checked>Save new projects</label>
        <div class="sd-actions"><button class="sd-btn">Done</button></div>
      </form>
    </dialog>
  </div>`,

  fields: () => `<form class="sd-form" onsubmit="return false" novalidate>
  <div class="sd-field">
    <label class="sd-field-label" for="name">Display name</label>
    <input id="name" value="Jane Lee">
  </div>
  <div class="sd-field">
    <label class="sd-field-label" for="mail">Email</label>
    <input id="mail" type="email" value="jane@" aria-invalid="true" aria-describedby="mail-message">
    <div id="mail-message">
      <p class="sd-field-hint">Used for receipts.</p>
      <p class="sd-field-error">Enter an address like jane@example.com.</p>
    </div>
  </div>
  <label class="sd-check"><input type="checkbox" role="switch" checked> Weekly summary</label>
</form>`,

  choices: () => `<div class="grid gap-3">
  <div class="sd-options" role="radiogroup" aria-label="Plan">
    <label class="sd-option"><input type="radio" name="plan" checked><span class="sd-option-title">Personal</span><span class="sd-option-desc">One workspace</span></label>
    <label class="sd-option"><input type="radio" name="plan"><span class="sd-option-title">Team</span><span class="sd-option-desc">Shared workspaces</span></label>
  </div>
  <div class="sd-seg" role="radiogroup" aria-label="Billing cycle">
    <label><input type="radio" name="cycle" checked> Monthly</label><label><input type="radio" name="cycle"> Yearly</label>
  </div>
</div>`,

  pickers: () => `<div class="grid gap-3">
  ${pick("inputs-more-combobox-tags-number-and-steps", /<div class="sd-field">\s*<label class="sd-field-label" for="demo-combo"/)}
  ${pick("inputs-more-combobox-tags-number-and-steps", /<div class="sd-field">\s*<label class="sd-field-label" for="demo-number"/)}
</div>`,

  /* ---- Navigation ---- */
  "nav-bars": () => element(readFileSync(resolve(import.meta.dirname, "lib-nav-bars.html"), "utf8"), /<div id="project-tabs">/),

  menus: () => `<div class="sd-actions">
  <button class="sd-btn" popovertarget="menu" aria-haspopup="menu" aria-expanded="false">Open docs</button>
  <button class="sd-btn" popovertarget="info" aria-expanded="false">Popover panel</button>
</div>
<div popover id="menu" class="sd-popover">
  <div class="sd-menu" role="menu" aria-label="Documentation">
    <a role="menuitem" href="./lib-setup.html">${icon("book")} Setup</a>
    <a role="menuitem" href="./lib-menus.html">${icon("list-bullet")} Menus</a>
    <a role="menuitem" href="./lib-feedback.html">${icon("bell")} Feedback</a>
  </div>
</div>
<div popover id="info" class="sd-popover sd-popover-pad"><p class="sd-muted">A popover holds a small panel of facts next to its trigger.</p></div>`,

  overlays: () => `<div class="sd-actions">
  <button class="sd-btn" data-sd-open="dialog">Dialog</button>
  <button class="sd-btn" data-sd-open="sheet">Sheet</button>
  <button class="sd-btn" data-sd-tip="Tooltips show on hover and focus">Tooltip</button>
</div>
<dialog class="sd-dialog" id="dialog" aria-labelledby="dialog-h">
  <header class="sd-dialog-head"><span id="dialog-h">Request changes?</span><button class="sd-btn sd-btn-icon sd-btn-sm sd-btn-ghost" data-sd-close aria-label="Close">×</button></header>
  <div class="sd-dialog-body"><p>A dialog opens from an attribute and closes on Esc.</p></div>
</dialog>
<dialog class="sd-sheet" id="sheet" aria-labelledby="sheet-h">
  <header class="sd-dialog-head"><span id="sheet-h">Details</span><button class="sd-btn sd-btn-icon sd-btn-sm sd-btn-ghost" data-sd-close aria-label="Close">×</button></header>
  <div class="sd-dialog-body"><p>A sheet slides in from the edge.</p></div>
</dialog>`,

  command: () => `<div class="sd-actions"><button class="sd-btn" data-sd-open="palette">Open palette</button></div>
<dialog class="sd-command" id="palette" aria-label="Search" data-sd-palette>
  <input type="search" placeholder="Search pages and actions" aria-label="Search">
  <div class="sd-menu" role="listbox" aria-label="Results">
    <div class="sd-menu-label" role="presentation">Pages</div>
    <a role="option" href="./chat.html">Chat <span class="sd-menu-hint">page</span></a>
    <a role="option" href="./shell.html">App shell <span class="sd-menu-hint">page</span></a>
    <div class="sd-menu-label" role="presentation">Actions</div>
    <button type="button" role="option" data-sd-theme-cycle>Next theme <span class="sd-menu-hint">Shift T</span></button>
    <button type="button" role="option" data-sd-copy="pnpm add github:Medalink/signal-design">Copy install command</button>
  </div>
  <p class="sd-command-foot">↑↓ move · ↵ open · Esc close</p>
</dialog>`,

  tree: () => `<ul class="sd-tree" role="tree" aria-label="Manuscript">
  <li role="treeitem" aria-level="1" aria-expanded="true" aria-selected="false" tabindex="0">
    <div class="sd-tree-row" style="--level: 0"><span class="sd-tree-toggle" aria-hidden="true"></span><span class="sd-tree-label">Part one</span><span class="sd-tree-meta">2</span></div>
    <ul class="sd-tree-group" role="group">
      <li role="treeitem" aria-level="2" aria-selected="true" tabindex="-1"><div class="sd-tree-row" style="--level: 1"><span class="sd-tree-toggle" data-leaf aria-hidden="true"></span><span class="sd-tree-label">The harbour</span></div></li>
      <li role="treeitem" aria-level="2" aria-selected="false" tabindex="-1"><div class="sd-tree-row" style="--level: 1"><span class="sd-tree-toggle" data-leaf aria-hidden="true"></span><span class="sd-tree-label">The long way round</span></div></li>
    </ul>
  </li>
  <li role="treeitem" aria-level="1" aria-expanded="false" aria-selected="false" tabindex="-1"><div class="sd-tree-row" style="--level: 0"><span class="sd-tree-toggle" aria-hidden="true"></span><span class="sd-tree-label">Part two</span><span class="sd-tree-meta">3</span></div>
    <ul class="sd-tree-group" role="group" hidden>
      ${["Lisbon", "The ferry", "Notes"].map((label) => `<li role="treeitem" aria-level="2" aria-selected="false" tabindex="-1"><div class="sd-tree-row" style="--level: 1"><span class="sd-tree-toggle" data-leaf aria-hidden="true"></span><span class="sd-tree-label">${label}</span></div></li>`).join("")}
    </ul>
  </li>
</ul>`,

  /* ---- Status ---- */
  badges: () => `<div class="wall-badges">
    <div><span>Component build</span><span class="sd-badge" data-tone="success">Passed</span></div>
    <div><span>Design review</span><span class="sd-badge" data-tone="pending">Waiting</span></div>
    <div><span>Link check</span><span class="sd-badge" data-tone="danger">Failed</span></div>
    <div><span>Publish</span><span class="sd-badge">Skipped</span></div>
  </div>`,

  avatars: () => `<div class="sd-cluster" style="--gap: 16px">
  <span class="sd-avatar sd-avatar-sm" data-tone="success">JD</span>
  <span class="sd-avatar" data-tone="extra" data-status="online">AL</span>
  <span class="sd-avatar sd-avatar-lg" data-tone="warning" data-status="away">SK</span>
  <span class="sd-avatar-stack"><span class="sd-avatar" data-tone="success">JD</span><span class="sd-avatar" data-tone="extra">AL</span><span class="sd-avatar" data-tone="accent">TP</span></span>
  <span class="sd-status" data-tone="success">live</span>
  <span>Saved <span class="sd-count">3</span></span>
</div>`,

  feedback: () => `<div class="grid gap-3">
  <div class="sd-note" data-tone="pending">◷ This item changed after you opened it.</div>
  <div class="sd-callout" data-tone="success"><p class="sd-callout-title">All checks passed</p><p>214 tests ran in 41 seconds.</p></div>
  <div class="sd-progress" role="progressbar" aria-label="Upload" aria-valuemin="0" aria-valuemax="100" aria-valuenow="64" style="--value: 64"></div>
  <div class="sd-actions"><button class="sd-btn sd-btn-sm" data-sd-toast="Saved">Show a toast</button></div>
</div>`,

  level: () => `<div class="grid gap-3">
  <span class="sd-level" data-tone="success" role="meter" aria-label="Level" aria-valuemin="0" aria-valuemax="1" aria-valuenow="0.6" style="--level: 0.6" data-wall-level><i></i><i></i><i></i></span>
  <label class="sd-field-label" for="level">Level</label>
  <input id="level" type="range" min="0" max="100" value="60" data-wall-level-input>
</div>`,

  arcs: () => `<span class="sd-arcs" data-sd-arcs data-state="think" role="status" aria-label="Thinking"></span>`,

  decor: () => `<nav class="bg-tone-1 py-2" aria-label="Incidents">
  <a class="sd-sidebar-link" href="#">Ships</a>
  <a class="sd-sidebar-link" href="#" aria-current="page" data-sd-decor="embers">Incidents</a>
  <a class="sd-sidebar-link" href="#">Judge</a>
</nav>`,

  "decor-voice": () => `<div class="sd-roster bg-tone-1 py-2"><ul aria-label="Call" data-sd-decor-group="call">
  <li><button class="sd-roster-row" type="button" data-presence="online" style="--who: var(--sd-accent)" data-sd-decor="voice"><span class="sd-roster-avatar"><span class="sd-avatar sd-avatar-sm" data-tone="accent">MA</span></span><span class="sd-roster-name">mara</span></button></li>
  <li><button class="sd-roster-row" type="button" data-presence="online" style="--who: var(--sd-extra)" data-sd-decor="voice"><span class="sd-roster-avatar"><span class="sd-avatar sd-avatar-sm" data-tone="extra">TH</span></span><span class="sd-roster-name">theo</span></button></li>
  <li><button class="sd-roster-row" type="button" data-presence="online" style="--who: var(--sd-success)" data-sd-decor="voice"><span class="sd-roster-avatar"><span class="sd-avatar sd-avatar-sm" data-tone="success">JU</span></span><span class="sd-roster-name">june</span></button></li>
</ul></div>`,

  /* ---- Data ---- */
  stats: () => `<div class="grid gap-4">
  <div class="grid items-start gap-4" style="grid-template-columns: repeat(3, 1fr)">
    <div class="sd-stat"><span class="sd-stat-value">32</span><span class="sd-stat-label">Open</span></div>
    <div class="sd-stat"><span class="sd-stat-value">260<small>ms</small></span><span class="sd-stat-label">Checkout p95</span><span class="sd-stat-delta" data-tone="success">−150ms</span></div>
    <div class="sd-stat"><span class="sd-stat-value">6</span><span class="sd-stat-label">High risk</span><span class="sd-stat-delta" data-tone="danger">+2 today</span></div>
  </div>
  <div class="sd-table-wrap"><table class="sd-table sd-table-compact" aria-label="Service latency">
    <thead><tr><th scope="col" data-sort><button type="button">Service</button></th><th scope="col" data-sort class="sd-num"><button type="button">P95 ms</button></th></tr></thead>
    <tbody><tr><td>checkout</td><td class="sd-num">260</td></tr><tr><td>search</td><td class="sd-num">118</td></tr><tr><td>billing</td><td class="sd-num">410</td></tr></tbody>
  </table></div>
</div>`,

  rows: () => `<div class="grid gap-1">
  <article class="sd-row"><span class="sd-dot" data-shape="hollow"></span><div class="sd-row-body"><p class="sd-row-title">Triage 9 new tickets</p><p class="sd-meta"><span>Support</span><span>07:57</span></p></div></article>
  <article class="sd-row" data-tone="danger"><span class="sd-dot"></span><div class="sd-row-body"><p class="sd-row-title">Stop double charges</p><p class="sd-meta"><span>Billing</span><span data-tone="danger">Risk</span></p></div><div class="sd-row-end"><button type="button" class="sd-btn sd-btn-sm" data-tone="danger" data-sd-toggle="billing" aria-controls="billing" aria-expanded="false">Review</button></div></article>
  <div class="sd-expand" id="billing"><div><p class="sd-note">Two payments share the same invoice number. Check the payment history before retrying the charge.</p></div></div>
  <article class="sd-row" aria-current="true"><span class="sd-dot" data-tone="warning"></span><div class="sd-row-body"><p class="sd-row-title">Rotate the signing key</p><p class="sd-meta"><span>Platform</span><span>07:51</span></p></div></article>
</div>`,

  "living-tables": () => {
    const group = (id, title, rows) => `<tbody data-id="${id}">
        <tr class="sd-living-table-group"><th scope="rowgroup" colspan="3"><button type="button" disabled aria-expanded="true">${title} <span class="sd-living-table-count" aria-hidden="true">${rows.length}</span></button></th></tr>
        ${rows.map(([item, badge, tone, owner]) => `<tr><th scope="row">${item}</th><td><span class="sd-badge"${tone ? ` data-tone="${tone}"` : ""}>${badge}</span></td><td>${owner}</td></tr>`).join("")}
      </tbody>`;
    return `<div class="sd-living-table" data-sd-living-table id="table">
  <div class="sd-table-wrap" id="table-content">
    <table class="sd-table">
      <caption>Component work</caption>
      <thead><tr><th scope="col">Work item</th><th scope="col" data-fold="2">Status</th><th scope="col" data-fold="1">Owner</th></tr></thead>
      ${group("review", "In review", [["Button focus rings", "Review", "pending", "Mira"], ["Keyboard shortcuts", "Review", "pending", "Jon"]])}
      ${group("progress", "In progress", [["Chart labels", "Active", "accent", "Ada"]])}
      ${group("shipped", "Shipped", [["Paper theme", "Done", "success", "Ravi"]])}
    </table>
  </div>
  <div data-sd-living-resize hidden role="separator" aria-label="Resize component work table" aria-orientation="vertical" aria-controls="table-content"></div>
</div>`;
  },

  charts: requests,

  timeline: () => element(block("charts-timeline"), /<figure class="sd-timeline"/),
  schedule: () => shortSchedule(element(readFileSync(resolve(import.meta.dirname, "lib-schedule.html"), "utf8"), /<figure class="sd-schedule"/)),
  flow: () => element(block("charts-flow"), /<figure class="sd-flow"/),

  heatgrid: () => `<figure class="sd-heatgrid" data-chart-theme="spectrum" aria-label="Where every agent is now">
  <div class="sd-heatgrid-lanes" style="--fit: 9; --fit-gaps: 34px">
    <div class="sd-heatgrid-stage" role="group" aria-label="AI"><span>AI</span><div>
      <div class="sd-heatgrid-lane" data-tone="warning">
        <span class="sd-heatgrid-lane-name"><b>Pool</b><span class="sd-heatgrid-load"><b>5</b> / 6</span></span>
        <div class="sd-heatgrid-pool" style="--cols: 3" role="img" aria-label="Pool: 5 of 6 sessions in use"><span class="sd-heatgrid-unit" data-status="running" style="--v: 0.9"></span><span class="sd-heatgrid-unit" data-status="running" style="--v: 0.5"></span><span class="sd-heatgrid-unit" data-status="running" style="--v: 0.7"></span><span class="sd-heatgrid-unit" data-status="running" style="--v: 1"></span><span class="sd-heatgrid-unit" data-status="running" style="--v: 0.3"></span><i data-slot="free"></i></div>
      </div>
    </div></div>
    <div class="sd-heatgrid-stage" role="group" aria-label="Owned"><span>Owned</span><div>
      <div class="sd-heatgrid-lane" data-tone="danger">
        <span class="sd-heatgrid-lane-name"><b>heron</b><span class="sd-heatgrid-load"><b>3</b> / 3</span></span>
        <div class="sd-heatgrid-pool" style="--cols: 3" role="img" aria-label="heron: 3 of 3 slots in use"><span class="sd-heatgrid-unit" data-status="running" style="--v: 0.6"></span><span class="sd-heatgrid-unit" data-status="running" style="--v: 0.8"></span><span class="sd-heatgrid-unit" data-status="failed"></span></div>
      </div>
      <div class="sd-heatgrid-lane">
        <span class="sd-heatgrid-lane-name"><b>wren</b><span class="sd-heatgrid-load"><b>0</b> / 3</span></span>
        <div class="sd-heatgrid-pool" style="--cols: 3" role="img" aria-label="wren: 0 of 3 slots in use, closed now"><i data-slot="closed"></i><i data-slot="closed"></i><i data-slot="closed"></i></div>
      </div>
    </div></div>
  </div>
</figure>`,

  hosts: () => `<div class="sd-hosts" style="--min: 11rem">
  <div class="sd-host">
    <span class="sd-host-head"><span class="sd-dot" data-tone="success"></span><b class="sd-host-name">kestrel</b><span class="sd-host-role">builder</span></span>
    <span class="sd-host-line"><span class="sd-badge">open</span><span>2/3 slots</span><span class="sd-host-heat">68°C</span></span>
    <span class="sd-host-load" style="--v: 47%"></span>
  </div>
  <div class="sd-host" data-tone="warning" data-alert>
    <span class="sd-host-head"><span class="sd-dot"></span><b class="sd-host-name">heron</b><span class="sd-host-role">builder</span></span>
    <span class="sd-host-line"><span class="sd-badge">open</span><span>3/3 slots</span><span class="sd-host-heat" data-tone="warning">93°C</span></span>
    <span class="sd-host-note">CPU limit 95°C</span>
    <span class="sd-host-load" style="--v: 91%"></span>
  </div>
</div>`,

  machine: () => `<figure class="sd-machine" id="board" aria-labelledby="board-h">
  <div class="sd-machine-head"><span class="sd-label sd-label-strong" id="board-h">Deploy queue</span><div class="sd-actions"><span class="sd-machine-clock">sped up<i></i></span><button class="sd-btn sd-btn-ghost sd-btn-sm" type="button" data-machine-toggle>Pause</button></div></div>
  <div class="sd-machine-board" style="--board-w: ${DEPLOY_QUEUE.size[0] * DEPLOY_QUEUE.cell}; --board-h: ${DEPLOY_QUEUE.size[1] * DEPLOY_QUEUE.cell}"></div>
</figure>`,

  pinmap: () => element(readFileSync(resolve(import.meta.dirname, "lib-pinmap.html"), "utf8"), /<figure class="sd-pinmap"/),
  globe: () => `<div style="width: min(100%, 208px); margin-inline: auto"><canvas class="sd-globe" data-sd-globe="spin" data-sd-globe-view="28,-30,1" aria-label="World land globe"></canvas></div>`,

  atlas: () => `<div class="sd-atlas">
  <div class="sd-panel sd-atlas-inspector">
    <strong class="sd-atlas-title">Genesis 1:1</strong>
    <p class="sd-atlas-excerpt">In the beginning God created the heaven and the earth.</p>
    <a class="sd-btn sd-btn-sm" href="./lib-atlas.html">Explore passages</a>
  </div>
</div>`,

  /* ---- Conversation ---- */
  messages: () => `<div class="wall-feed">
  <article class="sd-message" style="--who: var(--sd-extra)"><time class="sd-message-time" datetime="09:42">09:42</time><div class="sd-message-body"><div class="sd-message-text"><b class="sd-message-author">Alex</b><span class="sd-message-tag">Lead</span>The new icon set is ready.</div><div class="sd-reactions"><button data-sd-reaction aria-pressed="true"><span>👍</span><b>3</b></button><button data-sd-reaction aria-pressed="false"><span>👀</span><b>1</b></button></div></div></article>
  <article class="sd-message" data-grouped style="--who: var(--sd-extra)"><div class="sd-message-body"><div class="sd-message-text">I added a dark version too.</div></div></article>
  <article class="sd-message" data-own style="--who: var(--sd-success)"><time class="sd-message-time" datetime="09:44">09:44</time><div class="sd-message-body"><div class="sd-message-text"><b class="sd-message-author">You</b>I’ll try it in the sidebar.</div></div></article>
</div>`,

  feed: () => `<div class="wall-feed">
  <div class="sd-divider sd-feed-day">Today</div>
  <article class="sd-message" style="--who: var(--sd-warning)"><time class="sd-message-time" datetime="16:02">16:02</time><div class="sd-message-body"><div class="sd-message-text"><b class="sd-message-author">Sam</b>Can someone check the new menu?</div></div></article>
  <div class="sd-event"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8h8M7 5l3 3-3 3M10.5 2.5h3v11h-3"/></svg><span><b>Mina</b> joined<time>16:05</time></span></div>
  <article class="sd-message" style="--who: var(--sd-accent)"><time class="sd-message-time" datetime="16:09">16:09</time><div class="sd-message-body"><div class="sd-message-text"><b class="sd-message-author">Mina</b>I’ll check it on my phone.</div></div></article>
</div>`,

  composer: () => `<div class="wall-feed" role="log" aria-label="Conversation" tabindex="0">
  ${messageHtml({ from: "Maya", time: "10:14", text: "Which icon should we use for the new menu?" })}
</div>
<div class="sd-shell-dock wall-dock">
  <form class="sd-composer" aria-label="Reply to Maya">
    <div class="sd-composer-row">
      <textarea rows="1" data-sd-autogrow data-sd-enter-submit data-sd-suggest="mentions" placeholder="Reply to Maya, @ to mention" aria-label="Message"></textarea>
      <button class="sd-btn sd-btn-primary sd-btn-icon sd-composer-send" aria-label="Send reply">${icon("send")}</button>
    </div>
    <div class="sd-suggest" id="mentions" hidden>
      <div class="sd-menu" role="listbox" aria-label="Mention">
        <button type="button" role="option" data-value="Maya"><span class="sd-avatar sd-avatar-sm" data-tone="extra">MA</span> Maya</button>
        <button type="button" role="option" data-value="Jonas"><span class="sd-avatar sd-avatar-sm" data-tone="accent">JO</span> Jonas</button>
      </div>
    </div>
  </form>
</div>`,

  people: () => `<div class="wall-list">
  <div class="sd-item-group">Online <span>2</span></div>
  <button type="button" class="sd-item" aria-current="true"><span class="sd-avatar" data-tone="extra" data-status="online">AL</span><span class="sd-item-body"><span class="sd-item-title">Alex</span><span class="sd-item-sub">Reviewing the spec</span></span><span class="sd-item-end">2m</span></button>
  <button type="button" class="sd-item" data-unread><span class="sd-avatar" data-tone="warning" data-status="away">SK</span><span class="sd-item-body"><span class="sd-item-title">Sam</span><span class="sd-item-sub">Can you look at this?</span></span><span class="sd-item-end"><span class="sd-badge-count" data-tone="danger">2</span></span></button>
</div>`,

  attachments: () => `<div class="grid gap-3">
  <div class="sd-banner" data-tone="pending" role="status"><b>Update ready</b> Version 1.4 installs on restart.</div>
  <div class="sd-file"><span class="sd-file-type">HTML</span><span class="sd-file-body"><span class="sd-file-name">lib-setup.html</span><span class="sd-file-meta">Installation guide</span></span><a class="sd-btn sd-btn-sm" href="./lib-setup.html">Open</a></div>
  <div class="sd-file"><span class="sd-file-type">ZIP</span><span class="sd-file-body"><span class="sd-file-name">assets.zip</span><span class="sd-file-meta">Uploading · 64%</span></span><div class="sd-progress" style="--value: 64"></div></div>
</div>`,

  /* ---- App shell ---- */
  window: () => element(block("effects-title-bar-and-header-bar"), /<div class="sd-titlebar"/),

  rail: () => `<div class="wall-rail">${element(block("effects-compact-rail-of-places"), /<nav class="sd-rail"/)}</div>`,

  sidebar: () => `<div class="wall-sidebar">${element(block("effects-resizable-sidebar"), /<div class="sd-sidebar"/)}<p class="wall-sidebar-main sd-subtle">Drag the edge to resize.</p></div>`,

  toolbar: () => `<div class="sd-toolbar" role="toolbar" aria-label="Formatting" aria-orientation="horizontal">
  <div class="sd-toolbar-group" role="group" aria-label="Text">
    <button type="button" class="sd-btn sd-btn-ghost sd-btn-sm sd-btn-icon sd-toolbar-btn" aria-pressed="true" data-mark="strong" aria-label="Bold" tabindex="0">B</button>
    <button type="button" class="sd-btn sd-btn-ghost sd-btn-sm sd-btn-icon sd-toolbar-btn" aria-pressed="false" data-mark="em" aria-label="Italic" tabindex="-1">I</button>
    <button type="button" class="sd-btn sd-btn-ghost sd-btn-sm sd-btn-icon sd-toolbar-btn" aria-pressed="false" data-mark="u" aria-label="Underline" tabindex="-1">U</button>
  </div>
  <span class="sd-toolbar-sep" role="separator" aria-orientation="vertical"></span>
  <div class="sd-toolbar-group" role="group" aria-label="History">
    <button type="button" class="sd-btn sd-btn-ghost sd-btn-sm sd-btn-icon sd-toolbar-btn" data-undo disabled aria-label="Undo" tabindex="-1">↶</button>
    <button type="button" class="sd-btn sd-btn-ghost sd-btn-sm sd-btn-icon sd-toolbar-btn" data-redo aria-label="Redo" disabled tabindex="-1">↷</button>
  </div>
</div>
<div class="sd-manuscript sd-reading"><p><strong>We reached the lighthouse just before dawn.</strong></p></div>`,

  manuscript: () => `<div class="sd-manuscript" style="padding: 12px">
  <article class="sd-manuscript-page" data-face="reading" style="min-height: 0; padding: 20px" tabindex="0" aria-label="Chapter one">
    <p><strong>Chapter one</strong></p>
    <p>The harbour woke before the town did. Boats knocked against the quay in the half dark.</p>
  </article>
</div>`,

  marks: () => `<p>The <mark class="sd-mark" data-mark="comment" aria-current="true">harbour woke</mark> early. She wrote it <del class="sd-mark" data-mark="delete">forty times</del> <ins class="sd-mark" data-mark="insert">once more</ins> and sent it to <span class="sd-mark" data-mark="mention" style="--who: var(--sd-success)">@Jane</span> in <span class="sd-mark" data-mark="entity">Lisbon</span>.</p>`,

  /* ---- Effects ---- */
  rain: () => `<div class="wall-rain"><canvas class="sd-rain" data-sd-rain data-sd-rain-style="squares" aria-hidden="true"></canvas></div>`,
  space: () => `<div class="relative w-full h-48" data-wall-space></div>`,

  ornaments: () => `<div class="wall-ornament" data-sd-ornaments="tr lattice" data-sd-ornaments-seed="4"><p class="sd-muted">Faint art in a corner, behind the content.</p></div>`,

  glow: () => `<div class="demo-glow-row" data-tone="extra" data-sd-seg role="group" aria-label="Icon">
  <button type="button" class="demo-glow-tile" aria-pressed="true" aria-label="Bolt">${icon("bolt")}<span class="sd-glow" aria-hidden="true" data-sd-glow="press"></span></button>
  <button type="button" class="demo-glow-tile" aria-pressed="false" aria-label="Sparkle">${icon("sparkle")}<span class="sd-glow" aria-hidden="true" data-sd-glow="follow press"></span></button>
  <button type="button" class="demo-glow-tile" aria-pressed="false" aria-label="Key">${icon("key")}<span class="sd-glow" aria-hidden="true" data-sd-glow="follow press"></span></button>
</div>`,

  particles: () => `<div data-sd-particles data-sd-particles-path="svg" aria-hidden="true">
  <svg class="w-full h-36" viewBox="0 0 360 144" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-opacity=".32">
    <path d="M0 72 H16 C36 72 42 58 57 58 S79 98 96 98 S118 22 140 22 S166 125 187 125 S214 37 236 37 S261 91 280 91 S301 72 328 72 H360"/>
  </svg>
</div>`,

  cutout: () => `<div class="sd-options" role="radiogroup" aria-label="Plan" style="--min: 9rem">
  <label class="sd-option sd-cutout" data-cutout="top-start round" style="--cutout-size: 22px; min-block-size: 7rem; justify-content: end"><input type="radio" name="cutout-plan" value="warranty" checked><span class="sd-cutout-mark sd-cutout-check" aria-hidden="true"></span><span class="sd-option-title">Warranty</span><span class="sd-option-desc">Two more years</span></label>
  <label class="sd-option sd-cutout" data-cutout="top-start round" style="--cutout-size: 22px; min-block-size: 7rem; justify-content: end"><input type="radio" name="cutout-plan" value="none"><span class="sd-cutout-mark sd-cutout-check" aria-hidden="true"></span><span class="sd-option-title">No cover</span><span class="sd-option-desc">One year only</span></label>
</div>`,

  surfaces: () => `<div class="sd-stack">
  <nav class="sd-nav" aria-label="Interaction examples">
    <a href="./lib-surfaces.html#effects-hover-shimmer">Hover and focus</a>
    <a href="./lib-surfaces.html#effects-progress">Progress</a>
    <a href="./lib-surfaces.html#effects-scrollbars">Scrollbars</a>
  </nav>
  <div class="sd-actions">
    <button type="button" class="sd-btn" data-sd-copy="Review notes.pdf">Copy filename</button>
    <button type="button" class="sd-btn" disabled>Download</button>
  </div>
</div>`,

  art: () => `<div class="wall-art">
  ${["ghost", "squirrel", "moon", "router", "chip", "shield"].map((name) => `<span class="sd-art" data-sd-art="${name}" data-tone="success" role="img" aria-label="${name}"></span>`).join("")}
  <button class="sd-mascot" type="button" data-sd-mascot="iris" data-mood="idle" aria-label="IRIS, idle. Press to say hello."></button>
</div>`,

  ascii: () => `<div class="wall-ascii"><div class="sd-ascii" style="--sd-ascii-size: 11px; --cols: 40; --rows: 18" data-wall-ascii data-at="1.4" role="img" aria-label="Spinning torus"></div></div>`,

  broadcast: () => `<div role="img" aria-label="Starting soon scene with a countdown and the latest follower">
  <div class="sd-scene">
    <div class="sd-scene-copy">
      <span class="sd-scene-kicker"><span class="sd-live"></span>Stream starting</span>
      <p class="sd-scene-title">Starting<br>soon</p>
      <span class="sd-scene-count"><small>Live in</small><span>05:00</span></span>
    </div>
    <div class="sd-scene-bar"><span class="sd-scene-label" data-tone="extra"><span class="sd-scene-label-kind">Follow</span><span>nightowl_42</span></span></div>
  </div>
</div>`,

  /* ---- Scripting ---- */
  setup: () => `<div class="sd-code">
  <div class="sd-code-head">app.js <button class="sd-btn sd-btn-sm sd-btn-ghost" data-sd-copy="#code">Copy</button></div>
  <pre id="code" tabindex="0"><code>import { init } from "signal-design/js";

init();</code></pre>
</div>`,

  owned: () => `<div class="grid gap-3" data-wall-owned>
  <div class="sd-cluster" style="--gap: 12px">
    <div class="sd-seg sd-seg-inline" role="group" aria-label="View"><button type="button" data-value="list" aria-pressed="true">list</button><button type="button" data-value="board" aria-pressed="false">board</button></div>
    <button class="sd-btn sd-btn-sm" type="button" aria-expanded="false" aria-controls="details" data-wall-owned-toggle>Details</button>
  </div>
  <div class="sd-expand" id="details"><div><p class="sd-note">Shown because the script set <code>data-open</code> and <code>aria-expanded</code>.</p></div></div>
</div>`,

  predict: () => `<div class="grid gap-3">
  <div class="sd-cluster" style="--gap: 12px">
    <button class="sd-btn" type="button" data-sd-predict data-wall-predict>Move toward me</button>
    <a class="sd-btn sd-btn-ghost" href="./lib-buttons.html" data-sd-prefetch>Prefetched link</a>
  </div>
  <p class="sd-meta" role="status"><span data-wall-predict-out>Waiting for the pointer</span></p>
</div>`,

  countdown: () => `<div class="sd-stack" id="count" data-sd-countdown data-state="paused" data-wall-countdown>
  <p class="sd-note" data-tone="pending">Next step in <span data-sd-countdown-value>5</span>s.</p>
  <div class="sd-progress" role="progressbar" aria-label="Elapsed countdown time" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="--value: 0"></div>
  <div class="sd-actions"><button class="sd-btn sd-btn-sm" type="button" data-wall-count="run">Resume</button><button class="sd-btn sd-btn-sm" type="button" data-wall-count="stop" disabled>Pause</button></div>
</div>`,

  "live-feed": () => `<div class="grid gap-2">
  <div class="sd-actions"><button class="sd-btn sd-btn-sm" type="button" data-wall-feed="insert">Insert row</button><span class="sd-pill" role="status" data-wall-feed-above>0 above</span></div>
  <div class="sd-stack wall-feed" id="feed" data-sd-feed tabindex="0" role="region" aria-label="Activity feed">
    <article class="sd-row" data-id="activity-3" data-order="3"><div class="sd-row-body"><p class="sd-row-title">Build completed</p></div></article>
    <article class="sd-row" data-id="activity-2" data-order="2" aria-current="true"><div class="sd-row-body"><p class="sd-row-title">Export finished</p></div></article>
    <article class="sd-row" data-id="activity-1" data-order="1"><div class="sd-row-body"><p class="sd-row-title">Sync started</p></div></article>
  </div>
  <p class="sd-field-hint">Focus the feed, then <kbd>j</kbd> and <kbd>k</kbd> move.</p>
</div>`,

  regions: () => `<div class="sd-regions">
  <section class="sd-region" aria-labelledby="regions-a"><div class="sd-region-head"><h4 class="sd-region-title" id="regions-a">Totals</h4><span class="sd-region-meta">Today</span></div><p class="sd-muted">Content sits straight on the page.</p></section>
  <section class="sd-region" aria-labelledby="regions-b"><div class="sd-region-head"><h4 class="sd-region-title" id="regions-b">Containers</h4></div><p class="sd-muted">Space sets regions apart.</p></section>
</div>`,

  "input-hint": () => `<div class="sd-field">
  <label class="sd-field-label" for="token">API token</label>
  <input id="token" class="font-mono" data-sd-input-hint="whitespace" autocomplete="off" spellcheck="false" value="acme_token_9f3c ">
</div>`,

  confirm: () => `<div class="sd-actions"><button class="sd-btn" data-tone="danger" data-sd-open="confirm">Delete cluster</button></div>
<dialog class="sd-dialog sd-dialog-sm sd-confirm" id="confirm" data-sd-confirm="prod-cluster" aria-labelledby="confirm-h">
  <header class="sd-dialog-head"><span id="confirm-h">Delete cluster?</span></header>
  <div class="sd-dialog-body"><div class="sd-field"><label class="sd-field-label" for="confirm-input">Type <code class="sd-confirm-phrase">prod-cluster</code> to confirm</label><input id="confirm-input" data-sd-confirm-input autocomplete="off" spellcheck="false"></div></div>
  <footer class="sd-dialog-foot"><button class="sd-btn sd-btn-ghost" data-sd-close>Cancel</button><button class="sd-btn" data-tone="danger" data-sd-confirm-action data-sd-close="delete" disabled>Delete cluster</button></footer>
</dialog>`,

  hovercard: () => `<div class="sd-hovercard" role="group" aria-label="Maya" style="position: static; animation: none; width: auto">
  <div class="sd-profile" style="--who: var(--sd-extra)">
    <header class="sd-profile-head"><span class="sd-avatar sd-avatar-xl" data-tone="extra">MA</span><div><h3 class="sd-profile-name">Maya</h3><p class="sd-profile-status">planning brunch</p></div></header>
    <section class="sd-profile-section"><h4 class="sd-profile-label">About</h4><p class="sd-profile-about">Climber, bad cook, good eater.</p></section>
  </div>
</div>`,

  snippet: () => `<div class="sd-stack">
  <div class="sd-snippet"><span class="sd-snippet-prompt" aria-hidden="true">$</span><code class="sd-snippet-text" id="install" tabindex="0">pnpm add github:Medalink/signal-design</code><button type="button" class="sd-btn sd-btn-ghost sd-btn-sm sd-snippet-copy" data-sd-copy="#install">Copy</button></div>
  <p>Built from <span class="sd-snippet sd-snippet-inline"><code class="sd-snippet-text" id="sha" tabindex="0">7984441</code><button type="button" class="sd-btn sd-btn-ghost sd-btn-sm sd-snippet-copy" data-sd-copy="#sha">Copy</button></span></p>
</div>`,

  json: () => `<div class="sd-json" data-wall-json aria-label="Deploy"></div>`,

  reltime: () => `<p class="sd-meta">Saved <time class="sd-reltime" data-sd-reltime datetime="2026-12-06T09:30:00Z">Dec 6</time> by Maya</p>`,

  weighted: () => `<div class="grid gap-2">
  <div class="flex justify-between text-sm"><span>Manuscript</span><span class="sd-subtle">41,200 of 80,000</span></div>
  <div class="sd-weighted" role="img" aria-label="41,200 of 80,000 words drafted"><i data-state="drafted" style="--weight: 30000"></i><i data-state="current" style="--weight: 11200"></i><i data-state="planned" style="--weight: 18800"></i><i data-state="open" style="--weight: 20000"></i></div>
</div>`,

  net: () => `<div class="sd-net" data-wall-net role="img" aria-label="A network of 3 inputs, a layer of 5 units and 2 outputs"><div class="sd-net-ends"><span>Inputs</span><span>Outputs</span></div></div>`,

  "token-strip": () => `<p class="sd-token-strip"><span class="sd-token" data-id="791">The</span><span class="sd-token" data-id="4059"> sky</span><span class="sd-token" data-id="374"> is</span><span class="sd-token" data-id="6437" data-state="next"> blue</span></p>`,

  devices: () => `<div class="sd-device sd-device-phone" data-orientation="landscape" style="--sd-device-ratio: 756 / 352; width: min(100%, 20rem); margin-inline: auto">
    <div class="sd-device-screen">
      <img src="./device-img/chat-phone-wide.webp" alt="Garden Club chat on a landscape phone" loading="lazy">
    </div>
  </div>`,

  deck: () => `<section class="sd-deck" data-sd-deck aria-label="Release review slides" style="--deck-h: 11rem">
  <div class="sd-deck-slides">
    <section class="sd-slide" id="one" aria-labelledby="one-h" tabindex="0"><h4 class="sd-title" id="one-h">Release 4.2</h4><p class="sd-muted">14 changes, no rollbacks.</p></section>
    <section class="sd-slide" id="two" aria-labelledby="two-h" tabindex="0"><h4 class="sd-title" id="two-h">What is next</h4><p class="sd-muted">Move the export job to the queue.</p></section>
  </div>
  <footer class="sd-deck-bar">
    <button class="sd-btn sd-btn-ghost sd-btn-icon sd-btn-sm" type="button" data-sd-deck-go="prev" aria-label="Previous slide">${icon("chevron-left")}</button>
    <span class="sd-deck-count" data-sd-deck-count></span>
    <div class="sd-progress" role="progressbar" aria-label="Slides"></div>
    <button class="sd-btn sd-btn-ghost sd-btn-icon sd-btn-sm" type="button" data-sd-deck-go="next" aria-label="Next slide">${icon("chevron-right")}</button>
  </footer>
</section>`,

  checklist: () => `<section class="sd-checklist" aria-labelledby="checks-h">
  <h4 class="sd-checklist-head" id="checks-h">Release checks</h4>
  <ul><li data-status="done"><i></i><b>Build</b><span>41s</span></li><li data-status="running" style="--value: 60"><i></i><b>Tests</b><span>60%</span></li><li data-status="queued"><i></i><b>Deploy</b><span>Queued</span></li></ul>
</section>`,

  spoilers: () => `<p>The ending: <span class="sd-spoiler" data-sd-spoiler role="button" tabindex="0" aria-roledescription="spoiler" aria-expanded="false" aria-label="Spoiler"><span>the butler did it</span></span></p>`,

  threads: () => `<div class="wall-feed">
  <article class="sd-message" style="--who: var(--sd-extra)">
    <time class="sd-message-time" datetime="10:40">10:40</time>
    <div class="sd-message-body">
      <div class="sd-message-text"><b class="sd-message-author">Alex</b>Cabin trip next month. Who’s in?</div>
      <button type="button" class="sd-thread-chip" data-sd-toggle="replies" aria-expanded="false" aria-controls="replies">
        <span class="sd-avatar-stack" aria-hidden="true"><span class="sd-avatar" data-tone="extra">M</span><span class="sd-avatar" data-tone="warning">L</span></span>
        <b>2 replies</b><time datetime="12:41">12:41</time>
      </button>
    </div>
  </article>
  <div class="sd-expand" id="replies"><div>
    ${messageHtml({ from: "Maya", time: "11:12", text: "I can drive." })}
    ${messageHtml({ from: "Lena", time: "12:41", text: "Count me in." })}
  </div></div>
</div>`,

  catchup: () => `<section class="sd-catchup" aria-label="While you were away">
  <header class="sd-catchup-head"><h4 class="sd-catchup-title">While you were away</h4></header>
  <ul class="sd-catchup-list"><li><span class="sd-catchup-mark" aria-hidden="true">@</span><span class="sd-catchup-text">Maya mentioned you</span></li><li><span class="sd-catchup-mark" aria-hidden="true">🌮</span><span class="sd-catchup-text">Brunch got 9 reactions</span></li></ul>
</section>`,

  "emoji-picker": () => `<div class="sd-emoji-picker" style="position: static; width: 100%; height: auto; padding: 8px">
  <div class="sd-emoji-grid" role="group" aria-label="Choose a reaction" data-sd-seg>
    ${[["👍", "Thumbs up"], ["🎉", "Party"], ["🌮", "Taco"], ["👀", "Eyes"], ["🔥", "Fire"], ["🙌", "Raised hands"], ["😂", "Laughing"], ["🚀", "Rocket"]].map(([emoji, label], i) =>
      `<button type="button" aria-label="${label}" aria-pressed="${!i}"><span aria-hidden="true">${emoji}</span></button>`,
    ).join("")}
  </div>
</div>`,

  activity: () => `<div class="wall-list">
  <a class="sd-item" href="./lib-messages.html" data-unread><span class="sd-item-mark" aria-hidden="true">@</span><span class="sd-item-body"><span class="sd-item-title"><b class="sd-message-author" style="--who: var(--sd-extra)">Maya</b> mentioned you</span><span class="sd-item-sub">Weekend Crew › #plans</span></span><span class="sd-item-end"><time>09:12</time></span></a>
  <a class="sd-item" href="./lib-threads.html"><span class="sd-item-mark" aria-hidden="true">↩</span><span class="sd-item-body"><span class="sd-item-title"><b class="sd-message-author" style="--who: var(--sd-warning)">Sam</b> replied</span><span class="sd-item-sub">Town Council › #notes</span></span><span class="sd-item-end"><time>Yesterday</time></span></a>
</div>`,

  voice: () => `<div class="sd-stack">
  <span class="sd-muted">Silent playback preview</span>
  ${pick("conversation-voice-notes", /<div class="sd-voice"/)}
</div>`,

  "content-warning": () => `<div class="sd-cw" style="width: 100%">
  <div class="sd-cw-media" id="media"><div class="sd-file"><span class="sd-file-type">IMG</span><span class="sd-file-body"><span class="sd-file-name">photo.jpg</span><span class="sd-file-meta">1.1 MB</span></span></div></div>
  <div class="sd-cw-cover"><span class="sd-badge" id="warn">Sensitive</span><button type="button" class="sd-btn sd-btn-sm sd-cw-toggle" data-sd-cw aria-expanded="false" aria-controls="media" aria-describedby="warn"><span class="sd-cw-show">Show</span><span class="sd-cw-hide">Hide</span></button></div>
</div>`,

  polls: () => `<div class="sd-poll" data-sd-poll>
  <div class="sd-poll-head"><span class="sd-badge" data-tone="pending">Open</span><time>Closes Fri</time></div>
  <p class="sd-poll-q">Where should we eat?</p>
  <button class="sd-poll-option" type="button" value="thai" aria-pressed="false"><span>Thai</span><span>3</span></button>
  <button class="sd-poll-option" type="button" value="pizza" aria-pressed="false"><span>Pizza</span><span>2</span></button>
</div>`,

  "event-card": () => `<div class="sd-event-card">
  <div class="sd-event-card-head"><h4 class="sd-event-card-title">Brunch</h4></div>
  <p class="sd-event-card-line">Sat 10:00 · Harbour Cafe</p>
  <div class="sd-event-card-rsvp" role="group" aria-label="RSVP" data-sd-seg><button class="sd-btn sd-btn-sm" type="button" aria-pressed="true">Going</button><button class="sd-btn sd-btn-sm" type="button" aria-pressed="false">Maybe</button></div>
</div>`,

  tasklist: () => `<section class="sd-tasklist" aria-labelledby="tasks-h">
  <header class="sd-tasklist-head"><span class="sd-tasklist-label" id="tasks-h">Packing</span><span class="sd-tasklist-count" role="status">1 of 3</span></header>
  <div class="sd-progress" data-tone="success" style="--value: 33"></div>
  <ul class="sd-tasklist-items"><li><label><input type="checkbox" checked><span>Tent</span></label></li><li><label><input type="checkbox"><span>Stove</span></label></li><li><label><input type="checkbox"><span>Water</span></label></li></ul>
</section>`,

  ack: () => `<div class="sd-ack">
  <button class="sd-btn sd-btn-sm" type="button" aria-pressed="false">Got it</button>
  <span class="sd-cells sd-ack-cells" aria-hidden="true"><i data-on></i><i data-on></i><i data-on></i><i></i><i></i></span>
  <span class="sd-ack-count">3 of 5</span>
</div>`,

  "link-cards": () => `<a class="sd-link-card" href="./lib-link-cards.html"><span class="sd-link-card-site">signal-design</span><span class="sd-link-card-title">Signal design library</span><span class="sd-link-card-desc">Quiet, monochrome parts for apps.</span></a>`,

  welcome: () => `<section class="sd-welcome" aria-labelledby="welcome-name">
  <header class="sd-welcome-head"><span class="sd-rail-tile" role="img" aria-label="Weekend Crew">WC</span><div><h4 class="sd-welcome-name" id="welcome-name">Weekend Crew</h4><p class="sd-welcome-count">12 members</p></div></header>
  <ol class="sd-welcome-rules"><li>Be kind.</li><li>Stay on topic.</li></ol>
</section>`,

  "dev-inspector": () => `<div class="grid gap-3"><p class="sd-muted">Outlines what breaks a rule, in place.</p><p class="sd-meta"><kbd>Alt Shift I</kbd> toggles it</p></div>`,
};

export const WIDTH = { "living-tables": 2, timeline: 2, schedule: 3, flow: 3, machine: 2, composer: 2, stats: 2, broadcast: 2 };

export const specimen = (page) => {
  if (page.atlasView) {
    return `<div class="sd-atlas empty:min-h-[34rem]" data-wall-atlas="${page.atlasView}" data-chart-theme="spectrum" style="--atlas-height: 16rem"></div>`;
  }
  const make = SPECIMENS[page.id];
  if (!make) throw new Error(`wall specimens: no specimen for "${page.id}"`);
  return ns(make(), page.id);
};
