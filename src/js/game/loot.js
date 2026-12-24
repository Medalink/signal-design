import { flashGlow } from "../glow.js";

import { renderBar } from "./bar.js";

import { formatCurrencyText, renderCurrency, renderItem } from "./item-slot.js";

import { SLOT_LABEL, cap, ensureGlow, formatCd, popElement, reconcileList, reducedMotion } from "./item-shared.js";

const CRAFT_STATE = new WeakMap();
const ROLL_STATE = new WeakMap();

export function renderLoot(host, drops, now = 0) {
  if (!host) return;
  const list = host.querySelector(".sd-game-loot-list");
  const tpl = host.querySelector("template[data-loot-row]");
  reconcileList(
    list,
    tpl,
    drops,
    (item, i) => item.id || `drop-${i}`,
    (row, item) => {
      row.dataset.rarity = item.rarity || "common";
      const slot = row.querySelector(".sd-game-item");
      if (slot) renderItem(slot, item, now);
      const nameEl = row.querySelector(".sd-game-loot-name");
      if (nameEl && nameEl.textContent !== item.name) nameEl.textContent = item.name;
      const metaEl = row.querySelector(".sd-game-loot-meta");
      if (metaEl) {
        const meta = `${cap(item.rarity)} · ${SLOT_LABEL[item.slot] || cap(item.slot)} · Level ${item.level}`;
        if (metaEl.textContent !== meta) metaEl.textContent = meta;
      }
      const btn = row.querySelector("button[data-loot-take]");
      if (btn) btn.setAttribute("aria-label", `Take ${item.name}`);
    },
  );
  const countEl = host.querySelector("[data-loot-count]");
  if (countEl) {
    const txt = drops.length === 0 ? "All loot collected" : drops.length === 1 ? "1 item remaining" : `${drops.length} items remaining`;
    if (countEl.textContent !== txt) countEl.textContent = txt;
  }
  const allBtn = host.querySelector("[data-loot-all]");
  if (allBtn) allBtn.disabled = drops.length === 0;
}

export function renderLootRoll(host, state, now = 0) {
  if (!host || !state) return;
  let prev = ROLL_STATE.get(host);
  if (!prev) {
    prev = { won: false };
    ROLL_STATE.set(host, prev);
  }
  host.dataset.rarity = state.item.rarity || "common";
  const slot = host.querySelector(".sd-game-item");
  if (slot) renderItem(slot, state.item, now);
  const nameEl = host.querySelector(".sd-game-loot-name");
  if (nameEl && nameEl.textContent !== state.item.name) nameEl.textContent = state.item.name;
  const metaEl = host.querySelector(".sd-game-loot-meta");
  if (metaEl) {
    const meta = `${cap(state.item.rarity)} · ${SLOT_LABEL[state.item.slot] || cap(state.item.slot)} · Level ${state.item.level}`;
    if (metaEl.textContent !== meta) metaEl.textContent = meta;
  }

  const dur = Math.max(0.01, state.end - state.start);
  const rem = Math.max(0, state.end - now);
  const frac = state.resolved ? 0 : Math.min(1, rem / dur);
  const timer = host.querySelector(".sd-game-loot-roll-timer");
  if (timer) {
    timer.style.setProperty("--value", frac.toFixed(4));
    timer.dataset.tone = state.resolved ? "success" : rem < 3 ? "danger" : "accent";
  }
  const timeReadout = host.querySelector("[data-roll-time]");
  if (timeReadout) {
    const txt = state.resolved ? "Resolved" : `${rem.toFixed(1)} s`;
    if (timeReadout.textContent !== txt) timeReadout.textContent = txt;
  }

  for (const btn of host.querySelectorAll("[data-roll-choice]")) {
    const choice = btn.dataset.rollChoice;
    btn.setAttribute("aria-pressed", String(state.choice === choice));
    btn.disabled = state.resolved;
  }

  const resultsList = host.querySelector(".sd-game-loot-roll-results");
  const tpl = host.querySelector("template[data-roll-row]");
  const progress = state.resolved
    ? reducedMotion()
      ? 1
      : Math.min(1, Math.max(0, (now - (state.revealStart ?? now)) / 0.85))
    : 0;

  reconcileList(
    resultsList,
    tpl,
    state.resolved ? state.results : [],
    (entry) => entry.unit,
    (row, entry) => {
      const unitEl = row.querySelector("[data-roll-unit]");
      if (unitEl && unitEl.textContent !== entry.unit) unitEl.textContent = entry.unit;
      const badgeEl = row.querySelector("[data-roll-tag]");
      if (badgeEl) {
        badgeEl.textContent = entry.winner && progress >= 1 ? `${cap(entry.choice)} · Winner` : cap(entry.choice);
        badgeEl.dataset.tone = entry.winner && progress >= 1 ? "success" : entry.choice === "need" ? "accent" : entry.choice === "greed" ? "warning" : null;
      }
      const numEl = row.querySelector(".sd-game-loot-roll-num");
      if (numEl) {
        const display = entry.choice === "pass" ? "—" : String(Math.round(entry.roll * progress));
        if (numEl.textContent !== display) numEl.textContent = display;
      }
      if (entry.winner && progress >= 1) row.setAttribute("data-winner", "");
      else row.removeAttribute("data-winner");
    },
  );

  if (state.resolved && progress >= 1 && !prev.won) {
    prev.won = true;
    if (slot) {
      ensureGlow(slot);
      flashGlow(slot);
      popElement(slot);
    }
  } else if (!state.resolved) {
    prev.won = false;
  }
}

export function renderVendor(host, state, now = 0) {
  if (!host || !state) return;
  const purseEl = host.querySelector("[data-vendor-purse]");
  if (purseEl) renderCurrency(purseEl, state.purse, { showZero: true, label: "Purse" });

  for (const tab of host.querySelectorAll("[data-vendor-tab]")) {
    const active = tab.dataset.vendorTab === state.tab;
    tab.setAttribute("aria-selected", String(active));
  }
  const goodsPanel = host.querySelector("[data-vendor-panel='goods']");
  const buybackPanel = host.querySelector("[data-vendor-panel='buyback']");
  if (goodsPanel) goodsPanel.hidden = state.tab !== "goods";
  if (buybackPanel) buybackPanel.hidden = state.tab !== "buyback";

  const renderRows = (panel, list, mode) => {
    const ul = panel?.querySelector(".sd-game-vendor-list");
    const tpl = panel?.querySelector("template[data-vendor-row]");
    reconcileList(
      ul,
      tpl,
      list,
      (item, i) => `${mode}-${item.id}-${i}`,
      (row, item, i) => {
        row.dataset.rarity = item.rarity || "common";
        const slot = row.querySelector(".sd-game-item");
        if (slot) renderItem(slot, item, now);
        const nameEl = row.querySelector(".sd-game-loot-name");
        if (nameEl && nameEl.textContent !== item.name) nameEl.textContent = item.name;
        const metaEl = row.querySelector(".sd-game-loot-meta");
        if (metaEl) {
          const stockText = mode === "goods" && Number.isFinite(item.stock) ? ` · ${item.stock} left` : "";
          const meta = `${cap(item.rarity)} · Level ${item.level}${stockText}`;
          if (metaEl.textContent !== meta) metaEl.textContent = meta;
        }
        const priceVal = mode === "buyback" ? (item.soldPrice ?? item.price) : item.price;
        const priceEl = row.querySelector("[data-vendor-price]");
        const short = Math.max(0, Math.round((priceVal - state.purse) * 100) / 100);
        const affordable = short <= 0;
        if (priceEl) {
          renderCurrency(priceEl, priceVal, { animate: false, tone: affordable ? null : "danger" });
        }
        const reasonEl = row.querySelector(".sd-game-vendor-reason");
        const reasonId = `vendor-reason-${mode}-${i}`;
        if (reasonEl) {
          reasonEl.id = reasonId;
          const text = affordable ? "" : `Need ${formatCurrencyText(short)} more`;
          if (reasonEl.textContent !== text) reasonEl.textContent = text;
          reasonEl.hidden = affordable;
        }
        const btn = row.querySelector("button[data-vendor-action]");
        if (btn) {
          btn.textContent = mode === "buyback" ? "Buy back" : "Buy";
          btn.disabled = !affordable || (mode === "goods" && item.stock === 0);
          btn.setAttribute("aria-label", `${mode === "buyback" ? "Buy back" : "Buy"} ${item.name}`);
          if (!affordable) btn.setAttribute("aria-describedby", reasonId);
          else btn.removeAttribute("aria-describedby");
        }
      },
    );
  };

  renderRows(goodsPanel, state.goods, "goods");
  renderRows(buybackPanel, state.buyback, "buyback");
}

export function renderCraft(host, state, now = 0) {
  if (!host || !state) return;
  let prev = CRAFT_STATE.get(host);
  if (!prev) {
    prev = { lastCrafted: null };
    CRAFT_STATE.set(host, prev);
  }
  const recipeList = host.querySelector(".sd-game-craft-recipes");
  const rTpl = host.querySelector("template[data-craft-recipe]");
  reconcileList(
    recipeList,
    rTpl,
    state.recipes,
    (r) => r.id,
    (btn, r) => {
      btn.dataset.rarity = r.output.rarity;
      btn.setAttribute("aria-pressed", String(r.id === state.selectedId));
      const label = btn.querySelector("[data-recipe-name]");
      if (label && label.textContent !== r.output.name) label.textContent = r.output.name;
    },
  );

  const active = state.recipes.find((r) => r.id === state.selectedId) || state.recipes[0];
  if (!active) return;

  const outSlot = host.querySelector("[data-craft-output]");
  if (outSlot) renderItem(outSlot, active.output, now);
  const outName = host.querySelector("[data-craft-name]");
  if (outName) {
    outName.dataset.rarity = active.output.rarity;
    if (outName.textContent !== active.output.name) outName.textContent = active.output.name;
  }
  const outMeta = host.querySelector("[data-craft-meta]");
  if (outMeta) {
    const meta = `${cap(active.output.rarity)} · ${SLOT_LABEL[active.output.slot] || cap(active.output.slot)} · ${active.castTime.toFixed(1)} s cast`;
    if (outMeta.textContent !== meta) outMeta.textContent = meta;
  }

  let canCraft = true;
  const matList = host.querySelector(".sd-game-craft-mats");
  const mTpl = host.querySelector("template[data-craft-mat]");
  reconcileList(
    matList,
    mTpl,
    active.materials,
    (m) => m.id,
    (row, m) => {
      const ok = m.have >= m.need;
      if (!ok) canCraft = false;
      const dot = row.querySelector(".sd-dot");
      if (dot) dot.dataset.tone = ok ? "success" : "danger";
      const nameEl = row.querySelector("[data-mat-name]");
      if (nameEl && nameEl.textContent !== m.name) nameEl.textContent = m.name;
      const countEl = row.querySelector(".sd-game-craft-mat-count");
      if (countEl) {
        countEl.dataset.tone = ok ? "success" : "danger";
        const txt = `${m.have} / ${m.need}`;
        if (countEl.textContent !== txt) countEl.textContent = txt;
      }
    },
  );

  const castBar = host.querySelector("[data-craft-cast]");
  const casting = state.casting && now < state.casting.end;
  if (castBar) {
    castBar.hidden = !casting;
    if (casting) {
      const dur = Math.max(0.01, state.casting.end - state.casting.start);
      const frac = Math.min(1, Math.max(0, (now - state.casting.start) / dur));
      renderBar(castBar, { now: frac * 100, max: 100 }, {
        label: active.output.name,
        format: () => `${Math.max(0, state.casting.end - now).toFixed(1)} s`,
        hit: false,
      });
    }
  }

  const craftBtn = host.querySelector("[data-craft-action]");
  if (craftBtn) {
    craftBtn.disabled = !canCraft || Boolean(casting);
    craftBtn.textContent = casting ? "Crafting..." : "Craft";
  }
  const cancelBtn = host.querySelector("[data-craft-cancel]");
  if (cancelBtn) cancelBtn.hidden = !casting;

  const reasonEl = host.querySelector("[data-craft-reason]");
  if (reasonEl) {
    reasonEl.textContent = canCraft || casting ? "" : "Missing required materials";
    reasonEl.hidden = canCraft || Boolean(casting);
  }

  if (state.lastCraftedId && state.lastCraftedId !== prev.lastCrafted) {
    prev.lastCrafted = state.lastCraftedId;
    if (outSlot) {
      ensureGlow(outSlot);
      flashGlow(outSlot);
      popElement(outSlot);
    }
  }
}
