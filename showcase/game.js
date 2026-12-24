import { mountBar, savedScrollbars } from "./viewport.js";
import { init } from "../src/js/index.js";
import { initActionBars } from "../src/js/game/slot.js";
import { initAuras } from "../src/js/game/aura.js";
import { hideTip } from "../src/js/game/tip.js";
import { runEncounter } from "./game/run.js";
import { mountWorld } from "./game/world.js";
import { createHudFrames } from "./game/hud-frames.js";
import { createHudActions } from "./game/hud-actions.js";
import { createHudCombat } from "./game/hud-combat.js";
import { createHudSide } from "./game/hud-side.js";
import { createHudInput } from "./game/hud-input.js";
import { createHudSheets } from "./game/hud-sheets.js";
import { createInitialBag, createInitialEquipped } from "./game/windows-data.js";
import { createWindowsManager } from "./game/windows-manager.js";
import { createCharacterWindows } from "./game/windows-character.js";
import { createItemWindows } from "./game/windows-items.js";
import { createLootWindows } from "./game/windows-loot.js";
import { createWorldWindows } from "./game/windows-world.js";
import { createMenuWindows } from "./game/windows-menus.js";

mountBar();
init({ scrollbars: savedScrollbars() });

const params = new URLSearchParams(location.search);
const skipSeconds = Math.max(0, Math.min(600, Number(params.get("time")) || 0));

const root = document.getElementById("main");
const canvas = document.getElementById("game-canvas");
const toggleBtn = document.getElementById("game-toggle");
const resetBtn = document.getElementById("game-reset");

const PAUSE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true"><path d="M8 5.5v13M16 5.5v13"/></svg>`;
const PLAY_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true"><path d="M8 5.5l10 6.5-10 6.5Z"/></svg>`;

let paused = false;
let world = null;
let combat = null;
let skipping = false;
let itemsWin = null;
let lootWin = null;
let worldWin = null;
let menusWin = null;
let charWin = null;

const runner = runEncounter({
  onFrame(state, time) {
    frames.renderFast(state, time, world);
    frames.renderSlow(state, time);
    actions.renderFast(state, time);
    actions.renderSlow(state);
    combat.renderFast(state, time);
    side.renderFast(state, time);
    side.renderSlow(state, time);
    itemsWin?.renderFast(state, time);
    lootWin?.renderFast(state, time);
    worldWin?.renderFast(state, time);
    menusWin?.renderFast(state, time);
  },
});

const { encounter } = runner;

world = mountWorld(canvas, encounter);
canvas.sdScreenOf = world.screenOf;
const frames = createHudFrames(root);
const side = createHudSide(root, { encounter });
combat = createHudCombat(root, { encounter, world });
const sheets = createHudSheets(root);
const manager = createWindowsManager(root, { sheets, getWorld: () => world });

const store = {
  equipped: createInitialEquipped(),
  bag: createInitialBag(),
  purse: 2650,
};

function syncPauseButton(next) {
  paused = next;
  if (paused) runner.pause();
  else runner.resume();
  if (!toggleBtn) return;
  const label = paused ? "Resume" : "Pause";
  toggleBtn.setAttribute("aria-pressed", String(paused));
  toggleBtn.setAttribute("aria-label", label);
  toggleBtn.dataset.sdTip = label;
  toggleBtn.innerHTML = paused ? PLAY_ICON : PAUSE_ICON;
}

function resetAll() {
  if (menusWin?.isPaused()) menusWin.closePause();
  else if (paused) syncPauseButton(false);
  encounter.reset();
  frames.reset();
  actions.reset();
  combat.reset();
  side.reset();
  charWin?.reset();
  itemsWin?.reset();
  lootWin?.reset();
  worldWin?.reset();
  menusWin?.reset();
  frames.renderFast(encounter.state, encounter.state.time, world);
  frames.renderSlow(encounter.state, encounter.state.time, true);
  actions.renderFast(encounter.state, encounter.state.time);
  actions.renderSlow(encounter.state, true);
  combat.renderFast(encounter.state, encounter.state.time);
  side.renderFast(encounter.state, encounter.state.time);
  side.renderSlow(encounter.state, encounter.state.time, true);
}

const actions = createHudActions(root, {
  encounter,
  onRefusal: (reason) => combat.showError(reason),
  onSecondary: (def) => {
    if (def.id === "sec-group") {
      frames.toggleGroup();
      return;
    }
    if (def.id === "sec-flare") {
      side.pingBoss();
      side.postNotice("raid", "Corvin", "Marked boss position on the minimap.");
      return;
    }
    if (def.id === "sec-ready") {
      side.postNotice("raid", "Corvin", "Ready check started.");
      return;
    }
    if (def.id.startsWith("sec-mark-")) {
      const target = encounter.state.player?.target ? encounter.state.units.get(encounter.state.player.target) : null;
      const markName = def.name.replace("Mark ", "");
      side.postNotice("raid", "Corvin", target ? `Marked ${target.name} with ${markName}.` : `Set ${markName}.`);
      return;
    }
    side.postNotice("say", "Corvin", `Used ${def.name}.`);
  },
});

charWin = createCharacterWindows(root, {
  manager,
  store,
  onUnequip: (slotId) => itemsWin?.unequipToBag(slotId),
});

itemsWin = createItemWindows(root, {
  manager,
  store,
  encounter,
  onEquipChanged: () => charWin?.syncCharacter(),
  onLootTaken: (item) => {
    side.postNotice("system", "Loot", `Received ${item.name}.`);
    menusWin?.toast({
      kind: "item",
      rarity: item.rarity,
      title: item.name,
      text: `${item.slot ? item.slot[0].toUpperCase() + item.slot.slice(1) : "Item"} · Level ${item.level}`,
      icon: item.icon,
      school: item.school,
      duration: 5,
    });
  },
  onSell: (item) => {
    side.postNotice("system", "Purse", `Sold ${item.name}.`);
  },
});

lootWin = createLootWindows(root, {
  manager,
  encounter,
  addToBag: itemsWin.addToBag,
});

worldWin = createWorldWindows(root, {
  manager,
  encounter,
  onTrackChange: (cfg) => side.setTrackedConfig(cfg),
  onSocialAction(action, name) {
    if (action === "whisper") {
      side.postNotice("whisper", "Corvin", `Whispered ${name}.`);
      menusWin?.toast({ kind: "quest", kindLabel: "Whisper sent", title: name, duration: 3 });
    } else {
      menusWin?.toast({ kind: "invite", kindLabel: "Invite sent", title: name, duration: 3.5 });
    }
  },
  onQuestToast(kindLabel, title) {
    menusWin?.toast({ kind: "quest", kindLabel, title, duration: 3.5 });
  },
});

menusWin = createMenuWindows(root, {
  manager,
  encounter,
  onScaleChange: () => frames.scheduleMeasure(),
  onCombatTextChange: (enabled) => combat.setShowCombatText(enabled),
  onReducedMotionChange: () => {},
  onPauseToggle(open) {
    if (open) {
      hideTip();
      menusWin?.cancelWheel();
    }
    syncPauseButton(open);
  },
  onReset: resetAll,
  onPing(x, y, tone, label) {
    side.pingAt(x, y, tone);
    side.postNotice("raid", "Corvin", `Ping: ${label}.`);
  },
  onNotice: (channel, from, text) => side.postNotice(channel, from, text),
});

initActionBars();
initAuras();

const input = createHudInput(root, { encounter, actions, frames, combat, sheets, manager, menus: menusWin });

const unsub = encounter.on("*", (e) => {
  if (e.type === "xp") {
    actions.renderSlow(encounter.state, true, skipping ? 0 : e.amount);
  }
  if (skipping) {
    if (e.type === "chat" || e.type === "quest" || e.type === "phase" || e.type === "interrupt") {
      side.handleEvent(e);
    }
    if (e.type === "loot" && e.item) itemsWin?.addToBag(e.item, { announceToast: false });
    if (e.type === "quest") worldWin?.handleEvent(e);
    return;
  }
  combat.handleEvent(e);
  side.handleEvent(e);
  itemsWin?.handleEvent(e);
  lootWin?.handleEvent(e);
  worldWin?.handleEvent(e);
  menusWin?.handleEvent(e);
});

if (skipSeconds > 0) {
  skipping = true;
  const steps = Math.round(skipSeconds * 30);
  for (let i = 0; i < steps; i++) encounter.step(1 / 30);
  skipping = false;
  if (encounter.state.fight?.status === "intermission") {
    lootWin?.openKillLoot(encounter.state.time);
  }
}

side.seedInitial(encounter.state);
frames.renderFast(encounter.state, encounter.state.time, world);
frames.renderSlow(encounter.state, encounter.state.time, true);
actions.renderFast(encounter.state, encounter.state.time);
actions.renderSlow(encounter.state, true);
combat.renderFast(encounter.state, encounter.state.time);
side.renderFast(encounter.state, encounter.state.time);
side.renderSlow(encounter.state, encounter.state.time, true);

toggleBtn?.addEventListener("click", () => {
  if (menusWin.isPaused()) menusWin.closePause();
  else menusWin.openPause(toggleBtn);
});

resetBtn?.addEventListener("click", resetAll);

window.addEventListener("pagehide", () => {
  unsub();
  input.destroy();
  manager.destroy();
  charWin?.destroy();
  worldWin?.destroy();
  menusWin?.destroy();
  sheets.destroy();
  combat.destroy();
  frames.destroy();
  side.destroy();
  runner.destroy();
  world.destroy();
});
