import { flashGlow } from "../glow.js";
import { renderBar } from "./bar.js";
import { gameIcon } from "./icon.js";
import { hideTip, showTip } from "./tip.js";

export * from "./talents.js";

const FORMAT = new Intl.NumberFormat("en-US");
const SHEET_STATE = new WeakMap();
const ACH_STATE = new WeakMap();
const XP_STATE = new WeakMap();
const NUMBER_ANIMS = new WeakMap();
const NUMBER_VALUES = new WeakMap();

function readTravelMs(el) {
  if (typeof getComputedStyle !== "function") return 360;
  const raw = getComputedStyle(el || document.documentElement).getPropertyValue("--sd-game-motion-travel").trim();
  if (!raw) return 360;
  const n = parseFloat(raw);
  if (!Number.isFinite(n) || n <= 0) return 360;
  return raw.endsWith("s") && !raw.endsWith("ms") ? n * 1000 : n;
}

function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function cap(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : "";
}

function animateNumber(el, from, to, format = (v) => FORMAT.format(Math.round(v)), duration) {
  if (!el) return;
  const prior = NUMBER_ANIMS.get(el);
  if (prior) cancelAnimationFrame(prior);
  const startVal = NUMBER_VALUES.has(el) ? NUMBER_VALUES.get(el) : from;
  if (reducedMotion() || !Number.isFinite(startVal) || Math.abs(to - startVal) < 0.01) {
    el.textContent = format(to);
    el.removeAttribute("data-tick");
    NUMBER_VALUES.set(el, to);
    NUMBER_ANIMS.delete(el);
    return;
  }
  const ms = duration ?? readTravelMs(el);
  const start = performance.now();
  el.setAttribute("data-tick", "");
  function tick(nowMs) {
    const t = Math.min(1, (nowMs - start) / ms);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = startVal + (to - startVal) * eased;
    NUMBER_VALUES.set(el, val);
    el.textContent = format(val);
    if (t < 1) {
      NUMBER_ANIMS.set(el, requestAnimationFrame(tick));
    } else {
      el.removeAttribute("data-tick");
      NUMBER_VALUES.set(el, to);
      NUMBER_ANIMS.delete(el);
    }
  }
  NUMBER_ANIMS.set(el, requestAnimationFrame(tick));
}

function showDeltaBadge(parent, delta, suffix = "") {
  if (!parent || !delta) return;
  const old = parent.querySelector(":scope > .sd-game-stat-delta");
  if (old) old.remove();
  const badge = document.createElement("span");
  badge.className = "sd-game-stat-delta";
  const sign = delta > 0 ? "+" : "";
  badge.dataset.sign = delta > 0 ? "up" : "down";
  const text = Number.isInteger(delta) ? `${sign}${FORMAT.format(delta)}${suffix}` : `${sign}${delta.toFixed(1)}${suffix}`;
  badge.textContent = text;
  parent.append(badge);
  if (!reducedMotion()) {
    badge.addEventListener("animationend", () => badge.remove(), { once: true });
    setTimeout(() => badge.remove(), 1700);
  } else {
    setTimeout(() => badge.remove(), 2200);
  }
}

function showStatTip(row, stat, mode = "hover") {
  if (!row || !stat) return;
  const head = document.createElement("div");
  head.className = "sd-game-char-tip-head";
  const title = document.createElement("span");
  title.className = "sd-game-char-tip-title";
  title.textContent = stat.name;
  const tag = document.createElement("span");
  tag.className = "sd-game-char-tip-tag";
  tag.textContent = `${stat.percent.toFixed(1)}% (${FORMAT.format(stat.rating)})`;
  head.append(title, tag);

  const body = document.createElement("p");
  body.className = "sd-game-char-tip-body";
  body.textContent = stat.description;

  showTip(row, [head, body], {
    id: "sd-game-stat-tip",
    className: "sd-game-char-tip",
    side: "top",
    align: "start",
    offset: 6,
    mode,
  });
}

function reconcileKeyed(host, items, getKey, updateItem) {
  const tpl = host.querySelector(":scope > template");
  const existing = new Map();
  for (const child of host.children) {
    if (child.tagName === "TEMPLATE") continue;
    const key = child.dataset.key;
    if (key) existing.set(key, child);
  }
  const seen = new Set();
  for (const item of items) {
    const key = String(getKey(item));
    seen.add(key);
    let el = existing.get(key);
    if (!el) {
      el = tpl ? tpl.content.firstElementChild.cloneNode(true) : document.createElement("div");
      el.dataset.key = key;
    }
    updateItem(el, item);
    host.append(el);
  }
  for (const [key, el] of existing) {
    if (!seen.has(key)) el.remove();
  }
}

export function renderSheet(el, character) {
  if (!el || !character) return;
  let state = SHEET_STATE.get(el);
  const firstRender = !state;
  if (!state) {
    state = { ilvl: character.itemLevel, primary: {}, secondary: {}, currency: {} };
    SHEET_STATE.set(el, state);
  }

  if (character.who) el.style.setProperty("--who", character.who);
  const nameEl = el.querySelector(".sd-game-sheet-name");
  if (nameEl && nameEl.textContent !== character.name) nameEl.textContent = character.name;
  const classEl = el.querySelector(".sd-game-sheet-class");
  if (classEl && classEl.textContent !== character.className) classEl.textContent = character.className;
  const lvlEl = el.querySelector(".sd-game-sheet-level");
  const lvlText = `Lv. ${character.level}`;
  if (lvlEl && lvlEl.textContent !== lvlText) lvlEl.textContent = lvlText;

  const ilvlEl = el.querySelector(".sd-game-sheet-ilvl-val");
  if (ilvlEl) {
    const prev = state.ilvl;
    if (firstRender || prev === character.itemLevel) {
      if (firstRender) {
        ilvlEl.textContent = String(character.itemLevel);
        NUMBER_VALUES.set(ilvlEl, character.itemLevel);
      }
    } else {
      animateNumber(ilvlEl, prev, character.itemLevel, (v) => String(Math.round(v)));
    }
    state.ilvl = character.itemLevel;
  }

  const primaryHost = el.querySelector(".sd-game-stat-primary-grid");
  if (primaryHost && Array.isArray(character.primary)) {
    reconcileKeyed(
      primaryHost,
      character.primary,
      (s) => s.id ?? s.name,
      (card, stat) => {
        const key = stat.id ?? stat.name;
        const label = card.querySelector(".sd-game-stat-primary-label");
        const row = card.querySelector(".sd-game-stat-primary-row");
        const val = card.querySelector(".sd-game-stat-primary-val");
        if (label && label.textContent !== stat.name) label.textContent = stat.name;
        const prev = state.primary[key];
        if (val) {
          if (firstRender || prev === undefined) {
            val.textContent = FORMAT.format(stat.value);
            NUMBER_VALUES.set(val, stat.value);
          } else if (prev !== stat.value) {
            animateNumber(val, prev, stat.value);
            showDeltaBadge(row, stat.value - prev);
          }
        }
        state.primary[key] = stat.value;
      },
    );
  }

  const secHost = el.querySelector(".sd-game-stat-secondary-list");
  if (secHost && Array.isArray(character.secondary)) {
    reconcileKeyed(
      secHost,
      character.secondary,
      (s) => s.id ?? s.name,
      (row, stat) => {
        const key = stat.id ?? stat.name;
        const name = row.querySelector(".sd-game-stat-row-name");
        const rating = row.querySelector(".sd-game-stat-row-rating");
        const pct = row.querySelector(".sd-game-stat-row-pct");
        if (name && name.textContent !== stat.name) name.textContent = stat.name;
        const prev = state.secondary[key];
        if (rating) {
          let valSpan = rating.querySelector(":scope > .sd-game-stat-rating-num");
          if (!valSpan) {
            valSpan = document.createElement("span");
            valSpan.className = "sd-game-stat-rating-num";
            rating.prepend(valSpan);
          }
          if (firstRender || !prev) {
            valSpan.textContent = FORMAT.format(stat.rating);
            NUMBER_VALUES.set(valSpan, stat.rating);
          } else if (prev.rating !== stat.rating) {
            animateNumber(valSpan, prev.rating, stat.rating);
            showDeltaBadge(rating, stat.rating - prev.rating);
          }
        }
        if (pct) {
          if (firstRender || !prev) {
            pct.textContent = `${stat.percent.toFixed(1)}%`;
            NUMBER_VALUES.set(pct, stat.percent);
          } else if (prev.percent !== stat.percent) {
            animateNumber(pct, prev.percent, stat.percent, (v) => `${v.toFixed(1)}%`);
          }
        }
        state.secondary[key] = { rating: stat.rating, percent: stat.percent };
        if (!row.dataset.tipWired) {
          row.dataset.tipWired = "1";
          row.addEventListener("pointerenter", (e) => {
            if (e.pointerType !== "mouse") return;
            showStatTip(row, row._sdStat, "hover");
          });
          row.addEventListener("pointerleave", () => hideTip(row));
          row.addEventListener("focus", () => {
            if (row.matches(":focus-visible")) showStatTip(row, row._sdStat, "focus");
          });
          row.addEventListener("blur", () => hideTip(row));
        }
        row._sdStat = stat;
      },
    );
  }

  const repHost = el.querySelector(".sd-game-reputation");
  if (repHost && Array.isArray(character.reputation)) {
    renderReputation(repHost, character.reputation);
  }

  const curHost = el.querySelector(".sd-game-currency-list");
  if (curHost && Array.isArray(character.currency)) {
    reconcileKeyed(
      curHost,
      character.currency,
      (c) => c.id ?? c.name,
      (row, cur) => {
        const key = cur.id ?? cur.name;
        const iconBox = row.querySelector(".sd-game-currency-icon");
        if (iconBox && !iconBox.firstElementChild) {
          iconBox.innerHTML = gameIcon(cur.icon ?? key, cur.school ?? "holy");
        }
        if (iconBox && cur.school) iconBox.dataset.school = cur.school;
        const name = row.querySelector(".sd-game-currency-name");
        if (name && name.textContent !== cur.name) name.textContent = cur.name;
        const capEl = row.querySelector(".sd-game-currency-cap");
        if (capEl) {
          const capText = cur.max ? `Cap ${FORMAT.format(cur.max)}` : "Uncapped";
          if (capEl.textContent !== capText) capEl.textContent = capText;
        }
        const val = row.querySelector(".sd-game-currency-val");
        const prev = state.currency[key];
        if (val) {
          if (firstRender || prev === undefined || prev === cur.amount) val.textContent = FORMAT.format(cur.amount);
          else animateNumber(val, prev, cur.amount);
        }
        state.currency[key] = cur.amount;
      },
    );
  }
}

export function renderSpellbook(el, abilities, options = {}) {
  if (!el || !Array.isArray(abilities)) return;
  const schoolFilter = options.school ?? "all";
  const query = String(options.query ?? "").trim().toLowerCase();
  const level = options.level ?? 60;

  const filtered = abilities.filter((ab) => {
    if (schoolFilter !== "all" && ab.school !== schoolFilter) return false;
    if (!query) return true;
    return ab.name.toLowerCase().includes(query) || ab.school.toLowerCase().includes(query) || ab.text.toLowerCase().includes(query);
  });

  const groups = new Map();
  for (const ab of filtered) {
    if (!groups.has(ab.school)) groups.set(ab.school, []);
    groups.get(ab.school).push(ab);
  }

  const listHost = el.querySelector(".sd-game-spellbook-groups") ?? el;
  const emptyEl = el.querySelector(".sd-game-spellbook-empty");
  if (emptyEl) emptyEl.hidden = groups.size > 0;

  reconcileKeyed(
    listHost,
    [...groups.entries()],
    ([school]) => school,
    (section, [school, list]) => {
      section.dataset.school = school;
      const head = section.querySelector(".sd-game-spellbook-head");
      if (head) {
        let dot = head.querySelector(".sd-dot");
        if (!dot) {
          dot = document.createElement("span");
          dot.className = "sd-dot";
          dot.setAttribute("aria-hidden", "true");
          head.prepend(dot);
        }
        dot.dataset.school = school;
        let title = head.querySelector(".sd-game-spellbook-school-name");
        if (!title) {
          title = document.createElement("span");
          title.className = "sd-game-spellbook-school-name";
          head.append(title);
        }
        const label = cap(school);
        if (title.textContent !== label) title.textContent = label;
      }

      const grid = section.querySelector(".sd-game-spellbook-grid");
      if (!grid) return;
      reconcileKeyed(
        grid,
        list,
        (ab) => ab.id,
        (card, ab) => {
          card.dataset.school = ab.school;
          const unlearned = Number.isFinite(ab.learnLevel) && ab.learnLevel > level;
          if (unlearned) card.dataset.unlearned = "";
          else delete card.dataset.unlearned;

          const iconBox = card.querySelector(".sd-game-spell-icon");
          if (iconBox && iconBox.dataset.iconKey !== `${ab.school}:${ab.icon}`) {
            iconBox.innerHTML = gameIcon(ab.icon, ab.school);
            iconBox.dataset.iconKey = `${ab.school}:${ab.icon}`;
          }

          const name = card.querySelector(".sd-game-spell-name");
          if (name && name.textContent !== ab.name) name.textContent = ab.name;

          const tags = card.querySelector(".sd-game-spell-tags");
          if (tags) {
            tags.replaceChildren();
            if (ab.passive) {
              const badge = document.createElement("span");
              badge.className = "sd-badge";
              badge.textContent = "Passive";
              tags.append(badge);
            }
            if (unlearned) {
              const badge = document.createElement("span");
              badge.className = "sd-badge";
              badge.dataset.tone = "pending";
              badge.textContent = `Lv. ${ab.learnLevel}`;
              tags.append(badge);
            } else if (ab.key && !ab.passive) {
              const kbd = document.createElement("kbd");
              kbd.className = "sd-kbd";
              kbd.textContent = ab.key;
              tags.append(kbd);
            }
          }

          const meta = card.querySelector(".sd-game-spell-meta");
          if (meta) {
            const cost = ab.passive ? "Always active" : ab.cost ? `${ab.cost.amount} ${cap(ab.cost.kind)}` : "No cost";
            const cast = ab.passive ? "" : ab.castTime > 0 ? `${ab.castTime} s ${ab.channel ? "channel" : "cast"}` : "Instant";
            const cd = ab.passive ? "" : ab.cooldown > 0 ? `${ab.cooldown} s cd` : "No cd";
            const parts = [cost, cast, cd].filter(Boolean);
            meta.replaceChildren(...parts.map((t) => {
              const span = document.createElement("span");
              span.textContent = t;
              return span;
            }));
          }

          const text = card.querySelector(".sd-game-spell-text");
          if (text && text.textContent !== ab.text) text.textContent = ab.text;
        },
      );
    },
  );
}

export function renderAchievements(el, data) {
  if (!el || !data) return;
  let state = ACH_STATE.get(el);
  const firstRender = !state;
  if (!state) {
    state = { points: 0, earned: new Set() };
    ACH_STATE.set(el, state);
  }

  const category = data.category ?? "all";
  const all = data.items ?? [];
  const totalPoints = all.reduce((sum, a) => sum + (a.earned ? a.points : 0), 0);
  const maxPoints = all.reduce((sum, a) => sum + a.points, 0);
  const earnedCount = all.filter((a) => a.earned).length;

  const ptsEl = el.querySelector(".sd-game-achievements-points");
  if (ptsEl) {
    if (firstRender || state.points === totalPoints) ptsEl.textContent = FORMAT.format(totalPoints);
    else animateNumber(ptsEl, state.points, totalPoints);
    state.points = totalPoints;
  }

  const countEl = el.querySelector(".sd-game-achievements-count");
  const countText = `${earnedCount} of ${all.length} earned`;
  if (countEl && countEl.textContent !== countText) countEl.textContent = countText;

  const overallBar = el.querySelector(".sd-game-achievements-bar");
  if (overallBar) {
    renderBar(overallBar, { now: totalPoints, max: Math.max(1, maxPoints) }, { maxText: true, hit: false });
  }

  const list = category === "all" ? all : all.filter((a) => a.category === category);
  const listHost = el.querySelector(".sd-game-achievements-list");
  if (!listHost) return;

  reconcileKeyed(
    listHost,
    list,
    (a) => a.id,
    (row, ach) => {
      const wasEarned = state.earned.has(ach.id);
      if (ach.earned) row.dataset.earned = "";
      else delete row.dataset.earned;

      const iconBox = row.querySelector(".sd-game-ach-icon");
      if (iconBox && !iconBox.firstElementChild) {
        iconBox.innerHTML = gameIcon(ach.icon ?? ach.id, ach.school ?? "holy");
      }

      const name = row.querySelector(".sd-game-ach-name");
      if (name && name.textContent !== ach.name) name.textContent = ach.name;
      const desc = row.querySelector(".sd-game-ach-desc");
      if (desc && desc.textContent !== ach.description) desc.textContent = ach.description;

      const pts = row.querySelector(".sd-game-ach-pts-val");
      if (pts && pts.textContent !== String(ach.points)) pts.textContent = String(ach.points);

      const dateEl = row.querySelector(".sd-game-ach-date");
      const barEl = row.querySelector(".sd-game-bar");
      if (ach.earned) {
        if (barEl) barEl.hidden = true;
        if (dateEl) {
          dateEl.hidden = false;
          let dot = dateEl.querySelector(".sd-dot");
          if (!dot) {
            dot = document.createElement("span");
            dot.className = "sd-dot";
            dot.dataset.tone = "success";
            dot.setAttribute("aria-hidden", "true");
            dateEl.prepend(dot);
          }
          let txt = dateEl.querySelector(".sd-game-ach-date-text");
          if (!txt) {
            txt = document.createElement("span");
            txt.className = "sd-game-ach-date-text";
            dateEl.append(txt);
          }
          const next = `Earned ${ach.earned}`;
          if (txt.textContent !== next) txt.textContent = next;
        }
        if (!firstRender && !wasEarned) {
          let glow = row.querySelector(":scope > .sd-glow");
          if (!glow) {
            glow = document.createElement("span");
            glow.className = "sd-glow";
            glow.dataset.tone = "success";
            glow.setAttribute("aria-hidden", "true");
            row.append(glow);
          }
          flashGlow(row);
        }
      } else {
        if (dateEl) dateEl.hidden = true;
        if (barEl) {
          barEl.hidden = false;
          renderBar(barEl, { now: ach.now, max: ach.max }, { maxText: true, hit: false });
        }
      }
      if (ach.earned) state.earned.add(ach.id);
      else state.earned.delete(ach.id);
    },
  );
}

const STANDING_TONE = {
  Hostile: "danger",
  Wary: "warning",
  Neutral: "pending",
  Trusted: "accent",
  Sworn: "success",
};

export function renderReputation(el, factions) {
  if (!el || !Array.isArray(factions)) return;
  reconcileKeyed(
    el,
    factions,
    (f) => f.id ?? f.name,
    (row, f) => {
      const tone = STANDING_TONE[f.standing] ?? "pending";
      row.dataset.tone = tone;
      const name = row.querySelector(".sd-game-rep-name");
      if (name && name.textContent !== f.name) name.textContent = f.name;
      const standing = row.querySelector(".sd-game-rep-standing");
      if (standing && standing.textContent !== f.standing) standing.textContent = f.standing;
      const rem = row.querySelector(".sd-game-rep-rem");
      const needed = Math.max(0, f.max - f.now);
      const remText = f.nextStanding ? `${FORMAT.format(needed)} to ${f.nextStanding}` : "Maximum standing";
      if (rem && rem.textContent !== remText) rem.textContent = remText;
      const bar = row.querySelector(".sd-game-bar");
      if (bar) {
        bar.dataset.tone = tone;
        renderBar(bar, { now: f.now, max: f.max }, { segments: 5, maxText: true, hit: false });
      }
    },
  );
}

export function renderXp(el, xp) {
  if (!el || !xp) return;
  let state = XP_STATE.get(el);
  const firstRender = !state;
  if (!state) {
    state = { level: xp.level, now: xp.now };
    XP_STATE.set(el, state);
  }

  const levelEl = el.querySelector(".sd-game-xp-level-num");
  const lvlText = `Level ${xp.level}`;
  if (levelEl && levelEl.textContent !== lvlText) levelEl.textContent = lvlText;

  const pct = xp.max > 0 ? Math.min(100, (xp.now / xp.max) * 100) : 0;
  const valEl = el.querySelector(".sd-game-xp-val");
  const valText = `${FORMAT.format(Math.round(xp.now))} / ${FORMAT.format(Math.round(xp.max))} XP (${pct.toFixed(0)}%)`;
  if (valEl && valEl.textContent !== valText) valEl.textContent = valText;

  const rested = Math.max(0, xp.rested ?? 0);
  const restedFrac = xp.max > 0 ? Math.min(1, rested / xp.max) : 0;
  const restedEl = el.querySelector(".sd-game-xp-rested-label");
  if (restedEl) {
    restedEl.hidden = rested <= 0;
    const text = `Rested +${FORMAT.format(Math.round(rested))}`;
    if (restedEl.textContent !== text) restedEl.textContent = text;
  }

  const bar = el.querySelector(".sd-game-bar");
  if (bar) {
    bar.style.setProperty("--rested", restedFrac.toFixed(4));
    renderBar(bar, { now: xp.now, max: xp.max }, { segments: 10, hit: false });
    if (!firstRender && xp.level > state.level) {
      let glow = bar.querySelector(":scope > .sd-glow");
      if (!glow) {
        glow = document.createElement("span");
        glow.className = "sd-glow";
        glow.dataset.tone = "pending";
        glow.setAttribute("aria-hidden", "true");
        bar.append(glow);
      }
      flashGlow(bar);
    }
  }

  if (!firstRender && xp.gain && xp.gain > 0) {
    const head = el.querySelector(".sd-game-xp-level");
    if (head) {
      const old = head.querySelector(".sd-game-xp-gain");
      if (old) old.remove();
      const gain = document.createElement("span");
      gain.className = "sd-game-xp-gain";
      gain.textContent = `+${FORMAT.format(Math.round(xp.gain))} XP`;
      head.append(gain);
      setTimeout(() => gain.remove(), 1450);
    }
  }

  state.level = xp.level;
  state.now = xp.now;
}

export function renderAttributes(el, state) {
  if (!el || !state) return;
  const poolEl = el.querySelector(".sd-game-attr-pool-val");
  const stagedTotal = state.attributes.reduce((s, a) => s + (state.staged[a.id] || 0), 0);
  const remaining = Math.max(0, state.pool - stagedTotal);
  if (poolEl && poolEl.textContent !== String(remaining)) poolEl.textContent = String(remaining);

  const list = el.querySelector(".sd-game-attr-list");
  if (list) {
    reconcileKeyed(
      list,
      state.attributes,
      (a) => a.id,
      (row, attr) => {
        const staged = state.staged[attr.id] || 0;
        if (staged > 0) row.dataset.staged = "";
        else delete row.dataset.staged;

        const name = row.querySelector(".sd-game-attr-name");
        if (name && name.textContent !== attr.name) name.textContent = attr.name;

        const pending = row.querySelector(".sd-game-attr-pending");
        if (pending) {
          const text = staged > 0 ? `+${staged}` : "";
          if (pending.textContent !== text) pending.textContent = text;
        }

        const preview = row.querySelector(".sd-game-attr-preview");
        if (preview) {
          const count = staged > 0 ? staged : 1;
          const prefix = staged > 0 ? "Pending: " : "Per point: ";
          const text = prefix + attr.effects.map((ef) => `+${Number((ef.perPoint * count).toFixed(1))}${ef.unit ?? ""} ${ef.label}`).join(" · ");
          if (preview.textContent !== text) preview.textContent = text;
        }

        const val = row.querySelector(".sd-game-attr-val");
        const nextVal = String(attr.value + staged);
        if (val && val.textContent !== nextVal) val.textContent = nextVal;

        const dec = row.querySelector('[data-step="-1"]');
        const inc = row.querySelector('[data-step="1"]');
        if (dec) dec.disabled = staged <= 0;
        if (inc) inc.disabled = remaining <= 0;
      },
    );
  }

  const confirmBtn = el.querySelector("[data-attr-confirm]");
  const resetBtn = el.querySelector("[data-attr-reset]");
  if (confirmBtn) confirmBtn.disabled = stagedTotal <= 0;
  if (resetBtn) resetBtn.disabled = stagedTotal <= 0;
}

export function mountAttributes(host, initial, options = {}) {
  if (!host || !initial) return null;
  let state = {
    pool: initial.pool,
    attributes: initial.attributes.map((a) => ({ ...a, effects: [...a.effects] })),
    staged: {},
  };

  function adjust(attrId, delta) {
    const stagedTotal = state.attributes.reduce((s, a) => s + (state.staged[a.id] || 0), 0);
    const cur = state.staged[attrId] || 0;
    if (delta > 0 && stagedTotal >= state.pool) return;
    if (delta < 0 && cur <= 0) return;
    state.staged[attrId] = cur + delta;
    renderAttributes(host, state);
    options.onStage?.(getState());
  }

  function commit() {
    const changed = [];
    for (const a of state.attributes) {
      const add = state.staged[a.id] || 0;
      if (add > 0) {
        a.value += add;
        state.pool -= add;
        changed.push({ id: a.id, added: add, value: a.value });
      }
    }
    state.staged = {};
    renderAttributes(host, state);
    for (const item of changed) {
      const row = host.querySelector(`.sd-game-attr-row[data-key="${item.id}"]`);
      if (row) {
        let glow = row.querySelector(":scope > .sd-glow");
        if (!glow) {
          glow = document.createElement("span");
          glow.className = "sd-glow";
          glow.dataset.tone = "success";
          glow.setAttribute("aria-hidden", "true");
          row.append(glow);
        }
        flashGlow(row);
      }
    }
    if (changed.length) options.onConfirm?.(changed, getState());
  }

  function reset() {
    state.staged = {};
    renderAttributes(host, state);
    options.onStage?.(getState());
  }

  function onClick(event) {
    const stepBtn = event.target.closest("[data-step]");
    if (stepBtn && host.contains(stepBtn)) {
      const row = stepBtn.closest(".sd-game-attr-row");
      if (row?.dataset.key) adjust(row.dataset.key, Number(stepBtn.dataset.step));
      return;
    }
    if (event.target.closest("[data-attr-confirm]") && host.contains(event.target)) {
      commit();
      return;
    }
    if (event.target.closest("[data-attr-reset]") && host.contains(event.target)) {
      reset();
    }
  }

  host.addEventListener("click", onClick);
  renderAttributes(host, state);

  function getState() {
    return {
      pool: state.pool,
      attributes: state.attributes.map((a) => ({ ...a })),
      staged: { ...state.staged },
    };
  }

  function update(next) {
    state = {
      pool: next.pool,
      attributes: next.attributes.map((a) => ({ ...a, effects: [...a.effects] })),
      staged: { ...(next.staged ?? {}) },
    };
    renderAttributes(host, state);
  }

  function destroy() {
    host.removeEventListener("click", onClick);
  }

  return { update, getState, commit, reset, destroy };
}
