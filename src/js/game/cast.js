import { gameIcon } from "./icon.js";

const CAST_STATE = new WeakMap();
const CAST_FLASH_ANIMS = new WeakMap();
const CAST_HIT_ANIMS = new WeakMap();
const CAST_TRAIL_ANIMS = new WeakMap();
const INTERRUPT_HOLD = 0.6;
const DONE_HOLD = 0.28;
const LEAVE_DURATION = 0.12;
const LOCK_SVG = `<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true"><rect x="2.5" y="5.5" width="7" height="5"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5"/></svg>`;

const clamp01 = (n) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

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

function flashCast(el, duration = 260) {
  if (reducedMotion() || typeof el.animate !== "function") return;
  const prevAnim = CAST_FLASH_ANIMS.get(el);
  if (prevAnim) prevAnim.cancel();
  const anim = el.animate(
    [{ "--_cast-flash": 1 }, { "--_cast-flash": 0 }],
    { duration, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
  );
  anim.id = "sd-game-cast-flash";
  CAST_FLASH_ANIMS.set(el, anim);
}

function playCastHit(el) {
  if (reducedMotion() || typeof el.animate !== "function") return;
  const prevAnim = CAST_HIT_ANIMS.get(el);
  if (prevAnim) prevAnim.cancel();
  const duration = parseFloat(getComputedStyle(el).getPropertyValue("--sd-game-motion-hit")) || 160;
  const anim = el.animate(
    [
      { transform: "translateX(0)", filter: "brightness(1)" },
      { transform: "translateX(2px)", filter: "brightness(1.55)", offset: 0.18 },
      { transform: "translateX(-2px)", filter: "brightness(1.25)", offset: 0.45 },
      { transform: "translateX(1px)", filter: "brightness(1.08)", offset: 0.75 },
      { transform: "translateX(0)", filter: "brightness(1)" },
    ],
    { duration, easing: "linear" },
  );
  anim.id = "sd-game-hit";
  CAST_HIT_ANIMS.set(el, anim);
}

function ensureStructure(el) {
  let iconWrap = el.querySelector(":scope > .sd-game-cast-icon");
  if (!iconWrap) {
    iconWrap = document.createElement("span");
    iconWrap.className = "sd-game-cast-icon";
    iconWrap.setAttribute("aria-hidden", "true");
    el.prepend(iconWrap);
  }
  let body = el.querySelector(":scope > .sd-game-cast-body");
  if (!body) {
    body = document.createElement("span");
    body.className = "sd-game-cast-body";
    el.append(body);
  }
  let lock = body.querySelector(":scope > .sd-game-cast-lock");
  if (!lock) {
    lock = document.createElement("span");
    lock.className = "sd-game-cast-lock";
    lock.setAttribute("aria-hidden", "true");
    lock.innerHTML = LOCK_SVG;
    body.prepend(lock);
  }
  let nameEl = body.querySelector(":scope > .sd-game-cast-name");
  if (!nameEl) {
    nameEl = document.createElement("span");
    nameEl.className = "sd-game-cast-name";
    body.append(nameEl);
  }
  let timeEl = body.querySelector(":scope > .sd-game-cast-time");
  if (!timeEl) {
    timeEl = document.createElement("span");
    timeEl.className = "sd-game-cast-time";
    body.append(timeEl);
  }
  return { iconWrap, body, lock, nameEl, timeEl };
}

function setIcon(iconWrap, prev, seed, school) {
  const key = `${school}:${seed}`;
  if (prev.iconKey === key) return;
  iconWrap.innerHTML = gameIcon(seed, school);
  prev.iconKey = key;
}

function resetTrail(body, value) {
  const prevAnim = CAST_TRAIL_ANIMS.get(body);
  if (prevAnim) {
    prevAnim.cancel();
    CAST_TRAIL_ANIMS.delete(body);
  }
  const str = value.toFixed(4);
  if (body.style.getPropertyValue("--_cast-trail") !== str) {
    body.style.setProperty("--_cast-trail", str);
  }
}

function animateTrail(body, fromValue, toValue) {
  const from = clamp01(fromValue);
  const to = clamp01(toValue);
  body.style.setProperty("--_cast-trail", to.toFixed(4));
  if (reducedMotion() || typeof body.animate !== "function" || from <= to + 0.005) return;
  const prevAnim = CAST_TRAIL_ANIMS.get(body);
  if (prevAnim) prevAnim.cancel();
  const style = getComputedStyle(body);
  const hold = parseFloat(style.getPropertyValue("--sd-game-motion-trail-hold")) || 240;
  const drain = parseFloat(style.getPropertyValue("--sd-game-motion-trail")) || 620;
  const total = hold + drain;
  const anim = body.animate(
    [
      { "--_cast-trail": from, easing: "linear" },
      { "--_cast-trail": from, offset: hold / total, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      { "--_cast-trail": to },
    ],
    { duration: total, easing: "linear" },
  );
  anim.id = "sd-game-cast-trail";
  CAST_TRAIL_ANIMS.set(body, anim);
}

export function renderCast(el, cast, now = 0, options = {}) {
  if (!el) return;
  let prev = CAST_STATE.get(el);
  if (!prev) {
    prev = {
      iconKey: "",
      castKey: "",
      state: "idle",
      value: 0,
      end: 0,
      holdUntil: -Infinity,
      leaveUntil: -Infinity,
      trailUntil: -Infinity,
      heldCast: null,
      interruptedBy: "",
    };
    CAST_STATE.set(el, prev);
  }

  const parts = ensureStructure(el);
  const holdMode = Boolean(options.hold) || el.hasAttribute("data-hold");

  let active = cast;
  let derivedState = cast?.state ?? "idle";

  if (!cast && prev.heldCast && now < prev.leaveUntil && !holdMode) {
    active = prev.heldCast;
    derivedState = now < prev.holdUntil ? prev.heldCast.state : "leaving";
  } else if (!cast) {
    prev.heldCast = null;
    prev.castKey = "";
    prev.value = 0;
    setAttr(el, prev, "data-state", "idle");
    setAttr(el, prev, "data-channel", null);
    setAttr(el, prev, "data-interruptible", null);
    setAttr(el, prev, "aria-valuenow", "0");
    setAttr(el, prev, "aria-label", el.dataset.idleLabel || "No cast");
    setAttr(el, prev, "aria-hidden", "true");
    setProp(el, prev, "--value", "0");
    if (parts.nameEl.textContent !== "") parts.nameEl.textContent = "";
    if (parts.timeEl.textContent !== "") parts.timeEl.textContent = "";
    prev.state = "idle";
    return;
  }

  const castKey = `${active.name}:${active.start}`;
  const isNewCast = castKey !== prev.castKey;
  const dur = Math.max(0.001, active.end - active.start);
  const rem = Math.max(0, active.end - now);
  const rawElapsed = clamp01((now - active.start) / dur);
  const fraction = active.channel ? clamp01(rem / dur) : rawElapsed;
  const queueWindow = options.queueWindow ?? (active.channel ? 0.16 : 0.16);
  const ticks = active.channel ? (options.ticks ?? active.ticks ?? 3) : 0;
  const by = active.interruptedBy || options.interruptedBy || (isNewCast ? "" : prev.interruptedBy);

  setAttr(el, prev, "aria-hidden", null);
  setAttr(el, prev, "data-school", active.school);
  setAttr(el, prev, "data-channel", active.channel ? "" : null);
  setAttr(el, prev, "data-interruptible", active.interruptible ? "true" : "false");
  setProp(el, prev, "--ticks", String(Math.max(0, Math.round(ticks))));
  setProp(el, prev, "--queue-window", String(clamp01(queueWindow)));
  setIcon(parts.iconWrap, prev, active.icon, active.school);

  if (derivedState === "interrupted") {
    const enteringInterrupt = prev.state !== "interrupted" || isNewCast;
    if (enteringInterrupt) {
      prev.heldCast = { ...active, state: "interrupted", interruptedBy: by };
      prev.interruptedBy = by;
      prev.holdUntil = now + INTERRUPT_HOLD;
      prev.leaveUntil = now + INTERRUPT_HOLD + LEAVE_DURATION;
      playCastHit(el);
      flashCast(el, 220);
    }
    setAttr(el, prev, "data-state", "interrupted");
    setProp(el, prev, "--value", fraction.toFixed(4));
    resetTrail(parts.body, fraction);
    const labelText = by ? `Interrupted · ${by}` : "Interrupted";
    if (parts.nameEl.textContent !== labelText) parts.nameEl.textContent = labelText;
    if (parts.timeEl.textContent !== "") parts.timeEl.textContent = "";
    setAttr(el, prev, "aria-valuenow", String(Math.round(fraction * 100)));
    setAttr(el, prev, "aria-label", by ? `${active.name}, interrupted by ${by}` : `${active.name}, interrupted`);
    prev.state = "interrupted";
    prev.castKey = castKey;
    prev.value = fraction;
    prev.end = active.end;
    return;
  }

  if (derivedState === "done") {
    const enteringDone = prev.state !== "done" || isNewCast;
    const doneVal = active.channel ? 0 : 1;
    if (enteringDone) {
      prev.heldCast = { ...active, state: "done" };
      prev.holdUntil = now + DONE_HOLD;
      prev.leaveUntil = now + DONE_HOLD + LEAVE_DURATION;
      flashCast(el, 320);
    }
    setAttr(el, prev, "data-state", "done");
    setProp(el, prev, "--value", doneVal.toFixed(4));
    resetTrail(parts.body, doneVal);
    if (parts.nameEl.textContent !== active.name) parts.nameEl.textContent = active.name;
    if (parts.timeEl.textContent !== "0.0 s") parts.timeEl.textContent = "0.0 s";
    setAttr(el, prev, "aria-valuenow", String(active.channel ? 0 : 100));
    setAttr(el, prev, "aria-label", `${active.name}, complete`);
    prev.state = "done";
    prev.castKey = castKey;
    prev.value = doneVal;
    prev.end = active.end;
    return;
  }

  if (derivedState === "leaving") {
    setAttr(el, prev, "data-state", "leaving");
    prev.state = "leaving";
    return;
  }

  const pushedBack = !isNewCast && prev.state === "casting" && (
    active.end > prev.end + 0.05 ||
    (!active.channel && fraction < prev.value - 0.015)
  );
  if (isNewCast || prev.state !== "casting") {
    prev.interruptedBy = "";
    prev.trailUntil = -Infinity;
    resetTrail(parts.body, fraction);
  } else if (pushedBack) {
    animateTrail(parts.body, prev.value, fraction);
    prev.trailUntil = now + 0.86;
    playCastHit(el);
  } else if (now >= prev.trailUntil) {
    parts.body.style.setProperty("--_cast-trail", fraction.toFixed(4));
  }

  setAttr(el, prev, "data-state", "casting");
  setProp(el, prev, "--value", fraction.toFixed(4));

  if (parts.nameEl.textContent !== active.name) parts.nameEl.textContent = active.name;
  const timeText = `${rem.toFixed(1)} s`;
  if (parts.timeEl.textContent !== timeText) parts.timeEl.textContent = timeText;

  const mode = active.channel ? "channeling" : "casting";
  const lockNote = active.interruptible ? "" : ", uninterruptible";
  setAttr(el, prev, "aria-valuenow", String(Math.round(fraction * 100)));
  setAttr(el, prev, "aria-label", `${active.name}, ${mode}${lockNote}, ${rem.toFixed(1)} seconds left`);

  prev.state = "casting";
  prev.castKey = castKey;
  prev.value = fraction;
  prev.end = active.end;
  prev.now = now;
}

export function triggerCastPushback(el, amount = 0.2) {
  if (!el) return;
  const prev = CAST_STATE.get(el);
  const parts = ensureStructure(el);
  if (prev) {
    const next = clamp01(prev.value - Math.max(0.05, amount));
    animateTrail(parts.body, prev.value, next);
    prev.trailUntil = (prev.now ?? 0) + 0.86;
    el.style.setProperty("--value", next.toFixed(4));
    prev.value = next;
  }
  playCastHit(el);
}
