import { renderUnit, renderCluster } from "../../src/js/game/unit.js";
import { renderParty, renderRaid } from "../../src/js/game/group.js";
import { renderBoss, triggerBossPhaseSweep } from "../../src/js/game/boss.js";
import { renderNameplates } from "../../src/js/game/nameplate.js";

const PHASE_MARKS = [0.7, 0.35];
const FORMAT_COMPACT = new Intl.NumberFormat("en-US");

function formatBossHealth(now, max) {
  if (max >= 1_000_000) return `${(now / 1_000_000).toFixed(2)}M / ${(max / 1_000_000).toFixed(2)}M`;
  return `${FORMAT_COMPACT.format(Math.round(now))} / ${FORMAT_COMPACT.format(Math.round(max))}`;
}

function readRelRect(el, rootRect) {
  if (!el || el.hidden) return null;
  const st = getComputedStyle(el);
  if (st.display === "none" || st.visibility === "hidden") return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return null;
  return {
    left: r.left - rootRect.left,
    top: r.top - rootRect.top,
    right: r.right - rootRect.left,
    bottom: r.bottom - rootRect.top,
    width: r.width,
    height: r.height,
  };
}

export function createHudFrames(root) {
  const playerEl = root.querySelector("#hud-player");
  const targetEl = root.querySelector("#hud-target");
  const totEl = root.querySelector("#hud-tot");
  const partyEl = root.querySelector("#hud-party");
  const raidEl = root.querySelector("#hud-raid");
  const groupSegBtns = [...root.querySelectorAll("[data-group-mode]")];
  const bossWrapEl = root.querySelector("#hud-boss-wrap");
  const bossEl = root.querySelector("#hud-boss");
  const clusterEl = root.querySelector("#hud-cluster");
  const nameplatesEl = root.querySelector("#hud-nameplates");
  const chatWrapEl = root.querySelector(".hud-chat-wrap");
  const metersWrapEl = root.querySelector(".hud-meters-wrap");
  const bottomCenterEl = root.querySelector(".hud-bottom-center");
  const trackerEl = root.querySelector("#hud-tracker");
  const minimapEl = root.querySelector("#hud-minimap-panel");

  let groupMode = "party";
  let lastGroupSlow = -1;
  let lastBossStatus = "active";
  let lastPhaseIndex = -1;
  let lastClusterTx = "";
  let lastClusterCombat = "";
  let measureQueued = false;

  const layout = {
    rootW: root.clientWidth || 1280,
    rootH: root.clientHeight || 756,
    clusterW: 224,
    clusterH: 108,
    boss: null,
    chat: null,
    meters: null,
    bottom: null,
    tracker: null,
    minimap: null,
  };

  function measure() {
    measureQueued = false;
    const rr = root.getBoundingClientRect();
    layout.rootW = rr.width || window.innerWidth;
    layout.rootH = rr.height || window.innerHeight;
    if (clusterEl) {
      layout.clusterW = clusterEl.offsetWidth || 224;
      layout.clusterH = clusterEl.offsetHeight || 108;
    }
    layout.boss = readRelRect(bossWrapEl, rr);
    layout.chat = readRelRect(chatWrapEl, rr);
    layout.meters = readRelRect(metersWrapEl, rr);
    layout.bottom = readRelRect(bottomCenterEl, rr);
    layout.tracker = readRelRect(trackerEl, rr);
    layout.minimap = readRelRect(minimapEl, rr);
  }

  function scheduleMeasure() {
    if (measureQueued) return;
    measureQueued = true;
    requestAnimationFrame(measure);
  }

  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(scheduleMeasure) : null;
  if (ro) {
    ro.observe(root);
    if (clusterEl) ro.observe(clusterEl);
    if (bossWrapEl) ro.observe(bossWrapEl);
    if (chatWrapEl) ro.observe(chatWrapEl);
    if (metersWrapEl) ro.observe(metersWrapEl);
    if (bottomCenterEl) ro.observe(bottomCenterEl);
    if (trackerEl) ro.observe(trackerEl);
    if (minimapEl) ro.observe(minimapEl);
  }
  window.addEventListener("resize", scheduleMeasure, { passive: true });
  measure();

  function setGroupMode(next) {
    groupMode = next === "raid" ? "raid" : "party";
    if (partyEl) partyEl.hidden = groupMode !== "party";
    if (raidEl) raidEl.hidden = groupMode !== "raid";
    for (const btn of groupSegBtns) {
      btn.setAttribute("aria-pressed", String(btn.dataset.groupMode === groupMode));
    }
    lastGroupSlow = -1;
    scheduleMeasure();
  }

  for (const btn of groupSegBtns) {
    btn.addEventListener("click", () => {
      setGroupMode(btn.dataset.groupMode);
    });
  }

  function positionCluster(world, inCombat) {
    if (!clusterEl || !world) return;
    const w = layout.rootW;
    const h = layout.rootH;
    const cw = layout.clusterW;
    const ch = layout.clusterH;
    const isPhone = w <= 640;
    const edgePad = isPhone ? 12 : 16;

    const topFloor = layout.boss ? Math.round(layout.boss.bottom + edgePad) : (isPhone ? 96 : 128);
    const bottomCap = layout.bottom ? Math.round(layout.bottom.top - ch - edgePad) : Math.round(h - (isPhone ? 188 : 168) - ch);
    const maxTop = Math.max(topFloor, bottomCap);

    const scr = world.screenOf("player");
    let left = Math.round(w * 0.5);
    let top = Math.max(topFloor, Math.min(maxTop, maxTop));

    if (scr.visible && h > 0) {
      const footAnchor = Number.isFinite(scr.footY) && scr.footY > 0 ? scr.footY : scr.y + 42;
      const offsetY = isPhone ? 20 : 28;
      top = Math.max(topFloor, Math.min(maxTop, Math.round(footAnchor + offsetY)));
      left = Math.round(scr.x);
    }

    let minLeft = Math.round(cw * 0.5 + edgePad);
    let maxLeft = Math.max(minLeft, Math.round(w - cw * 0.5 - edgePad));

    const bottom = top + ch;
    const sideOverlaps = (rect) => rect && bottom > rect.top - edgePad && top < rect.bottom + edgePad;

    if (sideOverlaps(layout.chat)) {
      minLeft = Math.max(minLeft, Math.round(layout.chat.right + cw * 0.5 + edgePad));
    }
    if (sideOverlaps(layout.meters)) {
      maxLeft = Math.min(maxLeft, Math.round(layout.meters.left - cw * 0.5 - edgePad));
    }
    if (sideOverlaps(layout.tracker)) {
      maxLeft = Math.min(maxLeft, Math.round(layout.tracker.left - cw * 0.5 - edgePad));
    }

    if (maxLeft < minLeft) {
      left = Math.round(w * 0.5);
    } else {
      left = Math.max(minLeft, Math.min(maxLeft, left));
    }

    const tx = `translate3d(${left}px, ${top}px, 0) translateX(-50%)`;
    if (tx !== lastClusterTx) {
      lastClusterTx = tx;
      clusterEl.style.transform = tx;
    }
    const combatStr = inCombat ? "true" : "false";
    if (combatStr !== lastClusterCombat) {
      lastClusterCombat = combatStr;
      clusterEl.dataset.combat = combatStr;
    }
  }

  function updateBossVisibility(status) {
    if (!bossWrapEl || status === lastBossStatus) return;
    lastBossStatus = status;
    if (status === "intermission") {
      bossWrapEl.dataset.state = "leaving";
      bossWrapEl.setAttribute("aria-hidden", "true");
    } else {
      bossWrapEl.dataset.state = "active";
      bossWrapEl.removeAttribute("aria-hidden");
    }
    scheduleMeasure();
  }

  function renderFast(state, time, world) {
    const player = state.player;
    const boss = state.boss;
    const target = (player?.target && state.units.get(player.target)) || (boss && !boss.dead ? boss : null);
    const tot = target?.target ? state.units.get(target.target) : null;
    const isIntermission = state.fight.status === "intermission";

    updateBossVisibility(state.fight.status);

    if (player && playerEl) {
      renderUnit(playerEl, player, time, {
        variant: "player",
        leader: false,
        inCombat: false,
        targeted: false,
        threat: null,
        raidMark: null,
        showCast: false,
        compact: true,
        canDispel: ["magic", "poison"],
      });
    }

    if (targetEl) {
      if (target) {
        targetEl.hidden = false;
        const showCast = target.id !== boss?.id;
        const targetCast = targetEl.querySelector(":scope > .sd-game-unit-cast");
        if (targetCast && !showCast) targetCast.hidden = true;
        renderUnit(targetEl, target, time, {
          variant: "target",
          leader: false,
          inCombat: false,
          targeted: false,
          threat: null,
          raidMark: null,
          showCast,
          compact: true,
          hit: false,
        });
      } else {
        targetEl.hidden = true;
      }
    }

    if (totEl) {
      if (tot && tot.id !== target?.id) {
        totEl.hidden = false;
        renderUnit(totEl, tot, time, {
          variant: "target-of-target",
          leader: false,
          inCombat: false,
          targeted: false,
          threat: null,
          raidMark: null,
          showCast: false,
          compact: true,
          hit: false,
        });
      } else {
        totEl.hidden = true;
      }
    }

    if (boss && bossEl && !isIntermission) {
      const pIdx = state.phase?.index ?? 0;
      renderBoss(bossEl, boss, { phase: state.phase, enrage: state.enrage }, time, {
        phaseMarks: PHASE_MARKS,
        formatHealth: formatBossHealth,
      });
      if (lastPhaseIndex !== -1 && pIdx !== lastPhaseIndex) {
        triggerBossPhaseSweep(bossEl);
      }
      lastPhaseIndex = pIdx;
    }

    if (player && clusterEl) {
      renderCluster(clusterEl, {
        player,
        slots: state.slots,
        combo: state.combo,
        inCombat: !isIntermission && state.inCombat,
      }, time, { hit: false });
      positionCluster(world, !isIntermission && state.inCombat);
    }

    if (nameplatesEl && world && !isIntermission) {
      renderNameplates(nameplatesEl, state.enemies, (id) => world.screenOf(id), time, {
        targetId: player?.target ?? null,
        playerId: "player",
        executeAt: 0.2,
        showFriendly: false,
        showAllCasts: true,
        poolSize: 8,
        width: layout.rootW,
        height: layout.rootH,
      });
    } else if (nameplatesEl && isIntermission) {
      renderNameplates(nameplatesEl, [], () => null, time, { poolSize: 8 });
    }
  }

  function renderSlow(state, time, force = false) {
    if (!force && lastGroupSlow >= 0 && time - lastGroupSlow < 0.25) return;
    lastGroupSlow = time;
    const targetId = state.player?.target ?? null;
    const bossTargetId = state.boss?.target ?? null;
    const threatOf = (u) => {
      if (u.dead || u.offline) return null;
      if (bossTargetId === u.id) return "aggro";
      return null;
    };
    if (groupMode === "party" && partyEl) {
      renderParty(partyEl, state.party, time, {
        targetId,
        canDispel: ["magic", "poison"],
        threatOf,
        max: 5,
      });
    } else if (groupMode === "raid" && raidEl) {
      renderRaid(raidEl, state.raid, time, {
        targetId,
        canDispel: ["magic", "poison"],
        threatOf,
        groupSize: 5,
      });
    }
  }

  function reset() {
    lastGroupSlow = -1;
    lastBossStatus = "active";
    lastPhaseIndex = -1;
    lastClusterTx = "";
    lastClusterCombat = "";
    if (bossWrapEl) {
      bossWrapEl.dataset.state = "active";
      bossWrapEl.removeAttribute("aria-hidden");
    }
    scheduleMeasure();
  }

  function destroy() {
    ro?.disconnect();
    window.removeEventListener("resize", scheduleMeasure);
  }

  setGroupMode("party");

  return {
    renderFast,
    renderSlow,
    toggleGroup: () => setGroupMode(groupMode === "party" ? "raid" : "party"),
    getGroupMode: () => groupMode,
    scheduleMeasure,
    reset,
    destroy,
  };
}
