import { renderBar } from "./bar.js";
import { renderAuras } from "./aura.js";
import { renderCast } from "./cast.js";
import { renderSlot } from "./slot.js";
import { renderComboPips } from "./combat.js";

const FORMAT_INT = new Intl.NumberFormat("en-US");
const UNIT_STATE = new WeakMap();
const CLUSTER_STATE = new WeakMap();
const UNIT_HIT_ANIMS = new WeakMap();
const CLUSTER_MOVE_ANIMS = new WeakMap();
const READY_HOLD = 0.36;

const ROLE_SVG = {
  tank: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true"><path d="M3 2.5h10v5.5L8 13.5 3 8Z"/></svg>`,
  healer: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>`,
  damage: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true"><path d="M3 13 13 3M5 3h8v8"/></svg>`,
};

const LEADER_SVG = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true"><path d="M2.5 12h11l-1-6-2.5 2.5L8 4 6 8.5 3.5 6Z"/></svg>`;

const RANK_SVG = {
  elite: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" aria-hidden="true"><path d="M8 2.5 13 8l-5 5.5L3 8Z"/></svg>`,
  boss: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true"><path d="M8 2 14 8l-6 6-6-6Z"/><path d="M8 5.2 10.8 8 8 10.8 5.2 8Z"/></svg>`,
};

const RAID_MARKS = {
  prism: { label: "Prism", tone: "warning", svg: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 2.5 13.5 12.5h-11Z"/></svg>` },
  diamond: { label: "Diamond", tone: "extra", svg: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 2 14 8l-6 6-6-6Z"/></svg>` },
  cross: { label: "Cross", tone: "danger", svg: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5"/></svg>` },
  square: { label: "Square", tone: "accent", svg: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="10" height="10"/></svg>` },
  crescent: { label: "Crescent", tone: "pending", svg: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M10.5 3a5.5 5.5 0 1 0 0 10 4 4 0 0 1 0-10Z"/></svg>` },
  ring: { label: "Ring", tone: "success", svg: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="8" r="5"/><circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none"/></svg>` },
  chevron: { label: "Chevron", tone: "warning", svg: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 10.5 8 5l5 5.5"/></svg>` },
  beacon: { label: "Beacon", tone: "danger", svg: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 2v12M2 8h12M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>` },
};

const RAID_MARK_INDEX = ["prism", "diamond", "cross", "square", "crescent", "ring", "chevron", "beacon"];

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");

function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function setAttr(el, prev, key, value) {
  if (prev[key] !== value) {
    if (value == null) el.removeAttribute(key);
    else el.setAttribute(key, value);
    prev[key] = value;
  }
}

function setProp(el, prev, key, value) {
  if (prev[key] !== value) {
    if (value == null) el.style.removeProperty(key);
    else el.style.setProperty(key, value);
    prev[key] = value;
  }
}

function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

function playHit(el) {
  if (!el || reducedMotion() || typeof el.animate !== "function") return;
  const prevAnim = UNIT_HIT_ANIMS.get(el);
  if (prevAnim) prevAnim.cancel();
  const duration = parseFloat(getComputedStyle(el).getPropertyValue("--sd-game-motion-hit")) || 160;
  const anim = el.animate(
    [
      { transform: "translateX(0)", filter: "brightness(1)" },
      { transform: "translateX(2px)", filter: "brightness(1.45)", offset: 0.18 },
      { transform: "translateX(-2px)", filter: "brightness(1.2)", offset: 0.45 },
      { transform: "translateX(1px)", filter: "brightness(1.06)", offset: 0.75 },
      { transform: "translateX(0)", filter: "brightness(1)" },
    ],
    { duration, easing: "linear" },
  );
  anim.id = "sd-game-hit";
  UNIT_HIT_ANIMS.set(el, anim);
}

export function formatUnitValue(now, max, compact = false) {
  const n = Math.max(0, Number(now) || 0);
  if (compact || max >= 1000000 || n >= 100000) {
    if (n >= 1000000) return `${(n / 1000000).toFixed(n >= 10000000 ? 1 : 2)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k`;
  }
  return FORMAT_INT.format(Math.round(n));
}

function resolveRaidMark(mark) {
  if (mark == null || mark === false || mark === "") return null;
  if (typeof mark === "number") {
    const key = RAID_MARK_INDEX[(mark - 1) % RAID_MARK_INDEX.length];
    return key ? { key, ...RAID_MARKS[key] } : null;
  }
  const key = String(mark).toLowerCase();
  return RAID_MARKS[key] ? { key, ...RAID_MARKS[key] } : null;
}

function findDispelKind(auras, canDispel) {
  if (!Array.isArray(auras) || !canDispel) return null;
  const allowed = typeof canDispel === "function" ? canDispel : (a) => canDispel.includes(a.dispel);
  for (let i = 0; i < auras.length; i++) {
    const a = auras[i];
    if (a.harmful && a.dispel && allowed(a)) return a.dispel;
  }
  return null;
}

function parseDispelOption(el, options) {
  if (options?.canDispel !== undefined) return options.canDispel;
  const attr = el.dataset.canDispel;
  if (!attr) return null;
  return attr.split(/\s+/).filter(Boolean);
}

function ensureUnitParts(el, variant) {
  let healthWrap = el.querySelector(":scope > .sd-game-unit-health-wrap");
  if (!healthWrap) {
    healthWrap = document.createElement("div");
    healthWrap.className = "sd-game-unit-health-wrap";
    el.prepend(healthWrap);
  }

  let healthBar = healthWrap.querySelector(":scope > .sd-game-unit-health");
  if (!healthBar) {
    healthBar = document.createElement("div");
    healthBar.className = "sd-game-bar sd-game-unit-health";
    healthBar.setAttribute("role", "meter");
    healthBar.setAttribute("data-resource", "health");
    healthBar.setAttribute("data-size", variant === "player" || variant === "target" ? "unit" : "party");
    healthWrap.append(healthBar);
  }

  let ident = healthBar.querySelector(":scope > .sd-game-unit-ident");
  if (!ident) {
    ident = document.createElement("span");
    ident.className = "sd-game-unit-ident";
    healthBar.prepend(ident);
  }

  let glyphs = ident.querySelector(":scope > .sd-game-unit-glyphs");
  if (!glyphs) {
    glyphs = document.createElement("span");
    glyphs.className = "sd-game-unit-glyphs";
    ident.prepend(glyphs);
  }

  let levelEl = ident.querySelector(":scope > .sd-game-unit-level");
  if (!levelEl) {
    levelEl = document.createElement("span");
    levelEl.className = "sd-game-unit-level";
    ident.append(levelEl);
  }

  let nameEl = ident.querySelector(":scope > .sd-game-unit-name");
  if (!nameEl) {
    nameEl = document.createElement("span");
    nameEl.className = "sd-game-unit-name";
    ident.append(nameEl);
  }

  let readout = healthBar.querySelector(":scope > .sd-game-unit-readout");
  if (!readout) {
    readout = document.createElement("span");
    readout.className = "sd-game-unit-readout";
    healthBar.append(readout);
  }

  let valueEl = readout.querySelector(":scope > .sd-game-unit-value");
  if (!valueEl) {
    valueEl = document.createElement("span");
    valueEl.className = "sd-game-unit-value";
    readout.append(valueEl);
  }

  let pctEl = readout.querySelector(":scope > .sd-game-unit-pct");
  if (!pctEl) {
    pctEl = document.createElement("span");
    pctEl.className = "sd-game-unit-pct";
    readout.append(pctEl);
  }

  let resourceBar = el.querySelector(":scope > .sd-game-unit-resource");
  if (!resourceBar) {
    resourceBar = document.createElement("div");
    resourceBar.className = "sd-game-bar sd-game-unit-resource";
    resourceBar.setAttribute("role", "meter");
    resourceBar.setAttribute("data-size", variant === "focus" || variant === "pet" ? "experience" : "resource");
    healthWrap.after(resourceBar);
  }

  let castBar = el.querySelector(":scope > .sd-game-unit-cast");
  let buffsHost = healthWrap.querySelector(':scope > .sd-game-unit-auras[data-slot="buffs"]');
  let debuffsHost = healthWrap.querySelector(':scope > .sd-game-unit-auras[data-slot="debuffs"]');
  let raidMarkEl = healthWrap.querySelector(":scope > .sd-game-unit-raidmark");
  let glowEl = healthBar.querySelector(":scope > .sd-glow");
  if (!glowEl) {
    glowEl = document.createElement("span");
    glowEl.className = "sd-glow";
    glowEl.setAttribute("data-sd-glow", "breathe");
    glowEl.setAttribute("aria-hidden", "true");
    healthBar.append(glowEl);
  }

  return { healthWrap, healthBar, glyphs, levelEl, nameEl, valueEl, pctEl, resourceBar, castBar, buffsHost, debuffsHost, raidMarkEl };
}

function syncGlyphs(glyphsEl, prev, unit, flags) {
  const showMarks = flags.showMarks !== false;
  const leader = showMarks && flags.leader;
  const inCombat = showMarks && flags.inCombat;
  const rank = showMarks ? unit.rank : "normal";
  const sig = `${unit.role ?? ""}|${rank}|${leader ? 1 : 0}|${inCombat ? 1 : 0}`;
  if (prev.glyphSig === sig) return;
  prev.glyphSig = sig;
  glyphsEl.innerHTML = "";
  if (inCombat) {
    const c = document.createElement("span");
    c.className = "sd-game-unit-combat";
    c.setAttribute("aria-hidden", "true");
    glyphsEl.append(c);
  }
  if (leader) {
    const l = document.createElement("span");
    l.className = "sd-game-unit-leader";
    l.innerHTML = LEADER_SVG;
    glyphsEl.append(l);
  }
  if (rank === "elite" || rank === "boss") {
    const r = document.createElement("span");
    r.className = "sd-game-unit-rank";
    r.dataset.rank = rank;
    r.innerHTML = RANK_SVG[rank];
    glyphsEl.append(r);
  }
  if (unit.role && ROLE_SVG[unit.role]) {
    const role = document.createElement("span");
    role.className = "sd-game-unit-role";
    role.dataset.role = unit.role;
    role.innerHTML = ROLE_SVG[unit.role];
    glyphsEl.append(role);
  }
}

export function renderUnit(el, unit, now = 0, options = {}) {
  if (!el || !unit) return;
  const variant = options.variant ?? el.dataset.variant ?? "player";
  let prev = UNIT_STATE.get(el);
  if (!prev) {
    prev = {
      unitId: unit.id,
      healthNow: undefined,
      glyphSig: "",
      markKey: "",
      healthPrev: {},
      resPrev: {},
      resHidden: undefined,
      castHidden: undefined,
    };
    UNIT_STATE.set(el, prev);
  }

  const unitChanged = prev.unitId !== unit.id;
  const parts = ensureUnitParts(el, variant);
  const dead = Boolean(unit.dead);
  const disconnected = Boolean(options.disconnected ?? unit.disconnected);
  const outOfRange = Boolean(options.outOfRange ?? unit.outOfRange);
  const inCombat = Boolean(options.inCombat ?? unit.inCombat);
  const leader = Boolean(options.leader ?? unit.leader);
  const targeted = Boolean(options.targeted ?? unit.targeted);
  const canDispel = parseDispelOption(el, options);
  const dispelKind = !dead ? findDispelKind(unit.auras, canDispel) : null;
  const threatVal = Number(unit.threat) || 0;
  let threatState = null;
  if (!dead) {
    if (options.threat === "high" || options.threat === "warning") {
      threatState = options.threat;
    } else if (options.threat === undefined) {
      if (options.maxThreat > 0) {
        const ratio = threatVal / options.maxThreat;
        if (ratio >= 1) threatState = "high";
        else if (ratio >= 0.75) threatState = "warning";
      } else if (threatVal > 0 && threatVal <= 100) {
        if (threatVal >= 100) threatState = "high";
        else if (threatVal >= 75) threatState = "warning";
      }
    }
  }
  const mark = resolveRaidMark(options.raidMark ?? unit.raidMark);

  const hpMax = Math.max(0, Number(unit.health?.max) || 0);
  const hpNow = dead ? 0 : Math.max(0, Math.min(hpMax || Number(unit.health?.now) || 0, Number(unit.health?.now) || 0));
  const hpFrac = hpMax > 0 ? hpNow / hpMax : 0;
  const pct = Math.round(hpFrac * 100);

  const showLevel = options.showLevel !== false;
  const showMarks = options.showMarks !== false;
  const showValue = options.showValue !== false;
  const showPercent = options.showPercent !== false;

  setAttr(el, prev, "data-variant", variant);
  setAttr(el, prev, "data-reaction", unit.reaction ?? "neutral");
  setAttr(el, prev, "data-rank", unit.rank !== "normal" ? unit.rank : null);
  setAttr(el, prev, "data-state", dead ? "dead" : hpFrac <= 0.2 ? "critical" : hpFrac <= 0.35 ? "low" : null);
  setAttr(el, prev, "data-leader", leader ? "" : null);
  setAttr(el, prev, "data-combat", inCombat ? "" : null);
  setAttr(el, prev, "data-targeted", targeted ? "" : null);
  setAttr(el, prev, "data-threat", threatState);
  setAttr(el, prev, "data-dispel", dispelKind);
  setAttr(el, prev, "data-range", outOfRange ? "out" : null);
  setAttr(el, prev, "data-disconnected", disconnected ? "" : null);
  setAttr(el, prev, "data-has-mark", mark ? "" : null);
  if (options.auras !== undefined) {
    setAttr(el, prev, "data-auras", options.auras === "below" ? "below" : null);
  }

  if (unit.who) setProp(el, prev, "--who", unit.who);
  else setProp(el, prev, "--who", null);

  syncGlyphs(parts.glyphs, prev, unit, { leader, inCombat, showMarks });

  const levelText = showLevel && unit.level > 0 ? String(unit.level) : "";
  setText(parts.levelEl, levelText);
  setText(parts.nameEl, unit.name);

  if (dead) {
    setText(parts.valueEl, "");
    setText(parts.pctEl, "Dead");
  } else if (disconnected) {
    setText(parts.valueEl, "");
    setText(parts.pctEl, "Offline");
  } else {
    setText(parts.valueEl, showValue ? formatUnitValue(hpNow, hpMax, options.compact) : "");
    setText(parts.pctEl, showPercent ? `${pct}%` : "");
  }

  const healthData = dead
    ? { now: 0, max: hpMax, absorb: 0, incoming: 0 }
    : {
        now: hpNow,
        max: hpMax,
        absorb: Number(unit.health?.absorb) || 0,
        incoming: Number(unit.health?.incoming) || 0,
      };
  setAttr(parts.healthBar, prev.healthPrev, "data-resource", "health");
  renderBar(parts.healthBar, healthData, {
    low: options.low ?? 0.35,
    critical: options.critical ?? 0.2,
    hit: false,
  });
  setAttr(parts.healthBar, prev.healthPrev, "aria-label", `${unit.name} health`);

  const showResource = Boolean(unit.resource && variant !== "target-of-target" && variant !== "tot");
  if (showResource) {
    if (prev.resHidden !== false) {
      parts.resourceBar.hidden = false;
      prev.resHidden = false;
    }
    setAttr(parts.resourceBar, prev.resPrev, "data-resource", unit.resource.kind);
    renderBar(parts.resourceBar, dead ? { now: 0, max: unit.resource.max } : unit.resource, { hit: false });
    setAttr(parts.resourceBar, prev.resPrev, "aria-label", `${unit.name} ${unit.resource.kind}`);
  } else if (prev.resHidden !== true) {
    parts.resourceBar.hidden = true;
    prev.resHidden = true;
  }

  if (parts.castBar) {
    const showCast = options.showCast !== false;
    const hideCast = !showCast || dead;
    if (prev.castHidden !== hideCast) {
      parts.castBar.hidden = hideCast;
      prev.castHidden = hideCast;
    }
    if (showCast) {
      renderCast(parts.castBar, dead ? null : unit.cast, now, options.castOptions);
    }
  }

  const auras = Array.isArray(unit.auras) ? unit.auras : [];
  if (parts.buffsHost) {
    renderAuras(parts.buffsHost, dead ? [] : auras.filter((a) => !a.harmful), now, {
      size: options.auraSize ?? "sm",
      canDispel,
    });
  }
  if (parts.debuffsHost) {
    renderAuras(parts.debuffsHost, dead ? [] : auras.filter((a) => a.harmful), now, {
      size: options.auraSize ?? "sm",
      canDispel,
    });
  }

  const markKey = mark ? mark.key : "";
  if (prev.markKey !== markKey) {
    prev.markKey = markKey;
    if (mark) {
      if (!parts.raidMarkEl) {
        parts.raidMarkEl = document.createElement("span");
        parts.raidMarkEl.className = "sd-game-unit-raidmark";
        parts.raidMarkEl.setAttribute("aria-hidden", "true");
        parts.healthWrap.append(parts.raidMarkEl);
      }
      parts.raidMarkEl.dataset.tone = mark.tone;
      parts.raidMarkEl.innerHTML = mark.svg;
    } else if (parts.raidMarkEl) {
      parts.raidMarkEl.remove();
      parts.raidMarkEl = null;
    }
  }

  const notes = [];
  if (unit.level > 0) notes.push(`level ${unit.level}`);
  if (unit.rank !== "normal") notes.push(unit.rank);
  if (unit.role) notes.push(unit.role);
  if (leader) notes.push("leader");
  if (inCombat) notes.push("in combat");
  if (mark) notes.push(`marked ${mark.label}`);
  if (dead) notes.push("dead");
  else if (disconnected) notes.push("offline");
  else notes.push(`${FORMAT_INT.format(Math.round(hpNow))} of ${FORMAT_INT.format(Math.round(hpMax))} health (${pct}%)`);
  if (outOfRange) notes.push("out of range");
  if (targeted) notes.push("targeted");
  if (threatState === "high") notes.push("has threat");
  else if (threatState === "warning") notes.push("high threat");
  if (dispelKind) notes.push(`removable ${dispelKind} debuff`);
  if (unit.resource && !dead) notes.push(`${Math.round(unit.resource.now)} ${unit.resource.kind}`);
  setAttr(el, prev, "aria-label", `${unit.name}, ${notes.join(", ")}`);

  const tookHit = !unitChanged && !dead && prev.healthNow !== undefined && hpNow < prev.healthNow && (prev.healthNow - hpNow) / Math.max(1, hpMax) >= 0.015;
  if (options.hit === true || (tookHit && options.hit !== false)) {
    playHit(el);
  }

  prev.unitId = unit.id;
  prev.healthNow = hpNow;
}

export function triggerUnitHit(el) {
  playHit(el);
}

function createSlotFromTemplate(host) {
  const tpl = host.querySelector(":scope > template");
  if (tpl?.content?.firstElementChild) {
    return tpl.content.firstElementChild.cloneNode(true);
  }
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-slot";
  btn.dataset.size = "compact";
  btn.innerHTML = `<kbd class="sd-game-slot-key"></kbd><span class="sd-game-slot-time"></span><span class="sd-game-slot-count sd-count"></span>`;
  return btn;
}

function isTrackedSlot(slot, now, alwaysSet, metaMap) {
  const id = slot.ability.id;
  const cooling = Boolean(slot.cooldown && slot.cooldown.end > now);
  const meta = metaMap.get(id) ?? { wasCooling: false, holdUntil: -Infinity };
  if (meta.wasCooling && !cooling && !slot.proc) {
    meta.holdUntil = now + READY_HOLD;
  }
  meta.wasCooling = cooling;
  metaMap.set(id, meta);
  return cooling || Boolean(slot.proc) || alwaysSet.has(id) || now < meta.holdUntil;
}

function playClusterEnter(el) {
  if (reducedMotion()) return;
  el.setAttribute("data-cluster-state", "entering");
  const done = () => {
    if (el.getAttribute("data-cluster-state") === "entering") {
      el.removeAttribute("data-cluster-state");
    }
  };
  el.addEventListener("animationend", done, { once: true });
}

function playClusterLeave(el, hostRect, elRect) {
  if (reducedMotion()) {
    el.remove();
    return;
  }
  if (el.getAttribute("data-cluster-state") === "leaving") return;
  el.style.left = `${Math.round(elRect.left - hostRect.left)}px`;
  el.style.top = `${Math.round(elRect.top - hostRect.top)}px`;
  el.style.width = `${Math.round(elRect.width)}px`;
  el.style.height = `${Math.round(elRect.height)}px`;
  el.removeAttribute("data-key");
  el.tabIndex = -1;
  el.inert = true;
  el.setAttribute("aria-hidden", "true");
  el.setAttribute("data-cluster-state", "leaving");
  const cleanup = () => el.remove();
  el.addEventListener("animationend", cleanup, { once: true });
  setTimeout(cleanup, 220);
}

export function renderCluster(el, state, now = 0, options = {}) {
  if (!el || !state?.player) return;
  let cstate = CLUSTER_STATE.get(el);
  if (!cstate) {
    cstate = { keysSig: "", hpNow: undefined, slotMeta: new Map(), combatAttr: null };
    CLUSTER_STATE.set(el, cstate);
  }

  const player = state.player;
  const inCombat = Boolean(options.inCombat ?? state.inCombat);
  const combatStr = inCombat ? "true" : "false";
  if (cstate.combatAttr !== combatStr) {
    el.setAttribute("data-combat", combatStr);
    cstate.combatAttr = combatStr;
  }

  const pipsWrap = el.querySelector(":scope > .sd-game-cluster-pips");
  const pipsEl = pipsWrap?.querySelector(".sd-game-pips") ?? el.querySelector(".sd-game-pips");
  const combo = options.combo !== undefined ? options.combo : state.combo;
  if (pipsWrap) {
    pipsWrap.hidden = !combo || !(combo.max > 0);
  }
  if (pipsEl && combo && combo.max > 0) {
    renderComboPips(pipsEl, combo, now);
  }

  const healthBar = el.querySelector(":scope > .sd-game-cluster-health");
  if (healthBar) {
    const hpMax = Math.max(0, Number(player.health?.max) || 0);
    const hpNow = player.dead ? 0 : Math.max(0, Number(player.health?.now) || 0);
    const pct = hpMax > 0 ? Math.round((hpNow / hpMax) * 100) : 0;
    renderBar(healthBar, player.dead ? { now: 0, max: hpMax, absorb: 0, incoming: 0 } : player.health, {
      label: player.dead ? "Dead" : `${pct}%`,
      hit: false,
    });
    const tookHit = !player.dead && cstate.hpNow !== undefined && hpNow < cstate.hpNow && (cstate.hpNow - hpNow) / Math.max(1, hpMax) >= 0.015;
    if (options.hit === true || (tookHit && options.hit !== false)) playHit(el);
    cstate.hpNow = hpNow;
  }

  const resBar = el.querySelector(":scope > .sd-game-cluster-resource");
  if (resBar) {
    if (player.resource) {
      if (resBar.hidden) resBar.hidden = false;
      if (cstate.resKind !== player.resource.kind) {
        resBar.dataset.resource = player.resource.kind;
        cstate.resKind = player.resource.kind;
        resBar.setAttribute("aria-label", cap(player.resource.kind));
      }
      renderBar(resBar, player.dead ? { now: 0, max: player.resource.max } : player.resource, { hit: false });
    } else if (!resBar.hidden) {
      resBar.hidden = true;
    }
  }

  const castEl = el.querySelector(":scope > .sd-game-cluster-cast");
  if (castEl) {
    renderCast(castEl, player.dead ? null : player.cast, now, options.castOptions);
  }

  const slotsHost = el.querySelector(":scope > .sd-game-cluster-slots");
  if (!slotsHost) return;

  const allSlots = Array.isArray(options.slots ?? state.slots) ? (options.slots ?? state.slots) : [];
  const alwaysSet = new Set(Array.isArray(options.alwaysShow) ? options.alwaysShow : []);
  const tracked = allSlots.filter((s) => s?.ability && isTrackedSlot(s, now, alwaysSet, cstate.slotMeta));
  const nextSig = tracked.map((s) => s.ability.id).join("\0");
  const structural = nextSig !== cstate.keysSig;

  const existing = new Map();
  const prevRects = new Map();
  const hostRect = structural ? slotsHost.getBoundingClientRect() : null;

  for (const child of slotsHost.children) {
    if (child.tagName === "TEMPLATE") continue;
    const key = child.dataset?.key;
    if (!key) continue;
    existing.set(key, child);
    if (structural) prevRects.set(key, child.getBoundingClientRect());
  }

  const nextKeys = new Set(tracked.map((s) => s.ability.id));
  for (const [key, node] of existing) {
    if (!nextKeys.has(key)) {
      playClusterLeave(node, hostRect, prevRects.get(key) ?? node.getBoundingClientRect());
      existing.delete(key);
    }
  }

  if (structural) {
    const newNodes = [];
    let cursor = slotsHost.firstElementChild;
    while (cursor && cursor.tagName === "TEMPLATE") cursor = cursor.nextElementSibling;
    for (const slot of tracked) {
      const id = slot.ability.id;
      let node = existing.get(id);
      if (!node) {
        node = createSlotFromTemplate(slotsHost);
        node.dataset.key = id;
        node.dataset.size = "compact";
        newNodes.push(node);
      }
      renderSlot(node, slot, now);
      while (cursor && cursor.getAttribute("data-cluster-state") === "leaving") cursor = cursor.nextElementSibling;
      if (node !== cursor) slotsHost.insertBefore(node, cursor);
      else cursor = cursor.nextElementSibling;
    }
    for (const node of newNodes) playClusterEnter(node);
    if (!reducedMotion() && prevRects.size > 0) {
      if (newNodes.length > 0) {
        for (const node of existing.values()) {
          const prevAnim = CLUSTER_MOVE_ANIMS.get(node);
          if (prevAnim) {
            prevAnim.cancel();
            CLUSTER_MOVE_ANIMS.delete(node);
          }
        }
      } else {
        const moveDur = parseFloat(getComputedStyle(slotsHost).getPropertyValue("--sd-motion-move")) || 200;
        const moveEase = getComputedStyle(slotsHost).getPropertyValue("--sd-ease-move").trim() || "cubic-bezier(0.2, 0.8, 0.2, 1)";
        for (const [key, prevRect] of prevRects) {
          const node = existing.get(key);
          if (!node || typeof node.animate !== "function") continue;
          const nextRect = node.getBoundingClientRect();
          const dx = prevRect.left - nextRect.left;
          const dy = prevRect.top - nextRect.top;
          if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
            const prevAnim = CLUSTER_MOVE_ANIMS.get(node);
            if (prevAnim) prevAnim.cancel();
            const anim = node.animate(
              [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0px, 0px)" }],
              { duration: moveDur, easing: moveEase },
            );
            anim.id = "sd-game-cluster-move";
            CLUSTER_MOVE_ANIMS.set(node, anim);
          }
        }
      }
    }
    cstate.keysSig = nextSig;
  } else {
    for (const slot of tracked) {
      const node = existing.get(slot.ability.id);
      if (node) renderSlot(node, slot, now);
    }
  }
}