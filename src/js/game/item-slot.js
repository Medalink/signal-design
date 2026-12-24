import { flashGlow } from "../glow.js";

import { gameIcon } from "./icon.js";

import { hideTip, showTip } from "./tip.js";

import { FORMAT, RARITY_SCHOOL, SLOT_LABEL, cap, ensureGlow, ensureSurface, formatCd, popElement, reducedMotion, setAttr, setProp } from "./item-shared.js";

const ITEM_STATE = new WeakMap();
const CURRENCY_STATE = new WeakMap();

export function currencyToSilver(value) {
  if (typeof value === "number") return Number.isFinite(value) ? Math.max(0, value) : 0;
  if (!value || typeof value !== "object") return 0;
  const g = Number(value.gold) || 0;
  const s = Number(value.silver) || 0;
  const c = Number(value.copper) || 0;
  return Math.max(0, g * 100 + s + c / 100);
}

export function splitCurrency(value) {
  if (value && typeof value === "object") {
    const totalCopper = Math.max(0, Math.round((Number(value.gold) || 0) * 10000 + (Number(value.silver) || 0) * 100 + (Number(value.copper) || 0)));
    return {
      gold: Math.floor(totalCopper / 10000),
      silver: Math.floor((totalCopper % 10000) / 100),
      copper: totalCopper % 100,
    };
  }
  const totalCopper = Math.max(0, Math.round(currencyToSilver(value) * 100));
  return {
    gold: Math.floor(totalCopper / 10000),
    silver: Math.floor((totalCopper % 10000) / 100),
    copper: totalCopper % 100,
  };
}

export function formatCurrencyText(value) {
  const { gold, silver, copper } = splitCurrency(value);
  const parts = [];
  if (gold > 0) parts.push(`${FORMAT.format(gold)} gold`);
  if (silver > 0 || (gold > 0 && copper > 0)) parts.push(`${silver} silver`);
  if (copper > 0 || parts.length === 0) parts.push(`${copper} copper`);
  return parts.join(", ");
}

function writeCurrencyParts(el, parts, showZero) {
  const list = [
    ["gold", parts.gold, "g"],
    ["silver", parts.silver, "s"],
    ["copper", parts.copper, "c"],
  ].filter(([coin, amount]) => {
    if (showZero) return true;
    if (coin === "gold") return amount > 0;
    if (coin === "silver") return amount > 0 || (parts.gold === 0 && parts.copper === 0);
    return amount > 0;
  });
  const sig = list.map(([coin, amount]) => `${coin}:${amount}`).join("|");
  if (el.dataset.currencySig === sig) return;
  el.dataset.currencySig = sig;
  const nodes = list.map(([coin, amount, suffix]) => {
    const part = document.createElement("span");
    part.className = "sd-game-currency-part";
    const mark = document.createElement("span");
    mark.className = "sd-game-currency-mark";
    mark.dataset.coin = coin;
    mark.setAttribute("aria-hidden", "true");
    const num = document.createElement("span");
    num.textContent = `${FORMAT.format(amount)}${suffix}`;
    part.append(mark, num);
    return part;
  });
  el.replaceChildren(...nodes);
}

export function renderCurrency(el, value, options = {}) {
  if (!el) return;
  const target = Math.max(0, Math.round(currencyToSilver(value) * 100));
  const showZero = Boolean(options.showZero);
  let state = CURRENCY_STATE.get(el);
  if (!state) {
    state = { current: target, raf: 0, flashTimer: 0 };
    CURRENCY_STATE.set(el, state);
    el.classList.add("sd-game-currency");
  }

  const label = options.label ? `${options.label}: ${formatCurrencyText(value)}` : formatCurrencyText(value);
  if (el.getAttribute("aria-label") !== label) el.setAttribute("aria-label", label);

  if (options.tone) {
    el.dataset.tone = options.tone;
  } else if (state.flashTimer === 0 && target === state.current) {
    el.removeAttribute("data-tone");
  }

  const shouldAnimate = options.animate !== false && !reducedMotion() && state.current !== target && typeof requestAnimationFrame === "function";
  if (!shouldAnimate) {
    if (state.raf) {
      cancelAnimationFrame(state.raf);
      state.raf = 0;
    }
    state.current = target;
    writeCurrencyParts(el, splitCurrency(target / 100), showZero);
    return;
  }

  const from = state.current;
  const delta = target - from;
  if (!options.tone) {
    el.dataset.tone = delta > 0 ? "success" : "danger";
    clearTimeout(state.flashTimer);
    state.flashTimer = window.setTimeout(() => {
      state.flashTimer = 0;
      if (!options.tone) el.removeAttribute("data-tone");
    }, 460);
  }
  if (state.raf) cancelAnimationFrame(state.raf);
  const started = performance.now();
  const duration = 380;

  const step = (now) => {
    const t = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = Math.round(from + delta * eased);
    state.current = val;
    writeCurrencyParts(el, splitCurrency(val / 100), showZero);
    if (t < 1) {
      state.raf = requestAnimationFrame(step);
    } else {
      state.raf = 0;
      state.current = target;
    }
  };
  state.raf = requestAnimationFrame(step);
}

function syncMark(el, name, present) {
  let mark = el.querySelector(`:scope > .sd-game-item-mark[data-mark="${name}"]`);
  if (present && !mark) {
    mark = document.createElement("span");
    mark.className = "sd-game-item-mark";
    mark.dataset.mark = name;
    mark.setAttribute("aria-hidden", "true");
    el.append(mark);
  } else if (!present && mark) {
    mark.remove();
  }
}

export function renderItem(el, item, now = 0) {
  if (!el) return;
  let prev = ITEM_STATE.get(el);
  if (!prev) {
    prev = { iconKey: "", cdActive: false };
    ITEM_STATE.set(el, prev);
  }

  ensureSurface(el);

  if (!item) {
    setAttr(el, prev, "data-empty", "");
    setAttr(el, prev, "data-rarity", null);
    setAttr(el, prev, "data-state", null);
    setAttr(el, prev, "data-new", null);
    setAttr(el, prev, "data-bound", null);
    setAttr(el, prev, "data-equipped", null);
    setAttr(el, prev, "data-upgrade", null);
    setProp(el, prev, "--cooldown", "0");
    setAttr(el, prev, "aria-label", el.dataset.slotLabel ? `Empty ${el.dataset.slotLabel.toLowerCase()} slot` : "Empty slot");
    syncMark(el, "new", false);
    syncMark(el, "bound", false);
    syncMark(el, "equipped", false);
    syncMark(el, "upgrade", false);
    const timeEl = el.querySelector(":scope > .sd-game-item-time");
    if (timeEl && timeEl.textContent) timeEl.textContent = "";
    const countEl = el.querySelector(":scope > .sd-game-item-count");
    if (countEl && countEl.textContent) countEl.textContent = "";
    prev.iconKey = "";
    prev.cdActive = false;
    return;
  }

  const rarity = item.rarity || "common";
  const school = item.school || RARITY_SCHOOL[rarity] || "physical";
  const cd = item.cooldown;
  const cdRem = cd ? Math.max(0, cd.end - now) : 0;
  const cdDur = cd ? Math.max(0.001, cd.end - cd.start) : 1;
  const cdFrac = cdRem > 0 ? Math.min(1, cdRem / cdDur) : 0;
  const cooling = cdFrac > 0;

  setAttr(el, prev, "data-empty", null);
  setAttr(el, prev, "data-rarity", rarity);
  setAttr(el, prev, "data-state", cooling ? "cooling" : "ready");
  setAttr(el, prev, "data-new", item.isNew ? "" : null);
  setAttr(el, prev, "data-bound", item.bound ? "" : null);
  setAttr(el, prev, "data-equipped", item.equipped ? "" : null);
  setAttr(el, prev, "data-upgrade", item.upgrade ? "" : null);
  setProp(el, prev, "--cooldown", cdFrac.toFixed(4));

  const flags = [];
  if (item.isNew) flags.push("new");
  if (item.bound) flags.push("bound");
  if (item.equipped) flags.push("equipped");
  if (item.upgrade) flags.push("upgrade");
  if (cooling && item.count > 1) flags.push(`${formatCd(cdRem)} ${item.count}`);
  else if (item.count > 1) flags.push(`${item.count}`);
  else if (cooling) flags.push(`${formatCd(cdRem)} s`);
  const slotName = item.type || SLOT_LABEL[item.slot] || cap(item.slot);
  const label = [item.name, rarity, slotName, item.level ? `item level ${item.level}` : "", ...flags]
    .filter(Boolean)
    .join(", ");
  setAttr(el, prev, "aria-label", label);

  const iconKey = `${school}:${item.icon}`;
  if (prev.iconKey !== iconKey) {
    const oldIcon = el.querySelector(":scope > .sd-game-icon");
    const template = document.createElement("template");
    template.innerHTML = gameIcon(item.icon, school);
    const nextIcon = template.content.firstElementChild;
    if (oldIcon) oldIcon.replaceWith(nextIcon);
    else el.querySelector(":scope > .sd-game-item-surface")?.after(nextIcon) || el.prepend(nextIcon);
    prev.iconKey = iconKey;
  }

  syncMark(el, "new", Boolean(item.isNew));
  syncMark(el, "bound", Boolean(item.bound));
  syncMark(el, "equipped", Boolean(item.equipped));
  syncMark(el, "upgrade", Boolean(item.upgrade));

  let timeEl = el.querySelector(":scope > .sd-game-item-time");
  if (!timeEl) {
    timeEl = document.createElement("span");
    timeEl.className = "sd-game-item-time";
    el.append(" ", timeEl);
  }
  if (!timeEl.hasAttribute("aria-hidden")) timeEl.setAttribute("aria-hidden", "true");
  const timeText = cooling ? formatCd(cdRem) : "";
  if (timeEl.textContent !== timeText) timeEl.textContent = timeText;

  let countEl = el.querySelector(":scope > .sd-game-item-count");
  if (!countEl) {
    countEl = document.createElement("span");
    countEl.className = "sd-game-item-count sd-count";
    el.append(" ", countEl);
  }
  if (timeEl.nextSibling === countEl) timeEl.after(" ");
  if (!countEl.hasAttribute("aria-hidden")) countEl.setAttribute("aria-hidden", "true");
  const countText = item.count > 1 ? String(item.count) : "";
  if (countEl.textContent !== countText) countEl.textContent = countText;

  if (prev.cdActive && !cooling) {
    ensureGlow(el);
    flashGlow(el);
    popElement(el.querySelector(":scope > .sd-game-icon"));
  }
  prev.cdActive = cooling;
}

export function compareStats(item, equipped) {
  const stats = item?.stats || [];
  const otherMap = new Map();
  for (const s of equipped?.stats || []) otherMap.set(s.name, s.value);
  const result = [];
  const seen = new Set();
  for (const s of stats) {
    seen.add(s.name);
    const prev = otherMap.get(s.name) ?? 0;
    result.push({ name: s.name, value: s.value, delta: s.value - prev });
  }
  for (const s of equipped?.stats || []) {
    if (!seen.has(s.name)) {
      result.push({ name: s.name, value: 0, delta: -s.value });
    }
  }
  return result;
}

function buildTipCard(item, options = {}) {
  const card = document.createElement("div");
  card.className = "sd-game-tooltip sd-game-tip";
  card.dataset.rarity = item.rarity || "common";

  if (options.context) {
    const ctx = document.createElement("p");
    ctx.className = "sd-game-tip-context";
    ctx.textContent = options.context;
    card.append(ctx);
  }

  const head = document.createElement("div");
  head.className = "sd-game-tip-head";
  const name = document.createElement("span");
  name.className = "sd-game-tip-name";
  name.textContent = item.name;
  const rarity = document.createElement("span");
  rarity.className = "sd-game-tip-rarity";
  rarity.textContent = cap(item.rarity || "common");
  head.append(name, rarity);
  card.append(head);

  const meta = document.createElement("div");
  meta.className = "sd-game-tip-meta";
  const type = document.createElement("span");
  type.textContent = item.type || SLOT_LABEL[item.slot] || cap(item.slot);
  const ilvl = document.createElement("span");
  ilvl.className = "sd-game-tip-ilvl";
  ilvl.textContent = item.level ? `Item level ${item.level}` : "";
  meta.append(type, ilvl);
  card.append(meta);

  if (options.compare || options.replacesText) {
    const rep = document.createElement("p");
    rep.className = "sd-game-tip-replaces";
    rep.textContent = options.replacesText || `Replaces ${options.compare.name}`;
    card.append(rep);
  }

  const tags = [];
  if (item.isNew) tags.push(["New", "accent"]);
  if (item.bound) tags.push(["Bound", null]);
  if (item.equipped) tags.push(["Equipped", null]);
  if (item.upgrade) tags.push(["Upgrade", "success"]);
  if (tags.length) {
    const row = document.createElement("div");
    row.className = "sd-game-tip-tags";
    for (const [text, tone] of tags) {
      const badge = document.createElement("span");
      badge.className = "sd-badge";
      if (tone) badge.dataset.tone = tone;
      badge.textContent = text;
      row.append(badge);
    }
    card.append(row);
  }

  const compared = options.compare ? compareStats(item, options.compare) : (item.stats || []).map((s) => ({ ...s, delta: null }));
  if (compared.length) {
    const ul = document.createElement("ul");
    ul.className = "sd-game-tip-stats";
    for (const stat of compared) {
      const li = document.createElement("li");
      li.className = "sd-game-tip-stat";
      const label = document.createElement("span");
      label.textContent = stat.name;
      const nums = document.createElement("span");
      nums.className = "sd-game-tip-stat-nums";
      const val = document.createElement("span");
      val.textContent = stat.value > 0 ? `+${stat.value}` : String(stat.value);
      nums.append(val);
      if (stat.delta !== null && options.compare) {
        const d = document.createElement("span");
        d.className = "sd-game-tip-delta";
        d.dataset.sign = stat.delta > 0 ? "up" : stat.delta < 0 ? "down" : "flat";
        d.textContent = stat.delta > 0 ? `(+${stat.delta})` : stat.delta < 0 ? `(\u2212${Math.abs(stat.delta)})` : "(0)";
        nums.append(d);
      }
      li.append(label, nums);
      ul.append(li);
    }
    card.append(ul);
  }

  if (item.text) {
    const text = document.createElement("p");
    text.className = "sd-game-tip-text";
    text.textContent = item.text;
    card.append(text);
  }

  if (item.requirement) {
    const req = document.createElement("p");
    req.className = "sd-game-tip-req";
    if (!item.requirement.met) {
      req.dataset.tone = "danger";
      const dot = document.createElement("span");
      dot.className = "sd-dot";
      dot.dataset.tone = "danger";
      dot.setAttribute("aria-hidden", "true");
      req.append(dot);
    }
    req.append(document.createTextNode(item.requirement.label));
    card.append(req);
  }

  if (item.price > 0 || options.hint) {
    const foot = document.createElement("div");
    foot.className = "sd-game-tip-foot";
    if (item.price > 0) {
      const priceEl = document.createElement("span");
      renderCurrency(priceEl, item.price, { animate: false, label: "Value" });
      foot.append(priceEl);
    }
    if (options.hint) {
      const hint = document.createElement("span");
      hint.textContent = options.hint;
      foot.append(hint);
    }
    card.append(foot);
  }

  return card;
}

export function renderItemTooltip(el, item, options = {}) {
  if (!el) return;
  if (!item) {
    el.replaceChildren();
    return;
  }
  const primary = buildTipCard(item, options);
  if (options.compare) {
    const wrap = document.createElement("div");
    wrap.className = "sd-game-tip-compare";
    const worn = buildTipCard(options.compare, { context: "Equipped" });
    wrap.append(primary, worn);
    el.replaceChildren(wrap);
    return;
  }
  el.replaceChildren(primary);
}

export function hideItemTooltip() {
  hideTip();
}

export function showItemTooltip(anchor, item, options = {}) {
  if (!anchor || !item) return;
  const opts = typeof options === "string" ? { mode: options } : options;
  if (opts.compare) {
    showTip(
      anchor,
      [buildTipCard(item, opts), buildTipCard(opts.compare, { context: "Equipped" })],
      {
        id: "sd-game-item-tip-pop",
        className: "sd-game-tip-compare",
        bare: true,
        side: opts.side ?? "right",
        align: opts.align ?? "start",
        offset: opts.offset ?? 10,
        mode: opts.mode ?? "hover",
      },
    );
    return;
  }
  const inner = buildTipCard(item, opts);
  showTip(anchor, [...inner.childNodes], {
    id: "sd-game-item-tip-pop",
    className: "sd-game-tip",
    attrs: { "data-rarity": item.rarity || "common" },
    side: opts.side ?? "right",
    align: opts.align ?? "start",
    offset: opts.offset ?? 10,
    mode: opts.mode ?? "hover",
  });
}
