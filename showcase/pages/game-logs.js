import { mountLibrary } from "../library.js";
import { runEncounter } from "../game/run.js";
import { encounterSpec } from "../game/encounter.js";
import {
  appendChat,
  appendLog,
  clearFeed,
  clearLog,
  getMeterMode,
  initChat,
  initLog,
  initMeter,
  initScoreboard,
  renderMeter,
  renderScoreboard,
  renderThreat,
  setChatIdle,
  spawnFeed,
  updateChatIdle,
  wakeChat,
} from "../../src/js/game/log.js";

mountLibrary();

const chatEl = document.getElementById("demo-chat");
const idleStateEl = document.getElementById("demo-chat-idle-state");
const logEl = document.getElementById("demo-log");
const feedLootEl = document.getElementById("demo-feed-loot");
const feedKillEl = document.getElementById("demo-feed-kill");
const meterEl = document.getElementById("demo-meter");
const threatEl = document.getElementById("demo-threat");
const scoreEl = document.getElementById("demo-score");

const whoByName = new Map();
const unitById = new Map();
const seenUnitNames = new Map();
const seenUnitWho = new Map();
const deathCounts = new Map();
const interruptCounts = new Map();
const manualBoosts = new Map();

let simState = null;
let lastMeterTime = 0;
let lastScoreTime = 0;
let meterShowAll = false;
let scoreShowAll = false;
let threatOverride = null;
let lootCursor = 0;
let paused = false;
let manualIdle = false;
let latestWallTime = performance.now() / 1000;

function registerUnits(state) {
  unitById.clear();
  for (const [id, u] of state.units) {
    unitById.set(id, u);
    seenUnitNames.set(id, u.name);
    if (u.who) {
      whoByName.set(u.name, u.who);
      seenUnitWho.set(id, u.who);
    }
  }
}

const unitName = (id) => unitById.get(id)?.name ?? seenUnitNames.get(id) ?? id ?? "";
const unitWho = (id) => unitById.get(id)?.who ?? seenUnitWho.get(id) ?? null;

initChat(chatEl, {
  maxLines: 120,
  idleSeconds: 8,
  playerName: "Corvin",
  playerWho: "var(--sd-extra)",
  whoByName,
  getTime: () => simState?.time ?? 0,
  onSend: (msg) => {
    appendChat(chatEl, msg, { whoByName });
    manualIdle = false;
    wakeChat(chatEl, simState?.time ?? 0);
  },
});
initLog(logEl, { maxRows: 200 });
initMeter(meterEl, {
  onModeChange: () => {
    if (simState) syncMeter(simState);
  },
});
initScoreboard(scoreEl);

function syncMeter(state) {
  const mode = getMeterMode(meterEl);
  const map = state.meters[mode];
  const rows = [];
  for (const u of state.raid) {
    const base = map?.get(u.id) ?? 0;
    const boost = mode === "damage" ? (manualBoosts.get(u.id) ?? 0) : 0;
    rows.push({
      id: u.id,
      name: u.name,
      role: u.role,
      who: u.who,
      value: base + boost,
      player: u.id === "player",
    });
  }
  renderMeter(meterEl, rows, state.time, {
    mode,
    elapsed: Math.max(1, state.time),
    maxRows: meterShowAll ? 20 : 8,
  });
}

function syncThreat(state) {
  const tank = state.raid.find((u) => u.role === "tank") || state.party[1];
  const player = state.player;
  if (!tank || !player) return;

  const tankThreat = Math.max(1, state.meters.threat.get(tank.id) ?? tank.threat ?? 1);
  const rawPlayerThreat = state.meters.threat.get(player.id) ?? player.threat ?? 0;
  const playerThreat = threatOverride === null ? rawPlayerThreat : Math.round(tankThreat * threatOverride);

  const ranked = state.raid
    .map((u) => ({
      id: u.id,
      name: u.name,
      who: u.who,
      player: u.id === "player",
      value: u.id === "player" && threatOverride !== null ? playerThreat : state.meters.threat.get(u.id) ?? u.threat ?? 0,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 3);

  renderThreat(threatEl, {
    playerName: player.name,
    tankName: tank.name,
    playerThreat,
    tankThreat,
    top: ranked,
  });
}

function syncScore(state) {
  const rows = state.raid.map((u) => ({
    id: u.id,
    name: u.name,
    role: u.role,
    who: u.who,
    damage: state.meters.damage.get(u.id) ?? 0,
    healing: state.meters.healing.get(u.id) ?? 0,
    deaths: deathCounts.get(u.id) ?? 0,
    interrupts: interruptCounts.get(u.id) ?? 0,
    player: u.id === "player",
  }));
  rows.sort((a, b) => b.damage - a.damage);
  const visible = scoreShowAll ? rows : rows.slice(0, 8);
  if (!scoreShowAll && !visible.some((r) => r.player)) {
    const p = rows.find((r) => r.player);
    if (p) visible[visible.length - 1] = p;
  }
  renderScoreboard(scoreEl, visible, { elapsed: state.time });
}

function handleEvent(event) {
  if (event.type === "chat") {
    appendChat(chatEl, event, { whoByName });
  } else if (event.type === "damage" || event.type === "heal" || event.type === "miss" || event.type === "interrupt" || event.type === "aura" || event.type === "death") {
    appendLog(logEl, event, { unitName, unitWho });
    if (event.type === "interrupt") {
      interruptCounts.set(event.source, (interruptCounts.get(event.source) ?? 0) + 1);
      appendChat(chatEl, {
        type: "chat",
        time: event.time,
        channel: "combat",
        from: unitName(event.source),
        who: unitWho(event.source),
        text: `interrupted ${unitName(event.target)} with ${event.ability}.`,
      }, { whoByName });
    } else if (event.type === "death") {
      deathCounts.set(event.unit, (deathCounts.get(event.unit) ?? 0) + 1);
      const victim = unitById.get(event.unit);
      const isEnemy = event.unit === "boss" || event.unit.startsWith("add-") || victim?.reaction === "hostile";
      spawnFeed(feedKillEl, {
        type: "kill",
        time: event.time,
        source: isEnemy ? "Corvin" : "Kethar",
        who: isEnemy ? "var(--sd-extra)" : null,
        target: unitName(event.unit),
        ability: isEnemy ? "Foundry Dirge" : "Iron Knell",
        school: isEnemy ? "shadow" : "physical",
      });
    } else if (event.type === "damage" && event.crit && event.source === "player") {
      appendChat(chatEl, {
        type: "chat",
        time: event.time,
        channel: "combat",
        from: unitName(event.source),
        who: unitWho(event.source),
        text: `${event.ability} crit ${unitName(event.target)} for ${Math.round(event.amount).toLocaleString("en-US")}.`,
      }, { whoByName });
    }
  } else if (event.type === "loot" && event.item) {
    spawnFeed(feedLootEl, { type: "loot", time: event.time, item: event.item });
    appendChat(chatEl, {
      type: "chat",
      time: event.time,
      channel: "system",
      from: "Loot",
      text: `Found ${event.item.name}`,
      item: event.item,
    }, { whoByName });
  }
}

const runner = runEncounter({
  seed: 42,
  onFrame(state, time) {
    simState = state;
    registerUnits(state);
    latestWallTime = performance.now() / 1000;

    if (!manualIdle) {
      updateChatIdle(chatEl, time);
    }
    const isIdle = chatEl.dataset.idle === "true";
    if (idleStateEl) idleStateEl.textContent = isIdle ? "Idle (plate faded)" : "Active";

    if (time - lastMeterTime >= 0.25 || time < lastMeterTime) {
      lastMeterTime = time;
      syncMeter(state);
      syncThreat(state);
    }
    if (time - lastScoreTime >= 0.4 || time < lastScoreTime) {
      lastScoreTime = time;
      syncScore(state);
    }
  },
});

for (const add of encounterSpec.adds) {
  seenUnitNames.set(add.id, add.name);
}

simState = runner.encounter.state;
registerUnits(simState);
runner.encounter.on("*", handleEvent);

for (const msg of [
  { channel: "raid", from: "Braska", text: "Holding Kethar north. Watch the frontal cone." },
  { channel: "party", from: "Maren", text: "Staying spread for pools. Ping if you need a cleanse." },
  { channel: "whisper", from: "Oswin", text: "Save Kiln Surge for the next choir add." },
  { channel: "system", from: "Foundry", text: "Encounter begun: Kethar, Iron Cantor." },
]) {
  appendChat(chatEl, { ...msg, time: simState.time }, { whoByName });
}
const starterItem = encounterSpec.lootTable[4];
appendChat(chatEl, {
  time: simState.time,
  channel: "raid",
  from: "Tamsin",
  text: `Saw ${starterItem.name} drop on the last run.`,
  item: starterItem,
}, { whoByName });

spawnFeed(feedLootEl, { type: "loot", time: simState.time, item: encounterSpec.lootTable[3] });
spawnFeed(feedKillEl, {
  type: "kill",
  time: simState.time,
  source: "Corvin",
  who: "var(--sd-extra)",
  target: "Vesper Sentinel",
  ability: "Cinder Brand",
  school: "fire",
});

syncMeter(simState);
syncThreat(simState);
syncScore(simState);
wakeChat(chatEl, simState.time);

document.getElementById("btn-chat-link").addEventListener("click", () => {
  const item = encounterSpec.lootTable[lootCursor % encounterSpec.lootTable.length];
  lootCursor += 1;
  appendChat(chatEl, {
    time: simState?.time ?? latestWallTime,
    channel: "raid",
    from: "Braska",
    text: `Link check: ${item.name}`,
    item,
  }, { whoByName });
});

document.getElementById("btn-chat-whisper").addEventListener("click", () => {
  appendChat(chatEl, {
    time: simState?.time ?? latestWallTime,
    channel: "whisper",
    from: "Maren",
    text: "Ward is up. Hold your burst until the add swings.",
  }, { whoByName });
});

document.getElementById("btn-chat-idle").addEventListener("click", () => {
  manualIdle = true;
  setChatIdle(chatEl, true);
  if (idleStateEl) idleStateEl.textContent = "Idle (plate faded)";
});

document.getElementById("btn-chat-wake").addEventListener("click", () => {
  manualIdle = false;
  wakeChat(chatEl, simState?.time ?? 0);
  if (idleStateEl) idleStateEl.textContent = "Active";
});

const pauseBtn = document.getElementById("btn-chat-pause");
pauseBtn.addEventListener("click", () => {
  paused = !paused;
  if (paused) runner.pause();
  else runner.resume();
  pauseBtn.setAttribute("aria-pressed", String(paused));
  pauseBtn.textContent = paused ? "Resume fight" : "Pause fight";
});

document.getElementById("btn-log-crit").addEventListener("click", () => {
  appendLog(logEl, {
    type: "damage",
    time: simState?.time ?? 0,
    source: "player",
    target: "boss",
    ability: "Kiln Surge",
    school: "fire",
    amount: 42860,
    crit: true,
    absorbed: 0,
  }, { unitName, unitWho });
});

document.getElementById("btn-log-death").addEventListener("click", () => {
  appendLog(logEl, {
    type: "death",
    time: simState?.time ?? 0,
    unit: "r-dps4",
  }, { unitName, unitWho });
});

document.getElementById("btn-log-clear").addEventListener("click", () => {
  clearLog(logEl);
});

document.getElementById("btn-feed-loot").addEventListener("click", () => {
  const item = encounterSpec.lootTable[lootCursor % encounterSpec.lootTable.length];
  lootCursor += 1;
  spawnFeed(feedLootEl, { type: "loot", time: simState?.time ?? 0, item: { ...item, count: 1 } });
});

document.getElementById("btn-feed-stack").addEventListener("click", () => {
  const item = encounterSpec.lootTable[0];
  spawnFeed(feedLootEl, { type: "loot", time: simState?.time ?? 0, item: { ...item, count: 1 } });
});

document.getElementById("btn-feed-kill").addEventListener("click", () => {
  spawnFeed(feedKillEl, {
    type: "kill",
    time: simState?.time ?? 0,
    source: "Oswin",
    who: "var(--sd-accent)",
    target: "Bellows Acolyte",
    ability: "Rime Shard",
    school: "frost",
  });
});

document.getElementById("btn-feed-clear").addEventListener("click", () => {
  clearFeed(feedLootEl);
  clearFeed(feedKillEl);
});

document.getElementById("btn-meter-swap").addEventListener("click", () => {
  if (!simState) return;
  const sorted = [...simState.raid].sort(
    (a, b) =>
      ((simState.meters.damage.get(b.id) ?? 0) + (manualBoosts.get(b.id) ?? 0)) -
      ((simState.meters.damage.get(a.id) ?? 0) + (manualBoosts.get(a.id) ?? 0)),
  );
  const top = sorted[0];
  const target = sorted[2] || sorted[1];
  if (top && target) {
    const topVal = (simState.meters.damage.get(top.id) ?? 0) + (manualBoosts.get(top.id) ?? 0);
    const curVal = (simState.meters.damage.get(target.id) ?? 0) + (manualBoosts.get(target.id) ?? 0);
    const boost = Math.max(24000, Math.round(topVal * 0.08));
    manualBoosts.set(target.id, (manualBoosts.get(target.id) ?? 0) + (topVal - curVal + boost));
    syncMeter(simState);
  }
});

const meterExpandBtn = document.getElementById("btn-meter-expand");
meterExpandBtn.addEventListener("click", () => {
  meterShowAll = !meterShowAll;
  meterExpandBtn.setAttribute("aria-pressed", String(meterShowAll));
  meterExpandBtn.textContent = meterShowAll ? "Show top 8" : "Show all 20";
  if (simState) syncMeter(simState);
});

const threatLiveBtn = document.getElementById("btn-threat-live");
function setThreatOverride(val) {
  threatOverride = val;
  threatLiveBtn.setAttribute("aria-pressed", String(val === null));
  if (simState) syncThreat(simState);
}

document.getElementById("btn-threat-safe").addEventListener("click", () => setThreatOverride(0.52));
document.getElementById("btn-threat-high").addEventListener("click", () => setThreatOverride(0.93));
document.getElementById("btn-threat-aggro").addEventListener("click", () => setThreatOverride(1.04));
threatLiveBtn.addEventListener("click", () => setThreatOverride(null));

const scoreExpandBtn = document.getElementById("btn-score-expand");
scoreExpandBtn.addEventListener("click", () => {
  scoreShowAll = !scoreShowAll;
  scoreExpandBtn.setAttribute("aria-pressed", String(scoreShowAll));
  scoreExpandBtn.textContent = scoreShowAll ? "Show top 8" : "Show all 20";
  if (simState) syncScore(simState);
});

window.__gameLogsDebug = {
  runner,
  getSimState: () => simState,
  syncAll: () => {
    if (!simState) return;
    syncMeter(simState);
    syncThreat(simState);
    syncScore(simState);
  },
};
