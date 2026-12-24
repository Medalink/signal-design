import { renderSlot } from "../../src/js/game/slot.js";
import { renderXp } from "../../src/js/game/character.js";

const SECONDARY_DEFS = [
  { id: "sec-tonic", name: "Smoked Tonic", icon: 701, school: "nature", key: "S1", cooldown: 60, text: "Restores health over six seconds." },
  { id: "sec-ward", name: "Iron Phial", icon: 702, school: "holy", key: "S2", cooldown: 90, text: "Raises a brief barrier against incoming damage." },
  { id: "sec-oil", name: "Kiln Oil", icon: 703, school: "fire", key: "S3", cooldown: 45, text: "Coats the blade in furnace grit for burst phases." },
  { id: "sec-horn", name: "Rally Horn", icon: 704, school: "physical", key: "S4", cooldown: 120, text: "Calls the raid to stack on the marker." },
  { id: "sec-flare", name: "Cinder Flare", icon: 705, school: "fire", key: "S5", cooldown: 20, text: "Pings the boss position on the minimap." },
  { id: "sec-ash", name: "Ash Veil", icon: 706, school: "shadow", key: "S6", cooldown: 40, text: "Drops threat briefly during an add switch." },
  { id: "sec-mark-d", name: "Mark Diamond", icon: 707, school: "shadow", key: "A1", cooldown: 1, text: "Calls attention to the target with Diamond." },
  { id: "sec-mark-c", name: "Mark Cross", icon: 708, school: "blood", key: "A2", cooldown: 1, text: "Flags the priority kill target." },
  { id: "sec-mark-s", name: "Mark Square", icon: 709, school: "frost", key: "A3", cooldown: 1, text: "Flags the interrupt assignment." },
  { id: "sec-ready", name: "Ready Check", icon: 710, school: "holy", key: "A4", cooldown: 15, text: "Posts a ready check to raid chat." },
  { id: "sec-group", name: "Swap Grid", icon: 711, school: "physical", key: "A5", cooldown: 0.5, text: "Switches between party frames and the 20-player raid grid." },
  { id: "sec-hearth", name: "Bell Anchor", icon: 712, school: "frost", key: "A6", cooldown: 180, text: "Marks the foundry threshold for regrouping." },
];

function createGroupSlot(bar, id, extraClass = "") {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = extraClass ? `sd-game-slot ${extraClass}` : "sd-game-slot";
  btn.dataset.slotId = id;
  btn.innerHTML = `<kbd class="sd-game-slot-key"></kbd><span class="sd-game-slot-time"></span><span class="sd-game-slot-count sd-count"></span>`;
  return btn;
}

export function createHudActions(root, { encounter, onRefusal, onSecondary }) {
  const mainBar = root.querySelector("#hud-bar-main");
  const secBar = root.querySelector("#hud-bar-secondary");
  const xpEl = root.querySelector("#hud-xp");

  const mainButtons = new Map();
  const secButtons = new Map();
  const secCooldowns = new Map();
  let lastXpNow = -1;
  let lastXpLevel = -1;

  const secondarySlots = SECONDARY_DEFS.map((def) => ({
    ability: {
      id: def.id,
      name: def.name,
      icon: def.icon,
      school: def.school,
      key: def.key,
      cost: null,
      castTime: 0,
      cooldown: def.cooldown,
      charges: 1,
      gcd: false,
      range: 0,
      text: def.text,
    },
    cooldown: null,
    gcd: null,
    charges: 1,
    usable: "yes",
    proc: false,
    active: false,
  }));

  function buildBar(bar, items, map, onClick) {
    if (!bar) return;
    bar.textContent = "";
    for (let g = 0; g < items.length; g += 6) {
      const group = document.createElement("div");
      group.className = "sd-game-actionbar-group";
      const slice = items.slice(g, g + 6);
      for (const slot of slice) {
        const btn = createGroupSlot(bar, slot.ability.id);
        btn.addEventListener("click", () => onClick(slot.ability.id));
        group.append(btn);
        map.set(slot.ability.id, btn);
      }
      bar.append(group);
    }
  }

  function triggerPrimary(abilityId) {
    const res = encounter.press(abilityId);
    if (!res.ok) onRefusal?.(res.reason);
    return res;
  }

  function triggerSecondary(slotId, now) {
    const def = SECONDARY_DEFS.find((d) => d.id === slotId);
    if (!def) return;
    const cd = secCooldowns.get(slotId);
    if (cd && cd.end > now) {
      onRefusal?.("cooldown");
      return;
    }
    secCooldowns.set(slotId, { start: now, end: now + def.cooldown });
    onSecondary?.(def);
  }

  buildBar(mainBar, encounter.state.slots, mainButtons, triggerPrimary);
  buildBar(secBar, secondarySlots, secButtons, (id) => triggerSecondary(id, encounter.state.time));

  function renderFast(state, time) {
    for (let i = 0; i < state.slots.length; i++) {
      const slot = state.slots[i];
      const btn = mainButtons.get(slot.ability.id);
      if (btn) renderSlot(btn, slot, time);
    }
    for (let i = 0; i < secondarySlots.length; i++) {
      const slot = secondarySlots[i];
      const cd = secCooldowns.get(slot.ability.id);
      slot.cooldown = cd && cd.end > time ? cd : null;
      slot.usable = state.player?.dead ? "dead" : "yes";
      const btn = secButtons.get(slot.ability.id);
      if (btn) renderSlot(btn, slot, time);
    }
  }

  function renderSlow(state, force = false, gain = 0) {
    if (!xpEl || !state.xp) return;
    if (!force && state.xp.now === lastXpNow && state.xp.level === lastXpLevel && !gain) return;
    lastXpNow = state.xp.now;
    lastXpLevel = state.xp.level;
    renderXp(xpEl, {
      level: state.xp.level,
      now: state.xp.now,
      max: state.xp.max,
      rested: Math.round(state.xp.max * 0.25),
      gain,
    });
  }

  function reset() {
    secCooldowns.clear();
    lastXpNow = -1;
    lastXpLevel = -1;
  }

  return {
    renderFast,
    renderSlow,
    triggerPrimary,
    triggerSecondary: (index) => {
      const def = SECONDARY_DEFS[index];
      if (def) triggerSecondary(def.id, encounter.state.time);
    },
    reset,
  };
}
