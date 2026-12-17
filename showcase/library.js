/**
 * What every library page shares: the Preview / Code flip driven by the
 * toolbar's single pair, the sidebar page filter and the phone drawer. Search
 * is the topbar's page palette (Ctrl K, from init()). Theme, font, chart colors,
 * scrollbars and rain live in the topbar's Theme popover (settings.js,
 * viewport.js). A page module calls
 * mountLibrary() first, before any demo code, so the snapshots below capture
 * each block's markup as authored.
 */
import { mountBar, savedScrollbars } from "./viewport.js";
import { init, filterList } from "../src/js/index.js";

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const searchQuery = (value) => value.trim().toLowerCase().replace(/^\.(?=sd-)/, "").replace(/^\[(data-sd-[\w-]+)\]$/, "$1");
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Strip the source indentation so the snippet starts at column 0. */
function dedent(html) {
  const lines = html.split("\n");
  const indents = lines.slice(1).filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return lines.map((l, i) => (i === 0 ? l : l.slice(Math.min(cut, l.match(/^ */)[0].length)))).join("\n");
}

/** What init() wires in this block, so a copied snippet works. */
function jsNote(html, hasScript) {
  if (/class="sd-voice"/.test(html)) return "Use your audio player to update the waveform, elapsed time, playback speed and play button.";
  if (/role="toolbar"/.test(html)) return "Your editor handles commands, history and arrow keys." + (html.includes("data-sd-copy") ? " Call <code>init()</code> for the copy button." : "");
  if (/data-sd-living-table/.test(html)) return 'JS: Call <code>mountLivingTable(root)</code> from <code>signal-design/js</code>; <code>init()</code> does not mount it. Call <code>dispose()</code> on teardown.';
  if (/data-sd-countdown/.test(html)) return 'JS: Call <code>mountCountdown(root)</code> from <code>signal-design/js</code>, then <code>set({ remainingMs, running })</code>; <code>init()</code> does not mount it.';

  if (/data-sd-json/.test(html)) return 'JS: Call <code>mountJson(root, data)</code> from <code>signal-design/js</code>; <code>init()</code> does not mount it.';
  if (/class="sd-machine"/.test(html)) return 'JS: Call <code>mountMachine(figure, spec)</code> from <code>signal-design/js</code> (the JS tab); it draws the board. <code>init()</code> does not mount it.';
  if (/data-sd-feed/.test(html)) return 'JS: Call <code>mountFeed(root, options)</code> and <code>hotkeys(map, options)</code> from <code>signal-design/js</code>; <code>init()</code> wires detail toggles.';
  const passive = /^data-sd-(ornaments-size|ornaments-seed|ornaments-still|ornaments-style|iris-still|mascot-still|mascot-press|rain-style|rain-skip|tip-side|align|side|static|chart-scale)$/;
  const attrs = [...new Set(html.match(/data-sd-[a-z-]+/g) || [])].filter((a) => !passive.test(a));
  const extras = [];
  if (/popovertarget/.test(html)) extras.push("popovertarget (placement, menu keys)");
  if (/role="tab"/.test(html)) extras.push('role="tab"');
  const all = [...attrs, ...extras];
  if (!all.length && !hasScript) return "This example uses only HTML and CSS.";
  const init = all.length ? `Call <code>init()</code> from <code>signal-design/js</code> for ${all.map((a) => `<code>${a}</code>`).join(" · ")}. ` : "";
  return init + (hasScript ? "Run the example script after the HTML is in place." : "");
}

/* ---- Preview / code: snapshot every block before any script touches it -- */

function codeSample(index, html, js, react) {
  const id = `code-${index}`;
  const samples = [
    { id, label: "HTML", text: html },
    { id: `${id}-js`, label: "JS", text: js },
    { id: `${id}-react`, label: "React", text: react },
  ].filter((sample) => sample.text);
  const multiple = samples.length > 1;
  const tabs = multiple ? `<div class="doc-tabs" role="tablist" aria-label="Code language">${samples.map((sample, i) =>
    `<button type="button" role="tab" id="${sample.id}-tab" aria-controls="${sample.id}-panel" aria-selected="${!i}">${sample.label}</button>`,
  ).join("")}</div>` : "";
  const note = jsNote(html, !!js);
  const panels = samples.map(({ id, label, text }, i) => {
    const panel = multiple ? ` role="tabpanel" id="${id}-panel" aria-labelledby="${id}-tab"` : "";
    const help = label === "React" ? "React manages these controls. Leave out <code>init()</code> on this page." : note;
    return `<div${panel}${i ? " hidden" : ""}>
      <div class="sd-code">
        <div class="sd-code-head"><span${multiple ? ' class="sd-sr-only"' : ""}>${label}</span>
          <button type="button" class="sd-btn sd-btn-sm sd-btn-ghost" data-sd-copy="#${id}" aria-label="Copy ${label}">Copy</button>
        </div>
        <pre tabindex="0" id="${id}" aria-label="${label}"><code>${esc(text)}</code></pre>
      </div>
      <p class="demo-usage">${help}</p>
    </div>`;
  });
  return `<div class="demo-source">${tabs}${panels.join("")}</div>`;
}

function decorateBlocks(blocks) {
  const snapshots = new Map();
  for (const block of blocks) {
    const parts = [...block.children].filter((el) => !el.matches("h2.sd-label, .demo-usage, script[data-demo-js], script[data-demo-react]"));
    // outerHTML starts each part at column 0; strip its source indent too.
    snapshots.set(block, parts.map((el) => dedent(el.outerHTML)).join("\n\n"));
  }
  blocks.forEach((block, n) => {
    const title = block.querySelector(":scope > h2.sd-label");
    if (!title) return;
    const section = block.closest(".demo-section");
    block.id ||= `${section?.id ?? "block"}-${slug(title.textContent)}`;
    const head = document.createElement("div");
    head.className = "demo-head";
    title.replaceWith(head);
    const anchor = document.createElement("a");
    anchor.href = `#${block.id}`;
    anchor.append(...title.childNodes);
    title.append(anchor);
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "sd-icon-btn doc-icon-btn";
    copy.dataset.sdCopy = `#code-${n} > code`;
    copy.dataset.sdTip = "Copy HTML";
    copy.setAttribute("aria-label", `Copy HTML for ${title.textContent}`);
    copy.innerHTML = '<svg aria-hidden="true"><use href="#i-copy"/></svg>';
    head.append(title, copy);

    const code = document.createElement("div");
    code.className = "demo-code";
    const html = snapshots.get(block);
    const source = block.querySelector(":scope > script[data-demo-js]");
    const js = source && dedent(source.textContent).trim();
    const react = block.querySelector(":scope > script[data-demo-react]")?.textContent;
    code.innerHTML = codeSample(n, html, js, react && dedent(react).trim());
    head.after(code);
  });

  const preview = document.querySelector(".doc-preview");
  if (!preview) return;
  const bar = preview.querySelector(".doc-preview-bar");
  const canvas = preview.querySelector(".doc-canvas");
  const fullscreen = bar.querySelector("[data-doc-fullscreen]");

  bar.addEventListener("sd:tab", ({ target }) => {
    const view = target.dataset.codeAll;
    if (!view || view === (blocks[0]?.dataset.view ?? "preview")) return;
    const toolbar = bar.getBoundingClientRect();
    const scrolled = canvas.scrollTop > 0 || canvas.getBoundingClientRect().top < toolbar.bottom;
    const readingLine = toolbar.bottom + toolbar.height;
    const current = scrolled && blocks.find((block) => block.getBoundingClientRect().bottom >= readingLine);
    for (const block of blocks) block.dataset.view = view;
    if (current) current.scrollIntoView({ block: "start" });
  });

  for (const button of bar.querySelectorAll("[data-doc-width]")) {
    button.addEventListener("click", () => {
      canvas.dataset.width = button.dataset.docWidth;
      for (const other of bar.querySelectorAll("[data-doc-width]")) other.setAttribute("aria-pressed", String(button === other));
    });
  }
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement === preview) await document.exitFullscreen();
      else await preview.requestFullscreen();
    } catch {
      fullscreen.hidden = true;
    }
  });
  preview.addEventListener("fullscreenchange", () => {
    const active = document.fullscreenElement === preview;
    fullscreen.setAttribute("aria-pressed", String(active));
    fullscreen.setAttribute("aria-label", active ? "Exit full screen" : "Full screen");
  });
}

/* ---- Sidebar: tiers, filter, phone drawer --------------------------------- */

function wireSidebar() {
  const sidebar = document.getElementById("doc-sidebar");
  const filter = document.getElementById("doc-filter");
  const nav = document.getElementById("doc-nav");
  if (!sidebar || !filter || !nav) return;

  // The tier row (All / Components / Examples) picks which registry sections
  // show; the search narrows the links inside them. Both write the same
  // hidden attributes, so the filter re-runs after a tier change.
  const empty = document.createElement("p");
  empty.className = "doc-nav-empty";
  empty.hidden = true;
  empty.setAttribute("role", "status");
  empty.textContent = "No pages match.";
  nav.append(empty);
  const terms = new Map();
  for (const page of document.querySelectorAll("#nav-palette a[data-keywords]")) {
    const [group, demos, api, mentioned, , uses] = page.dataset.keywords.toLowerCase().split(" | ");
    terms.set(page.href, {
      primary: [page.textContent.toLowerCase(), group, demos, api].join(" "),
      related: [mentioned, uses].join(" "),
    });
  }
  const expanded = new Map();
  const runFilter = () => {
    const q = searchQuery(filter.value);
    const fallback = /^(?:data-)?sd-/.test(q) && ![...terms.values()].some(({ primary }) => primary.includes(q));
    if (q && !expanded.size) {
      for (const node of nav.querySelectorAll("details")) expanded.set(node, node.open);
    } else if (!q) {
      for (const [node, open] of expanded) node.open = open;
      expanded.clear();
    }
    let any = false;
    for (const section of nav.querySelectorAll(".doc-nav-section")) {
      if (section.dataset.tierHidden === "true") {
        section.hidden = true;
        continue;
      }
      let total = 0;
      for (const group of section.querySelectorAll(".doc-nav-group")) {
        let count = 0;
        for (const link of group.querySelectorAll(".doc-nav-link")) {
          const page = terms.get(link.href);
          const hit = !q || (page?.primary ?? link.textContent.toLowerCase()).includes(q) || (fallback && page?.related.includes(q));
          link.hidden = !hit;
          if (hit) count++;
        }
        group.hidden = !count;
        group.querySelector(".sd-count").textContent = count;
        // A search opens every group it matches inside, so a hit is never
        // folded away; clearing it leaves the tree as the reader left it.
        if (q && count) group.open = true;
        total += count;
      }
      section.hidden = !total;
      section.querySelector(".doc-nav-total").textContent = total;
      if (total) any = true;
      if (q && total) section.open = true;
    }
    empty.hidden = any;
    nav.toggleAttribute("data-filtered", !!q);
    nav.scrollTop = 0;
    nav.parentElement.scrollTop = 0;
  };
  filter.addEventListener("input", runFilter);

  const tiers = document.querySelector(".doc-tiers");
  if (tiers) {
    const radios = [...tiers.querySelectorAll('[role="radio"]')];
    // Roving tabindex: the checked radio is the only one in the tab order.
    const rove = () => {
      for (const r of radios) r.tabIndex = r.getAttribute("aria-checked") === "true" ? 0 : -1;
    };
    const choose = (radio, focus) => {
      for (const r of radios) r.setAttribute("aria-checked", String(r === radio));
      for (const section of nav.querySelectorAll(".doc-nav-section"))
        section.dataset.tierHidden = String(radio.dataset.tier !== "all" && section.dataset.kind !== radio.dataset.tier);
      rove();
      runFilter();
      if (focus) radio.focus();
    };
    rove();
    tiers.addEventListener("click", (event) => {
      const radio = event.target.closest('[role="radio"]');
      if (radio) choose(radio);
    });
    tiers.addEventListener("keydown", (event) => {
      const radio = event.target.closest('[role="radio"]');
      if (!radio) return;
      const i = radios.indexOf(radio);
      const moves = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1 };
      if (!(event.key in moves)) return;
      event.preventDefault();
      choose(radios[(moves[event.key] + radios.length) % radios.length], true);
    });
  }

  // The toc's back-to-top scrolls home.
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-doc-top]")) {
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
    }
  });

  // The phone drawer: the topbar button and the sidebar's close button toggle
  // it, the scrim click and Esc close it, and the article is inert while it
  // is open. A resize up to desktop closes it.
  const desktop = matchMedia("(min-width: 64rem)");
  const toggle = document.querySelector(".doc-topbar [data-doc-nav]");
  const close = sidebar.querySelector(".doc-sidebar-close");
  const outside = document.querySelectorAll(".sd-skip, .doc-topbar, #main");
  const isOpen = () => document.body.dataset.docNav === "open";
  const open = (on, fromTouch = false) => {
    const drawer = toggle.getClientRects().length > 0;
    const restore = isOpen() && drawer;
    if (on) document.body.dataset.docNav = "open";
    else delete document.body.dataset.docNav;
    toggle.setAttribute("aria-expanded", String(on));
    sidebar.inert = drawer && !on;
    for (const element of outside) element.inert = on;
    if (on) (fromTouch ? close : filter).focus({ preventScroll: true });
    else if (restore) toggle.focus({ preventScroll: true });
  };
  open(false);
  toggle.addEventListener("click", (event) => open(true, event.detail > 0 && matchMedia("(pointer: coarse)").matches));
  for (const control of document.querySelectorAll("[data-doc-nav-close]")) {
    control.addEventListener("click", () => open(false));
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen()) open(false);
  });
  desktop.addEventListener("change", () => open(false));

  // The current page's link starts in view inside the sidebar.
  nav.querySelector('.doc-nav-link[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
}

/**
 * The toc's marker bar follows the section in view: the last section whose top
 * has risen past a line is current, and Preview before any has. The line sits
 * under the topbar and slides to the bottom of the window over the last screen
 * of scroll, so short sections at the end of the page still become current.
 * A toc link that was clicked stays current until the reader scrolls.
 */
function wireScrollspy() {
  const links = [...document.querySelectorAll(".doc-toc a[href^='#']")];
  const ids = [...new Set(links.map((a) => a.getAttribute("href").slice(1)))];
  const targets = ids.map((id) => document.getElementById(id)).filter(Boolean);
  if (!links.length || !targets.length) return;
  const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
  const setCurrent = (id) => {
    for (const [key, a] of byId) {
      if (key === id) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
  };
  const bar = document.querySelector(".doc-topbar");
  const tools = document.querySelector(".doc-preview-bar");
  let ticking = false;
  let pinned = null;
  const mark = () => {
    ticking = false;
    if (pinned) return setCurrent(pinned);
    const top = bar.offsetHeight + (tools?.offsetHeight ?? 0) + 32;
    const span = innerHeight - top;
    const maxScroll = document.documentElement.scrollHeight - innerHeight;
    const from = Math.max(0, maxScroll - span);
    const slide = maxScroll > from ? Math.min(1, Math.max(0, (scrollY - from) / (maxScroll - from))) : 0;
    const line = top + span * slide;
    let current = targets[0].id;
    for (const t of targets) if (t.getBoundingClientRect().top <= line) current = t.id;
    setCurrent(current);
  };
  for (const a of links) a.addEventListener("click", () => { pinned = a.getAttribute("href").slice(1); setCurrent(pinned); });
  for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) {
    addEventListener(type, (e) => {
      if (pinned && !e.target.closest?.(".doc-toc")) { pinned = null; mark(); }
    }, { passive: true });
  }
  addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(mark);
    }
  }, { passive: true });
  mark();
}

/* ---- Page palette: best match first --------------------------------------- */

function wirePalette() {
  const palette = document.getElementById("nav-palette");
  const list = palette?.querySelector('[role="listbox"]');
  const input = palette?.querySelector("input");
  if (!list || !input) return;
  const original = [...list.children];
  const labels = original.filter((el) => el.matches(".sd-menu-label"));
  const options = original.filter((el) => el.matches('[role="option"]')).map((option) => {
    const title = option.firstChild.textContent.trim().toLowerCase();
    const terms = (option.dataset.keywords ?? "").toLowerCase().split(" | ");
    const api = terms[2]?.split(/[\s,]+/) ?? [];
    return { option, title, terms, api };
  });
  const rank = ({ title, terms, api }, q) => {
    if (title === q) return 0;
    if (title.split(/[^a-z0-9-]+/).some((word) => word.startsWith(q))) return 1;
    if (title.includes(q)) return 2;
    if (api.includes(q)) return 3;
    const at = terms.findIndex((part) => part.includes(q));
    return at < 0 ? Infinity : at + 4;
  };
  const arrange = () => {
    const q = searchQuery(input.value);
    const ordered = q ? options
      .map((item) => ({ option: item.option, rank: rank(item, q), position: item.api.indexOf(q) }))
      .sort((a, b) => a.rank - b.rank || a.position - b.position)
      .map(({ option }) => option) : original;
    list.prepend(...ordered);
    filterList(list, q);
    if (q) for (const label of labels) label.hidden = true;
  };
  document.addEventListener("input", (event) => event.target === input && arrange());
  new MutationObserver(() => palette.open && arrange()).observe(palette, { attributes: true, attributeFilter: ["open"] });
}

/** Wire the page. Call first: it snapshots the blocks, then runs init(). */
export function mountLibrary() {
  mountBar();
  const blocks = [...document.querySelectorAll(".demo-block")];
  decorateBlocks(blocks);
  for (const flow of document.querySelectorAll(".sd-flow")) {
    flow.addEventListener("click", (event) => {
      const job = event.target.closest("button.sd-flow-job");
      if (!job) return;
      const current = flow.querySelector(".sd-flow-job[aria-current]");
      current?.removeAttribute("aria-current");
      if (job !== current) job.setAttribute("aria-current", "true");
    });
  }
  // An old section link (#tokens) lands on a page with no such anchor: show the page from its top.
  if (location.hash && !document.getElementById(decodeURIComponent(location.hash.slice(1)))) history.replaceState(null, "", location.pathname + location.search);
  init({ scrollbars: savedScrollbars() });
  wirePalette();
  wireSidebar();
  wireScrollspy();
}
