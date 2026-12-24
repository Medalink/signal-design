import { renderBar } from "./bar.js";
import { renderAuras } from "./aura.js";
import { renderCast } from "./cast.js";

const BOSS_CACHE = new WeakMap();
const FORMAT = new Intl.NumberFormat("en-US");
const DEFAULT_MARKS = [0.7, 0.35];

const HAZARD_SVG = `<svg class="sd-game-boss-enrage-icon" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="miter" aria-hidden="true"><path d="M6 1.5L11 10.2H1Z"/><line x1="6" y1="4.8" x2="6" y2="7.2"/><rect x="5.4" y="8.2" width="1.2" height="1.2" fill="currentColor" stroke="none"/></svg>`;

function setAttr(el, cache, key, value) {
  if (cache[key] !== value) {
    if (value == null) el.removeAttribute(key);
    else el.setAttribute(key, value);
    cache[key] = value;
  }
}

function setText(el, cache, key, text) {
  if (cache[key] !== text) {
    el.textContent = text;
    cache[key] = text;
  }
}

function formatEnrage(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function ensureStructure(el) {
  let state = BOSS_CACHE.get(el);
  if (state) return state;

  let head = el.querySelector(":scope > .sd-game-boss-head");
  if (!head) {
    head = document.createElement("div");
    head.className = "sd-game-boss-head";
    el.append(head);
  }
  let identity = head.querySelector(":scope > .sd-game-boss-identity");
  if (!identity) {
    identity = document.createElement("div");
    identity.className = "sd-game-boss-identity";
    head.append(identity);
  }
  let nameEl = identity.querySelector(":scope > .sd-game-boss-name");
  if (!nameEl) {
    nameEl = document.createElement("span");
    nameEl.className = "sd-game-boss-name";
    identity.append(nameEl);
  }
  let phaseEl = identity.querySelector(":scope > .sd-game-boss-phase");
  if (!phaseEl) {
    phaseEl = document.createElement("span");
    phaseEl.className = "sd-game-boss-phase";
    identity.append(phaseEl);
  }
  let enrageEl = head.querySelector(":scope > .sd-game-boss-enrage");
  if (!enrageEl) {
    enrageEl = document.createElement("span");
    enrageEl.className = "sd-game-boss-enrage";
    enrageEl.dataset.state = "idle";
    enrageEl.innerHTML = `${HAZARD_SVG}<span class="sd-game-boss-enrage-text"></span>`;
    head.append(enrageEl);
  }
  const enrageText = enrageEl.querySelector(".sd-game-boss-enrage-text") ?? enrageEl;

  let wrap = el.querySelector(":scope > .sd-game-boss-bar-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "sd-game-boss-bar-wrap";
    el.append(wrap);
  }
  let bar = wrap.querySelector(":scope > .sd-game-boss-hp");
  if (!bar) {
    bar = document.createElement("div");
    bar.className = "sd-game-bar sd-game-boss-hp";
    bar.dataset.reaction = "hostile";
    bar.dataset.size = "boss";
    bar.setAttribute("role", "meter");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    bar.setAttribute("aria-valuenow", "100");
    wrap.append(bar);
  }
  let labelEl = bar.querySelector(":scope > .sd-game-bar-label");
  if (!labelEl) {
    labelEl = document.createElement("span");
    labelEl.className = "sd-game-bar-label";
    bar.prepend(labelEl);
  }
  let pctEl = bar.querySelector(":scope > .sd-game-boss-pct");
  if (!pctEl) {
    pctEl = document.createElement("span");
    pctEl.className = "sd-game-boss-pct";
    bar.append(pctEl);
  }
  let marksEl = wrap.querySelector(":scope > .sd-game-boss-marks");
  if (!marksEl) {
    marksEl = document.createElement("div");
    marksEl.className = "sd-game-boss-marks";
    marksEl.setAttribute("aria-hidden", "true");
    wrap.append(marksEl);
  }
  let sweepEl = wrap.querySelector(":scope > .sd-game-boss-sweep");
  if (!sweepEl) {
    sweepEl = document.createElement("div");
    sweepEl.className = "sd-game-boss-sweep";
    sweepEl.setAttribute("aria-hidden", "true");
    wrap.append(sweepEl);
  }

  let foot = el.querySelector(":scope > .sd-game-boss-foot");
  if (!foot) {
    foot = document.createElement("div");
    foot.className = "sd-game-boss-foot";
    el.append(foot);
  }
  let castEl = foot.querySelector(":scope > .sd-game-boss-cast");
  if (!castEl) {
    castEl = document.createElement("div");
    castEl.className = "sd-game-cast sd-game-boss-cast";
    castEl.dataset.state = "idle";
    castEl.setAttribute("role", "progressbar");
    castEl.setAttribute("aria-label", "Boss cast");
    castEl.setAttribute("aria-valuemin", "0");
    castEl.setAttribute("aria-valuemax", "100");
    castEl.setAttribute("aria-valuenow", "0");
    foot.append(castEl);
  }
  let aurasEl = foot.querySelector(":scope > .sd-game-boss-auras");
  if (!aurasEl) {
    aurasEl = document.createElement("div");
    aurasEl.className = "sd-game-auras sd-game-boss-auras";
    aurasEl.dataset.size = "sm";
    aurasEl.dataset.anchor = "top-end";
    aurasEl.setAttribute("role", "list");
    aurasEl.setAttribute("aria-label", "Boss auras");
    const tpl = document.createElement("template");
    tpl.innerHTML = `<div class="sd-game-aura" role="listitem"><span class="sd-game-aura-time sd-count"></span><span class="sd-game-aura-stacks sd-count"></span></div>`;
    aurasEl.append(tpl);
    foot.append(aurasEl);
  }

  state = {
    nameEl,
    phaseEl,
    enrageEl,
    enrageText,
    bar,
    pctEl,
    marksEl,
    sweepEl,
    castEl,
    aurasEl,
    marksSig: "",
    markNodes: [],
    lastPhase: -1,
    phaseText: "",
    nameText: "",
    pctText: "",
    enrageState: "idle",
    enrageLabel: "",
    lastCastSnap: null,
  };
  BOSS_CACHE.set(el, state);
  return state;
}

function triggerPhaseEffects(s) {
  s.sweepEl.removeAttribute("data-sweep");
  s.phaseEl.removeAttribute("data-changing");
  void s.sweepEl.offsetWidth;
  s.sweepEl.dataset.sweep = "true";
  s.phaseEl.dataset.changing = "true";
}

function syncMarks(s, marks, hpFrac) {
  const sig = marks.join(",");
  if (s.marksSig !== sig) {
    s.marksSig = sig;
    s.marksEl.textContent = "";
    s.markNodes = [];
    for (let i = 0; i < marks.length; i++) {
      const m = document.createElement("span");
      m.className = "sd-game-boss-mark";
      m.style.left = `${(marks[i] * 100).toFixed(2)}%`;
      s.marksEl.append(m);
      s.markNodes.push({ el: m, at: marks[i], crossed: "" });
    }
  }
  for (let i = 0; i < s.markNodes.length; i++) {
    const item = s.markNodes[i];
    const crossed = hpFrac <= item.at ? "true" : "false";
    if (item.crossed !== crossed) {
      item.el.dataset.crossed = crossed;
      item.crossed = crossed;
    }
  }
}

export function renderBoss(el, boss, state = {}, now = 0, options = {}) {
  if (!el || !boss) return;
  const s = ensureStructure(el);

  const maxHp = Math.max(1, Number(boss.health.max) || 1);
  const curHp = Math.max(0, Math.min(maxHp, Number(boss.health.now) || 0));
  const frac = curHp / maxHp;
  const pct = frac * 100;

  setText(s.nameEl, s, "nameText", boss.name);

  const phaseIndex = state?.phase?.index ?? 0;
  const phaseName = state?.phase?.name ?? "";
  const phaseLabel = phaseName ? `Phase ${phaseIndex + 1} · ${phaseName}` : `Phase ${phaseIndex + 1}`;
  if (s.lastPhase !== -1 && phaseIndex !== s.lastPhase) {
    triggerPhaseEffects(s);
  }
  s.lastPhase = phaseIndex;
  setText(s.phaseEl, s, "phaseText", phaseLabel);

  const marks = options.phaseMarks ?? DEFAULT_MARKS;
  syncMarks(s, marks, frac);

  const hpText = options.formatHealth
    ? options.formatHealth(curHp, maxHp)
    : `${FORMAT.format(Math.round(curHp))} / ${FORMAT.format(Math.round(maxHp))}`;
  renderBar(s.bar, boss.health, { label: hpText });
  const barLabel = `${boss.name} health`;
  if (s.barLabel !== barLabel) {
    s.bar.setAttribute("aria-label", barLabel);
    s.barLabel = barLabel;
  }
  setText(s.pctEl, s, "pctText", `${pct.toFixed(1)}%`);

  const enrage = state?.enrage ?? null;
  if (!enrage || !Number.isFinite(enrage.end)) {
    setAttr(s.enrageEl, s, "enrageState", "idle");
  } else {
    const rem = Math.max(0, enrage.end - now);
    const eState = rem <= 10 ? "urgent" : "counting";
    setAttr(s.enrageEl, s, "enrageState", eState);
    if (s.enrageEl.dataset.state !== eState) s.enrageEl.dataset.state = eState;
    const text = rem <= 0 ? "Enraged" : `Enrage ${formatEnrage(rem)}`;
    setText(s.enrageText, s, "enrageLabel", text);
    const aria = rem <= 10 ? `Urgent: enrage in ${Math.ceil(rem)} seconds` : `Enrage in ${Math.ceil(rem)} seconds`;
    if (s.enrageEl.getAttribute("aria-label") !== aria) s.enrageEl.setAttribute("aria-label", aria);
  }
  if (!enrage && s.enrageEl.dataset.state !== "idle") {
    s.enrageEl.dataset.state = "idle";
  }

  if (boss.cast) {
    s.lastCastSnap = boss.cast;
    renderCast(s.castEl, boss.cast, now, options.castOptions);
  } else {
    renderCast(s.castEl, null, now, options.castOptions);
  }

  const auras = Array.isArray(boss.auras) ? boss.auras : [];
  renderAuras(s.aurasEl, auras, now);
}

export function triggerBossPhaseSweep(el) {
  if (!el) return;
  const s = BOSS_CACHE.get(el);
  if (s) triggerPhaseEffects(s);
}
