import { DEFAULT_LOG_CAP, INT, cap, formatClock, formatCompact, isNearBottom, scheduleScrollBottom, setText } from "./log-shared.js";

const LOG_STATE = new WeakMap();

const LOG_FILTER_KINDS = {
  all: null,
  damage: new Set(["damage", "miss", "interrupt"]),
  healing: new Set(["heal"]),
  auras: new Set(["aura"]),
  deaths: new Set(["death"]),
};

function ensureLogState(host) {
  let state = LOG_STATE.get(host);
  if (state) return state;
  const body = host.querySelector(".sd-game-log-body");
  const list = host.querySelector(".sd-game-log-list");
  const status = host.querySelector(".sd-game-log-status");
  const seg = host.querySelector(".sd-game-log-filter");
  const activeBtn = seg?.querySelector('[aria-pressed="true"]');
  state = {
    body,
    list,
    status,
    filter: activeBtn?.dataset.filter || activeBtn?.value || "all",
    maxRows: Number(host.dataset.maxRows) || DEFAULT_LOG_CAP,
    hovered: false,
    scrolledUp: false,
    queue: [],
    wired: false,
  };
  LOG_STATE.set(host, state);
  return state;
}

function logHeld(state) {
  return state.hovered || state.scrolledUp;
}

function syncLogStatus(host, state) {
  const held = logHeld(state);
  if (held) host.setAttribute("data-held", "true");
  else host.removeAttribute("data-held");
  if (!state.status) return;
  if (held && state.queue.length > 0) {
    setText(state.status, `Held · ${state.queue.length} queued`);
  } else if (held) {
    setText(state.status, state.hovered ? "Held (pointer)" : "Held (scrolled)");
  } else {
    setText(state.status, `${state.list?.children.length ?? 0} / ${state.maxRows} rows`);
  }
}

function logKindMatches(filter, kind) {
  const allowed = LOG_FILTER_KINDS[filter];
  return !allowed || allowed.has(kind);
}

function applyLogFilter(state) {
  if (!state.list) return;
  for (const row of state.list.children) {
    row.hidden = !logKindMatches(state.filter, row.dataset.kind || "damage");
  }
  if (!logHeld(state) && state.body) state.body.scrollTop = state.body.scrollHeight;
}

function normalizeLogEvent(event, options) {
  const unitName = (id) => options.unitName?.(id) ?? id ?? "";
  const unitWho = (id) => options.unitWho?.(id) ?? null;
  if (event.type === "damage" || event.type === "heal") {
    return {
      kind: event.type,
      time: event.time,
      source: unitName(event.source),
      who: unitWho(event.source),
      target: unitName(event.target),
      ability: event.ability || cap(event.type),
      school: event.school || "physical",
      amount: event.crit ? `${INT.format(Math.round(event.amount))}!` : INT.format(Math.round(event.amount)),
      crit: Boolean(event.crit),
    };
  }
  if (event.type === "miss") {
    return {
      kind: "miss",
      time: event.time,
      source: unitName(event.source),
      who: unitWho(event.source),
      target: unitName(event.target),
      ability: event.ability || "Attack",
      school: "physical",
      amount: cap(event.reason || "miss"),
      crit: false,
    };
  }
  if (event.type === "interrupt") {
    return {
      kind: "interrupt",
      time: event.time,
      source: unitName(event.source),
      who: unitWho(event.source),
      target: unitName(event.target),
      ability: event.ability || "Interrupt",
      school: "physical",
      amount: "Interrupted",
      crit: false,
    };
  }
  if (event.type === "aura") {
    return {
      kind: "aura",
      time: event.time,
      source: unitName(event.unit),
      who: unitWho(event.unit),
      target: event.aura?.harmful ? "Debuff" : "Buff",
      ability: event.aura?.name || "Aura",
      school: event.aura?.school || "holy",
      amount: cap(event.change || "apply"),
      crit: false,
    };
  }
  if (event.type === "death") {
    return {
      kind: "death",
      time: event.time,
      source: unitName(event.unit),
      who: unitWho(event.unit),
      target: "",
      ability: "Defeated",
      school: "blood",
      amount: "Dead",
      crit: false,
    };
  }
  return null;
}

function buildLogRow(host, row) {
  const tpl = host.querySelector("template[data-log-row]");
  const li = tpl?.content?.firstElementChild
    ? tpl.content.firstElementChild.cloneNode(true)
    : document.createElement("li");
  li.className = "sd-game-log-row";
  li.dataset.kind = row.kind;
  li.dataset.school = row.school;
  if (row.crit) li.dataset.crit = "true";
  else delete li.dataset.crit;

  const ensure = (cls) => {
    let el = li.querySelector(`.${cls}`);
    if (!el) {
      el = document.createElement("span");
      el.className = cls;
      li.append(el);
    }
    return el;
  };

  ensure("sd-game-log-time").textContent = formatClock(row.time);
  const srcEl = ensure("sd-game-log-source");
  srcEl.textContent = row.source;
  if (row.who) srcEl.style.setProperty("--who", row.who);
  else srcEl.style.removeProperty("--who");
  ensure("sd-game-log-target").textContent = row.target;

  const abEl = ensure("sd-game-log-ability");
  abEl.textContent = "";
  const mark = document.createElement("span");
  mark.className = "sd-game-log-mark";
  mark.setAttribute("aria-hidden", "true");
  abEl.append(mark, document.createTextNode(row.ability));

  ensure("sd-game-log-amount").textContent = row.amount;
  return li;
}

function flushLogQueue(host, state) {
  if (!state.list || logHeld(state) || !state.queue.length) return;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < state.queue.length; i++) {
    const li = buildLogRow(host, state.queue[i]);
    li.hidden = !logKindMatches(state.filter, state.queue[i].kind);
    frag.append(li);
  }
  state.queue.length = 0;
  state.list.append(frag);
  while (state.list.children.length > state.maxRows) {
    state.list.firstElementChild?.remove();
  }
  if (state.body) scheduleScrollBottom(state, state.body);
  syncLogStatus(host, state);
}

export function clearLog(host) {
  if (!host) return;
  const state = ensureLogState(host);
  if (state.list) state.list.textContent = "";
  state.queue.length = 0;
  syncLogStatus(host, state);
}

export function initLog(host, options = {}) {
  if (!host) return;
  const state = ensureLogState(host);
  if (Number.isFinite(options.maxRows)) state.maxRows = Math.max(20, options.maxRows);
  if (state.wired) return;
  state.wired = true;

  host.addEventListener("change", (event) => {
    const seg = event.target.closest?.(".sd-game-log-filter");
    if (!seg) return;
    const pressed = seg.querySelector('[aria-pressed="true"]');
    state.filter = pressed?.dataset.filter || String(event.detail?.value || "all").toLowerCase();
    applyLogFilter(state);
  });

  state.body?.addEventListener("pointerenter", () => {
    state.hovered = true;
    syncLogStatus(host, state);
  });
  state.body?.addEventListener("pointerleave", () => {
    state.hovered = false;
    state.scrolledUp = !isNearBottom(state.body);
    flushLogQueue(host, state);
    syncLogStatus(host, state);
  });
  state.body?.addEventListener("scroll", () => {
    state.scrolledUp = !isNearBottom(state.body);
    if (!logHeld(state)) flushLogQueue(host, state);
    syncLogStatus(host, state);
  }, { passive: true });
  syncLogStatus(host, state);
}

export function appendLog(host, event, options = {}) {
  if (!host || !event) return null;
  const state = ensureLogState(host);
  if (!state.list) return null;
  if (Number.isFinite(options.maxRows)) state.maxRows = Math.max(20, options.maxRows);
  const row = normalizeLogEvent(event, options);
  if (!row) return null;

  if (logHeld(state)) {
    state.queue.push(row);
    if (state.queue.length > state.maxRows) state.queue.splice(0, state.queue.length - state.maxRows);
    syncLogStatus(host, state);
    return null;
  }

  const li = buildLogRow(host, row);
  li.hidden = !logKindMatches(state.filter, row.kind);
  state.list.append(li);
  while (state.list.children.length > state.maxRows) {
    state.list.firstElementChild?.remove();
  }
  if (state.body) scheduleScrollBottom(state, state.body);
  syncLogStatus(host, state);
  return li;
}
