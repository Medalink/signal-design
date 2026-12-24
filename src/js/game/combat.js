import { flashGlow } from "../glow.js";
import { mountParticles } from "../particles.js";
import { renderBar } from "./bar.js";
import { gameIcon } from "./icon.js";

const FLOAT_STATES = new WeakMap();
const ALERT_STATES = new WeakMap();
const VIGNETTE_STATES = new WeakMap();
const PIP_STATES = new WeakMap();
const DIR_STATES = new WeakMap();
const CONTROL_STATES = new WeakMap();
const ERROR_STATES = new WeakMap();
const RECAP_STATES = new WeakMap();
const LEVEL_STATES = new WeakMap();

const DEFAULT_MAX_FLOATS = 24;
const DEFAULT_MERGE_WINDOW = 0.55;
const FLOAT_LIFE_NORMAL = 1.1;
const FLOAT_LIFE_CRIT = 1.3;
const MAX_ACTIVE_ALERTS = 2;
const MAX_DIRECTIONS = 6;
const MAX_RECAP_HITS = 5;

const FLOAT_MARGIN_X = 6;
const FLOAT_MARGIN_Y = 4;
const FLOAT_PAD_EDGE = 8;
const COMBAT_ANIMS = new WeakMap();

function cancelAnim(el) {
  const prev = COMBAT_ANIMS.get(el);
  if (prev) prev.cancel();
}

const MISS_LABELS = {
  miss: "Miss",
  dodge: "Dodge",
  parry: "Parry",
  immune: "Immune",
};

const REFUSAL_LABELS = {
  range: "Out of range",
  cooldown: "Ability is on cooldown",
  dead: "You are dead",
  casting: "Already casting",
};

const FORMAT_INT = new Intl.NumberFormat("en-US");

const clamp = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);

function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function nowSeconds() {
  return performance.now() / 1000;
}

export function formatCompactNumber(value) {
  const n = Math.abs(Number(value) || 0);
  if (n >= 1000000) return `${(n / 1000000).toFixed(n >= 10000000 ? 1 : 2)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k`;
  return String(Math.round(n));
}

function restartAnimation(el) {
  if (!el) return;
  if (typeof el.getAnimations === "function") {
    const anims = el.getAnimations();
    for (let i = 0; i < anims.length; i++) {
      anims[i].cancel();
      anims[i].play();
    }
    return;
  }
  el.style.animationName = "none";
  void el.offsetWidth;
  el.style.animationName = "";
}

function getFloatState(layer, maxPool) {
  let st = FLOAT_STATES.get(layer);
  if (!st) {
    st = {
      active: [],
      free: [],
      peak: 0,
      merged: 0,
      maxPool: maxPool ?? DEFAULT_MAX_FLOATS,
      seq: 0,
    };
    FLOAT_STATES.set(layer, st);
  }
  if (Number.isFinite(maxPool) && maxPool > 0) st.maxPool = maxPool;
  return st;
}

function makeFloatEntry(st) {
  const el = document.createElement("span");
  el.className = "sd-game-float";
  const inner = document.createElement("span");
  inner.className = "sd-game-float-inner";
  const val = document.createElement("span");
  val.className = "sd-game-float-value";
  const abs = document.createElement("span");
  abs.className = "sd-game-float-abs";
  const count = document.createElement("span");
  count.className = "sd-game-float-count";
  inner.append(val, abs, count);
  el.append(inner);

  const entry = {
    el,
    inner,
    val,
    abs,
    count,
    active: false,
    unitKey: "",
    mergeKey: "",
    kind: "damage",
    school: "physical",
    crit: false,
    amount: 0,
    absorbed: 0,
    hits: 1,
    x: 0,
    y: 0,
    boxL: 0,
    boxR: 0,
    boxT: 0,
    boxB: 0,
    halfW: 32,
    h: 26,
    lane: 0,
    bornAt: 0,
    expiresAt: 0,
    seq: 0,
    timerId: 0,
  };

  inner.addEventListener("animationend", () => {
    if (entry.active) releaseFloatEntry(st, entry);
  });

  return entry;
}

function releaseFloatEntry(st, entry) {
  if (!entry.active) return;
  entry.active = false;
  if (entry.timerId) {
    clearTimeout(entry.timerId);
    entry.timerId = 0;
  }
  entry.el.removeAttribute("data-active");
  if (entry.el.parentNode) entry.el.remove();
  const idx = st.active.indexOf(entry);
  if (idx >= 0) st.active.splice(idx, 1);
  st.free.push(entry);
}

function estimateHalfWidth(text, absorbed, hits, crit) {
  const extra = (absorbed > 0 ? 9 : 0) + (hits > 1 ? 3 : 0);
  const chars = (text ? text.length : 4) + extra;
  const perChar = crit ? 14 : 10;
  return Math.max(28, Math.round(chars * perChar * 0.55) + 8);
}

function measureSweptExtents(entry, crit) {
  const w = Math.max(24, entry.inner.offsetWidth || estimateHalfWidth(entry.val.textContent, entry.absorbed, entry.hits, crit) * 2);
  const h = Math.max(16, entry.inner.offsetHeight || (crit ? 30 : 20));
  const scale = crit ? 1.24 : 1.0;
  const rise = crit ? 38 : 32;
  const halfW = (w * scale) * 0.5 + FLOAT_MARGIN_X;
  const topExt = h * (1 + (scale - 1) * 0.5) + rise + FLOAT_MARGIN_Y;
  const botExt = h * (0.08 + (scale - 1) * 0.5) + FLOAT_MARGIN_Y;
  return { halfW, topExt, botExt, h };
}

function overlapsAny(active, skip, l, r, t, b) {
  for (let i = 0; i < active.length; i++) {
    const item = active[i];
    if (item === skip) continue;
    if (l < item.boxR && r > item.boxL && t < item.boxB && b > item.boxT) return true;
  }
  return false;
}

function pickLanePosition(active, skip, baseX, baseY, ext, layerW, layerH) {
  const { halfW, topExt, botExt } = ext;
  const minX = Math.min(layerW * 0.5, halfW + FLOAT_PAD_EDGE);
  const maxX = Math.max(minX, layerW - halfW - FLOAT_PAD_EDGE);
  const minY = Math.min(layerH - FLOAT_PAD_EDGE, topExt + FLOAT_PAD_EDGE);
  const maxY = Math.max(minY, layerH - botExt - FLOAT_PAD_EDGE);
  const anchorX = clamp(baseX, minX, maxX);
  const anchorY = clamp(baseY, minY, maxY);

  const check = (cx, cy) => {
    const l = cx - halfW;
    const r = cx + halfW;
    const t = cy - topExt;
    const b = cy + botExt;
    return !overlapsAny(active, skip, l, r, t, b);
  };

  if (check(anchorX, anchorY)) return { x: anchorX, y: anchorY, lane: 0 };

  const stepX = Math.max(44, Math.round(halfW * 0.9));
  const stepY = Math.max(42, Math.round((topExt + botExt) * 0.52));
  const maxRings = 8;
  for (let ring = 1; ring <= maxRings; ring++) {
    const candidates = [];
    for (let ry = -ring; ry <= ring; ry++) {
      for (let rx = -ring; rx <= ring; rx++) {
        if (Math.max(Math.abs(rx), Math.abs(ry)) !== ring) continue;
        const cx = clamp(anchorX + rx * stepX, minX, maxX);
        const cy = clamp(anchorY + ry * stepY, minY, maxY);
        const dist2 = (cx - anchorX) * (cx - anchorX) + (cy - anchorY) * (cy - anchorY) * 1.15;
        candidates.push({ cx, cy, dist2 });
      }
    }
    candidates.sort((a, b) => a.dist2 - b.dist2);
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (check(c.cx, c.cy)) return { x: c.cx, y: c.cy, lane: ring };
    }
  }

  return null;
}

function writeFloatText(entry, text, absorbed, hits) {
  if (entry.val.textContent !== text) entry.val.textContent = text;
  const absText = absorbed > 0 ? `(${formatCompactNumber(absorbed)} abs)` : "";
  if (entry.abs.textContent !== absText) entry.abs.textContent = absText;
  const countText = hits > 1 ? `×${hits}` : "";
  if (entry.count.textContent !== countText) entry.count.textContent = countText;
}

export function spawnCombatText(layer, event, anchor, options = {}) {
  if (!layer || !event || !anchor || anchor.visible === false) return null;
  const st = getFloatState(layer, options.maxPool);
  const clockNow = nowSeconds();
  stepCombatText(layer, clockNow);

  const playerId = options.playerId ?? "player";
  const unitKey = options.unitKey ?? event.target ?? "unit";
  const isMiss = event.type === "miss";
  const isHeal = event.type === "heal";
  const isTaken = event.type === "damage" && event.target === playerId;
  const kind = isMiss ? "miss" : isHeal ? "heal" : isTaken ? "taken" : "damage";
  const school = event.school ?? "physical";
  const crit = Boolean(options.isCrit ?? event.crit);
  const mergeWindow = options.mergeWindow ?? DEFAULT_MERGE_WINDOW;
  const mergeAllowed = options.merge !== false && !isMiss;
  const sourceBucket = event.source === playerId ? "p" : "o";
  const mergeKey = `${unitKey}|${kind}|${school}|${crit ? 1 : 0}|${sourceBucket}`;

  if (mergeAllowed) {
    for (let i = st.active.length - 1; i >= 0; i--) {
      const existing = st.active[i];
      if (existing.mergeKey === mergeKey && clockNow - existing.bornAt <= mergeWindow) {
        existing.amount += Number(event.amount) || 0;
        existing.absorbed += Number(event.absorbed) || 0;
        existing.hits += 1;
        existing.bornAt = clockNow;
        const life = existing.crit ? FLOAT_LIFE_CRIT : FLOAT_LIFE_NORMAL;
        existing.expiresAt = clockNow + life;
        const prefix = kind === "heal" ? "+" : "";
        const mergedText = `${prefix}${formatCompactNumber(existing.amount)}`;
        writeFloatText(existing, mergedText, existing.absorbed, existing.hits);
        const ext = measureSweptExtents(existing, existing.crit);
        const layerW = layer.clientWidth || 1280;
        const layerH = layer.clientHeight || 720;
        const l = existing.x - ext.halfW;
        const r = existing.x + ext.halfW;
        const t = existing.y - ext.topExt;
        const b = existing.y + ext.botExt;
        if (overlapsAny(st.active, existing, l, r, t, b)) {
          const moved = pickLanePosition(st.active, existing, existing.x, existing.y, ext, layerW, layerH);
          if (moved) {
            existing.x = moved.x;
            existing.y = moved.y;
            existing.lane = moved.lane;
            existing.el.style.setProperty("--_fx", `${moved.x}px`);
            existing.el.style.setProperty("--_fy", `${moved.y}px`);
          }
        }
        existing.halfW = ext.halfW;
        existing.h = ext.h;
        existing.boxL = existing.x - ext.halfW;
        existing.boxR = existing.x + ext.halfW;
        existing.boxT = existing.y - ext.topExt;
        existing.boxB = existing.y + ext.botExt;
        if (existing.timerId) clearTimeout(existing.timerId);
        existing.timerId = setTimeout(() => releaseFloatEntry(st, existing), life * 1000 + 80);
        if (!reducedMotion()) restartAnimation(existing.inner);
        st.merged += 1;
        return existing.el;
      }
    }
  }

  let entry = st.free.pop();
  if (!entry) {
    if (st.active.length >= st.maxPool) {
      releaseFloatEntry(st, st.active[0]);
      entry = st.free.pop();
    } else {
      entry = makeFloatEntry(st);
    }
  }

  const text = isMiss
    ? MISS_LABELS[event.reason] ?? "Miss"
    : `${isHeal ? "+" : ""}${formatCompactNumber(event.amount)}`;
  const absVal = isMiss ? 0 : Number(event.absorbed) || 0;
  const baseX = Math.round(anchor.x || 0);
  const baseY = Math.round(anchor.y || 0);
  const layerW = layer.clientWidth || 1280;
  const layerH = layer.clientHeight || 720;
  const life = crit ? FLOAT_LIFE_CRIT : FLOAT_LIFE_NORMAL;

  entry.el.setAttribute("data-kind", kind);
  if (kind === "damage") entry.el.setAttribute("data-school", school);
  else entry.el.removeAttribute("data-school");

  if (crit && !isMiss) entry.el.setAttribute("data-crit", "");
  else entry.el.removeAttribute("data-crit");

  if (options.small && !crit) entry.el.setAttribute("data-size", "small");
  else entry.el.removeAttribute("data-size");

  entry.el.removeAttribute("data-active");
  writeFloatText(entry, text, absVal, 1);
  layer.append(entry.el);

  const ext = measureSweptExtents(entry, crit && !isMiss);
  let pos = pickLanePosition(st.active, entry, baseX, baseY, ext, layerW, layerH);
  if (!pos && st.active.length > 0) {
    const victimIdx = st.active.findIndex((item) => item.kind !== "miss" && !item.crit);
    if (victimIdx >= 0) {
      releaseFloatEntry(st, st.active[victimIdx]);
      pos = pickLanePosition(st.active, entry, baseX, baseY, ext, layerW, layerH);
    }
  }
  if (!pos) {
    entry.el.remove();
    st.free.push(entry);
    return null;
  }

  entry.active = true;
  entry.unitKey = unitKey;
  entry.mergeKey = mergeKey;
  entry.kind = kind;
  entry.school = school;
  entry.crit = crit && !isMiss;
  entry.amount = Number(event.amount) || 0;
  entry.absorbed = absVal;
  entry.hits = 1;
  entry.x = pos.x;
  entry.y = pos.y;
  entry.halfW = ext.halfW;
  entry.h = ext.h;
  entry.boxL = pos.x - ext.halfW;
  entry.boxR = pos.x + ext.halfW;
  entry.boxT = pos.y - ext.topExt;
  entry.boxB = pos.y + ext.botExt;
  entry.lane = pos.lane;
  entry.bornAt = clockNow;
  entry.expiresAt = clockNow + life;
  entry.seq = ++st.seq;

  entry.el.style.setProperty("--_fx", `${pos.x}px`);
  entry.el.style.setProperty("--_fy", `${pos.y}px`);
  entry.el.setAttribute("data-active", "");

  if (entry.timerId) clearTimeout(entry.timerId);
  entry.timerId = setTimeout(() => releaseFloatEntry(st, entry), life * 1000 + 80);

  st.active.push(entry);
  if (st.active.length > st.peak) st.peak = st.active.length;
  return entry.el;
}

export function stepCombatText(layer, now = nowSeconds()) {
  if (!layer) return;
  const st = FLOAT_STATES.get(layer);
  if (!st || st.active.length === 0) return;
  for (let i = st.active.length - 1; i >= 0; i--) {
    const entry = st.active[i];
    if (now >= entry.expiresAt + 0.05) releaseFloatEntry(st, entry);
  }
}

export function clearCombatText(layer) {
  if (!layer) return;
  const st = FLOAT_STATES.get(layer);
  if (!st) return;
  for (let i = st.active.length - 1; i >= 0; i--) releaseFloatEntry(st, st.active[i]);
}

export function getCombatTextStats(layer) {
  const st = layer ? FLOAT_STATES.get(layer) : null;
  return st
    ? { active: st.active.length, pooled: st.active.length + st.free.length, peak: st.peak, merged: st.merged }
    : { active: 0, pooled: 0, peak: 0, merged: 0 };
}

function getAlertState(layer) {
  let st = ALERT_STATES.get(layer);
  if (!st) {
    st = { active: [], queue: [] };
    ALERT_STATES.set(layer, st);
  }
  return st;
}

function flushAlerts(layer, st) {
  while (st.active.length < MAX_ACTIVE_ALERTS && st.queue.length > 0) {
    const warning = st.queue.shift();
    mountAlert(layer, st, warning);
  }
}

function mountAlert(layer, st, warning) {
  const durationSec = Math.max(0.4, Number(warning.duration) || 3);
  const el = document.createElement("div");
  el.className = "sd-game-alert";
  el.setAttribute("role", "alert");
  el.setAttribute("data-school", warning.school || "fire");

  const iconWrap = document.createElement("span");
  iconWrap.className = "sd-game-alert-icon";
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.innerHTML = gameIcon(warning.icon ?? 301, warning.school || "fire");

  const textEl = document.createElement("span");
  textEl.className = "sd-game-alert-text";
  textEl.textContent = warning.text;

  const drain = document.createElement("span");
  drain.className = "sd-game-alert-drain";
  drain.setAttribute("aria-hidden", "true");

  el.append(iconWrap, textEl, drain);
  layer.append(el);
  st.active.push(el);

  const ms = Math.round(durationSec * 1000);
  if (typeof drain.animate === "function" && !reducedMotion()) {
    drain.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], {
      duration: ms,
      easing: "linear",
      fill: "forwards",
    });
  } else {
    drain.style.setProperty("--_alert-p", "1");
    if (typeof drain.animate === "function") {
      drain.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], {
        duration: ms,
        easing: "linear",
        fill: "forwards",
      });
    }
  }

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    const remove = () => {
      el.remove();
      const idx = st.active.indexOf(el);
      if (idx >= 0) st.active.splice(idx, 1);
      flushAlerts(layer, st);
    };
    if (reducedMotion()) {
      remove();
    } else {
      el.setAttribute("data-leaving", "");
      setTimeout(remove, 150);
    }
  };

  setTimeout(finish, ms);
  return el;
}

export function spawnAlert(layer, warning) {
  if (!layer || !warning?.text) return null;
  const st = getAlertState(layer);
  if (st.active.length < MAX_ACTIVE_ALERTS) return mountAlert(layer, st, warning);
  st.queue.push(warning);
  return null;
}

export function clearAlerts(layer) {
  if (!layer) return;
  const st = ALERT_STATES.get(layer);
  if (!st) return;
  st.queue.length = 0;
  for (let i = st.active.length - 1; i >= 0; i--) st.active[i].remove();
  st.active.length = 0;
}

export function getAlertStats(layer) {
  const st = layer ? ALERT_STATES.get(layer) : null;
  return st ? { active: st.active.length, queued: st.queue.length } : { active: 0, queued: 0 };
}

function ensureVignetteLayers(el) {
  let st = VIGNETTE_STATES.get(el);
  if (!st) {
    let damage = el.querySelector(":scope > .sd-game-vignette-damage");
    if (!damage) {
      damage = document.createElement("span");
      damage.className = "sd-game-vignette-damage";
      damage.setAttribute("aria-hidden", "true");
      el.append(damage);
    }
    let heal = el.querySelector(":scope > .sd-game-vignette-heal");
    if (!heal) {
      heal = document.createElement("span");
      heal.className = "sd-game-vignette-heal";
      heal.setAttribute("aria-hidden", "true");
      el.append(heal);
    }
    st = { damage, heal, state: null };
    VIGNETTE_STATES.set(el, st);
  }
  return st;
}

export function renderVignette(el, health, _now, options = {}) {
  if (!el || !health) return;
  const st = ensureVignetteLayers(el);
  const max = Math.max(0, Number(health.max) || 0);
  const nowVal = Math.max(0, Number(health.now) || 0);
  const frac = max > 0 ? clamp(nowVal / max, 0, 1) : 1;
  const low = options.low ?? 0.35;
  const critical = options.critical ?? 0.2;
  const next = frac <= critical ? "critical" : frac <= low ? "low" : null;
  if (st.state !== next) {
    st.state = next;
    if (next) el.setAttribute("data-state", next);
    else el.removeAttribute("data-state");
  }
}

export function triggerVignetteHit(el, strength = 0.6) {
  if (!el) return;
  const st = ensureVignetteLayers(el);
  const s = clamp(Number(strength) || 0.5, 0.1, 1);
  if (typeof st.damage.animate !== "function") return;
  cancelAnim(st.damage);
  const peak = 0.34 + s * 0.66;
  const base = st.state === "critical" ? 0.72 : st.state === "low" ? 0.28 : 0;
  const duration = reducedMotion() ? 240 : Math.round(360 + s * 280);
  const anim = st.damage.animate(
    [
      { opacity: peak, offset: 0 },
      { opacity: peak * 0.86, offset: 0.25 },
      { opacity: base, offset: 1 },
    ],
    { duration, easing: "ease-out" },
  );
  anim.id = "sd-game-vig-hit";
  COMBAT_ANIMS.set(st.damage, anim);
}

export function triggerVignetteHeal(el, strength = 0.7) {
  if (!el) return;
  const st = ensureVignetteLayers(el);
  const s = clamp(Number(strength) || 0.6, 0.1, 1);
  if (typeof st.heal.animate !== "function") return;
  cancelAnim(st.heal);
  const peak = 0.32 + s * 0.58;
  const duration = reducedMotion() ? 260 : 540;
  const anim = st.heal.animate(
    [
      { opacity: 0, offset: 0 },
      { opacity: peak, offset: 0.22 },
      { opacity: peak * 0.72, offset: 0.48 },
      { opacity: 0, offset: 1 },
    ],
    { duration, easing: "ease-out" },
  );
  anim.id = "sd-game-vig-heal";
  COMBAT_ANIMS.set(st.heal, anim);
}

export function renderComboPips(el, combo) {
  if (!el || !combo) return;
  const max = Math.max(1, Math.round(Number(combo.max) || 5));
  const now = clamp(Math.round(Number(combo.now) || 0), 0, max);

  let st = PIP_STATES.get(el);
  if (!st) {
    st = { max: 0, now: 0, pips: [], full: null, init: false, maxAttr: "", nowAttr: "" };
    PIP_STATES.set(el, st);
  }

  if (st.max !== max || st.pips.length !== max) {
    el.innerHTML = "";
    st.pips = [];
    for (let i = 0; i < max; i++) {
      const pip = document.createElement("span");
      pip.className = "sd-game-pip";
      pip.setAttribute("aria-hidden", "true");
      const fill = document.createElement("span");
      fill.className = "sd-game-pip-fill";
      const glow = document.createElement("span");
      glow.className = "sd-glow";
      pip.append(fill, glow);
      el.append(pip);
      st.pips.push(pip);
    }
    st.max = max;
  }

  const draining = now < st.now;
  for (let i = 0; i < max; i++) {
    const pip = st.pips[i];
    const shouldFill = i < now;
    const isFilled = pip.hasAttribute("data-filled");
    if (shouldFill && !isFilled) {
      pip.removeAttribute("data-draining");
      pip.setAttribute("data-filled", "");
    } else if (!shouldFill && isFilled) {
      if (draining) {
        pip.style.setProperty("--_i", String(Math.max(0, st.now - 1 - i)));
        pip.setAttribute("data-draining", "");
      } else {
        pip.removeAttribute("data-draining");
      }
      pip.removeAttribute("data-filled");
    }
  }

  const isFull = now >= max;
  const wasFull = st.now >= max;
  if (st.full !== isFull) {
    if (isFull) el.setAttribute("data-state", "full");
    else el.removeAttribute("data-state");
    st.full = isFull;
  }

  if (isFull && !wasFull && !reducedMotion()) {
    for (let i = 0; i < st.pips.length; i++) flashGlow(st.pips[i]);
  }

  if (!st.init) {
    el.setAttribute("role", "meter");
    if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", "Combo points");
    el.setAttribute("aria-valuemin", "0");
    st.init = true;
  }
  const maxStr = String(max);
  if (st.maxAttr !== maxStr) {
    el.setAttribute("aria-valuemax", maxStr);
    st.maxAttr = maxStr;
  }
  const nowStr = String(now);
  if (st.nowAttr !== nowStr) {
    el.setAttribute("aria-valuenow", nowStr);
    st.nowAttr = nowStr;
  }
  st.now = now;
}

export function renderReticle(el, state = {}) {
  if (!el) return;
  if (state.spread !== undefined) {
    el.style.setProperty("--spread", clamp(Number(state.spread), 0, 1).toFixed(3));
  }
  if (state.state) el.setAttribute("data-state", state.state);
  else el.removeAttribute("data-state");
}

export function triggerHitMarker(el, crit = false) {
  if (!el) return;
  const hit = el.querySelector(":scope > .sd-game-reticle-hit");
  if (!hit || typeof hit.animate !== "function") return;
  cancelAnim(hit);
  if (crit) hit.setAttribute("data-hit", "crit");
  else hit.removeAttribute("data-hit");

  const duration = reducedMotion() ? 160 : crit ? 380 : 220;
  const anim = hit.animate(
    reducedMotion()
      ? [{ opacity: 1 }, { opacity: 0 }]
      : crit
        ? [
            { opacity: 1, transform: "scale(0.84)" },
            { opacity: 1, transform: "scale(1.36)", offset: 0.3 },
            { opacity: 0, transform: "scale(1.52)" },
          ]
        : [
            { opacity: 1, transform: "scale(0.9)" },
            { opacity: 1, transform: "scale(1.12)", offset: 0.25 },
            { opacity: 0, transform: "scale(1.2)" },
          ],
    { duration, easing: crit ? "cubic-bezier(0.34, 1.56, 0.64, 1)" : "ease-out" },
  );
  anim.id = "sd-game-reticle-hit";
  COMBAT_ANIMS.set(hit, anim);
}

function getDirState(layer) {
  let st = DIR_STATES.get(layer);
  if (!st) {
    st = { active: [] };
    DIR_STATES.set(layer, st);
  }
  return st;
}

export function spawnDamageDirection(layer, angleDeg, strength = 0.8, options = {}) {
  if (!layer) return null;
  const st = getDirState(layer);
  while (st.active.length >= MAX_DIRECTIONS) {
    const oldest = st.active.shift();
    oldest.remove();
  }
  const el = document.createElement("span");
  el.className = "sd-game-direction";
  el.setAttribute("aria-hidden", "true");
  el.style.setProperty("--_angle", `${Number(angleDeg) || 0}deg`);
  el.style.setProperty("--_strength", String(clamp(Number(strength) || 0.75, 0.2, 1)));
  if (Number.isFinite(options.radius)) el.style.setProperty("--_radius", `${options.radius}px`);
  const dur = Number.isFinite(options.durationMs) ? options.durationMs : 720;
  el.style.animationDuration = `${dur}ms`;
  layer.append(el);
  st.active.push(el);

  const remove = () => {
    if (!el.parentNode) return;
    el.remove();
    const idx = st.active.indexOf(el);
    if (idx >= 0) st.active.splice(idx, 1);
  };
  el.addEventListener("animationend", remove, { once: true });
  setTimeout(remove, dur + 80);
  return el;
}

export function renderControlLoss(el, effect, now = nowSeconds()) {
  if (!el) return;
  let st = CONTROL_STATES.get(el);
  if (!st) {
    st = { iconKey: "", active: null, school: "" };
    CONTROL_STATES.set(el, st);
  }

  if (!effect || now >= effect.end) {
    if (st.active !== false) {
      if (!el.hidden) el.hidden = true;
      el.removeAttribute("data-active");
      st.active = false;
    }
    return;
  }

  const remaining = Math.max(0, effect.end - now);
  const total = Math.max(0.01, effect.end - effect.start);
  if (st.active !== true) {
    el.hidden = false;
    el.setAttribute("data-active", "");
    st.active = true;
  }
  const school = effect.school || "shadow";
  if (st.school !== school) {
    el.setAttribute("data-school", school);
    st.school = school;
  }

  const iconEl = el.querySelector(":scope > .sd-game-control-icon");
  const iconKey = `${effect.school}:${effect.icon}`;
  if (iconEl && st.iconKey !== iconKey) {
    iconEl.innerHTML = gameIcon(effect.icon, effect.school);
    st.iconKey = iconKey;
  }

  const nameEl = el.querySelector(":scope > .sd-game-control-name");
  if (nameEl && nameEl.textContent !== effect.name) nameEl.textContent = effect.name;

  const timeEl = el.querySelector(":scope > .sd-game-control-time");
  const timeText = `${remaining.toFixed(1)} s`;
  if (timeEl && timeEl.textContent !== timeText) timeEl.textContent = timeText;

  const barEl = el.querySelector(".sd-game-bar");
  if (barEl) {
    barEl.setAttribute("data-school", effect.school || "shadow");
    renderBar(barEl, { now: remaining, max: total }, { hit: false });
  }
}

export function showGameError(el, reasonOrText, options = {}) {
  if (!el) return;
  let st = ERROR_STATES.get(el);
  if (!st) {
    st = { timerId: 0 };
    ERROR_STATES.set(el, st);
  }

  const resourceName = options.resourceName ?? "energy";
  const text =
    reasonOrText === "resource"
      ? `Not enough ${resourceName}`
      : REFUSAL_LABELS[reasonOrText] ?? String(reasonOrText || "");

  el.textContent = text;
  el.setAttribute("data-active", "");

  if (!reducedMotion() && typeof el.animate === "function") {
    cancelAnim(el);
    const anim = el.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-2px)", offset: 0.25 },
        { transform: "translateX(2px)", offset: 0.5 },
        { transform: "translateX(-1px)", offset: 0.75 },
        { transform: "translateX(0)" },
      ],
      { duration: 160, easing: "linear" },
    );
    anim.id = "sd-game-error-shake";
    COMBAT_ANIMS.set(el, anim);
  }

  if (st.timerId) clearTimeout(st.timerId);
  const durationMs = Number.isFinite(options.durationMs) ? options.durationMs : 1800;
  st.timerId = setTimeout(() => {
    el.removeAttribute("data-active");
    st.timerId = 0;
  }, durationMs);
}

export function renderDeathRecap(el, hits, options = {}) {
  if (!el) return;
  let st = RECAP_STATES.get(el);
  if (!st) {
    st = { rows: new Map(), boundRelease: false, onRelease: null };
    RECAP_STATES.set(el, st);
  }

  if (options.onRelease) {
    st.onRelease = options.onRelease;
    const btn = el.querySelector("[data-action='release']");
    if (btn && !st.boundRelease) {
      btn.addEventListener("click", () => st.onRelease?.());
      st.boundRelease = true;
    }
  }

  const list = el.querySelector(".sd-game-recap-list");
  const tpl = el.querySelector("template");
  const empty = el.querySelector(".sd-game-recap-empty");
  if (!list || !tpl) return;

  const recent = Array.isArray(hits) ? hits.slice(-MAX_RECAP_HITS) : [];
  if (empty) empty.hidden = recent.length > 0;
  if (recent.length === 0) {
    list.innerHTML = "";
    st.rows.clear();
    return;
  }

  const maxAmount = Math.max(1, ...recent.map((h) => Number(h.amount) || 0));
  const deathTime = Number.isFinite(options.deathTime) ? options.deathTime : recent[recent.length - 1].time;
  const totalDamage = recent.reduce((acc, h) => acc + (Number(h.amount) || 0), 0);

  const metaEl = el.querySelector(".sd-game-recap-meta");
  if (metaEl) metaEl.textContent = `${FORMAT_INT.format(totalDamage)} total`;

  const wanted = new Set();
  for (let i = 0; i < recent.length; i++) {
    const hit = recent[i];
    const key = String(hit.id ?? i);
    wanted.add(key);
    let row = st.rows.get(key);
    if (!row) {
      const node = tpl.content.firstElementChild.cloneNode(true);
      node.setAttribute("data-key", key);
      row = node;
      st.rows.set(key, row);
    }

    const isKilling = i === recent.length - 1;
    row.setAttribute("data-school", hit.school || "physical");
    if (isKilling) row.setAttribute("data-killing", "");
    else row.removeAttribute("data-killing");

    const iconWrap = row.querySelector(".sd-game-recap-icon");
    if (iconWrap && iconWrap.dataset.iconKey !== `${hit.school}:${hit.icon ?? 301}`) {
      iconWrap.innerHTML = gameIcon(hit.icon ?? 301, hit.school || "physical");
      iconWrap.dataset.iconKey = `${hit.school}:${hit.icon ?? 301}`;
    }

    const abEl = row.querySelector(".sd-game-recap-ability");
    if (abEl && abEl.textContent !== hit.ability) abEl.textContent = hit.ability;

    const srcEl = row.querySelector(".sd-game-recap-source");
    if (srcEl && srcEl.textContent !== hit.source) srcEl.textContent = hit.source;

    const badgeEl = row.querySelector(".sd-badge");
    if (badgeEl) badgeEl.hidden = !isKilling;

    const timeEl = row.querySelector(".sd-game-recap-time");
    if (timeEl) {
      const rel = Math.min(0, hit.time - deathTime);
      const tText = isKilling ? "0.0 s" : `${rel.toFixed(1)} s`;
      if (timeEl.textContent !== tText) timeEl.textContent = tText;
    }

    const barEl = row.querySelector(".sd-game-bar");
    if (barEl) {
      barEl.setAttribute("data-school", hit.school || "physical");
      renderBar(barEl, { now: hit.amount, max: maxAmount }, {
        hit: false,
        label: hit.crit ? "Crit" : hit.absorbed > 0 ? `${FORMAT_INT.format(hit.absorbed)} absorbed` : "Hit",
      });
    }

    list.append(row);
  }

  for (const [key, row] of st.rows) {
    if (!wanted.has(key)) {
      row.remove();
      st.rows.delete(key);
    }
  }
}

function getLevelState(el) {
  let st = LEVEL_STATES.get(el);
  if (!st) {
    const crest = el.querySelector(".sd-game-levelup-crest");
    const particles = crest
      ? mountParticles(crest, {
          trigger: "busy",
          motion: "scatter",
          path: "edge",
          render: "overlay",
          density: 2.2,
          size: 2.1,
          spread: 54,
          halo: 18,
          aura: 1.2,
          reassembly: 600,
        })
      : null;
    st = { particles, timerId: 0 };
    LEVEL_STATES.set(el, st);
  }
  return st;
}

export function renderLevelUp(el, level, xp) {
  if (!el) return;
  const valEl = el.querySelector(".sd-game-levelup-value");
  const nextVal = `Level ${level}`;
  if (valEl && valEl.textContent !== nextVal) valEl.textContent = nextVal;

  if (xp) {
    const barEl = el.querySelector(".sd-game-bar");
    if (barEl) renderBar(barEl, xp, { segments: 10, hit: false });
    const textEl = el.querySelector(".sd-game-levelup-xp-text");
    const xpText = `${FORMAT_INT.format(Math.round(xp.now))} / ${FORMAT_INT.format(Math.round(xp.max))} XP`;
    if (textEl && textEl.textContent !== xpText) textEl.textContent = xpText;
  }
}

export function triggerLevelUp(el, level, options = {}) {
  if (!el) return;
  const st = getLevelState(el);
  const xpMax = Number(options.xpMax) || 12000;
  const remainder = clamp(Number(options.remainder) || 0, 0, xpMax);

  renderLevelUp(el, level, { now: xpMax, max: xpMax });

  const valEl = el.querySelector(".sd-game-levelup-value");
  if (valEl && !reducedMotion() && typeof valEl.animate === "function") {
    cancelAnim(valEl);
    const anim = valEl.animate(
      [
        { transform: "scale(0.82)", opacity: 0.4 },
        { transform: "scale(1.16)", opacity: 1, offset: 0.42 },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 380, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
    );
    anim.id = "sd-game-level-pop";
    COMBAT_ANIMS.set(valEl, anim);
  }

  const crest = el.querySelector(".sd-game-levelup-crest");
  if (crest) flashGlow(crest);
  st.particles?.burst();

  if (st.timerId) clearTimeout(st.timerId);
  st.timerId = setTimeout(() => {
    renderLevelUp(el, level, { now: remainder, max: xpMax });
    options.onComplete?.();
    st.timerId = 0;
  }, reducedMotion() ? 120 : 520);
}
