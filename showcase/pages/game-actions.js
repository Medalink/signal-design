import { mountLibrary } from "../library.js";
import { gameIcon } from "../../src/js/game/icon.js";
import { renderBar } from "../../src/js/game/bar.js";
import { initActionBars, renderSlot } from "../../src/js/game/slot.js";

mountLibrary();

const ABILITIES = [
  { id: "cinder-lance", name: "Cinder Lance", icon: 101, school: "fire", key: "1", cost: { kind: "mana", amount: 240 }, castTime: 1.6, cooldown: 0, charges: 1, gcd: true, range: 30, text: "Hurls a focused shaft of kiln fire that burns the target on impact." },
  { id: "kiln-flare", name: "Kiln Flare", icon: 104, school: "fire", key: "2", cost: { kind: "mana", amount: 420 }, castTime: 0, cooldown: 8, charges: 2, gcd: true, range: 30, text: "Detonates a pressurized spark on the target. Holds up to 2 charges." },
  { id: "rime-bolt", name: "Rime Bolt", icon: 202, school: "frost", key: "3", cost: { kind: "mana", amount: 180 }, castTime: 1.4, cooldown: 0, charges: 1, gcd: true, range: 30, text: "Pierces armor with a cold shard, slowing movement briefly." },
  { id: "sleet-wall", name: "Sleet Wall", icon: 207, school: "frost", key: "4", cost: { kind: "mana", amount: 520 }, castTime: 0, cooldown: 14, charges: 1, gcd: true, range: 25, text: "Raises a square barrier of sleet across the targeted ground." },
  { id: "dusk-lash", name: "Dusk Lash", icon: 309, school: "shadow", key: "5", cost: { kind: "mana", amount: 260 }, castTime: 0, cooldown: 6, charges: 1, gcd: true, range: 28, text: "Strikes with shadow thread and restores a small amount of aether." },
  { id: "null-fold", name: "Null Fold", icon: 315, school: "shadow", key: "6", cost: { kind: "aether", amount: 60 }, castTime: 0, cooldown: 18, charges: 1, gcd: true, range: 0, text: "Steps briefly out of sight, cancelling incoming ranged projectiles." },
  { id: "bramble-pin", name: "Bramble Pin", icon: 403, school: "nature", key: "Q", cost: { kind: "focus", amount: 25 }, castTime: 0, cooldown: 10, charges: 1, gcd: true, range: 25, text: "Roots the target in iron-hard briars for 3 seconds." },
  { id: "sap-surge", name: "Sap Surge", icon: 411, school: "nature", key: "E", cost: { kind: "mana", amount: 310 }, castTime: 0, cooldown: 9, charges: 2, gcd: true, range: 35, text: "Restores health immediately and leaves a steady mend behind." },
  { id: "dawn-pike", name: "Dawn Pike", icon: 505, school: "holy", key: "R", cost: { kind: "mana", amount: 290 }, castTime: 0, cooldown: 12, charges: 1, gcd: true, range: 30, text: "Calls a vertical lance of light onto the marked foe." },
  { id: "gilt-aegis", name: "Gilt Aegis", icon: 514, school: "holy", key: "F", cost: { kind: "mana", amount: 460 }, castTime: 0, cooldown: 20, charges: 1, gcd: true, range: 35, text: "Wraps an ally in a flat barrier that absorbs incoming damage." },
  { id: "iron-cleave", name: "Iron Cleave", icon: 602, school: "physical", key: "Z", cost: { kind: "rage", amount: 20 }, castTime: 0, cooldown: 5, charges: 1, gcd: true, range: 0, text: "Sweeps in a short arc in front of you, hitting up to 3 foes." },
  { id: "vein-rend", name: "Vein Rend", icon: 708, school: "blood", key: "X", cost: { kind: "energy", amount: 35 }, castTime: 0, cooldown: 11, charges: 1, gcd: true, range: 0, text: "Opens a deep bleed that ticks every 2 seconds." },

  { id: "ash-step", name: "Ash Step", icon: 118, school: "fire", key: "F1", cost: null, castTime: 0, cooldown: 16, charges: 1, gcd: false, range: 20, text: "Shifts rapidly forward along the floor line." },
  { id: "sear-line", name: "Sear Line", icon: 124, school: "fire", key: "F2", cost: { kind: "mana", amount: 300 }, castTime: 0, cooldown: 9, charges: 1, gcd: true, range: 30, text: "Scorches every enemy standing along a narrow beam." },
  { id: "hail-pin", name: "Hail Pin", icon: 219, school: "frost", key: "F3", cost: { kind: "mana", amount: 210 }, castTime: 0, cooldown: 12, charges: 1, gcd: true, range: 30, text: "Interrupts spellcasting and locks the school for 4 seconds." },
  { id: "glacier-snap", name: "Glacier Snap", icon: 226, school: "frost", key: "F4", cost: { kind: "mana", amount: 440 }, castTime: 0, cooldown: 22, charges: 1, gcd: true, range: 30, text: "Shatters brittle marks on the target for heavy frost damage." },
  { id: "grim-tether", name: "Grim Tether", icon: 322, school: "shadow", key: "F5", cost: { kind: "aether", amount: 40 }, castTime: 0, cooldown: 15, charges: 1, gcd: true, range: 25, text: "Links two foes so damage transfers partially between them." },
  { id: "shade-well", name: "Shade Well", icon: 329, school: "shadow", key: "F6", cost: { kind: "mana", amount: 610 }, castTime: 2.0, cooldown: 30, charges: 1, gcd: true, range: 30, text: "Places a silent ring that drains enemies passing through." },
  { id: "fern-coil", name: "Fern Coil", icon: 421, school: "nature", key: "7", cost: { kind: "focus", amount: 30 }, castTime: 0, cooldown: 14, charges: 1, gcd: true, range: 30, text: "Pulls a distant enemy inward along the ground plane." },
  { id: "bark-veil", name: "Bark Veil", icon: 428, school: "nature", key: "8", cost: null, castTime: 0, cooldown: 28, charges: 1, gcd: false, range: 0, text: "Reduces all damage taken by 20% for 8 seconds." },
  { id: "chime-wave", name: "Chime Wave", icon: 523, school: "holy", key: "9", cost: { kind: "mana", amount: 540 }, castTime: 0, cooldown: 12, charges: 1, gcd: true, range: 20, text: "Emits a crisp pulse that mends nearby allies." },
  { id: "bulwark", name: "Bulwark", icon: 615, school: "physical", key: "0", cost: null, castTime: 0, cooldown: 25, charges: 1, gcd: false, range: 0, text: "Raises guard, deflecting the next three direct strikes." },
  { id: "crimson-pull", name: "Crimson Pull", icon: 716, school: "blood", key: "-", cost: { kind: "rage", amount: 25 }, castTime: 0, cooldown: 16, charges: 1, gcd: true, range: 18, text: "Draws blood energy from the target to mend yourself." },
  { id: "pulse-hex", name: "Pulse Hex", icon: 724, school: "blood", key: "=", cost: { kind: "energy", amount: 40 }, castTime: 0, cooldown: 19, charges: 1, gcd: true, range: 20, text: "Marks the target to echo every critical hit." },
];

const statusEl = document.getElementById("actions-last");
let clock = 0;
let paused = false;

function makeSlotEl() {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-slot";
  return btn;
}

function makeGroupedRow(host, entries) {
  const g1 = document.createElement("div");
  g1.className = "sd-game-actionbar-group";
  const g2 = document.createElement("div");
  g2.className = "sd-game-actionbar-group";
  entries.forEach((entry, i) => {
    const el = makeSlotEl();
    entry.el = el;
    el.addEventListener("click", () => activateSlot(entry));
    (i < 6 ? g1 : g2).append(el);
  });
  host.append(g1, g2);
}

const mainSlots = ABILITIES.map((ability, i) => ({
  ability,
  el: null,
  cooldown: i % 5 === 1 ? { start: 0, end: 4 + (i % 4) * 2 } : null,
  gcd: null,
  charges: ability.charges,
  usable: "yes",
  proc: i === 1,
  active: i === 0,
}));

function activateSlot(slot) {
  if (slot.usable === "dead") return;
  if (slot.ability.gcd) {
    for (const s of mainSlots) {
      if (s.ability.gcd) s.gcd = { start: clock, end: clock + 1.1 };
    }
  }
  if (slot.ability.cooldown > 0) {
    if (slot.charges > 1) {
      slot.charges -= 1;
      if (!slot.cooldown) slot.cooldown = { start: clock, end: clock + Math.min(slot.ability.cooldown, 6) };
    } else if (slot.charges === 1 && !slot.cooldown) {
      slot.charges = slot.ability.charges > 1 ? 0 : 1;
      slot.cooldown = { start: clock, end: clock + Math.min(slot.ability.cooldown, 7) };
    } else if (slot.ability.charges === 1 && slot.proc) {
      slot.proc = false;
      slot.cooldown = { start: clock, end: clock + Math.min(slot.ability.cooldown, 6) };
    }
  }
  if (slot.ability.id === mainSlots[0].ability.id || slot.ability.id === mainSlots[2].ability.id) {
    for (const s of mainSlots) s.active = s === slot;
  }
  slot.proc = false;
  statusEl.textContent = `Triggered ${slot.ability.name}`;
  statusEl.dataset.tone = "success";
  renderSlot(slot.el, slot, clock);
}

makeGroupedRow(document.getElementById("bar-main-1"), mainSlots.slice(0, 12));
makeGroupedRow(document.getElementById("bar-main-2"), mainSlots.slice(12, 24));

document.getElementById("btn-actions-proc").addEventListener("click", () => {
  const target = mainSlots[Math.floor((clock * 3) % 12)];
  target.proc = true;
  target.cooldown = null;
  statusEl.textContent = `Proc on ${target.ability.name}`;
  statusEl.dataset.tone = "pending";
  renderSlot(target.el, target, clock);
});

document.getElementById("btn-actions-gcd").addEventListener("click", () => {
  for (const s of mainSlots) {
    if (s.ability.gcd) s.gcd = { start: clock, end: clock + 1.2 };
  }
  statusEl.textContent = "Global cooldown active";
  statusEl.dataset.tone = "accent";
});

const pauseBtn = document.getElementById("btn-actions-pause");
pauseBtn.addEventListener("click", () => {
  paused = !paused;
  pauseBtn.setAttribute("aria-pressed", String(paused));
  pauseBtn.textContent = paused ? "Resume" : "Pause";
});

const stateSpecs = [
  { label: "Ready", ability: ABILITIES[0], usable: "yes", proc: false, active: false },
  { label: "Cooling", ability: ABILITIES[3], usable: "yes", proc: false, active: false, cd: 8 },
  { label: "Global cooldown", ability: ABILITIES[2], usable: "yes", proc: false, active: false, gcd: 1.5 },
  { label: "Charges", ability: ABILITIES[1], usable: "yes", proc: false, active: false, charges: 2, cd: 5 },
  { label: "Proc", ability: ABILITIES[8], usable: "yes", proc: true, active: false },
  { label: "Active", ability: ABILITIES[10], usable: "yes", proc: false, active: true },
  { label: "No mana", ability: ABILITIES[0], usable: "resource", proc: false, active: false },
  { label: "No energy", ability: ABILITIES[11], usable: "resource", proc: false, active: false },
  { label: "No rage", ability: ABILITIES[22], usable: "resource", proc: false, active: false },
  { label: "Out of range", ability: ABILITIES[4], usable: "range", proc: false, active: false },
  { label: "Unavailable", ability: ABILITIES[17], usable: "dead", proc: false, active: false },
];

const statesGrid = document.getElementById("actions-states-grid");
const stateEntries = stateSpecs.map((spec) => {
  const cell = document.createElement("div");
  cell.className = "flex flex-col items-start gap-2";
  const btn = makeSlotEl();
  const cap = document.createElement("span");
  cap.className = "text-2xs text-fg-muted";
  cap.textContent = spec.label;
  cell.append(btn, cap);
  statesGrid.append(cell);
  return {
    el: btn,
    spec,
    state: {
      ability: spec.ability,
      cooldown: spec.cd ? { start: 0, end: spec.cd } : null,
      gcd: spec.gcd ? { start: 0, end: spec.gcd } : null,
      charges: spec.charges ?? spec.ability.charges,
      usable: spec.usable,
      proc: spec.proc,
      active: spec.active,
    },
  };
});

const chargeHost = document.getElementById("bar-charges");
const chargeEntries = [
  { ability: { ...ABILITIES[1], key: "1", charges: 3, cooldown: 4.5 }, charges: 2, cooldown: { start: 0, end: 4.5 }, gcd: null, usable: "yes", proc: false, active: false },
  { ability: { ...ABILITIES[7], key: "2", charges: 2, cooldown: 5.5 }, charges: 1, cooldown: { start: 0, end: 5.5 }, gcd: null, usable: "yes", proc: true, active: false },
  { ability: { ...ABILITIES[12], key: "3", charges: 4, cooldown: 3.8 }, charges: 3, cooldown: { start: 0, end: 3.8 }, gcd: null, usable: "yes", proc: false, active: false },
].map((entry) => {
  const el = makeSlotEl();
  el.addEventListener("click", () => spendCharge(entry));
  chargeHost.append(el);
  entry.el = el;
  return entry;
});

function spendCharge(entry) {
  if (entry.charges <= 0) return;
  entry.charges -= 1;
  if (!entry.cooldown) entry.cooldown = { start: clock, end: clock + entry.ability.cooldown };
  renderSlot(entry.el, entry, clock);
}

document.getElementById("btn-charges-spend").addEventListener("click", () => {
  for (const e of chargeEntries) spendCharge(e);
});

const stanceAbilities = [
  { id: "st-van", name: "Vanguard", icon: 620, school: "physical", key: "1", cost: null, castTime: 0, cooldown: 0, charges: 1, gcd: false, range: 0, text: "Balanced offensive stance with steady threat generation." },
  { id: "st-ski", name: "Skirmish", icon: 624, school: "nature", key: "2", cost: null, castTime: 0, cooldown: 0, charges: 1, gcd: false, range: 0, text: "Increases movement speed and haste by 8%." },
  { id: "st-bul", name: "Bulwark", icon: 629, school: "holy", key: "3", cost: null, castTime: 0, cooldown: 0, charges: 1, gcd: false, range: 0, text: "Hardens guard and raises block efficiency." },
  { id: "st-war", name: "Warden", icon: 635, school: "frost", key: "4", cost: null, castTime: 0, cooldown: 0, charges: 1, gcd: false, range: 0, text: "Extends aura range and calms incoming spell damage." },
];
const stanceHost = document.getElementById("bar-stance");
const stanceSlots = stanceAbilities.map((ability, i) => {
  const el = makeSlotEl();
  const state = { ability, cooldown: null, gcd: null, charges: 1, usable: "yes", proc: false, active: i === 0 };
  el.addEventListener("click", () => {
    for (const s of stanceSlots) {
      s.state.active = s.state === state;
      renderSlot(s.el, s.state, clock);
    }
  });
  stanceHost.append(el);
  renderSlot(el, state, clock);
  return { el, state };
});

const petAbilities = [
  { id: "pet-eng", name: "Engage", icon: 731, school: "blood", key: "1", cost: null, castTime: 0, cooldown: 0, charges: 1, gcd: false, range: 35, text: "Commands your companion to press your current target." },
  { id: "pet-fol", name: "Follow", icon: 432, school: "nature", key: "2", cost: null, castTime: 0, cooldown: 0, charges: 1, gcd: false, range: 0, text: "Recalls your companion to your flank." },
  { id: "pet-hld", name: "Hold", icon: 640, school: "physical", key: "3", cost: null, castTime: 0, cooldown: 0, charges: 1, gcd: false, range: 0, text: "Orders your companion to guard its current ground." },
  { id: "pet-rnd", name: "Rend", icon: 739, school: "blood", key: "4", cost: null, castTime: 0, cooldown: 6, charges: 1, gcd: false, range: 5, text: "Quick laceration applied on your companion's next bite." },
  { id: "pet-dis", name: "Dismiss", icon: 344, school: "shadow", key: "5", cost: null, castTime: 0, cooldown: 0, charges: 1, gcd: false, range: 0, text: "Sends your companion back out of combat." },
];
const petHost = document.getElementById("bar-pet");
const petSlots = petAbilities.map((ability, i) => {
  const el = makeSlotEl();
  const state = { ability, cooldown: null, gcd: null, charges: 1, usable: "yes", proc: false, active: i === 0 };
  el.addEventListener("click", () => {
    if (i <= 2) {
      for (let j = 0; j <= 2; j++) {
        petSlots[j].state.active = j === i;
        renderSlot(petSlots[j].el, petSlots[j].state, clock);
      }
    } else if (ability.cooldown > 0) {
      state.cooldown = { start: clock, end: clock + ability.cooldown };
      renderSlot(el, state, clock);
    }
  });
  petHost.append(el);
  renderSlot(el, state, clock);
  return { el, state };
});

const vertHost = document.getElementById("bar-vertical");
const vertGroup = document.createElement("div");
vertGroup.className = "sd-game-actionbar-group";
vertHost.append(vertGroup);
const vertSlots = ABILITIES.slice(0, 6).map((ability, i) => {
  const el = makeSlotEl();
  const state = { ability, cooldown: i === 2 ? { start: 0, end: 5 } : null, gcd: null, charges: ability.charges, usable: "yes", proc: i === 4, active: false };
  el.addEventListener("click", () => {
    if (!state.cooldown) state.cooldown = { start: clock, end: clock + 5 };
    renderSlot(el, state, clock);
  });
  vertGroup.append(el);
  renderSlot(el, state, clock);
  return { el, state };
});

const compactHost = document.getElementById("bar-compact");
const compactSlots = ABILITIES.slice(0, 6).map((ability, i) => {
  const el = makeSlotEl();
  const state = { ability, cooldown: i === 1 || i === 3 ? { start: 0, end: 4 + i } : null, gcd: null, charges: ability.charges, usable: "yes", proc: i === 5, active: false };
  el.addEventListener("click", () => {
    state.cooldown = { start: clock, end: clock + 4 };
    renderSlot(el, state, clock);
  });
  compactHost.append(el);
  renderSlot(el, state, clock);
  return { el, state };
});
const clusterHp = document.getElementById("cluster-hp");
const clusterRes = document.getElementById("cluster-res");

const ICON_SCHOOLS = ["fire", "frost", "shadow", "nature", "holy", "physical", "blood"];
const sheetHost = document.getElementById("icons-sheet");
const seedReadout = document.getElementById("icons-seed-readout");
let seedOffset = 0;

function renderIconSheet() {
  sheetHost.replaceChildren();
  for (const school of ICON_SCHOOLS) {
    const group = document.createElement("div");
    group.className = "grid gap-2";
    const head = document.createElement("span");
    head.className = "text-2xs font-medium";
    head.dataset.school = school;
    head.style.color = "var(--tone)";
    head.textContent = school[0].toUpperCase() + school.slice(1);
    const grid = document.createElement("div");
    grid.className = "flex flex-wrap gap-2";
    for (let i = 0; i < 10; i++) {
      const seed = seedOffset * 100 + ICON_SCHOOLS.indexOf(school) * 37 + i + 1;
      const cell = document.createElement("div");
      cell.className = "inline-grid place-items-center bg-surface text-fg-muted";
      cell.style.width = "40px";
      cell.style.height = "40px";
      cell.style.padding = "6px";
      cell.setAttribute("role", "img");
      cell.setAttribute("aria-label", `${school} icon seed ${seed}`);
      cell.innerHTML = gameIcon(seed, school);
      grid.append(cell);
    }
    group.append(head, grid);
    sheetHost.append(group);
  }
  seedReadout.textContent = `Seed offset: ${seedOffset} · 70 glyphs`;
}

document.getElementById("btn-icons-reseed").addEventListener("click", () => {
  seedOffset += 1;
  renderIconSheet();
});

renderIconSheet();
initActionBars();

let last = performance.now();
let autoCastAt = 1.1;
let autoIdx = 0;

function frame(nowMs) {
  const dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  if (!paused && !document.hidden) {
    clock += dt;

    if (clock >= autoCastAt) {
      autoCastAt = clock + 1.5;
      const candidate = mainSlots[autoIdx % 12];
      autoIdx += 1;
      if (!candidate.cooldown || clock >= candidate.cooldown.end) {
        candidate.gcd = null;
        for (const s of mainSlots) {
          if (s.ability.gcd) s.gcd = { start: clock, end: clock + 0.95 };
        }
        candidate.cooldown = { start: clock, end: clock + 4 + (autoIdx % 4) };
        if (candidate.ability.charges > 1) candidate.charges = Math.max(1, candidate.charges - 1);
      }
      if (autoIdx % 4 === 0) {
        const procTarget = mainSlots[(autoIdx + 3) % 12];
        procTarget.proc = true;
      } else if (autoIdx % 4 === 2) {
        for (const s of mainSlots) s.proc = false;
        mainSlots[8].proc = true;
      }
    }

    for (const s of mainSlots) {
      if (s.cooldown && clock >= s.cooldown.end) {
        if (s.ability.charges > 1 && s.charges < s.ability.charges) {
          s.charges += 1;
          s.cooldown = s.charges < s.ability.charges ? { start: clock, end: clock + 4.2 } : null;
        } else {
          s.cooldown = null;
        }
      }
      if (s.gcd && clock >= s.gcd.end) s.gcd = null;
      renderSlot(s.el, s, clock);
    }

    for (const item of stateEntries) {
      if (item.spec.cd && clock >= item.state.cooldown.end) {
        item.state.cooldown = { start: clock, end: clock + item.spec.cd };
      }
      if (item.spec.gcd && clock >= item.state.gcd.end) {
        item.state.gcd = { start: clock, end: clock + item.spec.gcd };
      }
      renderSlot(item.el, item.state, clock);
    }

    for (const c of chargeEntries) {
      if (c.cooldown && clock >= c.cooldown.end) {
        c.charges = Math.min(c.ability.charges, c.charges + 1);
        c.cooldown = c.charges < c.ability.charges ? { start: clock, end: clock + c.ability.cooldown } : null;
      }
      renderSlot(c.el, c, clock);
    }

    for (const v of vertSlots) {
      if (v.state.cooldown && clock >= v.state.cooldown.end) v.state.cooldown = null;
      renderSlot(v.el, v.state, clock);
    }

    for (const k of compactSlots) {
      if (k.state.cooldown && clock >= k.state.cooldown.end) {
        k.state.cooldown = { start: clock, end: clock + 4.2 };
      }
      renderSlot(k.el, k.state, clock);
    }

    const chp = Math.round(12400 * (0.72 + 0.18 * Math.sin(clock * 0.85)));
    const cres = Math.round(4800 * (0.64 + 0.25 * Math.cos(clock * 0.7)));
    renderBar(clusterHp, { now: chp, max: 12400 }, { hit: false });
    renderBar(clusterRes, { now: cres, max: 4800 }, { hit: false });
  }
  requestAnimationFrame(frame);
}

for (const s of mainSlots) renderSlot(s.el, s, clock);
for (const item of stateEntries) renderSlot(item.el, item.state, clock);
for (const c of chargeEntries) renderSlot(c.el, c, clock);
requestAnimationFrame(frame);
