import {
  hideItemTooltip,
  renderLoot,
  renderLootRoll,
} from "../../src/js/game/item.js";
import {
  ROLL_PARTY_NAMES,
  byCatalogId,
  cloneItem,
} from "./windows-data.js";

export function createLootWindows(root, { manager, encounter, addToBag }) {
  const lootWin = root.querySelector("#win-loot");
  const lootHost = root.querySelector("#win-loot-host");
  const rollWin = root.querySelector("#win-loot-roll");
  const rollHost = root.querySelector("#win-roll-host");

  let lootDrops = [];
  let rollState = null;
  let rollCursor = 0;
  let lastKillLooted = -1;

  function syncLoot(now = encounter.state.time) {
    if (lootHost) renderLoot(lootHost, lootDrops, now);
  }

  function syncRoll(now = encounter.state.time) {
    if (rollHost && rollState) renderLootRoll(rollHost, rollState, now);
  }

  function resolveRoll(playerChoice, now) {
    if (!rollState || rollState.resolved) return;
    rollState.choice = playerChoice;
    rollState.resolved = true;
    rollState.revealStart = now;
    const seed = Math.round(now * 10) + rollCursor * 17;
    const entries = [
      { unit: "Corvin (you)", choice: playerChoice, roll: playerChoice === "pass" ? 0 : 1 + ((seed * 37) % 99), isPlayer: true },
      ...ROLL_PARTY_NAMES.map((name, i) => {
        const choice = i === 0 ? "greed" : i === 1 ? "pass" : i === 2 ? "greed" : "pass";
        const roll = choice === "pass" ? 0 : 12 + ((seed * 19 + i * 43) % 72);
        return { unit: name, choice, roll, isPlayer: false };
      }),
    ];
    const prio = { need: 2, greed: 1, pass: 0 };
    let best = null;
    for (const entry of entries) {
      if (entry.choice === "pass") continue;
      if (!best || prio[entry.choice] > prio[best.choice] || (prio[entry.choice] === prio[best.choice] && entry.roll > best.roll)) {
        best = entry;
      }
    }
    if (best) best.winner = true;
    rollState.results = entries;
    rollState.awarded = false;
    syncRoll(now);
  }

  function openKillLoot(now) {
    const pool = ["vesper-maul", "cantor-signet", "chime-tread", "slag-ingot"];
    lootDrops = pool.map((id) => cloneItem(byCatalogId(id), { isNew: true, upgrade: id !== "slag-ingot" }));
    const rollPool = ["nave-heart", "vesper-maul", "cantor-signet"];
    const pick = byCatalogId(rollPool[rollCursor % rollPool.length]);
    rollCursor += 1;
    rollState = {
      item: cloneItem(pick, { isNew: true, upgrade: true }),
      start: now,
      end: now + 15,
      choice: null,
      resolved: false,
      revealStart: now,
      results: [],
      awarded: false,
    };
    syncLoot(now);
    syncRoll(now);
    if (window.innerWidth > 768) {
      manager.open("loot");
      manager.open("loot-roll");
    } else {
      manager.open("loot");
    }
  }

  lootHost?.addEventListener("click", (e) => {
    const takeBtn = e.target.closest?.("[data-loot-take]");
    if (takeBtn) {
      const key = takeBtn.closest(".sd-game-loot-row")?.dataset.key;
      const idx = lootDrops.findIndex((it) => it.id === key);
      if (idx >= 0) {
        const [item] = lootDrops.splice(idx, 1);
        addToBag(item, { announceToast: true });
        syncLoot();
      }
      return;
    }
    if (e.target.closest?.("[data-loot-all]")) {
      while (lootDrops.length) {
        const next = lootDrops[0];
        if (addToBag(next, { announceToast: true }) < 0) break;
        lootDrops.shift();
      }
      syncLoot();
    }
  });

  rollHost?.addEventListener("click", (e) => {
    const btn = e.target.closest?.("[data-roll-choice]");
    if (btn) resolveRoll(btn.dataset.rollChoice, encounter.state.time);
  });

  manager.register("loot", lootWin, {
    title: "Kethar's spoils",
    onOpen: () => syncLoot(),
    onClose: () => hideItemTooltip(),
  });

  manager.register("loot-roll", rollWin, {
    title: "Loot roll",
    onOpen: () => syncRoll(),
    onClose: () => hideItemTooltip(),
  });

  return {
    openKillLoot,
    handleEvent(e) {
      if (e.type === "death" && e.unit === "boss") {
        const killCount = encounter.state.fight?.kills ?? 0;
        if (killCount !== lastKillLooted) {
          lastKillLooted = killCount;
          openKillLoot(e.time);
        }
      }
    },
    renderFast(state, time) {
      if (!rollState || !manager.isOpen("loot-roll")) return;
      if (!rollState.resolved && time >= rollState.end) {
        resolveRoll("pass", time);
      }
      syncRoll(time);
      if (rollState.resolved && !rollState.awarded && time - rollState.revealStart >= 0.85) {
        rollState.awarded = true;
        const winner = rollState.results.find((r) => r.winner);
        if (winner?.isPlayer) {
          addToBag(rollState.item, { announceToast: true });
        }
      }
    },
    reset() {
      lootDrops = [];
      rollState = null;
      lastKillLooted = -1;
      syncLoot(0);
    },
  };
}
