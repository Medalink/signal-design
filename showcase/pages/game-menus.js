import { mountLibrary } from "../library.js";
import { closeDialog, openDialog, syncConfirm } from "../../src/js/index.js";
import { runEncounter } from "../game/run.js";
import { mountWorld } from "../game/world.js";
import { encounterSpec } from "../game/encounter.js";
import { renderBar } from "../../src/js/game/bar.js";
import { renderSlot } from "../../src/js/game/slot.js";
import { gameIcon } from "../../src/js/game/icon.js";
import {
  drawSaveThumb,
  mountDialogue,
  mountMenuList,
  mountPauseMenu,
  mountPrompt,
  mountQuestLog,
  mountSettings,
  mountSocial,
  mountWheel,
  renderLoading,
  renderSaves,
  spawnToast,
} from "../../src/js/game/menu.js";

mountLibrary();

const mainMenuCanvas = document.getElementById("mainmenu-canvas");
const mainStatus = document.getElementById("mainmenu-status");
mountMenuList(document.getElementById("mainmenu-list"), {
  onActivate(action) {
    if (mainStatus) {
      mainStatus.textContent = `Selected: ${action}`;
      mainStatus.dataset.tone = action === "quit" ? "warning" : "success";
    }
  },
});

const pauseRoot = document.getElementById("pause-root");
const pauseCanvas = document.getElementById("pause-canvas");
const pauseToggleBtn = document.getElementById("btn-pause-toggle");
const pauseStatus = document.getElementById("pause-status");
const pauseHp = document.getElementById("pause-player-hp");
const pauseRes = document.getElementById("pause-player-res");
const pauseBoss = document.getElementById("pause-boss-hp");

const previewHp = document.getElementById("preview-hp");
const previewRes = document.getElementById("preview-res");
const previewSlotsWrap = document.getElementById("preview-slots");
const previewSlots = encounterSpec.playerAbilities.slice(0, 4).map((ability) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sd-game-slot";
  btn.setAttribute("data-size", "compact");
  previewSlotsWrap?.append(btn);
  return { btn, id: ability.id };
});

const settingsHandle = mountSettings(document.getElementById("settings-root"), {
  onApply(state, gfxChanged) {
    const layer = document.getElementById("toast-layer");
    if (layer && !gfxChanged) {
      spawnToast(layer, {
        kind: "quest",
        kindLabel: "Settings saved",
        title: `Scale ${state.scale.toFixed(2)}× · ${state.preset}`,
        duration: 4,
      });
    }
  },
});

const questData = [
  {
    id: "silence-foundry",
    zone: "The Sunken Bellfoundry",
    level: 60,
    title: "Silence the Foundry",
    text: "Kethar's lowest bell still rings through the flooded nave. Break the chorus guarding the iron dais and end the toll before the vault cracks.",
    tracked: true,
    objectives: [
      { id: "q-bell", label: "Defeat Kethar, Iron Cantor", now: 0, max: 1 },
      { id: "q-chorus", label: "Destroy Foundry Adds", now: 2, max: 6 },
      { id: "q-interrupt", label: "Interrupt Mourning Hymn", now: 1, max: 3 },
    ],
    rewards: {
      items: [
        { name: "Vesper Bellhammer", rarity: "legendary", icon: 605, school: "fire" },
        { name: "Cantor's Iron Signet", rarity: "epic", icon: 604, school: "shadow" },
      ],
      xp: 4800,
      gold: 320,
    },
  },
  {
    id: "ashfall-lanterns",
    zone: "Ashfall Quays",
    level: 58,
    title: "Relight the Harbor Braziers",
    text: "Sea fog hangs low over the timber piers. Carry kiln embers along the breakwater and relight all four harbor beacons.",
    tracked: false,
    objectives: [
      { id: "q-braz", label: "Braziers relit", now: 3, max: 4 },
    ],
    rewards: {
      items: [
        { name: "Chime-Etched Greaves", rarity: "rare", icon: 603, school: "frost" },
      ],
      xp: 2400,
      gold: 145,
    },
  },
  {
    id: "causeway-ledger",
    zone: "Warden's Causeway",
    level: 59,
    title: "Recover the Copper Ledger",
    text: "Foundry clerks abandoned their shift tallies inside the gatehouse when the bells began swinging on their own.",
    tracked: false,
    objectives: [
      { id: "q-pages", label: "Etched copper leaves recovered", now: 5, max: 8 },
    ],
    rewards: {
      items: [
        { name: "Verdigris Clasp", rarity: "uncommon", icon: 602, school: "nature" },
      ],
      xp: 1900,
      gold: 95,
    },
  },
];

const questHandle = mountQuestLog(document.getElementById("questlog-root"), questData, {
  onTrack(q) {
    const layer = document.getElementById("toast-layer");
    if (layer) spawnToast(layer, { kind: "quest", kindLabel: q.tracked ? "Quest tracked" : "Quest untracked", title: q.title, duration: 3.5 });
  },
  onAbandon(q) {
    const layer = document.getElementById("toast-layer");
    if (layer) spawnToast(layer, { kind: "achievement", kindLabel: "Quest abandoned", title: q.title, duration: 3.5 });
  },
});

const mainRunner = runEncounter({
  seed: 42,
  onFrame(state, nowSec) {
    if (state.player) {
      renderBar(previewHp, state.player.health, { hit: false });
      if (state.player.resource) renderBar(previewRes, state.player.resource, { hit: false });
    }
    for (const ref of previewSlots) {
      const slot = state.slots.find((s) => s.ability.id === ref.id);
      if (slot) renderSlot(ref.btn, slot, nowSec);
    }
    const bossPct = state.boss ? 1 - state.boss.health.now / state.boss.health.max : 0.5;
    settingsHandle.updateMeters(nowSec, 0.45 + 0.5 * bossPct);
    questHandle.syncObjectives(state.quests);
  },
});
const mainWorld = mountWorld(mainMenuCanvas, mainRunner.encounter);

const pauseRunner = runEncounter({
  seed: 7,
  onFrame(state) {
    if (state.player) {
      renderBar(pauseHp, state.player.health, { hit: false });
      if (state.player.resource) renderBar(pauseRes, state.player.resource, { hit: false });
    }
    if (state.boss) {
      const pct = Math.round((state.boss.health.now / state.boss.health.max) * 100);
      renderBar(pauseBoss, state.boss.health, { segments: 3, label: "Kethar", format: () => `${pct}%`, hit: false });
    }
  },
});
const pauseWorld = mountWorld(pauseCanvas, pauseRunner.encounter);
pauseRunner.pause();

const pauseHandle = mountPauseMenu(pauseRoot, {
  onToggle(isOpen) {
    if (isOpen) {
      pauseRunner.pause();
      if (pauseToggleBtn) pauseToggleBtn.textContent = "Resume encounter";
      if (pauseStatus) {
        pauseStatus.textContent = "Encounter paused";
        pauseStatus.dataset.tone = "pending";
      }
    } else {
      pauseRunner.resume();
      if (pauseToggleBtn) pauseToggleBtn.textContent = "Open pause menu";
      if (pauseStatus) {
        pauseStatus.textContent = "Encounter running";
        pauseStatus.dataset.tone = "success";
      }
    }
  },
  onAction(action) {
    if (pauseStatus) {
      pauseStatus.textContent = `Pause action: ${action}`;
      pauseStatus.dataset.tone = "neutral";
    }
  },
});

pauseToggleBtn?.addEventListener("click", () => pauseHandle.toggle(pauseToggleBtn));

let saves = [
  { id: "s1", place: "The Sunken Bellfoundry", character: "Corvin", level: 60, playtime: "42h 18m", date: "18 Dec", seed: 12 },
  { id: "s2", place: "Ashfall Quays", character: "Corvin", level: 58, playtime: "36h 04m", date: "15 Dec", seed: 29 },
  { id: "s3", place: "Warden's Causeway", character: "Corvin", level: 56, playtime: "29h 42m", date: "11 Dec", seed: 47 },
  null,
];
const savesGrid = document.getElementById("saves-grid");
const delDialog = document.getElementById("dialog-delete-save");
const delPhrase = document.getElementById("del-save-phrase");
const delBtn = document.getElementById("btn-confirm-delete");
const autosaveArcs = document.getElementById("autosave-arcs");
const autosaveLabel = document.getElementById("autosave-label");
let pendingDeleteIdx = -1;

function paintSaves() {
  renderSaves(savesGrid, saves, {
    onCreate(slotIdx) {
      saves[slotIdx] = {
        id: `s-${Date.now()}`,
        place: "Warden's Causeway",
        character: "Corvin",
        level: 60,
        playtime: "42h 21m",
        date: "22 Dec",
        seed: 40 + slotIdx * 17,
      };
      paintSaves();
      triggerAutosave();
    },
    onLoad(save) {
      spawnToast(document.getElementById("toast-layer"), {
        kind: "quest",
        kindLabel: "Loaded save",
        title: save.place,
        text: `Level ${save.level} · ${save.playtime}`,
        duration: 3.5,
      });
    },
    onDelete(save, idx) {
      pendingDeleteIdx = idx;
      delDialog.dataset.sdConfirm = save.place;
      if (delPhrase) delPhrase.textContent = save.place;
      const input = delDialog.querySelector("[data-sd-confirm-input]");
      if (input) input.value = "";
      syncConfirm(delDialog);
      openDialog(delDialog);
    },
  });
}

delBtn?.addEventListener("click", () => {
  if (pendingDeleteIdx >= 0) {
    saves[pendingDeleteIdx] = null;
    pendingDeleteIdx = -1;
    closeDialog(delDialog);
    paintSaves();
  }
});

let autosaveTimer = 0;
function triggerAutosave() {
  if (autosaveArcs) {
    autosaveArcs.dataset.state = "work";
    autosaveArcs.setAttribute("aria-label", "Saving");
  }
  if (autosaveLabel) autosaveLabel.textContent = "Saving…";
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = window.setTimeout(() => {
    if (autosaveArcs) {
      autosaveArcs.dataset.state = "done";
      autosaveArcs.setAttribute("aria-label", "Saved");
    }
    if (autosaveLabel) autosaveLabel.textContent = "Saved just now";
  }, 1500);
}
document.getElementById("btn-trigger-autosave")?.addEventListener("click", triggerAutosave);
paintSaves();

const friends = [
  { name: "Braska", status: "online", tone: "success", who: "var(--sd-warning)", activity: "The Sunken Bellfoundry · Tank" },
  { name: "Maren", status: "online", tone: "success", who: "var(--sd-success)", activity: "The Sunken Bellfoundry · Healer" },
  { name: "Oswin", status: "away", tone: "pending", who: "var(--sd-accent)", activity: "Ashfall Quays · Idle" },
  { name: "Tamsin", status: "offline", tone: "neutral", who: "var(--sd-extra)", activity: "Offline · 4h ago" },
];
const friendsList = document.getElementById("friends-list");
for (const f of friends) {
  const li = document.createElement("li");
  li.className = "sd-game-friend-row";
  const av = document.createElement("span");
  av.className = "sd-avatar sd-avatar-md";
  av.style.setProperty("--tone", f.who);
  av.textContent = f.name[0];
  const info = document.createElement("div");
  info.className = "sd-game-friend-info";
  const nm = document.createElement("span");
  nm.className = "sd-game-friend-name";
  nm.style.setProperty("--who", f.who);
  const dot = document.createElement("span");
  dot.className = "sd-dot";
  dot.dataset.tone = f.tone;
  if (f.status === "offline") dot.dataset.shape = "hollow";
  nm.append(dot, document.createTextNode(f.name));
  const act = document.createElement("span");
  act.className = "sd-game-friend-activity";
  act.textContent = f.activity;
  info.append(nm, act);
  const btns = document.createElement("div");
  btns.className = "sd-game-friend-actions";
  const wh = document.createElement("button");
  wh.type = "button";
  wh.className = "sd-btn sd-btn-ghost sd-btn-sm";
  wh.dataset.friendAction = "whisper";
  wh.dataset.name = f.name;
  wh.textContent = "Whisper";
  const inv = document.createElement("button");
  inv.type = "button";
  inv.className = "sd-btn sd-btn-sm";
  inv.dataset.friendAction = "invite";
  inv.dataset.name = f.name;
  inv.disabled = f.status === "offline";
  inv.textContent = "Invite";
  btns.append(wh, inv);
  li.append(av, info, btns);
  friendsList?.append(li);
}

mountSocial(
  document.getElementById("social-root"),
  {
    guild: [
      { name: "Braska", rank: "Lead", level: 60, role: "Tank", zone: "Bellfoundry", lastSeen: "Now", who: "var(--sd-warning)" },
      { name: "Maren", rank: "Keeper", level: 60, role: "Healer", zone: "Bellfoundry", lastSeen: "Now", who: "var(--sd-success)" },
      { name: "Oswin", rank: "Member", level: 60, role: "Damage", zone: "Ashfall Quays", lastSeen: "12m", who: "var(--sd-accent)" },
      { name: "Soren", rank: "Officer", level: 60, role: "Damage", zone: "Causeway", lastSeen: "35m", who: "var(--sd-pending)" },
      { name: "Dahlia", rank: "Member", level: 59, role: "Healer", zone: "Cistern Nave", lastSeen: "2h", who: "var(--sd-success)" },
    ],
    readyGroup: [
      { name: "Corvin (You)", role: "Damage", who: "var(--sd-extra)" },
      { name: "Braska", role: "Tank", who: "var(--sd-warning)" },
      { name: "Maren", role: "Healer", who: "var(--sd-success)" },
      { name: "Oswin", role: "Damage", who: "var(--sd-accent)" },
      { name: "Tamsin", role: "Damage", who: "var(--sd-pending)" },
    ],
  },
  {
    onFriendAction(action, name) {
      spawnToast(document.getElementById("toast-layer"), {
        kind: action === "invite" ? "invite" : "quest",
        kindLabel: action === "invite" ? "Invite sent" : "Whisper opened",
        title: name,
        duration: 3.5,
      });
    },
  },
);

mountDialogue(document.getElementById("dialogue-root"), {
  start: {
    speaker: "Archivist Maren",
    role: "Bellfoundry Keeper",
    who: "var(--sd-success)",
    text: "The iron dais woke an hour ago. Every bell down in the cistern is ringing out of time with the tide.",
    replies: [
      { label: "What woke Kethar?", next: "kethar" },
      { label: "Do we still have a clean path to the nave?", next: "path" },
      { label: "Ready the ward. We go in now.", next: "ready" },
    ],
  },
  kethar: {
    speaker: "Archivist Maren",
    role: "Bellfoundry Keeper",
    who: "var(--sd-success)",
    text: "The chorus cracked a bronze seal during high water. Once Kethar hears Mourning Hymn echo back, he refuses to stop casting.",
    replies: [
      { label: "I will interrupt the hymn.", next: "ready" },
      { label: "Tell me about the path.", next: "path" },
    ],
  },
  path: {
    speaker: "Archivist Maren",
    role: "Bellfoundry Keeper",
    who: "var(--sd-success)",
    text: "Stick to the south pier until Braska pulls him north. Slag pools flood the center aisle within seconds of phase two.",
    replies: [
      { label: "Understood. Let us pull.", next: "ready" },
    ],
  },
  ready: {
    speaker: "Archivist Maren",
    role: "Bellfoundry Keeper",
    who: "var(--sd-success)",
    text: "Stay close when the resonance builds. Call out if a curse sticks and I will clear it.",
    replies: [],
  },
});

const toastLayer = document.getElementById("toast-layer");
const toastQueueStatus = document.getElementById("toast-queue-status");
const toastPresets = {
  achievement: { kind: "achievement", title: "Unbroken Silence", text: "Interrupt Mourning Hymn three times in one pull.", icon: 702, school: "holy" },
  quest: { kind: "quest", title: "Silence the Foundry", text: "Return to Archivist Maren for your share of the spoils.", icon: 703, school: "nature" },
  item: { kind: "item", rarity: "legendary", title: "Vesper Bellhammer", text: "Two-handed mace · Item level 64", icon: 605, school: "fire" },
  invite: {
    kind: "invite",
    title: "Braska invites you to a raid",
    text: "The Sunken Bellfoundry · 18/20",
    icon: 704,
    school: "frost",
    duration: 8,
    onAccept: () => spawnToast(toastLayer, { kind: "quest", kindLabel: "Party joined", title: "Joined Braska's raid", duration: 3 }),
  },
};
toastLayer?.addEventListener("sd:toast-queue", (e) => {
  if (!toastQueueStatus) return;
  const { visible, queued } = e.detail;
  toastQueueStatus.textContent = queued > 0 ? `${visible} shown · ${queued} waiting` : `${visible} shown`;
  toastQueueStatus.dataset.tone = queued > 0 ? "pending" : "neutral";
});
for (const btn of document.querySelectorAll("[data-spawn-toast]")) {
  btn.addEventListener("click", () => {
    const preset = toastPresets[btn.dataset.spawnToast];
    if (preset) spawnToast(toastLayer, preset);
  });
}
document.getElementById("btn-spawn-five")?.addEventListener("click", () => {
  const burst = [
    { ...toastPresets.achievement, duration: 4 },
    { ...toastPresets.quest, duration: 4 },
    { ...toastPresets.item, duration: 4 },
    { ...toastPresets.invite, duration: 5 },
    { ...toastPresets.quest, title: "Relight the Harbor Braziers", text: "Return to the south pier.", duration: 4 },
  ];
  for (const spec of burst) spawnToast(toastLayer, spec, { maxHeight: 224 });
});
spawnToast(toastLayer, { ...toastPresets.item, duration: 9 }, { maxHeight: 224 });
spawnToast(toastLayer, { ...toastPresets.achievement, duration: 11 }, { maxHeight: 224 });

const promptStatus = document.getElementById("prompt-status");
mountPrompt(document.getElementById("prompt-tap"), {
  key: "f",
  onTrigger() {
    if (promptStatus) {
      promptStatus.textContent = "Foundry gate opened";
      promptStatus.dataset.tone = "success";
    }
  },
});
mountPrompt(document.getElementById("prompt-hold"), {
  key: "e",
  holdMs: 1100,
  onTrigger() {
    if (promptStatus) {
      promptStatus.textContent = "Bell latch pried loose";
      promptStatus.dataset.tone = "success";
    }
  },
});

const wheelCells = document.querySelectorAll(".sd-game-wheel-cell");
wheelCells.forEach((cell, i) => {
  const tpl = document.createElement("template");
  tpl.innerHTML = gameIcon(810 + i * 7, cell.dataset.school ?? "physical");
  cell.insertBefore(tpl.content.firstElementChild, cell.querySelector("span:last-child"));
});
const wheelStatus = document.getElementById("wheel-status");
const wheelToggleBtn = document.getElementById("btn-wheel-toggle");
let wheelOpen = true;
const wheelHandle = mountWheel(document.getElementById("wheel-stage"), {
  key: "q",
  defaultOpen: true,
  onPick(label) {
    if (wheelStatus) {
      wheelStatus.textContent = `Ping sent: ${label}`;
      wheelStatus.dataset.tone = "accent";
    }
  },
});
wheelToggleBtn?.addEventListener("click", () => {
  wheelOpen = !wheelOpen;
  wheelHandle.setOpen(wheelOpen);
  wheelToggleBtn.setAttribute("aria-pressed", String(wheelOpen));
  wheelToggleBtn.textContent = wheelOpen ? "Wheel open" : "Wheel closed";
});

const loadingRoot = document.getElementById("loading-root");
const loadDestinations = [
  { zone: "The Sunken Bellfoundry", note: "Three iron bells hang above the flooded nave. When the lowest tolls, the choir wakes." },
  { zone: "Ashfall Quays", note: "Harbor lanterns guide barge crews past the shattered iron breakwater." },
  { zone: "Warden's Causeway", note: "Old stone piers carry forge wagons across the tidal basin." },
];
const loadSteps = ["Loading geometry", "Generating arena", "Compiling shaders", "Placing units", "Syncing encounter"];
let loadDestIdx = 0;
let loadStep = 1;
let loadTimer = 0;

function paintLoading() {
  const d = loadDestinations[loadDestIdx];
  renderLoading(loadingRoot, {
    zone: d.zone,
    note: d.note,
    step: loadStep,
    total: loadSteps.length,
    label: loadSteps[Math.min(loadStep, loadSteps.length - 1)] ?? "Ready",
  });
}

function startLoadingLoop() {
  if (loadTimer) clearInterval(loadTimer);
  loadStep = 1;
  paintLoading();
  loadTimer = window.setInterval(() => {
    if (document.hidden) return;
    if (loadStep < loadSteps.length) {
      loadStep += 1;
      paintLoading();
    } else {
      loadStep = 1;
      paintLoading();
    }
  }, 1500);
}

document.getElementById("btn-loading-replay")?.addEventListener("click", startLoadingLoop);
document.getElementById("btn-loading-next")?.addEventListener("click", () => {
  loadDestIdx = (loadDestIdx + 1) % loadDestinations.length;
  startLoadingLoop();
});
startLoadingLoop();

document.addEventListener("sd:theme", () => {
  const canvases = savesGrid?.querySelectorAll(".sd-game-save-thumb") ?? [];
  let idx = 0;
  for (const s of saves) {
    if (s && canvases[idx]) {
      drawSaveThumb(canvases[idx], s.seed);
      idx += 1;
    }
  }
});

addEventListener("pagehide", () => {
  mainWorld.destroy();
  mainRunner.destroy();
  pauseWorld.destroy();
  pauseRunner.destroy();
  if (loadTimer) clearInterval(loadTimer);
  if (autosaveTimer) clearTimeout(autosaveTimer);
});