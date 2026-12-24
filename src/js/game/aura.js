import { gameIcon } from "./icon.js";
import { getTipElement, getTipOwner, hideTip, showTip } from "./tip.js";

const AURA_STATE = new WeakMap();
const AURA_DATA = new WeakMap();
const HOST_STATE = new WeakMap();
const AURA_FLASH_ANIMS = new WeakMap();
const AURA_POP_ANIMS = new WeakMap();
const AURA_MOVE_ANIMS = new WeakMap();

let aurasWired = false;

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

export function formatAuraTime(seconds) {
  if (!Number.isFinite(seconds)) return "";
  if (seconds <= 0) return "0.0";
  if (seconds >= 3600) return `${Math.ceil(seconds / 3600)}h`;
  if (seconds >= 60) return `${Math.ceil(seconds / 60)}m`;
  if (seconds < 10) return seconds.toFixed(1);
  return String(Math.ceil(seconds));
}

function formatTipDuration(aura, now) {
  if (!Number.isFinite(aura.end)) return "Permanent";
  const rem = Math.max(0, aura.end - now);
  return `${rem.toFixed(1)} s`;
}

function ensureFlash(el) {
  let flash = el.querySelector(":scope > .sd-game-aura-flash");
  if (!flash) {
    flash = document.createElement("span");
    flash.className = "sd-game-aura-flash";
    flash.setAttribute("aria-hidden", "true");
    el.append(flash);
  }
  return flash;
}

function flashAuraEdge(el) {
  if (reducedMotion() || typeof el.animate !== "function") return;
  const flash = ensureFlash(el);
  const prevAnim = AURA_FLASH_ANIMS.get(flash);
  if (prevAnim) prevAnim.cancel();
  const anim = flash.animate(
    [{ "--_aura-flash": 1 }, { "--_aura-flash": 0 }],
    { duration: 280, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
  );
  anim.id = "sd-game-aura-flash";
  AURA_FLASH_ANIMS.set(flash, anim);
}

function popStacks(el) {
  if (reducedMotion() || typeof el.animate !== "function") return;
  const prevAnim = AURA_POP_ANIMS.get(el);
  if (prevAnim) prevAnim.cancel();
  const style = getComputedStyle(el);
  const duration = parseFloat(style.getPropertyValue("--sd-game-motion-pop")) || 260;
  const easing = style.getPropertyValue("--sd-game-ease-pop").trim() || "cubic-bezier(0.34, 1.56, 0.64, 1)";
  const anim = el.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.38)", offset: 0.45 }, { transform: "scale(1)" }],
    { duration, easing },
  );
  anim.id = "sd-game-pop";
  AURA_POP_ANIMS.set(el, anim);
}

function isRemovable(aura, host, options) {
  if (!aura.dispel) return false;
  if (typeof options?.canDispel === "function") return Boolean(options.canDispel(aura));
  if (Array.isArray(options?.canDispel)) return options.canDispel.includes(aura.dispel);
  const attr = host?.dataset?.canDispel;
  if (!attr) return false;
  return attr.split(/\s+/).includes(aura.dispel);
}

export function hideAuraTooltip() {
  hideTip();
}

function updateOpenTooltip(el, aura, now) {
  const tipEl = getTipElement(el);
  if (!tipEl) return;
  const timeEl = tipEl.querySelector(".sd-game-aura-tip-time");
  const next = formatTipDuration(aura, now);
  if (timeEl && timeEl.textContent !== next) timeEl.textContent = next;
}

function showAuraTooltip(el, mode = "hover") {
  const entry = AURA_DATA.get(el);
  if (!entry) return;
  const { aura, now, removable } = entry;

  const head = document.createElement("div");
  head.className = "sd-game-aura-tip-head";
  const name = document.createElement("span");
  name.className = "sd-game-aura-tip-name";
  name.textContent = aura.name;
  const time = document.createElement("span");
  time.className = "sd-game-aura-tip-time";
  time.textContent = formatTipDuration(aura, now);
  head.append(name, time);

  const meta = document.createElement("div");
  meta.className = "sd-game-aura-tip-meta";
  const parts = [aura.harmful ? "Harmful" : "Helpful", cap(aura.school)];
  if (aura.dispel) parts.push(cap(aura.dispel));
  if (removable) parts.push("Removable");
  if (aura.stacks > 1) parts.push(`${aura.stacks} stacks`);
  for (const text of parts) {
    const span = document.createElement("span");
    span.textContent = text;
    meta.append(span);
  }

  const content = [head, meta];
  if (aura.text) {
    const body = document.createElement("p");
    body.className = "sd-game-aura-tip-body";
    body.textContent = aura.text;
    content.push(body);
  }

  showTip(el, content, {
    id: "sd-game-aura-tip",
    className: "sd-game-aura-tip",
    attrs: { "data-school": aura.school },
    side: "top",
    align: "start",
    offset: 8,
    mode,
  });
}

export function renderAura(el, aura, now = 0, options = {}) {
  if (!el || !aura) return;
  let prev = AURA_STATE.get(el);
  if (!prev) {
    prev = {
      iconKey: "",
      stacks: aura.stacks || 1,
      start: aura.start,
      end: aura.end,
      leaving: false,
      entering: false,
    };
    AURA_STATE.set(el, prev);
  }

  const host = options.host ?? el.closest?.(".sd-game-auras");
  const removable = options.removable ?? isRemovable(aura, host, options);
  const permanent = !Number.isFinite(aura.end);
  const dur = permanent ? 1 : Math.max(0.001, aura.end - aura.start);
  const rem = permanent ? Infinity : Math.max(0, aura.end - now);
  const frac = permanent ? 0 : Math.min(1, Math.max(0, rem / dur));
  const expiring = !permanent && rem > 0 && rem <= 3;

  const refreshed = aura.start > prev.start + 0.001 || (Number.isFinite(aura.end) && Number.isFinite(prev.end) && aura.end > prev.end + 0.05);
  const stacksNow = Math.max(1, Number(aura.stacks) || 1);
  const gainedStack = stacksNow > prev.stacks;

  AURA_DATA.set(el, { aura, now, removable });

  setAttr(el, prev, "data-key", aura.id);
  setAttr(el, prev, "data-school", aura.school);
  setAttr(el, prev, "data-harmful", aura.harmful ? "true" : null);
  setAttr(el, prev, "data-dispel", aura.dispel ?? null);
  setAttr(el, prev, "data-removable", removable ? "" : null);
  setAttr(el, prev, "tabindex", removable ? "0" : null);
  setAttr(el, prev, "data-permanent", permanent ? "" : null);
  if (options.size) setAttr(el, prev, "data-size", options.size);
  if (!prev.leaving) {
    const state = prev.entering ? "entering" : expiring ? "expiring" : "active";
    setAttr(el, prev, "data-state", state);
  }
  setProp(el, prev, "--cooldown", frac.toFixed(4));

  const timeLabel = permanent ? "permanent" : `${rem.toFixed(1)} s remaining`;
  const kindLabel = aura.harmful ? "harmful debuff" : "helpful buff";
  const dispelLabel = aura.dispel ? `, ${aura.dispel}${removable ? ", removable" : ""}` : "";
  const stackLabel = stacksNow > 1 ? `, ${stacksNow} stacks` : "";
  setAttr(el, prev, "aria-label", `${aura.name}, ${kindLabel}${dispelLabel}${stackLabel}, ${timeLabel}`);

  const iconKey = `${aura.school}:${aura.icon}`;
  if (prev.iconKey !== iconKey) {
    const oldIcon = el.querySelector(":scope > .sd-game-icon");
    const tpl = document.createElement("template");
    tpl.innerHTML = gameIcon(aura.icon, aura.school);
    const nextIcon = tpl.content.firstElementChild;
    if (oldIcon) oldIcon.replaceWith(nextIcon);
    else el.prepend(nextIcon);
    prev.iconKey = iconKey;
  }

  let timeEl = el.querySelector(":scope > .sd-game-aura-time");
  if (!timeEl) {
    timeEl = document.createElement("span");
    timeEl.className = "sd-game-aura-time sd-count";
    el.append(timeEl);
  }
  const timeText = permanent ? "" : formatAuraTime(rem);
  if (timeEl.textContent !== timeText) timeEl.textContent = timeText;

  let stacksEl = el.querySelector(":scope > .sd-game-aura-stacks");
  if (!stacksEl) {
    stacksEl = document.createElement("span");
    stacksEl.className = "sd-game-aura-stacks sd-count";
    el.append(stacksEl);
  }
  const stackText = stacksNow > 1 ? String(stacksNow) : "";
  if (stacksEl.textContent !== stackText) stacksEl.textContent = stackText;

  if (gainedStack) popStacks(stacksEl);
  if (refreshed) flashAuraEdge(el);
  if (getTipOwner() === el) updateOpenTooltip(el, aura, now);

  prev.stacks = stacksNow;
  prev.start = aura.start;
  prev.end = aura.end;
}

function sortAuras(auras, now) {
  return [...auras].sort((a, b) => {
    const ra = Number.isFinite(a.end) ? Math.max(0, a.end - now) : Infinity;
    const rb = Number.isFinite(b.end) ? Math.max(0, b.end - now) : Infinity;
    if (ra !== rb) {
      if (Math.abs(ra - rb) > 0.001) return ra - rb;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

function createFromTemplate(host) {
  const tpl = host.querySelector(":scope > template");
  if (tpl?.content?.firstElementChild) {
    return tpl.content.firstElementChild.cloneNode(true);
  }
  const el = document.createElement("div");
  el.className = "sd-game-aura";
  el.setAttribute("role", "listitem");
  return el;
}

function playEnter(el) {
  const state = AURA_STATE.get(el);
  if (reducedMotion()) return;
  if (state) state.entering = true;
  el.setAttribute("data-state", "entering");
  const done = () => {
    if (state) state.entering = false;
    if (el.getAttribute("data-state") === "entering") {
      const entry = AURA_DATA.get(el);
      const expiring = entry && Number.isFinite(entry.aura.end) && entry.aura.end - entry.now <= 3;
      el.setAttribute("data-state", expiring ? "expiring" : "active");
    }
  };
  el.addEventListener("animationend", done, { once: true });
}

function leaveElement(el, host, hostRect, elRect) {
  hideTip(el);
  if (reducedMotion()) {
    el.remove();
    return;
  }
  const state = AURA_STATE.get(el);
  if (state?.leaving) return;
  if (state) state.leaving = true;
  el.style.left = `${Math.round(elRect.left - hostRect.left)}px`;
  el.style.top = `${Math.round(elRect.top - hostRect.top)}px`;
  el.style.width = `${Math.round(elRect.width)}px`;
  el.style.height = `${Math.round(elRect.height)}px`;
  el.removeAttribute("data-key");
  el.setAttribute("aria-hidden", "true");
  el.setAttribute("data-state", "leaving");
  const cleanup = () => el.remove();
  el.addEventListener("animationend", cleanup, { once: true });
  setTimeout(cleanup, 260);
}

export function renderAuras(host, auras, now = 0, options = {}) {
  if (!host) return;
  const list = Array.isArray(auras) ? auras : [];
  let hstate = HOST_STATE.get(host);
  if (!hstate) {
    hstate = { keysSig: "" };
    HOST_STATE.set(host, hstate);
  }

  const sorted = sortAuras(list, now);
  const nextSig = sorted.map((a) => a.id).join("\0");
  const structural = nextSig !== hstate.keysSig;

  const existing = new Map();
  const prevRects = new Map();
  const hostRect = structural ? host.getBoundingClientRect() : null;

  for (const child of host.children) {
    if (child.tagName === "TEMPLATE") continue;
    const key = child.dataset?.key;
    if (!key) continue;
    existing.set(key, child);
    if (structural) prevRects.set(key, child.getBoundingClientRect());
  }

  const nextKeys = new Set(sorted.map((a) => a.id));
  for (const [key, el] of existing) {
    if (!nextKeys.has(key)) {
      const rect = prevRects.get(key) ?? el.getBoundingClientRect();
      leaveElement(el, host, hostRect, rect);
      existing.delete(key);
    }
  }

  if (structural) {
    const newNodes = [];
    let cursor = host.firstElementChild;
    while (cursor && cursor.tagName === "TEMPLATE") cursor = cursor.nextElementSibling;
    for (const aura of sorted) {
      let el = existing.get(aura.id);
      if (!el) {
        el = createFromTemplate(host);
        el.dataset.key = aura.id;
        newNodes.push(el);
      }
      renderAura(el, aura, now, { ...options, host });
      while (cursor && cursor.getAttribute("data-state") === "leaving") cursor = cursor.nextElementSibling;
      if (el !== cursor) {
        host.insertBefore(el, cursor);
      } else {
        cursor = cursor.nextElementSibling;
      }
    }
    for (const el of newNodes) {
      playEnter(el);
    }
    if (!reducedMotion() && prevRects.size > 0) {
      const moveDur = parseFloat(getComputedStyle(host).getPropertyValue("--sd-motion-move")) || 200;
      const moveEase = getComputedStyle(host).getPropertyValue("--sd-ease-move").trim() || "cubic-bezier(0.2, 0.8, 0.2, 1)";
      for (const [key, prevRect] of prevRects) {
        const el = existing.get(key);
        if (!el || typeof el.animate !== "function") continue;
        const nextRect = el.getBoundingClientRect();
        const dx = prevRect.left - nextRect.left;
        const dy = prevRect.top - nextRect.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          const prevAnim = AURA_MOVE_ANIMS.get(el);
          if (prevAnim) prevAnim.cancel();
          const anim = el.animate(
            [
              { transform: `translate(${dx}px, ${dy}px)` },
              { transform: "translate(0px, 0px)" },
            ],
            { duration: moveDur, easing: moveEase },
          );
          anim.id = "sd-game-aura-move";
          AURA_MOVE_ANIMS.set(el, anim);
        }
      }
    }
    hstate.keysSig = nextSig;
  } else {
    for (const aura of sorted) {
      const el = existing.get(aura.id);
      if (el) renderAura(el, aura, now, { ...options, host });
    }
  }
}

export function initAuras() {
  if (typeof document === "undefined" || aurasWired) return;
  aurasWired = true;
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const aura = event.target.closest?.(".sd-game-aura");
    if (aura && aura.getAttribute("data-state") !== "leaving") showAuraTooltip(aura, "hover");
    else if (getTipOwner()?.classList?.contains("sd-game-aura")) hideTip();
  });
  document.addEventListener("pointerout", (event) => {
    const owner = getTipOwner();
    if (owner?.classList?.contains("sd-game-aura") && !owner.contains(event.relatedTarget)) hideTip(owner);
  });
  document.addEventListener("focusin", (event) => {
    const aura = event.target.closest?.(".sd-game-aura");
    if (aura && aura.getAttribute("data-state") !== "leaving") showAuraTooltip(aura, "focus");
  });
  document.addEventListener("focusout", (event) => {
    const owner = getTipOwner();
    if (owner?.classList?.contains("sd-game-aura") && !owner.contains(event.relatedTarget)) hideTip(owner);
  });
}
