import { fitToasts, mountPauseMenu, mountSettings, mountWheel, spawnToast } from "../../src/js/game/menu.js";
import { gameIcon } from "../../src/js/game/icon.js";
import { INITIAL_SETTINGS, QUICK_WHEEL_KEY } from "./windows-data.js";

const WHEEL_DIRS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

const PING_TONES = {
  "On my way": "accent",
  Focus: "warning",
  Caution: "danger",
  Cleanse: "success",
  Defend: "pending",
  "Group up": "pending",
  Ready: "success",
  Thanks: "extra",
};

export function createMenuWindows(root, {
  manager,
  encounter,
  onScaleChange,
  onCombatTextChange,
  onReducedMotionChange,
  onPauseToggle,
  onReset,
  onPing,
  onNotice,
}) {
  const settingsWin = root.querySelector("#win-settings");
  const settingsHost = root.querySelector("#win-settings-host");
  const confirmDialog = root.querySelector("#dialog-graphics-confirm");
  const soundPanel = root.querySelector("#win-spanel-snd");
  const pauseRoot = root.querySelector("#hud-pause-root");
  const toastLayer = root.querySelector("#hud-toast-layer");
  const clusterEl = root.querySelector("#hud-cluster");
  const bottomCenterEl = root.querySelector(".hud-bottom-center");
  const chatWrapEl = root.querySelector(".hud-chat-wrap");
  const xpHeadEl = root.querySelector(".hud-xp-edge .sd-game-xp-head");
  const toastObstacleEls = [
    clusterEl,
    xpHeadEl,
    root.querySelector("#hud-menu-strip"),
    root.querySelector("#hud-bar-secondary"),
    root.querySelector("#hud-bar-main"),
    bottomCenterEl,
    chatWrapEl,
  ].filter(Boolean);
  const wheelStage = root.querySelector("#hud-wheel-stage");
  const wheelEl = wheelStage?.querySelector(".sd-game-wheel");
  const wheelCells = wheelStage ? [...wheelStage.querySelectorAll(".sd-game-wheel-cell")] : [];
  const wheelCenter = wheelStage?.querySelector(".sd-game-wheel-center");

  let lastPointer = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.45 };
  let wheelOpen = false;
  let wheelActiveIdx = 1;
  let inviteSentThisIntermission = false;
  let interruptAchieved = false;
  let killAchieved = false;
  let questCompletedSet = new Set();
  let lastToastMaxH = -1;
  let lastClusterTx = "";
  let toastMeasureQueued = false;

  function measureToastSpace() {
    toastMeasureQueued = false;
    if (!toastLayer) return null;
    const layerStyle = getComputedStyle(toastLayer);
    if (layerStyle.display === "none" || layerStyle.visibility === "hidden") return null;
    const layerRect = toastLayer.getBoundingClientRect();
    if (layerRect.width === 0) return null;
    const rootRect = root.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(root).getPropertyValue("--hud-gap")) || 12;
    let bottomLimit = rootRect.bottom - gap;
    for (const el of toastObstacleEls) {
      if (el.hidden) continue;
      const st = getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right <= layerRect.left || r.left >= layerRect.right) continue;
      if (r.bottom <= layerRect.top) continue;
      bottomLimit = Math.min(bottomLimit, r.top - gap);
    }
    const maxH = Math.max(0, Math.floor(bottomLimit - layerRect.top));
    if (maxH !== lastToastMaxH) {
      lastToastMaxH = maxH;
      toastLayer.style.maxHeight = `${maxH}px`;
      fitToasts(toastLayer, maxH);
    }
    return maxH;
  }

  function scheduleToastMeasure() {
    if (toastMeasureQueued) return;
    toastMeasureQueued = true;
    requestAnimationFrame(measureToastSpace);
  }

  const toastRo = typeof ResizeObserver === "function" ? new ResizeObserver(scheduleToastMeasure) : null;
  if (toastRo) {
    toastRo.observe(root);
    if (toastLayer) toastRo.observe(toastLayer);
    if (clusterEl) toastRo.observe(clusterEl);
    if (bottomCenterEl) toastRo.observe(bottomCenterEl);
    if (chatWrapEl) toastRo.observe(chatWrapEl);
  }
  window.addEventListener("resize", scheduleToastMeasure, { passive: true });
  measureToastSpace();

  function applySettings(state) {
    if (Number.isFinite(state.scale)) {
      root.style.setProperty("--sd-game-scale", String(state.scale));
      onScaleChange?.(state.scale);
    }
    root.dataset.partyFrames = String(state.partyFrames !== false);
    onCombatTextChange?.(Boolean(state.combatText));
    root.dataset.reducedMotion = String(Boolean(state.reducedMotion));
    root.dataset.shapes = String(Boolean(state.shapesWithColor));
    root.dataset.textStep = String(state.textStep ?? "0");
    onReducedMotionChange?.(Boolean(state.reducedMotion));
  }

  const settingsCtrl = settingsHost
    ? mountSettings(settingsHost, {
        initial: { ...INITIAL_SETTINGS, partyFrames: true },
        confirmDialog,
        live: true,
        onPreview: applySettings,
      })
    : null;

  manager.register("settings", settingsWin, { title: "Settings" });

  const pauseCtrl = pauseRoot
    ? mountPauseMenu(pauseRoot, {
        onToggle: (open) => onPauseToggle?.(open),
        onAction(action) {
          if (action === "settings") {
            pauseCtrl.close();
            manager.open("settings");
          } else if (action === "reset") {
            pauseCtrl.close();
            onReset?.();
          } else if (action === "save") {
            toast({ kind: "quest", kindLabel: "Saved", title: "The Sunken Bellfoundry", text: "Encounter state recorded locally.", duration: 3.2 });
          } else if (action === "title") {
            pauseCtrl.close();
            onNotice?.("system", "Foundry", "Returned to active raid encounter.");
          }
        },
      })
    : null;

  if (wheelCells.length) {
    wheelCells.forEach((cell, i) => {
      if (!cell.querySelector(".sd-game-icon")) {
        const tpl = document.createElement("template");
        tpl.innerHTML = gameIcon(810 + i * 7, cell.dataset.school ?? "physical");
        cell.insertBefore(tpl.content.firstElementChild, cell.querySelector("span:last-child"));
      }
    });
  }

  const wheelCtrl = wheelStage
    ? mountWheel(wheelStage, {
        key: QUICK_WHEEL_KEY.toLowerCase(),
        defaultOpen: false,
        onPick(label) {
          closeWheel();
          if (label) {
            const p = encounter.state.player;
            const b = encounter.state.boss;
            const x = label === "Focus" || label === "Caution" ? (b?.x ?? 0) : (p?.x ?? 0);
            const y = label === "Focus" || label === "Caution" ? (b?.y ?? 0) : (p?.y ?? 0);
            onPing?.(x, y, PING_TONES[label] ?? "accent", label);
          }
        },
      })
    : null;

  function syncWheelActive() {
    for (let i = 0; i < wheelCells.length; i++) {
      wheelCells[i].dataset.active = i === wheelActiveIdx ? "true" : "false";
      wheelCells[i].setAttribute("aria-pressed", String(i === wheelActiveIdx));
    }
    if (wheelCenter) wheelCenter.textContent = wheelCells[wheelActiveIdx]?.dataset.label ?? "Select";
  }

  function openWheelAt(clientX = lastPointer.x, clientY = lastPointer.y) {
    if (!wheelStage || !wheelEl || pauseCtrl?.isOpen()) return;
    wheelOpen = true;
    wheelStage.hidden = false;
    const rr = root.getBoundingClientRect();
    const w = 290;
    const h = 266;
    const left = Math.round(Math.max(12, Math.min(rr.width - w - 12, clientX - rr.left - w * 0.5)));
    const top = Math.round(Math.max(12, Math.min(rr.height - h - 12, clientY - rr.top - h * 0.5)));
    wheelStage.style.left = `${left}px`;
    wheelStage.style.top = `${top}px`;
    wheelCtrl?.setOpen(true);
    syncWheelActive();
  }

  function closeWheel() {
    wheelOpen = false;
    wheelCtrl?.setOpen(false);
    if (wheelStage) wheelStage.hidden = true;
  }

  function commitWheel() {
    if (!wheelOpen) return;
    const label = wheelCells[wheelActiveIdx]?.dataset.label;
    closeWheel();
    if (label) {
      const p = encounter.state.player;
      const b = encounter.state.boss;
      const x = label === "Focus" || label === "Caution" ? (b?.x ?? 0) : (p?.x ?? 0);
      const y = label === "Focus" || label === "Caution" ? (b?.y ?? 0) : (p?.y ?? 0);
      onPing?.(x, y, PING_TONES[label] ?? "accent", label);
    }
  }

  function onPointerMove(e) {
    lastPointer.x = e.clientX;
    lastPointer.y = e.clientY;
    if (!wheelOpen || !wheelEl) return;
    const rect = wheelEl.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width * 0.5);
    const dy = e.clientY - (rect.top + rect.height * 0.5);
    if (Math.hypot(dx, dy) < 22) return;
    const sx = dx < -rect.width * 0.14 ? -1 : dx > rect.width * 0.14 ? 1 : 0;
    const sy = dy < -rect.height * 0.14 ? -1 : dy > rect.height * 0.14 ? 1 : 0;
    const idx = WHEEL_DIRS.findIndex(([vx, vy]) => vx === sx && vy === sy);
    if (idx >= 0 && idx !== wheelActiveIdx) {
      wheelActiveIdx = idx;
      syncWheelActive();
    }
  }

  root.addEventListener("pointermove", onPointerMove, { passive: true });

  function toast(spec) {
    if (!toastLayer) return null;
    const maxHeight = measureToastSpace();
    return spawnToast(toastLayer, spec, maxHeight === null ? undefined : { maxHeight });
  }

  function handleEvent(e) {
    if (e.type === "interrupt" && !interruptAchieved) {
      interruptAchieved = true;
      toast({
        kind: "achievement",
        title: "Furnace Breaker",
        text: `Landed a clean interrupt with ${e.ability}.`,
        icon: 702,
        school: "holy",
        duration: 5.5,
      });
    } else if (e.type === "death" && e.unit === "boss" && !killAchieved) {
      killAchieved = true;
      toast({
        kind: "achievement",
        title: "First Toll",
        text: "Defeated Kethar, Iron Cantor.",
        icon: 701,
        school: "warning",
        duration: 6,
      });
    } else if (e.type === "quest" && e.now >= e.max && !questCompletedSet.has(e.quest)) {
      questCompletedSet.add(e.quest);
      toast({
        kind: "quest",
        title: e.quest,
        text: e.objective,
        icon: 703,
        school: "nature",
        duration: 5.5,
      });
    }
  }

  function renderFast(state, time) {
    if (clusterEl) {
      const tx = clusterEl.style.transform;
      if (tx !== lastClusterTx) {
        lastClusterTx = tx;
        measureToastSpace();
      }
    }
    if (settingsCtrl && manager.isOpen("settings") && soundPanel && !soundPanel.hidden) {
      const energy = state.boss ? 0.45 + 0.5 * (1 - state.boss.health.now / state.boss.health.max) : 0.5;
      settingsCtrl.updateMeters(time, energy);
    }
    if (state.fight?.status === "intermission" && !inviteSentThisIntermission) {
      inviteSentThisIntermission = true;
      toast({
        kind: "invite",
        title: "Braska invites you to a raid",
        text: "The Sunken Bellfoundry · Next pull",
        icon: 704,
        school: "frost",
        duration: 8,
        onAccept: () => onNotice?.("party", "Corvin", "Joined Braska's next pull."),
        onDecline: () => onNotice?.("party", "Corvin", "Stepped out of the next pull."),
      });
    } else if (state.fight?.status === "active") {
      inviteSentThisIntermission = false;
    }
  }

  function isCapturingKey() {
    return Boolean(settingsHost?.querySelector('.sd-game-bind-btn[data-listening="true"]'));
  }

  return {
    handleEvent,
    renderFast,
    toast,
    openPause: (trigger) => pauseCtrl?.open(trigger),
    closePause: () => pauseCtrl?.close(),
    isPaused: () => Boolean(pauseCtrl?.isOpen()),
    isCapturingKey,
    openWheelAt,
    commitWheel,
    cancelWheel: closeWheel,
    isWheelOpen: () => wheelOpen,
    stepWheel(dir) {
      if (!wheelOpen) return;
      if (dir >= 0 && dir < 8) wheelActiveIdx = dir;
      else if (typeof dir === "string") {
        const map = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
        const vec = map[dir];
        if (vec) {
          const idx = WHEEL_DIRS.findIndex(([vx, vy]) => vx === vec[0] && vy === vec[1]);
          if (idx >= 0) wheelActiveIdx = idx;
        }
      }
      syncWheelActive();
    },
    reset() {
      inviteSentThisIntermission = false;
      interruptAchieved = false;
      killAchieved = false;
      questCompletedSet.clear();
      closeWheel();
    },
    destroy() {
      toastRo?.disconnect();
      window.removeEventListener("resize", scheduleToastMeasure);
      root.removeEventListener("pointermove", onPointerMove);
      settingsCtrl?.destroy();
      pauseCtrl?.destroy();
      wheelCtrl?.destroy();
    },
  };
}
