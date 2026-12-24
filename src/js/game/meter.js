import { renderBar } from "./bar.js";

import { INT, formatClock, formatCompact, setAttr, setProp, setText } from "./log-shared.js";

const METER_STATE = new WeakMap();
const THREAT_STATE = new WeakMap();
const SCORE_STATE = new WeakMap();

const ROLE_LABELS = {
  tank: "Tank",
  healer: "Healer",
  damage: "Damage",
};

const DEFAULT_HYSTERESIS = 0.04;

function ensureMeterState(host) {
  let state = METER_STATE.get(host);
  if (state) return state;
  const list = host.querySelector(".sd-game-meter-list");
  const timer = host.querySelector(".sd-game-meter-timer");
  const total = host.querySelector(".sd-game-meter-total");
  const seg = host.querySelector(".sd-game-meter-seg");
  const pressed = seg?.querySelector('[aria-pressed="true"]');
  state = {
    list,
    timer,
    total,
    mode: pressed?.dataset.mode || "damage",
    lastMode: null,
    lastElapsed: 0,
    order: [],
    rows: new Map(),
    wired: false,
    onModeChange: null,
  };
  METER_STATE.set(host, state);
  return state;
}

function rankWithHysteresis(rows, state, hysteresis, modeChanged, reset) {
  const byId = new Map();
  const sorted = [...rows].sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0));
  for (let i = 0; i < sorted.length; i++) {
    byId.set(String(sorted[i].id), sorted[i]);
  }
  if (modeChanged || reset || state.order.length === 0 || hysteresis <= 0) {
    state.order = sorted.map((r) => String(r.id));
    return sorted;
  }

  const order = [];
  for (let i = 0; i < state.order.length; i++) {
    const id = state.order[i];
    if (byId.has(id)) order.push(id);
  }
  for (let i = 0; i < sorted.length; i++) {
    const id = String(sorted[i].id);
    if (!order.includes(id)) {
      order.splice(Math.min(order.length, i), 0, id);
    }
  }

  const factor = 1 + hysteresis;
  let swapped = true;
  while (swapped) {
    swapped = false;
    for (let i = order.length - 1; i > 0; i--) {
      const lowerVal = Math.max(0, Number(byId.get(order[i])?.value) || 0);
      const upperVal = Math.max(0, Number(byId.get(order[i - 1])?.value) || 0);
      if (lowerVal > upperVal * factor) {
        const tmp = order[i - 1];
        order[i - 1] = order[i];
        order[i] = tmp;
        swapped = true;
      }
    }
  }

  state.order = order;
  return order.map((id) => byId.get(id));
}

export function initMeter(host, options = {}) {
  if (!host) return;
  const state = ensureMeterState(host);
  if (typeof options.onModeChange === "function") state.onModeChange = options.onModeChange;
  if (state.wired) return;
  state.wired = true;
  host.addEventListener("change", (event) => {
    const seg = event.target.closest?.(".sd-game-meter-seg");
    if (!seg) return;
    const pressed = seg.querySelector('[aria-pressed="true"]');
    state.mode = pressed?.dataset.mode || String(event.detail?.value || "damage").toLowerCase();
    state.onModeChange?.(state.mode);
  });
}

export function getMeterMode(host) {
  return ensureMeterState(host).mode;
}

export function renderMeter(host, rows, now = 0, options = {}) {
  if (!host || !Array.isArray(rows)) return;
  const state = ensureMeterState(host);
  if (!state.list) return;

  const elapsed = Math.max(1, Number(options.elapsed ?? now) || 1);
  const mode = options.mode || state.mode;
  const isThreat = mode === "threat";
  const maxRows = Number.isFinite(options.maxRows) ? Math.max(1, options.maxRows) : rows.length;
  const hysteresis = Number.isFinite(options.hysteresis) ? Math.max(0, options.hysteresis) : DEFAULT_HYSTERESIS;
  const modeChanged = state.lastMode !== null && state.lastMode !== mode;
  const reset = elapsed < state.lastElapsed - 0.5;
  state.lastMode = mode;
  state.lastElapsed = elapsed;

  const ordered = rankWithHysteresis(rows, state, hysteresis, modeChanged, reset);
  const total = ordered.reduce((sum, r) => sum + Math.max(0, Number(r.value) || 0), 0);
  const topVal = Math.max(1, ordered.reduce((m, r) => Math.max(m, Number(r.value) || 0), 0));

  let visible = ordered.slice(0, maxRows);
  const playerRow = ordered.find((r) => r.player);
  if (playerRow && !visible.some((r) => r.id === playerRow.id)) {
    visible[visible.length - 1] = playerRow;
  }

  state.list.style.setProperty("--_row-count", String(visible.length));
  setText(state.timer, formatClock(elapsed));
  setText(
    state.total,
    isThreat ? `${formatCompact(total)} threat` : `${formatCompact(total / elapsed)}/s · ${formatCompact(total)}`,
  );

  const liveKeys = new Set();
  for (let i = 0; i < visible.length; i++) {
    const r = visible[i];
    const key = String(r.id);
    liveKeys.add(key);

    const displayRank = r.player && i === visible.length - 1 ? Math.max(i, ordered.findIndex((x) => x.id === r.id)) : i;
    const val = Math.max(0, Number(r.value) || 0);
    const share = Math.min(1, val / topVal);
    const pct = total > 0 ? (val / total) * 100 : 0;

    let entry = state.rows.get(key);
    const isNew = !entry;
    if (isNew) {
      const tpl = host.querySelector("template[data-meter-row]");
      const li = tpl?.content?.firstElementChild
        ? tpl.content.firstElementChild.cloneNode(true)
        : document.createElement("li");
      li.className = "sd-game-meter-row";
      li.dataset.key = key;

      const start = li.querySelector(".sd-game-meter-start") || document.createElement("span");
      start.className = "sd-game-meter-start";
      const rankEl = start.querySelector(".sd-game-meter-rank") || document.createElement("span");
      rankEl.className = "sd-game-meter-rank";
      const nameEl = start.querySelector(".sd-game-meter-name") || document.createElement("span");
      nameEl.className = "sd-game-meter-name";
      const tagEl = start.querySelector(".sd-game-meter-tag") || document.createElement("span");
      tagEl.className = "sd-game-meter-tag";
      if (!rankEl.parentElement) start.append(rankEl, nameEl, tagEl);

      const end = li.querySelector(".sd-game-meter-end") || document.createElement("span");
      end.className = "sd-game-meter-end";
      const rateEl = end.querySelector(".sd-game-meter-rate") || document.createElement("span");
      rateEl.className = "sd-game-meter-rate";
      const pctEl = end.querySelector(".sd-game-meter-pct") || document.createElement("span");
      pctEl.className = "sd-game-meter-pct";
      if (!rateEl.parentElement) end.append(rateEl, pctEl);

      if (!start.parentElement) li.append(start, end);
      entry = { li, rankEl, nameEl, tagEl, rateEl, pctEl, prev: {}, rank: i, moveToken: 0 };
      li.addEventListener("transitionend", (event) => {
        if (event.propertyName === "transform" && entry.li.dataset.moving) {
          const token = entry.moveToken;
          if (entry.moveToken === token) setAttr(entry.li, entry.prev, "data-moving", null);
        }
      });
      state.rows.set(key, entry);
    }

    if (!isNew && entry.rank !== i) {
      entry.moveToken += 1;
      setAttr(entry.li, entry.prev, "data-moving", i < entry.rank ? "up" : "down");
    } else if (modeChanged || reset) {
      setAttr(entry.li, entry.prev, "data-moving", null);
    }
    entry.rank = i;

    setProp(entry.li, entry.prev, "--_rank", String(i));
    setProp(entry.li, entry.prev, "--_share", share.toFixed(4));
    if (r.who) setProp(entry.li, entry.prev, "--who", r.who);
    setAttr(entry.li, entry.prev, "data-player", r.player ? "true" : null);

    setText(entry.rankEl, String(displayRank + 1));
    setText(entry.nameEl, r.name);
    setText(entry.tagEl, r.player ? "You" : r.role ? ROLE_LABELS[r.role] || "" : "");
    setText(entry.rateEl, isThreat ? formatCompact(val) : `${formatCompact(val / elapsed)}/s`);
    setText(entry.pctEl, `${pct.toFixed(1)}%`);

    if (isNew) {
      state.list.append(entry.li);
    }
  }

  for (const [key, entry] of state.rows) {
    if (!liveKeys.has(key)) {
      entry.li.remove();
      state.rows.delete(key);
    }
  }
}

export function renderThreat(host, data) {
  if (!host || !data) return;
  let prev = THREAT_STATE.get(host);
  if (!prev) {
    prev = {
      bar: host.querySelector(".sd-game-threat-bar"),
      status: host.querySelector(".sd-game-threat-status"),
      meta: host.querySelector(".sd-game-threat-meta"),
      top: host.querySelector(".sd-game-threat-top"),
      topRows: new Map(),
      attrs: {},
    };
    THREAT_STATE.set(host, prev);
  }

  const tankThreat = Math.max(1, Number(data.tankThreat) || 1);
  const playerThreat = Math.max(0, Number(data.playerThreat) || 0);
  const pct = (playerThreat / tankThreat) * 100;
  const clamped = Math.min(100, pct);

  let stateName = "safe";
  let word = "Safe";
  let tone = "success";
  if (pct >= 100) {
    stateName = "aggro";
    word = "Pulling aggro";
    tone = "danger";
  } else if (pct >= 90) {
    stateName = "warning";
    word = "High threat";
    tone = "warning";
  } else if (pct >= 75) {
    stateName = "rising";
    word = "Rising";
    tone = "pending";
  }

  setAttr(host, prev.attrs, "data-state", stateName);
  if (prev.status) {
    setText(prev.status, word);
    setAttr(prev.status, prev.statusAttrs ||= {}, "data-tone", tone);
  }

  if (prev.bar) {
    renderBar(
      prev.bar,
      { now: clamped, max: 100 },
      {
        label: data.playerName ? `${data.playerName} vs ${data.tankName || "Tank"}` : "Player vs tank",
        format: () => `${Math.round(pct)}%`,
        hit: false,
      },
    );
  }

  if (prev.meta) {
    const gap = playerThreat - tankThreat;
    const gapStr = gap >= 0 ? `+${formatCompact(gap)}` : `-${formatCompact(Math.abs(gap))}`;
    setText(
      prev.meta,
      `You: ${formatCompact(playerThreat)} · ${data.tankName || "Tank"}: ${formatCompact(tankThreat)} · Gap: ${gapStr}`,
    );
  }

  if (prev.top && Array.isArray(data.top)) {
    const live = new Set();
    for (let i = 0; i < data.top.length; i++) {
      const item = data.top[i];
      const key = String(item.id || item.name);
      live.add(key);
      let row = prev.topRows.get(key);
      if (!row) {
        const li = document.createElement("li");
        li.className = "sd-game-threat-top-row";
        li.dataset.key = key;
        const name = document.createElement("span");
        name.className = "sd-game-threat-top-name";
        const val = document.createElement("span");
        li.append(name, val);
        row = { li, name, val };
        prev.topRows.set(key, row);
      }
      if (item.who) row.name.style.setProperty("--who", item.who);
      setText(row.name, item.player ? `${item.name} (you)` : item.name);
      setText(row.val, `${formatCompact(item.value)} · ${Math.round((item.value / tankThreat) * 100)}%`);
      if (prev.top.children[i] !== row.li) prev.top.insertBefore(row.li, prev.top.children[i] || null);
    }
    for (const [key, row] of prev.topRows) {
      if (!live.has(key)) {
        row.li.remove();
        prev.topRows.delete(key);
      }
    }
  }
}

function ensureScoreState(host) {
  let state = SCORE_STATE.get(host);
  if (state) return state;
  state = {
    tbody: host.querySelector("tbody"),
    summary: host.querySelector(".sd-game-score-summary"),
    headers: [...host.querySelectorAll("th[data-sort]")],
    sortKey: "damage",
    sortDir: "desc",
    rows: new Map(),
    lastData: [],
    wired: false,
  };
  SCORE_STATE.set(host, state);
  return state;
}

function syncScoreHeaders(state) {
  for (const th of state.headers) {
    const active = th.dataset.sort === state.sortKey;
    th.setAttribute("aria-sort", active ? (state.sortDir === "asc" ? "ascending" : "descending") : "none");
  }
}

function sortScoreData(rows, key, dir) {
  const mult = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = a[key];
    const bv = b[key];
    if (typeof av === "string" || typeof bv === "string") {
      return String(av || "").localeCompare(String(bv || "")) * mult;
    }
    return ((Number(av) || 0) - (Number(bv) || 0)) * mult;
  });
}

export function initScoreboard(host) {
  if (!host) return;
  const state = ensureScoreState(host);
  if (state.wired) return;
  state.wired = true;
  syncScoreHeaders(state);

  for (const th of state.headers) {
    const trigger = th.querySelector("button") || th;
    trigger.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (!key) return;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
      } else {
        state.sortKey = key;
        state.sortDir = key === "name" || key === "role" ? "asc" : "desc";
      }
      syncScoreHeaders(state);
      if (state.lastData.length) renderScoreboard(host, state.lastData);
    });
  }
}

export function renderScoreboard(host, rows, options = {}) {
  if (!host || !Array.isArray(rows)) return;
  const state = ensureScoreState(host);
  if (!state.tbody) return;
  state.lastData = rows;

  const sorted = sortScoreData(rows, state.sortKey, state.sortDir);
  if (state.summary) {
    const deaths = rows.reduce((s, r) => s + (Number(r.deaths) || 0), 0);
    const ints = rows.reduce((s, r) => s + (Number(r.interrupts) || 0), 0);
    setText(
      state.summary,
      `${rows.length} raiders · ${deaths} deaths · ${ints} interrupts${options.elapsed ? ` · ${formatClock(options.elapsed)}` : ""}`,
    );
  }

  const live = new Set();
  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    const key = String(r.id);
    live.add(key);

    let entry = state.rows.get(key);
    if (!entry) {
      const tr = document.createElement("tr");
      tr.dataset.key = key;

      const nameTd = document.createElement("th");
      nameTd.scope = "row";
      const unitWrap = document.createElement("span");
      unitWrap.className = "sd-game-score-unit";
      const swatch = document.createElement("span");
      swatch.className = "sd-game-score-swatch";
      swatch.setAttribute("aria-hidden", "true");
      const nameText = document.createElement("span");
      unitWrap.append(swatch, nameText);
      nameTd.append(unitWrap);

      const roleTd = document.createElement("td");
      roleTd.className = "sd-game-score-role";
      const dmgTd = document.createElement("td");
      dmgTd.className = "sd-num font-data";
      const healTd = document.createElement("td");
      healTd.className = "sd-num font-data";
      const deathTd = document.createElement("td");
      deathTd.className = "sd-num font-data";
      const intTd = document.createElement("td");
      intTd.className = "sd-num font-data";

      tr.append(nameTd, roleTd, dmgTd, healTd, deathTd, intTd);
      entry = { tr, swatch, nameText, roleTd, dmgTd, healTd, deathTd, intTd };
      state.rows.set(key, entry);
    }

    if (r.who) entry.swatch.style.setProperty("--who", r.who);
    if (r.player) entry.tr.setAttribute("data-player", "true");
    else entry.tr.removeAttribute("data-player");

    setText(entry.nameText, r.player ? `${r.name} (you)` : r.name);
    setText(entry.roleTd, ROLE_LABELS[r.role] || "Damage");
    setText(entry.dmgTd, INT.format(Math.round(Number(r.damage) || 0)));
    setText(entry.healTd, INT.format(Math.round(Number(r.healing) || 0)));
    setText(entry.deathTd, String(Number(r.deaths) || 0));
    setText(entry.intTd, String(Number(r.interrupts) || 0));

    if (state.tbody.children[i] !== entry.tr) {
      state.tbody.insertBefore(entry.tr, state.tbody.children[i] || null);
    }
  }

  for (const [key, entry] of state.rows) {
    if (!live.has(key)) {
      entry.tr.remove();
      state.rows.delete(key);
    }
  }
}
