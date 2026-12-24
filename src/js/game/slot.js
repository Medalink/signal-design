import { flashGlow } from "../glow.js";
import { gameIcon } from "./icon.js";
import { getTipOwner, hideTip, showTip } from "./tip.js";

const SLOT_STATE = new WeakMap();
const SLOT_ABILITY = new WeakMap();
const SLOT_POP_ANIMS = new WeakMap();

let barsWired = false;

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");

function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function setProp(el, prev, key, value) {
  if (prev[key] !== value) {
    el.style.setProperty(key, value);
    prev[key] = value;
  }
}

function setAttr(el, prev, key, value) {
  if (prev[key] !== value) {
    if (value == null) el.removeAttribute(key);
    else el.setAttribute(key, value);
    prev[key] = value;
  }
}

function ensureGlow(el) {
  let glow = el.querySelector(":scope > .sd-glow");
  if (!glow) {
    glow = document.createElement("span");
    glow.className = "sd-glow";
    glow.setAttribute("aria-hidden", "true");
    el.append(glow);
  }
  return glow;
}

function popIcon(el) {
  if (reducedMotion()) return;
  const icon = el.querySelector(":scope > .sd-game-icon");
  if (!icon || typeof icon.animate !== "function") return;
  const prevAnim = SLOT_POP_ANIMS.get(icon);
  if (prevAnim) prevAnim.cancel();
  const style = getComputedStyle(el);
  const duration = parseFloat(style.getPropertyValue("--sd-game-motion-pop")) || 260;
  const easing = style.getPropertyValue("--sd-game-ease-pop").trim() || "cubic-bezier(0.34, 1.56, 0.64, 1)";
  const anim = icon.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.22)", offset: 0.45 }, { transform: "scale(1)" }],
    { duration, easing },
  );
  anim.id = "sd-game-pop";
  SLOT_POP_ANIMS.set(icon, anim);
}

function formatCd(seconds) {
  if (seconds <= 0) return "";
  if (seconds < 1) return seconds.toFixed(1);
  return String(Math.ceil(seconds));
}

function normKey(key) {
  return String(key || "").trim().toLowerCase().replace(/\s+/g, "");
}

function eventKey(event) {
  const parts = [];
  if (event.ctrlKey) parts.push("ctrl");
  if (event.altKey) parts.push("alt");
  if (event.shiftKey && event.key.length > 1) parts.push("shift");
  else if (event.shiftKey && /^[a-z0-9]$/i.test(event.key) && event.key === event.key.toUpperCase()) parts.push("shift");
  const k = event.key === " " ? "space" : event.key.toLowerCase();
  parts.push(k);
  return parts.join("+");
}

function formatAbilityTip(ability) {
  const cost = ability.cost ? `${ability.cost.amount} ${cap(ability.cost.kind)}` : "No cost";
  const cast = ability.castTime > 0 ? `${ability.castTime} s cast` : "Instant";
  const cd = ability.cooldown > 0 ? `${ability.cooldown} s cooldown` : "No cooldown";
  const range = ability.range > 0 ? `${ability.range} m range` : "Melee";
  return { cost, cast, cd, range };
}

export function hideSlotTooltip() {
  hideTip();
}

function showSlotTooltip(slot, mode = "hover") {
  const ability = SLOT_ABILITY.get(slot);
  if (!ability) return;
  const { cost, cast, cd, range } = formatAbilityTip(ability);
  const head = document.createElement("div");
  head.className = "sd-game-slot-tip-head";
  const name = document.createElement("span");
  name.className = "sd-game-slot-tip-name";
  name.textContent = ability.name;
  const school = document.createElement("span");
  school.className = "sd-game-slot-tip-school";
  school.textContent = cap(ability.school);
  head.append(name, school);

  const meta = document.createElement("div");
  meta.className = "sd-game-slot-tip-meta";
  for (const text of [cost, range, cast, cd]) {
    const cell = document.createElement("span");
    cell.textContent = text;
    meta.append(cell);
  }

  const body = document.createElement("p");
  body.className = "sd-game-slot-tip-body";
  body.textContent = ability.text;

  showTip(slot, [head, meta, body], {
    id: "sd-game-slot-tip",
    className: "sd-game-slot-tip",
    attrs: { "data-school": ability.school },
    side: "top",
    align: "center",
    offset: 8,
    mode,
  });
}

export function setSlotTooltip(el, ability) {
  if (!el) return;
  if (ability) SLOT_ABILITY.set(el, ability);
  else SLOT_ABILITY.delete(el);
}

export function renderSlot(el, slot, now = 0) {
  if (!el || !slot?.ability) return;
  const { ability, cooldown, gcd, charges, usable, proc, active } = slot;
  SLOT_ABILITY.set(el, ability);

  let prev = SLOT_STATE.get(el);
  if (!prev) {
    prev = { iconKey: "", cdActive: false };
    SLOT_STATE.set(el, prev);
  }

  const cdRem = cooldown ? Math.max(0, cooldown.end - now) : 0;
  const cdDur = cooldown ? Math.max(0.001, cooldown.end - cooldown.start) : 1;
  const cdFrac = cdRem > 0 ? Math.min(1, cdRem / cdDur) : 0;

  const gcdRem = gcd ? Math.max(0, gcd.end - now) : 0;
  const gcdDur = gcd ? Math.max(0.001, gcd.end - gcd.start) : 1;
  const gcdFrac = gcdRem > 0 ? Math.min(1, gcdRem / gcdDur) : 0;

  const cooling = cdFrac > 0;
  const maxCharges = Math.max(1, ability.charges || 1);
  const recharging = maxCharges > 1 && charges > 0 && cooling;

  setAttr(el, prev, "data-school", ability.school);
  setAttr(el, prev, "data-cost", ability.cost?.kind ?? null);
  setAttr(el, prev, "data-state", cooling ? "cooling" : "ready");
  setAttr(el, prev, "data-recharging", recharging ? "" : null);
  setAttr(el, prev, "data-usable", usable && usable !== "yes" ? usable : null);
  setAttr(el, prev, "data-proc", proc ? "" : null);
  setAttr(el, prev, "aria-pressed", String(Boolean(active)));
  setAttr(el, prev, "aria-disabled", usable === "dead" ? "true" : null);
  setProp(el, prev, "--cooldown", cdFrac > 0 ? cdFrac.toFixed(3) : "0");
  setProp(el, prev, "--gcd", gcdFrac > 0 ? gcdFrac.toFixed(3) : "0");

  const statusNote = usable === "dead" ? ", unavailable" : usable === "range" ? ", out of range" : usable === "resource" ? ", insufficient resource" : recharging ? `, recharging ${formatCd(cdRem)} s` : cooling ? `, ${formatCd(cdRem)} s` : proc ? ", ready proc" : "";
  const timeText = cooling && !recharging ? formatCd(cdRem) : "";
  const countText = maxCharges > 1 ? String(Math.max(0, charges)) : "";
  const label = cooling && !recharging
    ? `${ability.name}, key ${ability.key} ${timeText}${countText ? ` ${countText}` : ""}${statusNote}`
    : `${ability.name}, key ${ability.key}${countText ? ` ${countText}` : ""}${statusNote}`;
  setAttr(el, prev, "aria-label", label);

  const iconKey = `${ability.school}:${ability.icon}`;
  if (prev.iconKey !== iconKey) {
    const oldIcon = el.querySelector(":scope > .sd-game-icon");
    const template = document.createElement("template");
    template.innerHTML = gameIcon(ability.icon, ability.school);
    const nextIcon = template.content.firstElementChild;
    if (oldIcon) oldIcon.replaceWith(nextIcon);
    else el.prepend(nextIcon);
    prev.iconKey = iconKey;
  }

  let keyEl = el.querySelector(":scope > .sd-game-slot-key");
  if (!keyEl && ability.key) {
    keyEl = document.createElement("kbd");
    keyEl.className = "sd-game-slot-key";
    el.append(keyEl);
  }
  if (keyEl) {
    if (!keyEl.hasAttribute("aria-hidden")) keyEl.setAttribute("aria-hidden", "true");
    if (keyEl.textContent !== ability.key) keyEl.textContent = ability.key;
  }

  let timeEl = el.querySelector(":scope > .sd-game-slot-time");
  if (!timeEl) {
    timeEl = document.createElement("span");
    timeEl.className = "sd-game-slot-time";
    el.append(" ", timeEl);
  }
  if (keyEl && keyEl.nextSibling === timeEl) keyEl.after(" ");
  if (!timeEl.hasAttribute("aria-hidden")) timeEl.setAttribute("aria-hidden", "true");
  if (timeEl.textContent !== timeText) timeEl.textContent = timeText;

  let countEl = el.querySelector(":scope > .sd-game-slot-count");
  if (!countEl) {
    countEl = document.createElement("span");
    countEl.className = "sd-game-slot-count sd-count";
    el.append(" ", countEl);
  }
  if (timeEl.nextSibling === countEl) timeEl.after(" ");
  if (!countEl.hasAttribute("aria-hidden")) countEl.setAttribute("aria-hidden", "true");
  if (countEl.textContent !== countText) countEl.textContent = countText;

  if (proc) ensureGlow(el);

  if (prev.cdActive && !cooling && !recharging) {
    ensureGlow(el);
    flashGlow(el);
    popIcon(el);
  } else if (prev.cdActive && !cooling && recharging) {
    ensureGlow(el);
    flashGlow(el);
  }
  prev.cdActive = cooling;
}

function barSlots(bar) {
  return [...bar.querySelectorAll(".sd-game-slot")].filter((el) => !el.hidden);
}

function syncRoving(bar) {
  const slots = barSlots(bar);
  if (!slots.length) return;
  const active = slots.find((s) => s.tabIndex === 0) ?? slots[0];
  for (const s of slots) s.tabIndex = s === active ? 0 : -1;
}

function onBarKeydown(event) {
  const slot = event.target.closest?.(".sd-game-slot");
  if (!slot) return;
  const bar = slot.closest(".sd-game-actionbar");
  if (!bar) return;
  const slots = barSlots(bar);
  const idx = slots.indexOf(slot);
  if (idx < 0) return;

  if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
    event.preventDefault();
    let next = idx;
    const vertical = bar.dataset.layout === "vertical";
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = slots.length - 1;
    else if (event.key === "ArrowRight") next = (idx + 1) % slots.length;
    else if (event.key === "ArrowLeft") next = (idx - 1 + slots.length) % slots.length;
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (vertical) {
        next = event.key === "ArrowDown" ? (idx + 1) % slots.length : (idx - 1 + slots.length) % slots.length;
      } else {
        const curRect = slot.getBoundingClientRect();
        const dir = event.key === "ArrowDown" ? 1 : -1;
        const candidates = slots
          .map((s, i) => ({ s, i, r: s.getBoundingClientRect() }))
          .filter(({ r }) => (dir > 0 ? r.top > curRect.bottom - 4 : r.bottom < curRect.top + 4));
        if (candidates.length) {
          candidates.sort((a, b) => {
            const dy = Math.abs(a.r.top - curRect.top) - Math.abs(b.r.top - curRect.top);
            if (Math.abs(dy) > 4) return dy;
            return Math.abs(a.r.left - curRect.left) - Math.abs(b.r.left - curRect.left);
          });
          next = candidates[0].i;
        }
      }
    }
    const target = slots[next];
    if (target) {
      for (const s of slots) s.tabIndex = s === target ? 0 : -1;
      target.focus({ preventScroll: true });
    }
    return;
  }

  if (event.key === "Enter" || event.key === " " || event.repeat || event.metaKey) return;
  const combo = eventKey(event);
  const matched = slots.find((s) => {
    const ab = SLOT_ABILITY.get(s);
    const key = ab?.key ?? s.querySelector(".sd-game-slot-key")?.textContent;
    return normKey(key) === combo;
  });
  if (matched) {
    event.preventDefault();
    for (const s of slots) s.tabIndex = s === matched ? 0 : -1;
    matched.click();
    ensureGlow(matched);
    flashGlow(matched);
  }
}

export function initActionBars() {
  if (typeof document === "undefined") return;
  for (const bar of document.querySelectorAll(".sd-game-actionbar")) syncRoving(bar);
  if (barsWired) return;
  barsWired = true;
  document.addEventListener("keydown", onBarKeydown);
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const slot = event.target.closest?.(".sd-game-slot");
    if (slot) showSlotTooltip(slot, "hover");
    else if (getTipOwner()?.classList?.contains("sd-game-slot")) hideTip();
  });
  document.addEventListener("pointerout", (event) => {
    const owner = getTipOwner();
    if (owner?.classList?.contains("sd-game-slot") && !owner.contains(event.relatedTarget)) hideTip(owner);
  });
  document.addEventListener("focusin", (event) => {
    const slot = event.target.closest?.(".sd-game-slot");
    if (slot && slot.matches(":focus-visible")) showSlotTooltip(slot, "focus");
    const bar = slot?.closest(".sd-game-actionbar");
    if (bar && slot) for (const s of barSlots(bar)) s.tabIndex = s === slot ? 0 : -1;
  });
  document.addEventListener("focusout", (event) => {
    const owner = getTipOwner();
    if (owner?.classList?.contains("sd-game-slot") && !owner.contains(event.relatedTarget)) hideTip(owner);
  });
}
