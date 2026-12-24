import {
  clearAlerts,
  clearCombatText,
  renderControlLoss,
  renderDeathRecap,
  renderVignette,
  showGameError,
  spawnAlert,
  spawnCombatText,
  spawnDamageDirection,
  stepCombatText,
  triggerLevelUp,
  triggerVignetteHeal,
  triggerVignetteHit,
} from "../../src/js/game/combat.js";

const RAID_CRIT_MIN = 18000;
const OTHER_CRIT_GAP = 1.2;

export function createHudCombat(root, { encounter, world }) {
  const vignetteEl = root.querySelector("#hud-vignette");
  const dirLayer = root.querySelector("#hud-directions");
  const floatLayer = root.querySelector("#hud-floats");
  const alertLayer = root.querySelector("#hud-alerts");
  const controlEl = root.querySelector("#hud-control");
  const errorEl = root.querySelector("#hud-error");
  const recapWrap = root.querySelector("#hud-recap-wrap");
  const recapEl = root.querySelector("#hud-recap");
  const levelWrap = root.querySelector("#hud-levelup-wrap");
  const levelEl = root.querySelector("#hud-levelup");

  const recentHits = [];
  let lastOtherFloatAt = -Infinity;
  let recapDismissed = false;
  let lastPlayerDead = false;
  let showCombatText = true;
  let hitSeq = 1;

  let rootW = root.clientWidth || window.innerWidth;
  let rootH = root.clientHeight || window.innerHeight;
  const ro = typeof ResizeObserver === "function"
    ? new ResizeObserver(() => {
        rootW = root.clientWidth || window.innerWidth;
        rootH = root.clientHeight || window.innerHeight;
      })
    : null;
  ro?.observe(root);

  function anchorFor(unitId, fallbackY = 0.42) {
    const scr = world?.screenOf(unitId);
    if (scr?.visible) return scr;
    return { x: rootW * 0.5, y: rootH * fallbackY, visible: true };
  }

  function handleEvent(e) {
    const state = encounter.state;
    const now = state.time;

    if (e.type === "damage" || e.type === "heal" || e.type === "miss") {
      const fromPlayer = e.source === "player";
      const onPlayer = e.target === "player";

      if (showCombatText && (fromPlayer || onPlayer)) {
        const anchor = anchorFor(e.target, onPlayer ? 0.58 : 0.36);
        spawnCombatText(floatLayer, e, anchor, {
          playerId: "player",
          unitKey: e.target,
          maxPool: 16,
          merge: true,
          mergeWindow: 0.48,
        });
      } else if (showCombatText && e.type === "damage" && e.crit && e.amount >= RAID_CRIT_MIN && now - lastOtherFloatAt >= OTHER_CRIT_GAP) {
        lastOtherFloatAt = now;
        const anchor = anchorFor(e.target, 0.36);
        spawnCombatText(floatLayer, e, anchor, {
          playerId: "player",
          unitKey: e.target,
          maxPool: 16,
          small: true,
          merge: true,
          mergeWindow: 0.9,
        });
      }

      if (onPlayer && e.type === "damage") {
        const p = state.player;
        const strength = p ? Math.min(1, Math.max(0.2, (e.amount / Math.max(1, p.health.max)) * 2.2)) : 0.4;
        triggerVignetteHit(vignetteEl, strength);
        const src = state.units.get(e.source);
        if (src && p) {
          const deg = ((Math.atan2(src.x - p.x, src.y - p.y) * 180) / Math.PI + 360) % 360;
          spawnDamageDirection(dirLayer, deg, strength, { radius: Math.min(160, Math.round(rootH * 0.2)) });
        }
        recentHits.push({
          id: `hit-${hitSeq++}`,
          ability: e.ability,
          source: src?.name ?? e.source,
          school: e.school,
          icon: e.source === "boss" ? 301 : 501,
          amount: e.amount,
          time: e.time,
          absorbed: e.absorbed,
          crit: e.crit,
        });
        if (recentHits.length > 8) recentHits.shift();
      } else if (onPlayer && e.type === "heal") {
        const p = state.player;
        const strength = p ? Math.min(0.85, Math.max(0.2, (e.amount / Math.max(1, p.health.max)) * 1.6)) : 0.3;
        triggerVignetteHeal(vignetteEl, strength);
      }
      return;
    }

    if (e.type === "warning") {
      spawnAlert(alertLayer, {
        text: e.text,
        school: e.school,
        duration: e.duration,
        icon: e.school === "blood" ? 309 : e.school === "frost" ? 302 : e.school === "shadow" ? 303 : 301,
      });
      return;
    }

    if (e.type === "death" && e.unit === "player") {
      recapDismissed = false;
      showRecap(e.time);
      return;
    }

    if (e.type === "level") {
      if (levelWrap && levelEl) {
        levelWrap.hidden = false;
        triggerLevelUp(levelEl, e.level, {
          xpMax: state.xp.max,
          remainder: state.xp.now,
          onComplete: () => {
            setTimeout(() => {
              if (levelWrap) levelWrap.hidden = true;
            }, 1400);
          },
        });
      }
    }
  }

  function showRecap(deathTime) {
    if (!recapWrap || !recapEl) return;
    recapWrap.hidden = false;
    renderDeathRecap(recapEl, recentHits.slice(-5), {
      deathTime,
      onRelease: () => {
        recapDismissed = true;
        recapWrap.hidden = true;
        showError("Waiting for raise");
      },
    });
  }

  function showError(reasonOrText) {
    showGameError(errorEl, reasonOrText, {
      resourceName: encounter.state.player?.resource?.kind ?? "energy",
    });
  }

  function renderFast(state, time) {
    stepCombatText(floatLayer, performance.now() / 1000);
    const player = state.player;
    if (player && vignetteEl) {
      renderVignette(vignetteEl, player.dead ? { now: 0, max: player.health.max } : player.health, time, {
        low: 0.35,
        critical: 0.2,
      });
    }
    if (controlEl) {
      const cc = player?.auras?.find((a) => a.harmful && /stun|silence|root|freeze|ash/i.test(a.name) && a.id === "echo-of-ash-cc");
      renderControlLoss(controlEl, cc ? { name: cc.name, school: cc.school, icon: cc.icon, start: cc.start, end: cc.end } : null, time);
    }
    const deadNow = Boolean(player?.dead);
    if (lastPlayerDead && !deadNow && recapWrap) {
      recapWrap.hidden = true;
      recapDismissed = false;
    } else if (deadNow && !recapDismissed && recapWrap?.hidden) {
      showRecap(time);
    }
    lastPlayerDead = deadNow;
  }

  function reset() {
    recentHits.length = 0;
    lastOtherFloatAt = -Infinity;
    recapDismissed = false;
    lastPlayerDead = false;
    clearCombatText(floatLayer);
    clearAlerts(alertLayer);
    if (recapWrap) recapWrap.hidden = true;
    if (levelWrap) levelWrap.hidden = true;
    if (controlEl) controlEl.hidden = true;
    if (errorEl) errorEl.removeAttribute("data-active");
  }

  return {
    handleEvent,
    renderFast,
    showError,
    setShowCombatText(next) {
      showCombatText = Boolean(next);
      if (floatLayer) {
        floatLayer.hidden = !showCombatText;
        if (!showCombatText) clearCombatText(floatLayer);
      }
    },
    reset,
    destroy: () => ro?.disconnect(),
    hasOpenRecap: () => Boolean(recapWrap && !recapWrap.hidden),
    closeRecap: () => {
      if (recapWrap && !recapWrap.hidden) {
        recapDismissed = true;
        recapWrap.hidden = true;
        return true;
      }
      return false;
    },
  };
}
