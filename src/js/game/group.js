import { renderBar } from "./bar.js";
import { renderAuras } from "./aura.js";

const PARTY_HOST = new WeakMap();
const RAID_HOST = new WeakMap();
const UNIT_CACHE = new WeakMap();

const DEFAULT_DISPEL = ["magic", "curse", "poison", "bleed"];

const ROLE_ICON = {
  tank: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="miter" aria-hidden="true"><path d="M2.2 2H9.8V6.4L6 10.2L2.2 6.4Z"/></svg>`,
  healer: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true"><path d="M6 2.2V9.8M2.2 6H9.8"/></svg>`,
  damage: `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square" aria-hidden="true"><path d="M2.5 9.5L9.5 2.5M6.2 2.5H9.5V5.8"/></svg>`,
};

function formatCompact(n) {
  const abs = Math.abs(Math.round(n));
  if (abs >= 1_000_000) return `${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}m`;
  if (abs >= 1000) return `${(abs / 1000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  return String(abs);
}

function setAttr(el, cache, key, value, attrName = key) {
  if (cache[key] !== value) {
    if (value == null) el.removeAttribute(attrName);
    else el.setAttribute(attrName, value);
    cache[key] = value;
  }
}

function setText(el, cache, key, text) {
  if (cache[key] !== text) {
    el.textContent = text;
    cache[key] = text;
  }
}

function canDispelAura(aura, dispelKinds) {
  if (!aura.harmful || !aura.dispel) return false;
  if (typeof dispelKinds === "function") return Boolean(dispelKinds(aura));
  return dispelKinds.includes(aura.dispel);
}

function resolveThreat(unit) {
  if (unit.threatState) return unit.threatState;
  if (unit.dead || unit.offline) return null;
  if (unit.role === "tank" && unit.threat > 0) return "aggro";
  if (unit.threat >= 0.9 && unit.threat <= 2) return "aggro";
  if (unit.threat >= 0.65 && unit.threat < 0.9) return "high";
  return null;
}

function emitTarget(host, unitId, onTarget) {
  if (typeof onTarget === "function") onTarget(unitId);
  host.dispatchEvent(new CustomEvent("sd:target", { bubbles: true, detail: { unitId } }));
}

function makePartyNode() {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-party-unit";

  const hp = document.createElement("span");
  hp.className = "sd-game-bar sd-game-party-hp";
  hp.dataset.resource = "health";
  hp.dataset.size = "party";
  hp.setAttribute("role", "meter");
  hp.setAttribute("aria-valuemin", "0");
  hp.setAttribute("aria-valuemax", "100");
  hp.setAttribute("aria-valuenow", "100");

  const role = document.createElement("span");
  role.className = "sd-game-party-role";
  role.setAttribute("aria-hidden", "true");

  const label = document.createElement("span");
  label.className = "sd-game-bar-label";

  const value = document.createElement("span");
  value.className = "sd-game-bar-value";
  value.setAttribute("aria-hidden", "true");

  const topStart = document.createElement("span");
  topStart.className = "sd-game-party-corner";
  topStart.dataset.corner = "top-start";

  const topEnd = document.createElement("span");
  topEnd.className = "sd-game-party-corner";
  topEnd.dataset.corner = "top-end";

  const debuffs = document.createElement("span");
  debuffs.className = "sd-game-auras";
  debuffs.dataset.size = "sm";
  debuffs.dataset.anchor = "top-end";
  debuffs.setAttribute("role", "list");
  debuffs.setAttribute("aria-label", "Removable debuffs");
  const tpl = document.createElement("template");
  tpl.innerHTML = `<span class="sd-game-aura" role="listitem"><span class="sd-game-aura-time sd-count"></span><span class="sd-game-aura-stacks sd-count"></span></span>`;
  debuffs.append(tpl);
  topEnd.append(debuffs);

  const bottomStart = document.createElement("span");
  bottomStart.className = "sd-game-party-corner";
  bottomStart.dataset.corner = "bottom-start";

  const bottomEnd = document.createElement("span");
  bottomEnd.className = "sd-game-party-corner";
  bottomEnd.dataset.corner = "bottom-end";

  hp.append(role, label, " ", value, topStart, topEnd, bottomStart, bottomEnd);

  const res = document.createElement("span");
  res.className = "sd-game-bar sd-game-party-res";
  res.dataset.size = "resource";
  res.setAttribute("role", "meter");
  res.setAttribute("aria-valuemin", "0");
  res.setAttribute("aria-valuemax", "100");
  res.setAttribute("aria-valuenow", "100");

  btn.append(hp, res);

  const refs = { btn, hp, role, label, value, topStart, debuffs, bottomStart, bottomEnd, res };
  UNIT_CACHE.set(btn, {
    roleKey: "",
    shieldSig: "",
    hotSig: "",
    debuffSig: "",
    dispelSig: "",
  });
  return refs;
}

function syncPips(container, cache, cacheKey, count, kind, toneSchool) {
  const sig = `${count}:${toneSchool ?? ""}`;
  if (cache[cacheKey] === sig) return;
  cache[cacheKey] = sig;
  container.textContent = "";
  for (let i = 0; i < count; i++) {
    const pip = document.createElement("span");
    pip.className = "sd-game-party-pip";
    pip.dataset.kind = kind;
    if (toneSchool) pip.dataset.school = toneSchool;
    container.append(pip);
  }
}

export function renderParty(host, units, now = 0, options = {}) {
  if (!host) return;
  const list = Array.isArray(units) ? units : [];
  const dispelKinds = options.canDispel ?? DEFAULT_DISPEL;
  const targetId = options.targetId ?? null;
  const maxShow = options.max ?? 5;

  let hstate = PARTY_HOST.get(host);
  if (!hstate) {
    hstate = { nodes: new Map(), onTarget: options.onTarget ?? null };
    PARTY_HOST.set(host, hstate);
    host.addEventListener("click", (event) => {
      const btn = event.target.closest?.(".sd-game-party-unit");
      const id = btn?.dataset?.unitId;
      if (id) emitTarget(host, id, hstate.onTarget);
    });
  }
  hstate.onTarget = options.onTarget ?? null;

  const visible = list.slice(0, maxShow);
  const activeIds = new Set();
  let cursor = host.firstElementChild;

  for (let i = 0; i < visible.length; i++) {
    const u = visible[i];
    activeIds.add(u.id);
    let refs = hstate.nodes.get(u.id);
    if (!refs) {
      refs = makePartyNode();
      refs.btn.dataset.key = u.id;
      refs.btn.dataset.unitId = u.id;
      hstate.nodes.set(u.id, refs);
    }
    if (refs.btn !== cursor) host.insertBefore(refs.btn, cursor);
    else cursor = cursor.nextElementSibling;

    const cache = UNIT_CACHE.get(refs.btn);
    const offline = Boolean(u.offline);
    const dead = Boolean(u.dead) || (!offline && u.health.now <= 0);
    const outOfRange = Boolean(u.outOfRange) || u.inRange === false;
    const threat = options.threatOf ? options.threatOf(u) : resolveThreat(u);
    const unitState = offline ? "offline" : dead ? "dead" : null;
    const isTarget = targetId === u.id;

    setAttr(refs.btn, cache, "data-state", unitState);
    setAttr(refs.btn, cache, "data-range", !dead && !offline && outOfRange ? "out" : null);
    setAttr(refs.btn, cache, "data-threat", threat);
    setAttr(refs.btn, cache, "aria-pressed", String(isTarget));
    setAttr(refs.btn, cache, "data-who", u.who ? "" : null);
    if (u.who && cache.who !== u.who) {
      refs.btn.style.setProperty("--who", u.who);
      cache.who = u.who;
    }

    const roleKey = u.role ?? "";
    if (cache.roleKey !== roleKey) {
      refs.role.innerHTML = ROLE_ICON[roleKey] ?? "";
      refs.role.style.display = ROLE_ICON[roleKey] ? "" : "none";
      cache.roleKey = roleKey;
    }

    const maxHp = Math.max(1, Number(u.health.max) || 1);
    const meter = dead || offline
      ? { now: 0, max: maxHp, absorb: 0, incoming: 0 }
      : u.health;
    const valueText = offline
      ? "Offline"
      : dead
        ? "Dead"
        : outOfRange
          ? "Out"
          : `${Math.round((Math.max(0, u.health.now) / maxHp) * 100)}%`;

    renderBar(refs.hp, meter, {
      label: u.name,
      format: () => valueText,
      hit: dead || offline ? false : undefined,
    });
    setAttr(refs.hp, cache, "hpAriaLabel", `${u.name} health`, "aria-label");

    if (u.resource) {
      setAttr(refs.res, cache, "data-resource", u.resource.kind);
      setAttr(refs.res, cache, "resAriaLabel", `${u.name} ${u.resource.kind}`, "aria-label");
      if (cache.resDisplay !== "") {
        refs.res.style.display = "";
        cache.resDisplay = "";
      }
      renderBar(refs.res, dead || offline ? { now: 0, max: u.resource.max || 1 } : u.resource, { hit: false });
    } else if (cache.resDisplay !== "none") {
      refs.res.style.display = "none";
      cache.resDisplay = "none";
    }

    const auras = Array.isArray(u.auras) ? u.auras : [];
    const dispels = [];
    const hots = [];
    const otherDebuffs = [];
    for (let j = 0; j < auras.length; j++) {
      const a = auras[j];
      if (canDispelAura(a, dispelKinds)) dispels.push(a);
      else if (a.harmful) otherDebuffs.push(a);
      else hots.push(a);
    }
    const showDispels = !dead && !offline ? dispels.slice(0, 1) : [];
    setAttr(refs.hp, cache, "data-has-dispel", showDispels.length > 0 ? "true" : null);
    const dispelSig = showDispels.map((a) => `${a.id}:${a.stacks}:${Math.round(a.end)}`).join(",");
    if (cache.dispelSig !== dispelSig) {
      renderAuras(refs.debuffs, showDispels, now, { size: "sm", canDispel: dispelKinds });
      cache.dispelSig = dispelSig;
    } else if (showDispels.length > 0) {
      renderAuras(refs.debuffs, showDispels, now, { size: "sm", canDispel: dispelKinds });
    }

    syncPips(refs.topStart, cache, "shieldSig", !dead && !offline && u.health.absorb > 0 ? 1 : 0, "shield", null);
    syncPips(refs.bottomStart, cache, "hotSig", !dead && !offline ? Math.min(3, hots.length) : 0, "hot", null);
    const firstDebuff = !dead && !offline ? otherDebuffs[0] : null;
    syncPips(refs.bottomEnd, cache, "debuffSig", firstDebuff ? 1 : 0, "debuff", firstDebuff?.school ?? null);

    const statusNotes = [`${u.name} ${valueText}`];
    if (u.role) statusNotes.push(u.role);
    if (!dead && !offline && outOfRange) statusNotes.push("out of range");
    if (threat === "aggro") statusNotes.push("has threat");
    if (showDispels.length) statusNotes.push(`removable ${showDispels[0].dispel}`);
    setAttr(refs.btn, cache, "aria-label", statusNotes.join(", "));
  }

  for (const [id, refs] of hstate.nodes) {
    if (!activeIds.has(id)) {
      refs.btn.remove();
      hstate.nodes.delete(id);
    }
  }
}

function makeRaidCell() {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-raid-cell";

  const bar = document.createElement("span");
  bar.className = "sd-game-bar sd-game-raid-cell-bar";
  bar.dataset.tone = "";
  bar.setAttribute("aria-hidden", "true");

  const info = document.createElement("span");
  info.className = "sd-game-raid-cell-info";

  const role = document.createElement("span");
  role.className = "sd-game-raid-cell-role";
  role.setAttribute("aria-hidden", "true");

  const name = document.createElement("span");
  name.className = "sd-game-raid-cell-name";

  info.append(role, name);

  const miss = document.createElement("span");
  miss.className = "sd-game-raid-cell-miss";
  miss.setAttribute("aria-hidden", "true");

  const dispel = document.createElement("span");
  dispel.className = "sd-game-raid-cell-dispel";
  dispel.setAttribute("aria-hidden", "true");

  const hots = document.createElement("span");
  hots.className = "sd-game-raid-cell-hots";
  hots.setAttribute("aria-hidden", "true");

  btn.append(bar, info, " ", miss, dispel, hots);

  const cache = {
    roleKey: "",
    dispelSig: "",
    hotSig: "",
    who: "",
    barState: "",
    name: "",
    miss: "",
    ariaLabel: "",
  };
  UNIT_CACHE.set(btn, cache);

  return { btn, bar, role, name, miss, dispel, hots, cache };
}

function ensureRaidGroups(host, hstate, groupCount) {
  while (hstate.groups.length < groupCount) {
    const idx = hstate.groups.length;
    const wrap = document.createElement("div");
    wrap.className = "sd-game-raid-group";
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", `Group ${idx + 1}`);
    const label = document.createElement("span");
    label.className = "sd-game-raid-group-label";
    label.textContent = `Group ${idx + 1}`;
    wrap.append(label);
    host.append(wrap);
    hstate.groups.push({ wrap, cells: [] });
  }
  while (hstate.groups.length > groupCount) {
    const g = hstate.groups.pop();
    g.wrap.remove();
  }
}

export function renderRaid(host, units, now = 0, options = {}) {
  if (!host) return;
  const list = Array.isArray(units) ? units : [];
  const groupSize = Math.max(1, options.groupSize ?? 5);
  const dispelKinds = options.canDispel ?? DEFAULT_DISPEL;
  const targetId = options.targetId ?? null;

  let hstate = RAID_HOST.get(host);
  if (!hstate) {
    hstate = { groups: [], cellsByUnit: new Map(), onTarget: options.onTarget ?? null };
    RAID_HOST.set(host, hstate);
    host.addEventListener("click", (event) => {
      const cell = event.target.closest?.(".sd-game-raid-cell");
      const id = cell?.dataset?.unitId;
      if (id) emitTarget(host, id, hstate.onTarget);
    });
  }
  hstate.onTarget = options.onTarget ?? null;

  const groupCount = Math.ceil(list.length / groupSize);
  ensureRaidGroups(host, hstate, groupCount);

  for (let gIdx = 0; gIdx < groupCount; gIdx++) {
    const group = hstate.groups[gIdx];
    const start = gIdx * groupSize;
    const end = Math.min(list.length, start + groupSize);
    const needed = end - start;

    while (group.cells.length < needed) {
      const cell = makeRaidCell();
      group.wrap.append(cell.btn);
      group.cells.push(cell);
    }
    while (group.cells.length > needed) {
      const old = group.cells.pop();
      old.btn.remove();
    }

    for (let i = 0; i < needed; i++) {
      const u = list[start + i];
      const cell = group.cells[i];
      const c = cell.cache;
      const offline = Boolean(u.offline);
      const dead = Boolean(u.dead) || (!offline && u.health.now <= 0);
      const outOfRange = Boolean(u.outOfRange) || u.inRange === false;
      const threat = options.threatOf ? options.threatOf(u) : resolveThreat(u);
      const maxHp = Math.max(1, Number(u.health.max) || 1);
      const curHp = Math.max(0, Math.min(maxHp, Number(u.health.now) || 0));
      const frac = curHp / maxHp;
      const missing = maxHp - curHp;

      const cellState = offline ? "offline" : dead ? "dead" : frac <= 0.2 ? "critical" : frac <= 0.35 ? "low" : null;
      const isTarget = targetId === u.id;

      setAttr(cell.btn, c, "data-unit-id", u.id);
      setAttr(cell.btn, c, "data-state", cellState);
      setAttr(cell.btn, c, "data-range", !dead && !offline && outOfRange ? "out" : null);
      setAttr(cell.btn, c, "data-threat", threat);
      setAttr(cell.btn, c, "aria-pressed", String(isTarget));

      const whoVal = u.who ?? "var(--sd-game-health)";
      if (c.who !== whoVal) {
        cell.bar.style.setProperty("--who", whoVal);
        c.who = whoVal;
      }

      const roleKey = u.role ?? "";
      if (c.roleKey !== roleKey) {
        cell.role.innerHTML = ROLE_ICON[roleKey] ?? "";
        cell.role.style.display = ROLE_ICON[roleKey] ? "" : "none";
        c.roleKey = roleKey;
      }

      setText(cell.name, c, "name", u.name);

      const missText = offline
        ? "Off"
        : dead
          ? "Dead"
          : outOfRange
            ? "Out"
            : missing >= 100
              ? `-${formatCompact(missing)}`
              : "";
      setText(cell.miss, c, "miss", missText);

      const meter = dead || offline
        ? { now: 0, max: maxHp, absorb: 0, incoming: 0 }
        : u.health;
      renderBar(cell.bar, meter, { hit: dead || offline ? false : undefined });

      const auras = u.auras;
      let dispelAura = null;
      let hotCount = 0;
      if (!dead && !offline && Array.isArray(auras)) {
        for (let j = 0; j < auras.length; j++) {
          const a = auras[j];
          if (!dispelAura && canDispelAura(a, dispelKinds)) dispelAura = a;
          else if (!a.harmful) hotCount++;
        }
      }

      const dispelSig = dispelAura ? `${dispelAura.id}:${dispelAura.dispel}:${dispelAura.school}` : "";
      if (c.dispelSig !== dispelSig) {
        c.dispelSig = dispelSig;
        if (dispelAura) {
          renderAuras(cell.dispel, [dispelAura], now, { size: "sm", canDispel: dispelKinds });
          for (const focusable of cell.dispel.querySelectorAll("[tabindex]")) {
            focusable.removeAttribute("tabindex");
          }
        } else {
          cell.dispel.textContent = "";
        }
      }

      syncPips(cell.hots, c, "hotSig", Math.min(3, hotCount), "hot", null);

      const aria = offline
        ? `${u.name} ${missText}`
        : dead
          ? `${u.name} ${missText}`
          : dispelAura
            ? `${u.name}${missText ? ` ${missText}` : ""}, ${Math.round(frac * 100)}%, removable ${dispelAura.dispel}`
            : `${u.name}${missText ? ` ${missText}` : ""}, ${Math.round(frac * 100)}%`;
      setAttr(cell.btn, c, "aria-label", aria);
    }
  }
}
