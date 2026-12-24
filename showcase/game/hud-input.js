import { QUICK_WHEEL_KEY, WINDOW_KEYS } from "./windows-data.js";

function isTypingTarget(el) {
  if (!el || !(el instanceof Element)) return false;
  return Boolean(el.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']"));
}

function normKey(key) {
  return String(key || "").trim().toLowerCase().replace(/\s+/g, "");
}

export function createHudInput(root, { encounter, actions, frames, combat, sheets, manager, menus }) {
  const keyToAbility = new Map();
  for (const slot of encounter.state.slots) {
    const ab = slot.ability;
    if (ab.key) keyToAbility.set(normKey(ab.key), ab.id);
  }
  const wheelKey = normKey(QUICK_WHEEL_KEY);

  function cycleEnemy(backwards = false) {
    const alive = encounter.state.enemies.filter((u) => !u.dead);
    if (!alive.length) return;
    const curId = encounter.state.player?.target;
    const idx = alive.findIndex((u) => u.id === curId);
    const step = backwards ? -1 : 1;
    const nextIdx = idx < 0 ? 0 : (idx + step + alive.length) % alive.length;
    encounter.setTarget(alive[nextIdx].id);
  }

  function onTargetEvent(e) {
    const id = e.detail?.unitId;
    if (id) encounter.setTarget(id);
  }

  function hasModalDialog() {
    return Boolean(document.querySelector("dialog[open]:not(.sd-game-window)"));
  }

  function onEscapeCapture(e) {
    if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
    if (menus?.isCapturingKey?.()) return;
    const target = e.target;
    if (hasModalDialog()) return;
    if (target instanceof Element && target.closest("#win-bag-grid [data-lifted]")) return;
    if (menus?.isWheelOpen?.()) {
      e.preventDefault();
      e.stopPropagation();
      menus.cancelWheel();
      return;
    }
    if (target instanceof Element && target.closest(".sd-game-chat-compose")) return;
    if (sheets.closeTop()) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (manager?.closeAll()) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (combat.closeRecap()) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (menus?.isPaused?.()) {
      e.preventDefault();
      e.stopPropagation();
      menus.closePause();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    menus?.openPause?.(document.getElementById("game-toggle"));
  }

  function onKeydown(e) {
    if (e.defaultPrevented || e.isComposing) return;
    if (menus?.isCapturingKey?.()) return;
    const target = e.target;

    if (e.key === "Escape") return;

    if (menus?.isWheelOpen?.()) {
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        menus.stepWheel(e.key);
        return;
      }
      if (e.key >= "1" && e.key <= "8") {
        e.preventDefault();
        menus.stepWheel(Number(e.key) - 1);
        menus.commitWheel();
        return;
      }
    }

    if (e.repeat) return;
    if (menus?.isPaused?.()) return;
    if (isTypingTarget(target)) return;
    if (hasModalDialog()) return;
    if (target instanceof Element && target.closest(".vp-bar, :popover-open")) return;

    const k = normKey(e.key);
    if (k === wheelKey && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      menus?.openWheelAt?.();
      return;
    }

    if (e.key === "Tab") {
      if (target instanceof Element && target.closest("button, a, [role='tab'], .sd-game-window")) return;
      e.preventDefault();
      cycleEnemy(e.shiftKey);
      return;
    }

    if (e.ctrlKey || e.metaKey) return;

    if (e.shiftKey && !e.altKey) {
      if (e.key === "T" || e.key === "t") return;
      if (e.code?.startsWith("Digit")) {
        const n = Number(e.code.slice(5));
        if (n >= 1 && n <= 6) {
          e.preventDefault();
          actions.triggerSecondary(n - 1);
          return;
        }
      }
    }

    if (e.altKey && !e.shiftKey) {
      if (e.code?.startsWith("Digit")) {
        const n = Number(e.code.slice(5));
        if (n >= 1 && n <= 6) {
          e.preventDefault();
          actions.triggerSecondary(6 + n - 1);
          return;
        }
      }
      return;
    }

    if (e.shiftKey) return;

    if (target instanceof Element && target.closest(".sd-game-window")) {
      if (WINDOW_KEYS[k] && !target.closest("#win-bag-grid")) {
        e.preventDefault();
        manager?.toggle(WINDOW_KEYS[k]);
      }
      return;
    }

    if (target instanceof Element && target.closest(".sd-game-actionbar")) return;

    if (WINDOW_KEYS[k]) {
      e.preventDefault();
      manager?.toggle(WINDOW_KEYS[k]);
      return;
    }

    if (k === "v") {
      e.preventDefault();
      frames.toggleGroup();
      return;
    }

    const abilityId = keyToAbility.get(k);
    if (abilityId) {
      e.preventDefault();
      actions.triggerPrimary(abilityId);
    }
  }

  function onKeyup(e) {
    if (normKey(e.key) === wheelKey && menus?.isWheelOpen?.()) {
      e.preventDefault();
      menus.commitWheel();
    }
  }

  root.addEventListener("sd:target", onTargetEvent);
  document.addEventListener("keydown", onEscapeCapture, true);
  document.addEventListener("keydown", onKeydown);
  document.addEventListener("keyup", onKeyup);

  return {
    destroy() {
      root.removeEventListener("sd:target", onTargetEvent);
      document.removeEventListener("keydown", onEscapeCapture, true);
      document.removeEventListener("keydown", onKeydown);
      document.removeEventListener("keyup", onKeyup);
    },
  };
}
