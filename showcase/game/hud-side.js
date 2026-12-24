import { clearZone, mountMinimap, renderTracker, showZone } from "../../src/js/game/map.js";
import {
  appendChat,
  clearFeed,
  getMeterMode,
  initChat,
  initMeter,
  renderMeter,
  renderThreat,
  spawnFeed,
  updateChatIdle,
  wakeChat,
} from "../../src/js/game/log.js";
import { generateArena } from "./world-arena.js";

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function createHudSide(root, { encounter }) {
  const miniCanvas = root.querySelector("#hud-minimap-canvas");
  const zoneMetaEl = root.querySelector("#hud-minimap-zone");
  const coordsEl = root.querySelector("#hud-minimap-coords");
  const clockEl = root.querySelector("#hud-minimap-clock");
  const northEl = root.querySelector("#hud-minimap-north");
  const trackerEl = root.querySelector("#hud-tracker");
  const zoneBannerEl = root.querySelector("#hud-zone");
  const feedEl = root.querySelector("#hud-feed");
  const chatEl = root.querySelector("#hud-chat");
  const meterEl = root.querySelector("#hud-meter");
  const threatEl = root.querySelector("#hud-threat");
  const metersWrapEl = root.querySelector(".hud-meters-wrap");
  const bottomCenterEl = root.querySelector(".hud-bottom-center");
  const xpEdgeEl = root.querySelector(".hud-xp-edge");
  const rightRailEl = root.querySelector(".hud-right-rail");

  let xpHighlightUntil = -1;
  let lastXpLabelBottom = -1;

  const whoByName = new Map();
  const unitNames = new Map();
  const mapUnitsBuf = [];
  const mapObjBuf = [{ id: "boss", x: 0, y: 0, label: "", kind: "boss", tone: "danger", tracked: true }];
  const mapEmptyObj = [];
  const mapPlayerView = { x: 0, y: 0, facing: 0 };
  const mapArenaView = { radius: 26, pillars: [], rings: [7.4, 15.0, 26] };
  const mapView = {
    player: mapPlayerView,
    units: mapUnitsBuf,
    telegraphs: null,
    objectives: mapObjBuf,
    arena: mapArenaView,
    zone: "The Sunken Bellfoundry",
    clock: "00:00",
  };

  let arenaSpec = generateArena(encounter.state.fight?.seed ?? 42, encounter.state.worldRadius ?? 26);
  mapArenaView.radius = arenaSpec.radius;
  mapArenaView.pillars = arenaSpec.pillars;
  mapArenaView.rings = [7.4, 15.0, arenaSpec.radius];

  let rootH = root.clientHeight || window.innerHeight;
  let lastRailBottom = -1;
  function updateRailSpace() {
    rootH = root.clientHeight || window.innerHeight;
    if (rightRailEl && metersWrapEl) {
      const mh = metersWrapEl.offsetHeight || 0;
      const nextBottom = mh > 0 ? mh + 28 : 280;
      if (Math.abs(nextBottom - lastRailBottom) >= 1) {
        lastRailBottom = nextBottom;
        rightRailEl.style.insetBlockEnd = `${nextBottom}px`;
      }
    }
    if (xpEdgeEl && bottomCenterEl) {
      const bh = bottomCenterEl.offsetHeight || 0;
      const nextXpBottom = bh > 0 ? bh + 22 : 152;
      if (Math.abs(nextXpBottom - lastXpLabelBottom) >= 1) {
        lastXpLabelBottom = nextXpBottom;
        xpEdgeEl.style.setProperty("--hud-xp-label-bottom", `${nextXpBottom}px`);
      }
    }
  }
  const ro = typeof ResizeObserver === "function"
    ? new ResizeObserver(updateRailSpace)
    : null;
  ro?.observe(root);
  if (metersWrapEl) ro?.observe(metersWrapEl);
  if (bottomCenterEl) ro?.observe(bottomCenterEl);
  if (trackerEl) ro?.observe(trackerEl);

  let lastSeed = encounter.state.fight?.seed ?? 42;
  let lastSlowAt = -1;
  let lastPhaseShown = -1;
  let questSig = "";
  let lastClockSec = -1;
  let trackedFilter = null;
  let extraTrackedQuests = [];
  let trackedPin = null;
  let onUntrackPin = null;
  let lastTrackedPinDist = -1;

  const minimap = miniCanvas
    ? mountMinimap(miniCanvas, {
        seed: lastSeed,
        arenaRadius: encounter.state.worldRadius ?? 26,
        baseSpan: 64,
        zoom: 1,
        northLock: true,
        zoneEl: zoneMetaEl,
        coordsEl,
        clockEl,
        northEl,
      })
    : null;

  function onMinimapViewRequest(ev) {
    if (ev.detail && minimap) ev.detail.view = minimap.getView();
  }
  root.addEventListener("sd:minimap-view", onMinimapViewRequest);

  root.querySelector("#hud-mini-zin")?.addEventListener("click", () => minimap?.setZoom(minimap.getZoom() * 1.25));
  root.querySelector("#hud-mini-zout")?.addEventListener("click", () => minimap?.setZoom(minimap.getZoom() * 0.8));
  const lockBtn = root.querySelector("#hud-mini-lock");
  lockBtn?.addEventListener("click", () => {
    if (!minimap) return;
    const next = !minimap.getNorthLock();
    minimap.setNorthLock(next);
    lockBtn.setAttribute("aria-pressed", String(next));
  });
  root.querySelector("#hud-mini-ping")?.addEventListener("click", () => {
    const b = encounter.state.boss;
    if (b) minimap?.ping(b.x, b.y, { tone: "danger" });
  });

  function registerUnits(state) {
    for (const [id, u] of state.units) {
      unitNames.set(id, u.name);
      if (u.who) whoByName.set(u.name, u.who);
    }
  }

  registerUnits(encounter.state);

  if (chatEl) {
    initChat(chatEl, {
      maxLines: 100,
      idleSeconds: 10,
      playerName: "Corvin",
      playerWho: "var(--sd-extra)",
      whoByName,
      getTime: () => encounter.state.time,
      onSend: (msg) => {
        appendChat(chatEl, msg, { whoByName });
        wakeChat(chatEl, encounter.state.time);
      },
    });
  }

  if (meterEl) {
    initMeter(meterEl, {
      onModeChange: () => syncMeters(encounter.state),
    });
  }

  function feedMaxRows() {
    if (!trackerEl || !metersWrapEl || !rightRailEl) {
      if (rootH >= 960) return 4;
      if (rootH >= 840) return 3;
      return 2;
    }
    const rr = root.getBoundingClientRect();
    const tr = trackerEl.getBoundingClientRect();
    const mr = metersWrapEl.getBoundingClientRect();
    if (tr.height === 0 || mr.height === 0) return 2;
    const avail = mr.top - tr.bottom - 24;
    return Math.max(1, Math.min(4, Math.floor(avail / 46)));
  }

  function meterMaxRows() {
    const cap = rootH >= 960 ? 8 : rootH >= 840 ? 6 : 5;
    if (!meterEl || !trackerEl || !threatEl) return cap;
    const rr = root.getBoundingClientRect();
    const tr = trackerEl.getBoundingClientRect();
    const list = meterEl.querySelector(".sd-game-meter-list");
    const head = meterEl.querySelector(".sd-game-meter-head");
    if (rr.height === 0 || tr.height === 0 || !list || !head) return cap;
    const ms = getComputedStyle(meterEl);
    const padY = (parseFloat(ms.paddingTop) || 8) + (parseFloat(ms.paddingBottom) || 8);
    const gapY = parseFloat(ms.rowGap || ms.gap) || 6;
    const ls = getComputedStyle(meterEl);
    const rowH = parseFloat(ls.getPropertyValue("--_row-h")) || 24;
    const rowGap = parseFloat(ls.getPropertyValue("--_row-gap")) || 3;
    const threatH = threatEl.offsetHeight || 56;
    const wrapGap = metersWrapEl ? (parseFloat(getComputedStyle(metersWrapEl).rowGap || getComputedStyle(metersWrapEl).gap) || 12) : 12;
    const feedReserve = rootH >= 960 ? 68 : 56;
    const availList = (rr.height - 16) - (tr.bottom - rr.top + 12 + feedReserve) - threatH - wrapGap - padY - head.offsetHeight - gapY;
    const fit = Math.floor((availList + rowGap) / (rowH + rowGap));
    return Math.max(3, Math.min(cap, fit));
  }

  function handleEvent(e) {
    const state = encounter.state;
    registerUnits(state);

    if (e.type === "chat" && chatEl) {
      appendChat(chatEl, e, { whoByName });
      return;
    }

    if (e.type === "loot" && e.item) {
      if (feedEl) {
        spawnFeed(feedEl, { type: "loot", time: e.time, item: e.item }, { maxRows: feedMaxRows(), durationMs: 5500 });
      }
      if (chatEl) {
        appendChat(chatEl, {
          type: "chat",
          time: e.time,
          channel: "system",
          from: "Loot",
          text: `Found ${e.item.name}`,
          item: e.item,
        }, { whoByName });
      }
      return;
    }

    if (e.type === "death" && feedEl) {
      const victim = state.units.get(e.unit);
      const isEnemy = e.unit === "boss" || e.unit.startsWith("add-") || victim?.reaction === "hostile";
      spawnFeed(feedEl, {
        type: "kill",
        time: e.time,
        source: isEnemy ? "Corvin" : "Kethar",
        who: isEnemy ? "var(--sd-extra)" : null,
        target: unitNames.get(e.unit) ?? e.unit,
        ability: isEnemy ? "Foundry Dirge" : "Iron Knell",
        school: isEnemy ? "shadow" : "physical",
      }, { maxRows: feedMaxRows(), durationMs: 5000 });
      return;
    }

    if (e.type === "interrupt" && chatEl) {
      appendChat(chatEl, {
        type: "chat",
        time: e.time,
        channel: "combat",
        from: unitNames.get(e.source) ?? e.source,
        who: state.units.get(e.source)?.who ?? null,
        text: `interrupted ${unitNames.get(e.target) ?? e.target} with ${e.ability}.`,
      }, { whoByName });
      return;
    }

    if (e.type === "xp") {
      xpHighlightUntil = e.time + 5.5;
      if (xpEdgeEl) xpEdgeEl.dataset.highlight = "true";
      return;
    }

    if (e.type === "quest") {
      syncTracker(state, true);
      return;
    }

    if (e.type === "warning" && zoneBannerEl) {
      clearZone(zoneBannerEl);
      return;
    }

    if (e.type === "phase" && zoneBannerEl) {
      const isIntermission = state.fight.status === "intermission";
      zoneBannerEl.dataset.placement = isIntermission ? "center" : "upper";
      if (e.phase === 0 && lastPhaseShown === -1) {
        lastPhaseShown = 0;
        showZone(zoneBannerEl, { name: "The Sunken Bellfoundry", subtitle: "Phase 1 · Toll of Iron", duration: 1500 });
      } else if (e.phase !== lastPhaseShown) {
        lastPhaseShown = e.phase;
        if (isIntermission) {
          showZone(zoneBannerEl, { name: "Aftermath", subtitle: "Kethar defeated", duration: 2800 });
        } else {
          showZone(zoneBannerEl, { name: e.name, subtitle: `Phase ${e.phase + 1}`, duration: 1400 });
        }
      }
    }
  }

  function syncMeters(state) {
    if (!meterEl) return;
    const mode = getMeterMode(meterEl);
    const map = state.meters[mode];
    const rows = state.raid.map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      who: u.who,
      value: map?.get(u.id) ?? 0,
      player: u.id === "player",
    }));
    renderMeter(meterEl, rows, state.time, {
      mode,
      elapsed: Math.max(1, state.time),
      maxRows: meterMaxRows(),
    });
    updateRailSpace();

    if (threatEl) {
      const tank = state.raid.find((u) => u.role === "tank") || state.party[1];
      const player = state.player;
      if (tank && player) {
        const tankThreat = Math.max(1, state.meters.threat.get(tank.id) ?? tank.threat ?? 1);
        const playerThreat = state.meters.threat.get(player.id) ?? player.threat ?? 0;
        renderThreat(threatEl, {
          playerName: player.name,
          tankName: tank.name,
          playerThreat,
          tankThreat,
          top: [],
        });
      }
    }
  }

  function currentPinDistance(state) {
    if (!trackedPin || !state.player) return null;
    const px = state.player.x * 1.6;
    const py = state.player.y * 1.6;
    const tx = trackedPin.liveBoss && state.boss ? state.boss.x * 1.8 : trackedPin.x;
    const ty = trackedPin.liveBoss && state.boss ? state.boss.y * 1.8 : trackedPin.y;
    return Math.round(Math.hypot(tx - px, ty - py));
  }

  function syncTracker(state, force = false) {
    if (!trackerEl || !Array.isArray(state.quests)) return;
    const baseEntries = state.quests
      .filter((q) => !trackedFilter || trackedFilter.has(q.id))
      .map((q) => ({
        id: q.id,
        name: q.name,
        kind: q.id === "q-bell" ? "raid" : "main",
        tone: q.id === "q-bell" ? "danger" : q.id === "q-interrupt" ? "accent" : "pending",
        objectives: [{ id: `${q.id}-obj`, text: q.objective, now: q.now, max: q.max }],
      }));
    const pinEntry = [];
    if (trackedPin) {
      const dist = currentPinDistance(state);
      lastTrackedPinDist = dist ?? -1;
      pinEntry.push({
        id: `pin-${trackedPin.id}`,
        name: trackedPin.name,
        kind: "pin",
        tone: trackedPin.tone ?? "accent",
        distance: dist ?? 0,
        removable: true,
        objectives: [],
      });
    } else {
      lastTrackedPinDist = -1;
    }
    const entries = [...pinEntry, ...baseEntries, ...extraTrackedQuests];
    const sig = entries.map((q) => `${q.id}:${q.distance ?? ""}:${q.objectives.map((o) => `${o.now}/${o.max}`).join(",")}`).join("|");
    if (!force && sig === questSig) return;
    questSig = sig;
    renderTracker(trackerEl, entries, state.time, {
      onUntrack(questId) {
        if (trackedPin && questId === `pin-${trackedPin.id}`) {
          const id = trackedPin.id;
          trackedPin = null;
          onUntrackPin?.(id);
          syncTracker(encounter.state, true);
        }
      },
    });
    const countEl = trackerEl.querySelector(".sd-game-tracker-count");
    if (countEl) countEl.textContent = `${entries.length} tracked`;
  }

  function renderFast(state, time) {
    if (!minimap || !state.player) return;
    const currentSeed = state.fight?.seed ?? 42;
    if (currentSeed !== lastSeed) {
      lastSeed = currentSeed;
      arenaSpec = generateArena(currentSeed, state.worldRadius ?? 26);
      mapArenaView.radius = arenaSpec.radius;
      mapArenaView.pillars = arenaSpec.pillars;
      mapArenaView.rings = [7.4, 15.0, arenaSpec.radius];
    }

    let idx = 0;
    for (const u of state.units.values()) {
      let item = mapUnitsBuf[idx];
      if (!item) {
        item = { id: "", x: 0, y: 0, facing: 0, reaction: "friendly", rank: "normal", dead: false, isPlayer: false, target: false };
        mapUnitsBuf[idx] = item;
      }
      item.id = u.id;
      item.x = u.x;
      item.y = u.y;
      item.facing = u.facing;
      item.reaction = u.reaction;
      item.rank = u.rank;
      item.dead = u.dead;
      item.isPlayer = u.id === "player";
      item.target = u.id === state.player.target;
      idx++;
    }
    mapUnitsBuf.length = idx;

    if (state.boss && !state.boss.dead) {
      const bo = mapObjBuf[0];
      bo.x = state.boss.x;
      bo.y = state.boss.y;
      bo.label = state.boss.name;
      mapView.objectives = mapObjBuf;
    } else {
      mapView.objectives = mapEmptyObj;
    }

    mapPlayerView.x = state.player.x;
    mapPlayerView.y = state.player.y;
    mapPlayerView.facing = state.player.facing;
    mapView.telegraphs = state.telegraphs;
    const sec = Math.floor(time);
    if (sec !== lastClockSec) {
      lastClockSec = sec;
      mapView.clock = formatClock(sec);
    }
    minimap.render(mapView, time);
    if (trackedPin) {
      const dist = currentPinDistance(state);
      if (dist !== null && dist !== lastTrackedPinDist) {
        syncTracker(state, true);
      }
    }
  }

  function renderSlow(state, time, force = false) {
    if (xpEdgeEl) {
      const showXp = state.fight.status === "intermission" || time < xpHighlightUntil;
      if (showXp) xpEdgeEl.dataset.highlight = "true";
      else xpEdgeEl.removeAttribute("data-highlight");
    }
    if (!force && lastSlowAt >= 0 && time - lastSlowAt < 0.25) return;
    lastSlowAt = time;
    registerUnits(state);
    if (chatEl) updateChatIdle(chatEl, time);
    syncMeters(state);
    syncTracker(state, force);
  }

  function postNotice(channel, from, text) {
    if (!chatEl) return;
    appendChat(chatEl, { type: "chat", time: encounter.state.time, channel, from, text }, { whoByName });
    wakeChat(chatEl, encounter.state.time);
  }

  function pingBoss() {
    const b = encounter.state.boss;
    if (b) minimap?.ping(b.x, b.y, { tone: "danger" });
  }

  function pingAt(x, y, tone = "accent") {
    minimap?.ping(x, y, { tone });
  }

  function setTrackedConfig({ encounterTracked, extraQuests, trackedPin: nextPin, onUntrackPin: nextCb } = {}) {
    if (encounterTracked !== undefined) trackedFilter = encounterTracked;
    if (Array.isArray(extraQuests)) extraTrackedQuests = extraQuests;
    if (nextPin !== undefined) trackedPin = nextPin;
    if (nextCb !== undefined) onUntrackPin = nextCb;
    syncTracker(encounter.state, true);
  }

  function seedInitial(state) {
    registerUnits(state);
    syncMeters(state);
    syncTracker(state, true);
    if (chatEl) wakeChat(chatEl, state.time);
    if (zoneBannerEl && lastPhaseShown === -1) {
      lastPhaseShown = state.phase.index;
      zoneBannerEl.dataset.placement = state.fight.status === "intermission" ? "center" : "upper";
      showZone(zoneBannerEl, { name: "The Sunken Bellfoundry", subtitle: `Phase ${state.phase.index + 1} · ${state.phase.name}`, duration: 1800 });
    }
  }

  function reset() {
    lastSlowAt = -1;
    lastPhaseShown = -1;
    lastClockSec = -1;
    xpHighlightUntil = -1;
    if (xpEdgeEl) xpEdgeEl.removeAttribute("data-highlight");
    questSig = "";
    if (feedEl) clearFeed(feedEl);
    seedInitial(encounter.state);
  }

  function destroy() {
    root.removeEventListener("sd:minimap-view", onMinimapViewRequest);
    ro?.disconnect();
    minimap?.destroy();
  }

  return {
    handleEvent,
    renderFast,
    renderSlow,
    postNotice,
    pingBoss,
    pingAt,
    setTrackedConfig,
    seedInitial,
    reset,
    destroy,
  };
}
