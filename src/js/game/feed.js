import { gameIcon } from "./icon.js";

import { showItemTooltip } from "./item-slot.js";

import { getTipOwner, hideTip, isTipPinned } from "./tip.js";

import { DEFAULT_FEED_CAP, DEFAULT_FEED_MS, cap, reducedMotion } from "./log-shared.js";

const FEED_STATE = new WeakMap();

function ensureFeedState(host) {
  let state = FEED_STATE.get(host);
  if (state) return state;
  state = {
    maxRows: Number(host.dataset.maxRows) || DEFAULT_FEED_CAP,
    durationMs: Number(host.dataset.durationMs) || DEFAULT_FEED_MS,
    timers: new WeakMap(),
    items: new WeakMap(),
    counts: new WeakMap(),
  };
  FEED_STATE.set(host, state);
  return state;
}

function removeFeedRow(row, state) {
  if (!row || !row.isConnected || row.dataset.leaving === "true") return;
  const timer = state.timers.get(row);
  if (timer) clearTimeout(timer);
  row.dataset.leaving = "true";
  const delay = reducedMotion() ? 0 : 160;
  setTimeout(() => {
    if (getTipOwner() === row) hideTip(row);
    row.remove();
  }, delay);
}

function scheduleFeedExpiry(row, state) {
  const prev = state.timers.get(row);
  if (prev) clearTimeout(prev);
  const timer = setTimeout(() => removeFeedRow(row, state), state.durationMs);
  state.timers.set(row, timer);
}

function popFeedCount(el) {
  if (!el || reducedMotion() || typeof el.animate !== "function") return;
  for (const a of el.getAnimations()) if (a.id === "sd-game-feed-pop") a.cancel();
  const anim = el.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.24)", offset: 0.4 }, { transform: "scale(1)" }],
    { duration: 220, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
  );
  anim.id = "sd-game-feed-pop";
}

export function clearFeed(host) {
  if (!host) return;
  const state = ensureFeedState(host);
  for (const row of [...host.children]) {
    const timer = state.timers.get(row);
    if (timer) clearTimeout(timer);
    if (getTipOwner() === row) hideTip(row);
    row.remove();
  }
}

export function spawnFeed(host, event, options = {}) {
  if (!host || !event) return null;
  const state = ensureFeedState(host);
  if (Number.isFinite(options.maxRows)) state.maxRows = Math.max(1, options.maxRows);
  if (Number.isFinite(options.durationMs)) state.durationMs = Math.max(800, options.durationMs);

  if (event.type === "loot" && event.item) {
    const item = event.item;
    const itemId = String(item.id || item.name);
    const existing = [...host.children].find(
      (el) => el.dataset.kind === "loot" && el.dataset.itemId === itemId && el.dataset.leaving !== "true",
    );
    if (existing) {
      const nextCount = (state.counts.get(existing) || 1) + Math.max(1, item.count || 1);
      state.counts.set(existing, nextCount);
      const countEl = existing.querySelector(".sd-game-feed-count");
      if (countEl) {
        countEl.textContent = `×${nextCount}`;
        popFeedCount(countEl);
      }
      scheduleFeedExpiry(existing, state);
      return existing;
    }

    const row = document.createElement("button");
    row.type = "button";
    row.className = "sd-game-feed-row";
    row.dataset.kind = "loot";
    row.dataset.itemId = itemId;
    row.dataset.rarity = item.rarity || "common";

    const icon = document.createElement("span");
    icon.className = "sd-game-feed-icon";
    icon.innerHTML = gameIcon(item.icon ?? 601);

    const body = document.createElement("span");
    body.className = "sd-game-feed-body";
    const title = document.createElement("span");
    title.className = "sd-game-feed-title";
    title.textContent = item.name;
    const meta = document.createElement("span");
    meta.className = "sd-game-feed-meta";
    meta.textContent = cap(item.rarity || "common");
    body.append(title, meta);

    const initCount = Math.max(1, item.count || 1);
    const countEl = document.createElement("span");
    countEl.className = "sd-game-feed-count";
    countEl.textContent = initCount > 1 ? `×${initCount}` : "";
    state.counts.set(row, initCount);
    state.items.set(row, item);

    row.append(icon, body, countEl);
    row.addEventListener("pointerenter", (ev) => {
      if (ev.pointerType === "mouse") showItemTooltip(row, item, { mode: "hover", side: "top", align: "start", offset: 8 });
    });
    row.addEventListener("pointerleave", () => {
      if (!isTipPinned(row)) hideTip(row);
    });
    row.addEventListener("focus", () => showItemTooltip(row, item, { mode: "focus", side: "top", align: "start", offset: 8 }));
    row.addEventListener("blur", () => {
      if (!isTipPinned(row)) hideTip(row);
    });
    row.addEventListener("click", () => {
      if (isTipPinned(row)) hideTip(row);
      else showItemTooltip(row, item, { mode: "click", side: "top", align: "start", offset: 8 });
    });

    host.append(row);
    scheduleFeedExpiry(row, state);
    while (host.querySelectorAll('.sd-game-feed-row:not([data-leaving="true"])').length > state.maxRows) {
      const oldest = host.querySelector('.sd-game-feed-row:not([data-leaving="true"])');
      if (!oldest) break;
      removeFeedRow(oldest, state);
    }
    while (host.children.length > state.maxRows * 2) {
      const first = host.firstElementChild;
      if (!first) break;
      const timer = state.timers.get(first);
      if (timer) clearTimeout(timer);
      first.remove();
    }
    return row;
  }

  if (event.type === "kill" || event.type === "death") {
    const row = document.createElement("div");
    row.className = "sd-game-feed-row";
    row.dataset.kind = "kill";
    row.dataset.school = event.school || "blood";
    row.setAttribute("role", "status");

    const body = document.createElement("span");
    body.className = "sd-game-feed-body";
    const who = document.createElement("span");
    who.className = "sd-game-feed-who";
    if (event.who) who.style.setProperty("--who", event.who);
    who.textContent = event.source || "Foundry";
    const verb = document.createElement("span");
    verb.className = "sd-game-feed-meta";
    verb.textContent = "defeated";
    const victim = document.createElement("span");
    victim.className = "sd-game-feed-title";
    victim.textContent = event.target || event.unit || "Unknown";
    body.append(who, verb, victim);

    if (event.ability) {
      const withWord = document.createElement("span");
      withWord.className = "sd-game-feed-meta";
      withWord.textContent = "with";
      const ab = document.createElement("span");
      ab.className = "sd-game-feed-ability";
      ab.textContent = event.ability;
      body.append(withWord, ab);
    }

    row.append(body);
    host.append(row);
    scheduleFeedExpiry(row, state);
    while (host.querySelectorAll('.sd-game-feed-row:not([data-leaving="true"])').length > state.maxRows) {
      const oldest = host.querySelector('.sd-game-feed-row:not([data-leaving="true"])');
      if (!oldest) break;
      removeFeedRow(oldest, state);
    }
    while (host.children.length > state.maxRows * 2) {
      const first = host.firstElementChild;
      if (!first) break;
      const timer = state.timers.get(first);
      if (timer) clearTimeout(timer);
      first.remove();
    }
    return row;
  }

  return null;
}
