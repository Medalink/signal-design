import { closeDialog, openDialog } from "../dialog.js";

const DEFAULT_SETTINGS = {
  preset: "high",
  renderScale: 100,
  shadowDistance: 75,
  fov: 78,
  dust: 60,
  shafts: true,
  motionBlur: false,
  vsync: true,
  resolution: "1920x1080",
  frameCap: "120",
  sound: { master: 80, music: 55, effects: 90, ambience: 65, voice: 75 },
  scale: 1,
  partyFrames: true,
  combatText: true,
  shapesWithColor: false,
  reducedMotion: false,
  textStep: "0",
  binds: [
    { id: "move-fwd", label: "Move forward", primary: "W", secondary: "ArrowUp" },
    { id: "move-back", label: "Move back", primary: "S", secondary: "ArrowDown" },
    { id: "interact", label: "Interact", primary: "F", secondary: "E" },
    { id: "interrupt", label: "Interrupt", primary: "R", secondary: "None" },
    { id: "quick-wheel", label: "Quick wheel", primary: "Q", secondary: "Alt" },
    { id: "pause", label: "Pause menu", primary: "Escape", secondary: "P" },
  ],
};

const PRESETS = {
  low: { renderScale: 70, shadowDistance: 35, dust: 15, shafts: false, motionBlur: false },
  medium: { renderScale: 85, shadowDistance: 55, dust: 35, shafts: true, motionBlur: false },
  high: { renderScale: 100, shadowDistance: 75, dust: 60, shafts: true, motionBlur: false },
  ultra: { renderScale: 125, shadowDistance: 100, dust: 100, shafts: true, motionBlur: true },
};

function cloneState(src) {
  return {
    ...src,
    partyFrames: src.partyFrames !== false,
    sound: { ...src.sound },
    binds: src.binds.map((b) => ({ ...b })),
  };
}

function keyName(event) {
  if (event.key === " ") return "Space";
  if (event.key.length === 1) return event.key.toUpperCase();
  return event.key;
}

export function mountSettings(root, options = {}) {
  if (!root) return { getState: () => cloneState(DEFAULT_SETTINGS), updateMeters() {}, destroy() {} };

  const live = options.live !== false;
  const defaults = cloneState(options.initial ?? DEFAULT_SETTINGS);
  let saved = cloneState(defaults);
  let draft = cloneState(saved);
  let listening = null;
  let pendingConflict = null;
  let revertTimer = 0;
  let revertLeft = 10;
  let lastGraphics = cloneState(saved);

  const dirtyEl = root.querySelector("[data-role='dirty']");
  const applyBtn = root.querySelector("[data-action='apply']");
  const revertBtn = root.querySelector("[data-action='revert']");
  const resetBtn = root.querySelector("[data-action='reset-settings']");
  const previewEl = root.querySelector(".sd-game-preview");
  const conflictEl = root.querySelector(".sd-game-conflict");
  const conflictTextEl = root.querySelector("[data-role='conflict-text']");
  const confirmDialog = options.confirmDialog ?? document.getElementById("dialog-graphics-confirm");
  const countdownEl = confirmDialog?.querySelector("[data-role='countdown']");
  const countdownFill = confirmDialog?.querySelector(".sd-game-countdown-fill");
  const bindsBody = root.querySelector("[data-role='binds']");
  const levels = [...root.querySelectorAll("[data-sound-level]")];

  function isDirty() {
    return JSON.stringify(draft) !== JSON.stringify(live ? defaults : saved);
  }

  function graphicsChanged() {
    const keys = ["preset", "renderScale", "shadowDistance", "fov", "dust", "shafts", "motionBlur", "vsync", "resolution", "frameCap"];
    return keys.some((k) => draft[k] !== saved[k]);
  }

  function syncPreview() {
    if (live) saved = cloneState(draft);
    options.onPreview?.(draft);
    if (live) options.onChange?.(draft);
    if (!previewEl) return;
    previewEl.style.setProperty("--sd-game-scale", String(draft.scale));
    previewEl.dataset.partyFrames = String(draft.partyFrames !== false);
    previewEl.dataset.combatText = String(draft.combatText);
    previewEl.dataset.shapes = String(draft.shapesWithColor);
    previewEl.dataset.textStep = draft.textStep;
    previewEl.dataset.reducedMotion = String(draft.reducedMotion);
  }

  function renderBinds() {
    if (!bindsBody) return;
    bindsBody.replaceChildren();
    for (let i = 0; i < draft.binds.length; i++) {
      const bind = draft.binds[i];
      const tr = document.createElement("tr");
      const nameTd = document.createElement("td");
      nameTd.className = "sd-game-bind-action";
      nameTd.textContent = bind.label;
      tr.append(nameTd);
      for (const slot of ["primary", "secondary"]) {
        const td = document.createElement("td");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sd-game-bind-btn";
        const active = listening && listening.index === i && listening.slot === slot;
        const val = bind[slot];
        btn.dataset.index = String(i);
        btn.dataset.slot = slot;
        btn.dataset.listening = active ? "true" : "false";
        btn.dataset.empty = val === "None" ? "true" : "false";
        btn.textContent = active ? "Press a key" : val;
        btn.setAttribute("aria-label", `${bind.label} ${slot} binding: ${active ? "waiting for key" : val}`);
        td.append(btn);
        tr.append(td);
      }
      bindsBody.append(tr);
    }
  }

  function syncControls() {
    for (const seg of root.querySelectorAll("[data-preset]")) {
      seg.setAttribute("aria-pressed", String(seg.dataset.preset === draft.preset));
    }
    for (const seg of root.querySelectorAll("[data-text-step-btn]")) {
      seg.setAttribute("aria-pressed", String(seg.dataset.textStepBtn === draft.textStep));
    }
    for (const input of root.querySelectorAll("[data-setting]")) {
      const path = input.dataset.setting;
      const val = path.startsWith("sound.") ? draft.sound[path.slice(6)] : draft[path];
      if (input.type === "checkbox") input.checked = Boolean(val);
      else input.value = String(val);
      const out = root.querySelector(`[data-value-for='${path}']`);
      if (out) {
        if (path === "scale") out.textContent = `${Number(val).toFixed(2)}×`;
        else if (path === "fov") out.textContent = `${val}°`;
        else out.textContent = `${val}%`;
      }
    }
    const dirty = isDirty();
    if (dirtyEl) {
      if (live) {
        dirtyEl.textContent = dirty ? "Applies live" : "Defaults";
        dirtyEl.dataset.dirty = "false";
      } else {
        dirtyEl.textContent = dirty ? "Unsaved changes" : "Up to date";
        dirtyEl.dataset.dirty = dirty ? "true" : "false";
      }
    }
    if (applyBtn) {
      applyBtn.hidden = live;
      applyBtn.disabled = !dirty;
    }
    if (revertBtn) revertBtn.disabled = !dirty;
    if (resetBtn) resetBtn.disabled = !dirty;
    renderBinds();
    syncPreview();
  }

  function showConflict(index, slot, key, holderIndex, holderSlot) {
    pendingConflict = { index, slot, key, holderIndex, holderSlot };
    if (conflictTextEl) {
      conflictTextEl.textContent = `${key} is already bound to ${draft.binds[holderIndex].label} (${holderSlot}).`;
    }
    if (conflictEl) conflictEl.hidden = false;
  }

  function hideConflict() {
    pendingConflict = null;
    if (conflictEl) conflictEl.hidden = true;
  }

  function stopConfirmTimer() {
    if (revertTimer) {
      clearInterval(revertTimer);
      revertTimer = 0;
    }
  }

  function revertGraphics() {
    stopConfirmTimer();
    const keys = ["preset", "renderScale", "shadowDistance", "fov", "dust", "shafts", "motionBlur", "vsync", "resolution", "frameCap"];
    for (const k of keys) {
      saved[k] = lastGraphics[k];
      draft[k] = lastGraphics[k];
    }
    if (confirmDialog?.open) closeDialog(confirmDialog);
    syncControls();
    options.onApply?.(saved, false);
  }

  function openGraphicsConfirm() {
    if (!confirmDialog) return;
    stopConfirmTimer();
    revertLeft = 10;
    const paint = () => {
      if (countdownEl) countdownEl.textContent = `${revertLeft}s`;
      if (countdownFill) countdownFill.style.setProperty("--_progress", String(revertLeft / 10));
    };
    paint();
    openDialog(confirmDialog);
    revertTimer = window.setInterval(() => {
      revertLeft -= 1;
      paint();
      if (revertLeft <= 0) revertGraphics();
    }, 1000);
  }

  function onInput(event) {
    const input = event.target.closest?.("[data-setting]");
    if (!input) return;
    const path = input.dataset.setting;
    const raw = input.type === "checkbox" ? input.checked : input.type === "range" ? Number(input.value) : input.value;
    if (path.startsWith("sound.")) draft.sound[path.slice(6)] = raw;
    else {
      draft[path] = raw;
      if (["renderScale", "shadowDistance", "dust", "shafts", "motionBlur"].includes(path)) {
        draft.preset = "custom";
      }
    }
    syncControls();
  }

  function onClick(event) {
    const presetBtn = event.target.closest?.("[data-preset]");
    if (presetBtn) {
      const p = presetBtn.dataset.preset;
      draft.preset = p;
      if (PRESETS[p]) Object.assign(draft, PRESETS[p]);
      syncControls();
      return;
    }
    const textBtn = event.target.closest?.("[data-text-step-btn]");
    if (textBtn) {
      draft.textStep = textBtn.dataset.textStepBtn;
      syncControls();
      return;
    }
    const bindBtn = event.target.closest?.(".sd-game-bind-btn");
    if (bindBtn) {
      hideConflict();
      listening = { index: Number(bindBtn.dataset.index), slot: bindBtn.dataset.slot };
      renderBinds();
      return;
    }
    const actionEl = event.target.closest?.("[data-action]");
    if (!actionEl) return;
    const act = actionEl.dataset.action;
    if (act === "reset-binds") {
      draft.binds = DEFAULT_SETTINGS.binds.map((b) => ({ ...b }));
      listening = null;
      hideConflict();
      syncControls();
    } else if (act === "conflict-replace" && pendingConflict) {
      const { index, slot, key, holderIndex, holderSlot } = pendingConflict;
      draft.binds[holderIndex][holderSlot] = "None";
      draft.binds[index][slot] = key;
      hideConflict();
      syncControls();
    } else if (act === "conflict-swap" && pendingConflict) {
      const { index, slot, key, holderIndex, holderSlot } = pendingConflict;
      const old = draft.binds[index][slot];
      draft.binds[holderIndex][holderSlot] = old;
      draft.binds[index][slot] = key;
      hideConflict();
      syncControls();
    } else if (act === "conflict-cancel") {
      hideConflict();
    } else if (act === "reset-settings") {
      draft = cloneState(defaults);
      saved = cloneState(defaults);
      listening = null;
      hideConflict();
      syncControls();
      options.onReset?.(cloneState(defaults));
    } else if (act === "revert") {
      draft = cloneState(live ? defaults : saved);
      if (live) saved = cloneState(defaults);
      listening = null;
      hideConflict();
      syncControls();
      if (live) options.onReset?.(cloneState(defaults));
    } else if (act === "apply") {
      const gfxDirty = graphicsChanged();
      lastGraphics = cloneState(saved);
      saved = cloneState(draft);
      listening = null;
      hideConflict();
      syncControls();
      options.onApply?.(saved, gfxDirty);
      if (gfxDirty) openGraphicsConfirm();
    }
  }

  function onKeydown(event) {
    if (!listening) return;
    event.preventDefault();
    event.stopPropagation();
    const key = keyName(event);
    const { index, slot } = listening;
    listening = null;
    if (key === "Escape") {
      renderBinds();
      return;
    }
    for (let i = 0; i < draft.binds.length; i++) {
      for (const s of ["primary", "secondary"]) {
        if ((i !== index || s !== slot) && draft.binds[i][s] === key) {
          renderBinds();
          showConflict(index, slot, key, i, s);
          return;
        }
      }
    }
    draft.binds[index][slot] = key;
    syncControls();
  }

  function onConfirmClick(event) {
    const keep = event.target.closest?.("[data-action='keep-graphics']");
    const revert = event.target.closest?.("[data-action='revert-graphics']");
    if (keep) {
      stopConfirmTimer();
      closeDialog(confirmDialog);
    } else if (revert) {
      revertGraphics();
    }
  }

  function onConfirmClose() {
    stopConfirmTimer();
  }

  root.addEventListener("input", onInput);
  root.addEventListener("change", onInput);
  root.addEventListener("click", onClick);
  root.addEventListener("keydown", onKeydown);
  confirmDialog?.addEventListener("click", onConfirmClick);
  confirmDialog?.addEventListener("close", onConfirmClose);
  syncControls();

  return {
    getState: () => cloneState(saved),
    updateMeters(nowSec, energy = 0.5) {
      const master = draft.sound.master / 100;
      for (const el of levels) {
        const ch = el.dataset.soundLevel;
        const gain = (draft.sound[ch] ?? 0) / 100;
        const wave = ch === "master"
          ? 0.5 + 0.4 * Math.sin(nowSec * 3.1) * energy
          : ch === "music"
            ? 0.42 + 0.32 * Math.sin(nowSec * 1.9 + 1)
            : ch === "effects"
              ? 0.25 + 0.72 * Math.max(0, Math.sin(nowSec * 5.2 + 0.4)) * energy
              : ch === "ambience"
                ? 0.3 + 0.22 * Math.sin(nowSec * 0.9 + 2)
                : 0.12 + 0.75 * Math.max(0, Math.sin(nowSec * 2.8 + 2.4));
        const val = Math.max(0, Math.min(1, wave * gain * (ch === "master" ? 1 : master)));
        el.style.setProperty("--level", val.toFixed(3));
        el.setAttribute("aria-valuenow", val.toFixed(2));
      }
    },
    destroy() {
      stopConfirmTimer();
      root.removeEventListener("input", onInput);
      root.removeEventListener("change", onInput);
      root.removeEventListener("click", onClick);
      root.removeEventListener("keydown", onKeydown);
      confirmDialog?.removeEventListener("click", onConfirmClick);
      confirmDialog?.removeEventListener("close", onConfirmClose);
    },
  };
}