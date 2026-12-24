import { renderBar } from "./bar.js";
import { renderAuras } from "./aura.js";
import { renderCast } from "./cast.js";

const POOL_STATE = new WeakMap();
const PAD_X = 6;
const PAD_Y = 8;
const SOLVER_PASSES = 6;
const SNAP_DIST = 140;

function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function createPlateSlot() {
  const el = document.createElement("div");
  el.className = "sd-game-nameplate";
  el.dataset.active = "false";

  const auras = document.createElement("div");
  auras.className = "sd-game-auras sd-game-nameplate-auras";
  auras.dataset.size = "sm";
  auras.dataset.anchor = "bottom-start";
  auras.setAttribute("role", "list");
  auras.setAttribute("aria-label", "Debuffs");
  const tpl = document.createElement("template");
  tpl.innerHTML = `<div class="sd-game-aura" role="listitem"><span class="sd-game-aura-time sd-count"></span><span class="sd-game-aura-stacks sd-count"></span></div>`;
  auras.append(tpl);

  const head = document.createElement("div");
  head.className = "sd-game-nameplate-head";

  const name = document.createElement("span");
  name.className = "sd-game-nameplate-name";

  const tag = document.createElement("span");
  tag.className = "sd-game-nameplate-tag";

  head.append(name, tag);

  const barWrap = document.createElement("button");
  barWrap.type = "button";
  barWrap.className = "sd-game-nameplate-bar-wrap";

  const hp = document.createElement("span");
  hp.className = "sd-game-bar sd-game-nameplate-hp";
  hp.dataset.size = "nameplate";
  hp.dataset.reaction = "hostile";
  hp.setAttribute("role", "meter");
  hp.setAttribute("aria-valuemin", "0");
  hp.setAttribute("aria-valuemax", "100");
  hp.setAttribute("aria-valuenow", "100");

  const execMark = document.createElement("span");
  execMark.className = "sd-game-nameplate-execute";
  execMark.setAttribute("aria-hidden", "true");

  barWrap.append(hp, execMark);

  const cast = document.createElement("div");
  cast.className = "sd-game-cast sd-game-nameplate-cast";
  cast.dataset.size = "nameplate";
  cast.dataset.state = "idle";
  cast.setAttribute("role", "progressbar");
  cast.setAttribute("aria-valuemin", "0");
  cast.setAttribute("aria-valuemax", "100");
  cast.setAttribute("aria-valuenow", "0");

  el.append(auras, head, barWrap, cast);

  return {
    el,
    auras,
    name,
    tag,
    barWrap,
    hp,
    execMark,
    cast,
    unitId: "",
    active: false,
    isTarget: false,
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
    w: 128,
    h: 34,
    initialized: false,
    reaction: "",
    threat: "",
    execState: "",
    execAt: -1,
    nameText: "",
    tagText: "",
    targetAttr: "",
    rx: NaN,
    ry: NaN,
    widthPx: -1,
    castActive: false,
    auraSig: "",
    debuffBuf: [],
  };
}

function getPool(layer, options) {
  let state = POOL_STATE.get(layer);
  if (state) {
    state.onTarget = options.onTarget ?? null;
    return state;
  }
  state = {
    slots: [],
    byId: new Map(),
    active: [],
    onTarget: options.onTarget ?? null,
    lastNow: -1,
    width: 0,
    height: 0,
  };
  const prealloc = Math.max(4, options.poolSize ?? 12);
  for (let i = 0; i < prealloc; i++) {
    const slot = createPlateSlot();
    layer.append(slot.el);
    state.slots.push(slot);
  }
  layer.addEventListener("click", (event) => {
    const btn = event.target.closest?.(".sd-game-nameplate-bar-wrap");
    const id = btn?.dataset?.unitId;
    if (!id) return;
    if (typeof state.onTarget === "function") state.onTarget(id);
    layer.dispatchEvent(new CustomEvent("sd:target", { bubbles: true, detail: { unitId: id } }));
  });
  POOL_STATE.set(layer, state);
  return state;
}

function acquireSlot(layer, state, unitId) {
  let slot = state.byId.get(unitId);
  if (slot) return slot;
  for (let i = 0; i < state.slots.length; i++) {
    const cand = state.slots[i];
    if (!cand.active && !cand.unitId) {
      slot = cand;
      break;
    }
  }
  if (!slot) {
    slot = createPlateSlot();
    layer.append(slot.el);
    state.slots.push(slot);
  }
  slot.unitId = unitId;
  slot.initialized = false;
  state.byId.set(unitId, slot);
  return slot;
}

function releaseUnused(state, keepCount) {
  for (let i = 0; i < state.slots.length; i++) {
    const slot = state.slots[i];
    let seen = false;
    for (let j = 0; j < keepCount; j++) {
      if (state.active[j] === slot) {
        seen = true;
        break;
      }
    }
    if (!seen && slot.active) {
      slot.active = false;
      slot.el.dataset.active = "false";
      if (slot.unitId) {
        state.byId.delete(slot.unitId);
        slot.unitId = "";
      }
    }
  }
}

function resolveThreat(unit, playerId) {
  if (unit.threatState) return unit.threatState;
  if (unit.reaction !== "hostile" || unit.dead) return "none";
  if (unit.target === playerId) return "aggro";
  if (unit.threat >= 0.7) return "high";
  return "none";
}

function sortActiveByY(arr, len) {
  for (let i = 1; i < len; i++) {
    const cur = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j].ty > cur.ty) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = cur;
  }
}

export function renderNameplates(layer, units, screenOf, now = 0, options = {}) {
  if (!layer || !Array.isArray(units) || typeof screenOf !== "function") return;
  const state = getPool(layer, options);
  const targetId = options.targetId ?? null;
  const playerId = options.playerId ?? "player";
  const executeAt = options.executeAt ?? 0.2;
  const showFriendly = Boolean(options.showFriendly);
  const layerW = options.width || state.width || layer.clientWidth || 1280;
  const layerH = options.height || state.height || layer.clientHeight || 720;
  state.width = layerW;
  state.height = layerH;

  const dt = state.lastNow >= 0 ? Math.min(0.1, Math.max(0.001, now - state.lastNow)) : 0.016;
  state.lastNow = now;
  const lerp = reducedMotion() ? 1 : Math.min(1, dt * 18);

  let count = 0;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (!u || u.dead) continue;
    if (!showFriendly && u.reaction === "friendly") continue;
    const scr = screenOf(u.id);
    if (!scr || !scr.visible) continue;

    const slot = acquireSlot(layer, state, u.id);
    slot.active = true;
    slot.el.dataset.active = "true";

    const isTarget = u.id === targetId;
    slot.isTarget = isTarget;

    const scaleRaw = Number.isFinite(scr.scale) ? scr.scale : 1;
    const distScale = Math.max(0.78, Math.min(1.15, scaleRaw));
    const widthPx = Math.round((isTarget ? 192 : 128) * distScale);
    if (slot.widthPx !== widthPx) {
      slot.el.style.setProperty("--_np-w", `${widthPx}px`);
      slot.widthPx = widthPx;
    }

    const tAttr = isTarget ? "true" : "false";
    if (slot.targetAttr !== tAttr) {
      slot.el.dataset.target = tAttr;
      slot.targetAttr = tAttr;
    }

    if (slot.reaction !== u.reaction) {
      slot.hp.dataset.reaction = u.reaction;
      slot.reaction = u.reaction;
    }

    const threat = resolveThreat(u, playerId);
    if (slot.threat !== threat) {
      slot.el.dataset.threat = threat;
      slot.threat = threat;
    }

    const tagText = threat === "aggro" ? "Aggro" : threat === "high" ? "High" : "";
    if (slot.tagText !== tagText) {
      slot.tag.textContent = tagText;
      slot.tagText = tagText;
    }

    if (slot.nameText !== u.name) {
      slot.name.textContent = u.name;
      slot.barWrap.dataset.unitId = u.id;
      slot.barWrap.setAttribute("aria-label", `Target ${u.name}`);
      slot.hp.setAttribute("aria-label", `${u.name} health`);
      slot.nameText = u.name;
    }

    const maxHp = Math.max(1, Number(u.health.max) || 1);
    const curHp = Math.max(0, Math.min(maxHp, Number(u.health.now) || 0));
    const frac = curHp / maxHp;
    const execState = u.reaction === "hostile" && frac <= executeAt ? "true" : "false";
    if (slot.execAt !== executeAt) {
      slot.el.style.setProperty("--_np-execute", String(executeAt));
      slot.execAt = executeAt;
    }
    if (slot.execState !== execState) {
      slot.el.dataset.execute = execState;
      slot.execState = execState;
    }

    renderBar(slot.hp, u.health, { hit: false });

    const showCast = Boolean(u.cast) && (isTarget || options.showAllCasts !== false);
    if (showCast) {
      renderCast(slot.cast, u.cast, now, options.castOptions);
      slot.castActive = true;
    } else if (slot.castActive) {
      renderCast(slot.cast, null, now, options.castOptions);
      slot.castActive = false;
    }

    const db = slot.debuffBuf;
    db.length = 0;
    if (isTarget && Array.isArray(u.auras)) {
      for (let j = 0; j < u.auras.length && db.length < 4; j++) {
        if (u.auras[j].harmful) db.push(u.auras[j]);
      }
    }
    let aSig = "";
    for (let j = 0; j < db.length; j++) {
      aSig += `${db[j].id}:${db[j].stacks};`;
    }
    if (db.length > 0 || slot.auraSig !== aSig) {
      renderAuras(slot.auras, db, now, { size: "sm" });
      slot.auraSig = aSig;
    }

    const plateH = (isTarget ? 42 : 34) + (showCast ? 10 : 0) + (db.length > 0 ? 30 : 0);
    slot.w = widthPx;
    slot.h = plateH;
    slot.tx = Math.max(widthPx * 0.5 + 8, Math.min(layerW - widthPx * 0.5 - 8, scr.x));
    slot.ty = Math.max(plateH + 12, Math.min(layerH - 14, scr.y));
    state.active[count] = slot;
    count++;
  }

  releaseUnused(state, count);
  if (count === 0) return;

  sortActiveByY(state.active, count);

  const padY = layerW <= 640 ? 14 : PAD_Y;
  const minPadTop = 12;
  const minPadBottom = 20;
  for (let pass = 0; pass < SOLVER_PASSES; pass++) {
    for (let i = 0; i < count; i++) {
      const upper = state.active[i];
      for (let j = i + 1; j < count; j++) {
        const lower = state.active[j];
        const minW = (upper.w + lower.w) * 0.5 + PAD_X;
        if (Math.abs(upper.tx - lower.tx) >= minW) continue;
        const needed = upper.ty + padY + lower.h;
        if (lower.ty < needed) {
          lower.ty = needed;
        }
      }
    }
    for (let i = count - 1; i >= 0; i--) {
      const lower = state.active[i];
      if (lower.ty > layerH - minPadBottom) lower.ty = layerH - minPadBottom;
      for (let j = i - 1; j >= 0; j--) {
        const upper = state.active[j];
        const minW = (upper.w + lower.w) * 0.5 + PAD_X;
        if (Math.abs(upper.tx - lower.tx) >= minW) continue;
        const maxUpper = lower.ty - lower.h - padY;
        if (upper.ty > maxUpper) {
          upper.ty = Math.max(upper.h + minPadTop, maxUpper);
        }
      }
    }
  }

  for (let i = 0; i < count; i++) {
    const slot = state.active[i];
    if (!slot.initialized || Math.abs(slot.tx - slot.x) > SNAP_DIST || Math.abs(slot.ty - slot.y) > SNAP_DIST) {
      slot.x = slot.tx;
      slot.y = slot.ty;
      slot.initialized = true;
    } else {
      slot.x += (slot.tx - slot.x) * lerp;
      slot.y += (slot.ty - slot.y) * lerp;
    }
    const rx = Math.round(slot.x * 2) / 2;
    const ry = Math.round(slot.y * 2) / 2;
    if (slot.rx !== rx) {
      slot.rx = rx;
      slot.el.style.setProperty("--_np-x", `${rx}px`);
    }
    if (slot.ry !== ry) {
      slot.ry = ry;
      slot.el.style.setProperty("--_np-y", `${ry}px`);
    }
  }
}
