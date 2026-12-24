import {
  clearItemLink,
  mountEquipFigure,
  renderEquip,
  renderEquipPreview,
  showItemTooltip,
  hideItemTooltip,
  EQUIP_SLOTS,
} from "../../src/js/game/item.js";
import {
  mountTalents,
  renderSheet,
  renderSpellbook,
} from "../../src/js/game/character.js";
import { hideTip } from "../../src/js/game/tip.js";
import {
  computeCharacterSheet,
  createSpellbookAbilities,
  createTalentSetup,
} from "./windows-data.js";

export function createCharacterWindows(root, { manager, store, onUnequip }) {
  const charWin = root.querySelector("#win-character");
  const equipHost = root.querySelector("#win-equip-host");
  const leftCol = root.querySelector("#win-equip-left");
  const rightCol = root.querySelector("#win-equip-right");
  const figureCanvas = root.querySelector("#win-equip-figure");
  const sheetHost = root.querySelector("#win-char-sheet");

  const talentsHost = root.querySelector("#win-talents-host");
  const spellbookEl = root.querySelector("#win-spellbook-host");
  const spellFilterEl = root.querySelector("#win-spellbook-filter");
  const spellSearchEl = root.querySelector("#win-spellbook-search");

  let figure = null;
  let figureRaf = 0;
  let activeEquipSlot = null;
  let spellSchool = "all";
  let spellQuery = "";

  const spellList = createSpellbookAbilities();

  function wireItemTip(el, getItem) {
    el.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      const item = getItem();
      if (item) showItemTooltip(el, item, { side: "right", offset: 8 });
    });
    el.addEventListener("pointerleave", () => hideItemTooltip());
    el.addEventListener("focus", () => {
      if (!el.matches(":focus-visible")) return;
      const item = getItem();
      if (item) showItemTooltip(el, item, { side: "right", offset: 8 });
    });
    el.addEventListener("blur", () => hideItemTooltip());
  }

  if (leftCol && rightCol) {
    leftCol.textContent = "";
    rightCol.textContent = "";
    for (const def of EQUIP_SLOTS) {
      const entry = document.createElement("div");
      entry.className = "sd-game-equip-entry";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sd-game-item";
      btn.dataset.size = "compact";
      btn.dataset.equipSlot = def.id;
      btn.dataset.slotLabel = def.label;
      btn.addEventListener("click", () => {
        if (!store.equipped[def.id]) return;
        activeEquipSlot = def.id;
        onUnequip?.(def.id);
      });
      wireItemTip(btn, () => store.equipped[def.id]);
      const lbl = document.createElement("span");
      lbl.className = "sd-game-equip-slot-label";
      lbl.textContent = def.label;
      entry.append(btn, lbl);
      (def.side === "left" ? leftCol : rightCol).append(entry);
    }
  }

  function syncCharacter() {
    if (equipHost) renderEquip(equipHost, { equipped: store.equipped, activeSlot: activeEquipSlot, figure }, 0);
    if (sheetHost) renderSheet(sheetHost, computeCharacterSheet(store.equipped, store.purse));
    figure?.update(store.equipped);
  }

  function mountFigure() {
    if (!figureCanvas || figure) return;
    if (figureRaf) cancelAnimationFrame(figureRaf);
    figureRaf = requestAnimationFrame(() => {
      figureRaf = 0;
      if (manager.isOpen("character") && !figure) {
        figure = mountEquipFigure(figureCanvas, store.equipped);
        if (equipHost) renderEquip(equipHost, { equipped: store.equipped, activeSlot: activeEquipSlot, figure }, 0);
      }
    });
  }

  function destroyFigure() {
    if (figureRaf) {
      cancelAnimationFrame(figureRaf);
      figureRaf = 0;
    }
    if (figure) {
      figure.destroy();
      figure = null;
    }
  }

  const talentSetup = createTalentSetup();
  let talentsCtrl = null;
  if (talentsHost) {
    talentsCtrl = mountTalents(talentsHost, talentSetup.tree, {
      loadouts: talentSetup.loadouts,
      initialLoadout: "single",
      compact: true,
      showControls: true,
      showSearch: true,
    });
  }

  function syncSpellbook() {
    if (spellbookEl) {
      renderSpellbook(spellbookEl, spellList, { school: spellSchool, query: spellQuery, level: 60 });
    }
  }

  spellFilterEl?.addEventListener("change", () => {
    spellSchool = spellFilterEl.value;
    syncSpellbook();
  });

  spellSearchEl?.addEventListener("input", () => {
    spellQuery = spellSearchEl.value;
    syncSpellbook();
  });

  manager.register("character", charWin, {
    title: "Character",
    onOpen: () => {
      syncCharacter();
      mountFigure();
    },
    onClose: () => {
      clearItemLink(root);
      renderEquipPreview(charWin, null, { equipHost, sheetHost, figure });
      destroyFigure();
      hideItemTooltip();
    },
  });

  manager.register("talents", root.querySelector("#win-talents"), {
    title: "Talents",
    onClose: () => hideTip(),
  });

  manager.register("spellbook", root.querySelector("#win-spellbook"), {
    title: "Spellbook",
    onOpen: syncSpellbook,
  });

  syncCharacter();
  syncSpellbook();

  return {
    syncCharacter,
    reset() {
      activeEquipSlot = null;
      talentsCtrl?.setLoadout("single");
      syncCharacter();
    },
    destroy() {
      destroyFigure();
      talentsCtrl?.destroy();
    },
  };
}
