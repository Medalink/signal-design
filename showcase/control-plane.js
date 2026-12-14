import { mountBar, savedScrollbars } from "./viewport.js";
import { init, initArt, openDialog, closeDialog, nudgeTile, setMood, toast } from "../src/js/index.js";
import { icon } from "../src/js/icons.js";
import { drawSpark } from "../src/js/inputs.js";
import { setOptions } from "../src/js/listbox.js";
import { ACCOUNTS, AGENTS, FLAGS, JOBS, LANES, MACHINES, REPOS, RUNS, jobOf, laneOf } from "./control-plane/data.js";
import { answerNeed, buildBreakout, buildBreakouts, closeAll, closeBreakout, closeNewest, decide, fitsMax, isOpen, onRedraw, setMode, startMax, toggleBreakout } from "./control-plane/app.js";
import { PAGES, banner, bar, cards, keepCard, menus, mood, needsPanel, rail, takeNudges, wireCards } from "./control-plane/bar.js";
import { morph, morphChildren, stamp } from "./control-plane/morph.js";
import { resetIds } from "./control-plane/parts.js";
import { isLive, live, setLive } from "./control-plane/sim.js";
import * as work from "./control-plane/work.js";

mountBar();
const swap = (root) => {
  for (const el of root.querySelectorAll("i[data-ic]")) el.replaceWith(...new DOMParser().parseFromString(icon(el.dataset.ic), "text/html").body.children);
};
swap(document);
init({ scrollbars: savedScrollbars() });

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const VIEWS = {
  flow: { title: "Flow", load: () => import("./control-plane/flow.js") },
  work: { title: "Work", module: work },
  flags: { title: "Flags", load: () => import("./control-plane/flags.js") },
  runners: { title: "Runners", load: () => import("./control-plane/runners.js") },
  accounts: { title: "Accounts", load: () => import("./control-plane/accounts.js") },
  storage: { title: "Storage", load: () => import("./control-plane/storage.js") },
  repos: { title: "Repos", load: () => import("./control-plane/repos.js") },
  scorecard: { title: "Scorecard", load: () => import("./control-plane/scorecard.js") },
  decisions: { title: "Decisions", load: () => import("./control-plane/decisions.js") },
  network: { title: "Network", load: () => import("./control-plane/network.js") },
};
const host = $("[data-view]");
let current = null;
let shownView = null;
let arg = "";

const mascot = $(".sd-rail-home .sd-mascot");
function chrome() {
  morph($("[data-rail]"), rail(current));
  morph($("[data-statusbar]"), bar(isLive()));
  morph($("[data-cards]"), cards(isLive()));
  morph($("[data-banner]"), banner());
  morph($("[data-needs]"), needsPanel());
  morph($("[data-menus]"), menus());
  keepCard();
  for (const el of $$("[data-statusbar] .sd-spark:empty")) drawSpark(el);
  for (const id of takeNudges()) nudgeTile($(`[data-key="rail:${id}"]`));
  const [feel, light] = mood();
  if (mascot.dataset.mood !== feel) setMood(mascot, feel);
  mascot.dataset.tone = light;
  initArt($("[data-needs]"));
}

function destinations() {
  setOptions($("#cp-palette"), [
    ...PAGES.map((p) => ({ group: "Pages", label: p.label, href: `#${p.id}`, hint: p.key })),
    ...MACHINES.map((m) => ({ group: "Machines", label: m.id, href: `#runners/${m.id}`, hint: `${m.max ? "max" : m.mode}, ${m.temp}°C`, keywords: m.tags.join(" ") })),
    ...RUNS.map((r) => ({ group: "Runs", label: `${r.repo} · ${r.title}`, href: `#work/run:${r.id}`, hint: `${AGENTS.filter((a) => a.run === r.id).length} agents, ${r.landed} of ${r.tasks} landed`, keywords: r.kind })),
    ...FLAGS.map((x) => ({ group: "Flags", label: x.repo ? `${x.repo} · ${x.text}` : x.text, href: `#flags/flag:${x.id}`, hint: `${x.urgency}, ${x.state}`, keywords: x.source })),
    ...AGENTS.map((a) => ({ group: "Agents", label: `${a.id} ${a.task}`, href: `#work/agent:${a.id}`, hint: a.doing, keywords: a.run })),
    ...JOBS.map((j) => ({ group: "Jobs", label: `${j.repo} · ${j.name}`, href: `#work/job:${j.id}`, hint: `${j.state} on ${j.place}`, keywords: j.place })),
    ...LANES.map((l) => ({ group: "Lanes", label: l.name, href: `#runners/lane:${l.id}`, hint: l.retired ? "rest" : l.used, keywords: l.kind })),
    ...ACCOUNTS.map((a) => ({ group: "Accounts", label: a.id, href: `#accounts/account:${a.id}`, hint: `${a.tier}, ${a.five}% of 5 h` })),
    ...REPOS.map((r) => ({ group: "Repos", label: r.id, href: `#repos/repo:${r.id}`, hint: r.ai === "local" ? `${r.cls}, local AI only` : r.cls })),
  ]);
}

function reflectOpen(root) {
  for (const el of root.querySelectorAll("[data-open][aria-expanded]")) {
    const expanded = String(isOpen(el.dataset.open));
    if (el.getAttribute("aria-expanded") !== expanded) el.setAttribute("aria-expanded", expanded);
  }
}

function reveal(key) {
  const el = $(`[data-breakout="${CSS.escape(key)}"]`, host);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

function draw({ focus, tick, zone, closed } = {}) {
  const view = VIEWS[current];
  if (!view.module) return;
  if ((current === "work" || current === "decisions") && shownView === current && (zone || closed)) {
    if (closed) $(`[data-breakout="${CSS.escape(closed)}"]`, host)?.remove();
    else {
      const panel = document.createElement("template");
      panel.innerHTML = buildBreakout(focus);
      for (const node of panel.content.children) stamp(node);
      $(`[data-breakouts="${CSS.escape(zone)}"]`, host)?.prepend(panel.content);
    }
    reflectOpen(host);
    if (focus) reveal(focus);
    return;
  }
  chrome();
  if (!$("#cp-palette").open) destinations();
  if (tick && !view.module.live) return;
  resetIds();
  const next = document.createElement("template");
  next.innerHTML = view.module.render(arg);
  for (const zone of next.content.querySelectorAll("[data-breakouts]")) zone.innerHTML = buildBreakouts(zone.dataset.breakouts);
  reflectOpen(next.content);
  if (shownView !== current || !view.module.live) host.innerHTML = "";
  morphChildren(host, next.content);
  shownView = current;
  view.module.wire?.(host, arg);
  if (focus) reveal(focus);
}
onRedraw(draw);
wireCards();
let jump = null;
let routeId = 0;

function loadView(view) {
  view.loading ??= view.load().then((module) => {
    view.module = module;
  }).finally(() => {
    view.loading = null;
  });
  return view.loading;
}

async function route() {
  const id = ++routeId;
  const [name, rest = ""] = location.hash.slice(1).split("/");
  const key = VIEWS[name] ? name : "flow";
  if (key !== current) {
    closeAll();
    VIEWS[current]?.module?.leave?.();
  }
  const target = rest.includes(":") ? rest : jump;
  jump = null;
  if (target && key === "work" && key === current && key === shownView) return openHere(target);
  current = key;
  arg = rest.includes(":") ? "" : rest;
  const view = VIEWS[key];
  if (!view.module) await loadView(view);
  if (id !== routeId) return;
  $("[data-view-title]").textContent = view.title;
  document.title = `${view.title} · Control plane`;
  draw();
  $(".sd-shell-content").scrollTo(0, 0);
  if (target) openHere(target);
}
function openHere(key) {
  if (isOpen(key)) return reveal(key);
  const opener = $(`[data-open="${CSS.escape(key)}"]`, host);
  if (current !== "work" && !opener) return;
  toggleBreakout(key, current === "work" ? "work" : zoneOf(opener));
}
addEventListener("hashchange", route);
document.addEventListener("sd:predict", (e) => {
  const view = VIEWS[e.target.closest?.(".sd-rail-tile[href]")?.hash.slice(1)];
  if (view && !view.module) loadView(view).catch(() => {});
});
live(() => draw({ tick: true }));
route();

function zoneOf(el) {
  return el.closest("[data-zone]")?.dataset.zone ?? el.closest("[data-breakouts]")?.dataset.breakouts ?? (el.closest(".sd-region") ? $("[data-breakouts]", el.closest(".sd-region")) : null)?.dataset.breakouts ?? $("[data-breakouts]", host)?.dataset.breakouts;
}

document.addEventListener("click", (e) => {
  const on = (sel) => e.target.closest(sel);
  let el;
  on("[data-menus] [popover]")?.hidePopover();
  if ((el = on("[data-live-toggle]"))) {
    setLive(!isLive());
    return draw({ tick: true });
  }
  if ((el = on("[data-jump]"))) {
    jump = el.dataset.jump;
    if (current !== "work") return;
    e.preventDefault();
    if (!isOpen(jump)) toggleBreakout(jump, "work");
    else $(`[data-breakout="${CSS.escape(jump)}"]`, host)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    jump = null;
    return;
  }
  if ((el = on("[data-close-breakout]"))) return closeBreakout(el.dataset.closeBreakout);
  if ((el = on("[data-set-mode]"))) return setMode(...el.dataset.setMode.split(":"));
  if ((el = on("[data-answer]"))) return answerNeed(el.closest("[data-need]").dataset.need, el.dataset.answer);
  if ((el = on("[data-max]"))) return askMax(el.dataset.max);
  if ((el = on("[data-ask]"))) return openDialog($("#cp-ask"));
  if ((el = on("[data-open]"))) return toggleBreakout(el.dataset.open, zoneOf(el));
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !e.defaultPrevented && !$("dialog[open], [popover]:popover-open") && !e.target.matches?.("input, textarea, select")) {
    const key = closeNewest();
    if (key) {
      e.preventDefault();
      $(`[data-open="${CSS.escape(key)}"]`, host)?.focus({ preventScroll: true });
    }
    return;
  }
  if ((e.key === "Enter" || e.key === " ") && e.target.matches('.sd-schedule-block[data-open]')) {
    e.preventDefault();
    toggleBreakout(e.target.dataset.open, zoneOf(e.target));
  }
});
document.addEventListener("change", (e) => {
  const sw = e.target.closest("[data-retire]");
  if (!sw) return;
  const lane = laneOf(sw.dataset.retire);
  const was = lane.retired;
  lane.retired = !sw.checked;
  const word = (retired) => (retired ? "rest" : "open");
  decide({ subject: lane.name, from: word(was), to: word(lane.retired), why: "Switched on the control plane" }, { say: `${lane.name} is ${word(lane.retired)}`, undo: () => { lane.retired = was; } });
});

function askMax(from) {
  const [kind, id] = from.split(":");
  const select = $("#cp-max-job");
  const jobs = JOBS.filter((j) => j.state === "queued");
  const selected = kind === "job" ? jobs.find((j) => j.id === id) : jobs.find((j) => j.max) ?? jobs[0];
  if (!selected) return toast(jobs.length ? "That job is no longer waiting" : "No jobs are waiting");
  select.innerHTML = jobs.map((j) => `<option value="${j.id}">${j.repo} · ${j.name}</option>`).join("");
  select.value = selected.id;
  const fit = () => {
    $("#cp-max-fit").innerHTML = fitsMax(jobOf(select.value)).map((m) => `<label class="sd-check"><input type="checkbox" value="${m.id}" checked><span class="sd-check-text">${m.id}<span class="sd-check-desc">${m.profile.CPU}, ${m.profile.Memory}. Returns to ${m.mode} when the job ends or the time runs out.</span></span></label>`).join("");
  };
  select.onchange = fit;
  fit();
  openDialog($("#cp-max"));
}
$("#cp-max-go").addEventListener("click", () => {
  const minutes = Number($('#cp-max-limit [aria-pressed="true"]').value);
  const ids = $$("#cp-max-fit input:checked").map((i) => i.value);
  closeDialog($("#cp-max"));
  if (ids.length) startMax($("#cp-max-job").value, minutes, ids);
});

const asks = () => import("./control-plane/decisions.js");
let asked = null;
const text = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

$("#cp-ask-show").addEventListener("click", async () => {
  const { ASKS, proposalFor } = await asks();
  asked = proposalFor($("#cp-ask-text").value);
  const box = $("#cp-ask-proposal");
  box.hidden = false;
  box.innerHTML = asked
    ? `<span class="sd-label">Proposed change, not applied</span><ul class="sd-changes"><li class="sd-change"><time class="sd-change-at">now</time><span class="sd-change-who"><span class="sd-badge">AI</span></span><span class="sd-change-what"><b>${text(asked.subject)}</b><s>${text(asked.from)}</s><span>${text(asked.to)}</span></span><span class="sd-change-why">${asked.effects.map((line) => text(line).replace(/\.$/, "")).join(". ")}.</span></li></ul>`
    : `<span class="sd-label">AI has no change for this request</span><div class="cp-actions">${ASKS.map((x) => `<button class="sd-btn sd-btn-sm" type="button" data-ask-fill="${text(x.text)}">${text(x.text)}</button>`).join("")}</div>`;
  $("#cp-ask-apply").disabled = !asked;
});
$("#cp-ask-proposal").addEventListener("click", (e) => {
  const fill = e.target.closest("[data-ask-fill]");
  if (!fill) return;
  $("#cp-ask-text").value = fill.dataset.askFill;
  $("#cp-ask-show").click();
});
$("#cp-ask-text").addEventListener("input", () => {
  asked = null;
  $("#cp-ask-proposal").hidden = true;
  $("#cp-ask-apply").disabled = true;
});
$("#cp-ask-apply").addEventListener("click", async () => {
  const { applyAsk } = await asks();
  closeDialog($("#cp-ask"));
  if (asked) applyAsk(asked);
  asked = null;
  $("#cp-ask-proposal").hidden = true;
  $("#cp-ask-apply").disabled = true;
});
