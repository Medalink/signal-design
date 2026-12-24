import { renderBar } from "./bar.js";
import { gameIcon } from "./icon.js";

export { mountSettings } from "./menu-settings.js";
export { drawSaveThumb, renderSaves, mountSocial, mountQuestLog, mountDialogue } from "./menu-overlays.js";

function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function mountMenuList(listEl, options = {}) {
  if (!listEl) return { setIndex() {}, getIndex: () => 0, destroy() {} };
  const items = [...listEl.querySelectorAll(".sd-game-menu-item")];
  let marker = listEl.querySelector(":scope > .sd-game-menu-marker");
  if (!marker) {
    marker = document.createElement("span");
    marker.className = "sd-game-menu-marker";
    marker.setAttribute("aria-hidden", "true");
    listEl.prepend(marker);
  }

  let index = Math.max(0, items.findIndex((el) => el.getAttribute("aria-selected") === "true"));

  function moveMarker(nextIdx) {
    const target = items[nextIdx];
    if (!target) {
      marker.style.setProperty("--_marker-on", "0");
      return;
    }
    marker.style.setProperty("--_marker-y", `${target.offsetTop}px`);
    marker.style.setProperty("--_marker-h", `${target.offsetHeight}px`);
    marker.style.setProperty("--_marker-on", "1");
  }

  function setIndex(nextIdx, focus = false) {
    if (!items.length) return;
    const clamped = ((nextIdx % items.length) + items.length) % items.length;
    index = clamped;
    for (let i = 0; i < items.length; i++) {
      const active = i === clamped;
      items[i].setAttribute("aria-selected", String(active));
      items[i].dataset.active = active ? "true" : "false";
      items[i].tabIndex = active ? 0 : -1;
    }
    moveMarker(clamped);
    if (focus) items[clamped].focus({ preventScroll: true });
    options.onSelect?.(items[clamped], clamped);
  }

  function activate(idx) {
    const item = items[idx];
    if (!item || item.disabled || item.getAttribute("aria-disabled") === "true") return;
    setIndex(idx, false);
    options.onActivate?.(item.dataset.action ?? item.textContent.trim(), item, idx);
  }

  function onKeydown(event) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step !== undefined) {
      event.preventDefault();
      let next = index + step;
      for (let i = 0; i < items.length; i++) {
        const cand = ((next % items.length) + items.length) % items.length;
        if (!items[cand].disabled) {
          setIndex(cand, true);
          return;
        }
        next += step;
      }
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setIndex(0, true);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setIndex(items.length - 1, true);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      const target = event.target.closest?.(".sd-game-menu-item");
      const idx = target ? items.indexOf(target) : index;
      if (idx >= 0) {
        event.preventDefault();
        activate(idx);
      }
    }
  }

  function onPointerOver(event) {
    const item = event.target.closest?.(".sd-game-menu-item");
    if (!item || item.disabled) return;
    const idx = items.indexOf(item);
    if (idx >= 0 && idx !== index) setIndex(idx, false);
  }

  function onClick(event) {
    const item = event.target.closest?.(".sd-game-menu-item");
    if (!item) return;
    const idx = items.indexOf(item);
    if (idx >= 0) activate(idx);
  }

  function onResize() {
    moveMarker(index);
  }

  listEl.addEventListener("keydown", onKeydown);
  listEl.addEventListener("pointerover", onPointerOver);
  listEl.addEventListener("click", onClick);
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(onResize) : null;
  ro?.observe(listEl);

  setIndex(index, false);

  return {
    setIndex,
    getIndex: () => index,
    refresh: () => moveMarker(index),
    destroy() {
      listEl.removeEventListener("keydown", onKeydown);
      listEl.removeEventListener("pointerover", onPointerOver);
      listEl.removeEventListener("click", onClick);
      ro?.disconnect();
    },
  };
}

export function mountPauseMenu(root, options = {}) {
  if (!root) return { open() {}, close() {}, isOpen: () => false, destroy() {} };
  const scrim = root.querySelector(".sd-game-pause-scrim");
  const listEl = root.querySelector(".sd-game-menu-list");
  let opener = null;
  let openState = scrim ? !scrim.hidden : false;

  const list = mountMenuList(listEl, {
    onActivate(action, item) {
      if (action === "resume") {
        close();
        return;
      }
      options.onAction?.(action, item);
    },
  });

  function open(trigger) {
    if (!scrim) return;
    opener = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    openState = true;
    scrim.hidden = false;
    requestAnimationFrame(() => list.setIndex(0, true));
    options.onToggle?.(true);
  }

  function close() {
    if (!scrim) return;
    openState = false;
    scrim.hidden = true;
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    options.onToggle?.(false);
  }

  function onKeydown(event) {
    if (event.key === "Escape" && openState) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }

  function onScrimClick(event) {
    if (event.target === scrim) close();
  }

  root.addEventListener("keydown", onKeydown);
  scrim?.addEventListener("click", onScrimClick);

  return {
    open,
    close,
    toggle(trigger) {
      if (openState) close();
      else open(trigger);
    },
    isOpen: () => openState,
    destroy() {
      list.destroy();
      root.removeEventListener("keydown", onKeydown);
      scrim?.removeEventListener("click", onScrimClick);
    },
  };
}

const toastLayers = new WeakMap();

function getToastLayer(layer) {
  let state = toastLayers.get(layer);
  if (!state) {
    state = {
      active: [],
      leaving: [],
      queue: [],
      seq: 0,
      maxHeight: null,
      maxVisible: null,
      lastVisible: -1,
      lastQueued: -1,
    };
    toastLayers.set(layer, state);
  }
  return state;
}

function removeFrom(list, item) {
  const idx = list.indexOf(item);
  if (idx >= 0) list.splice(idx, 1);
}

function resolveMaxHeight(layer, state) {
  if (state.maxHeight !== null) return state.maxHeight;
  const raw = getComputedStyle(layer).maxHeight;
  if (!raw || raw === "none") return null;
  const parsed = parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function resolveGap(layer) {
  const cs = getComputedStyle(layer);
  const parsed = parseFloat(cs.rowGap || cs.gap);
  return Number.isFinite(parsed) ? parsed : 8;
}

function measureToastHeight(layer, rec) {
  if (rec.el.parentElement === layer) {
    return Math.ceil(rec.el.getBoundingClientRect().height);
  }
  const prevVis = rec.el.style.visibility;
  const prevTrans = rec.el.style.transition;
  rec.el.style.visibility = "hidden";
  rec.el.style.transition = "none";
  layer.append(rec.el);
  const h = Math.ceil(rec.el.getBoundingClientRect().height);
  rec.el.remove();
  rec.el.style.visibility = prevVis;
  rec.el.style.transition = prevTrans;
  return h;
}

function comparePriority(a, b) {
  if (a.hasActions !== b.hasActions) return a.hasActions ? -1 : 1;
  return a.seq - b.seq;
}

function syncQueueState(layer, state) {
  const visible = state.active.length;
  const queued = state.queue.length;
  if (visible === state.lastVisible && queued === state.lastQueued) return;
  state.lastVisible = visible;
  state.lastQueued = queued;
  layer.dataset.queued = String(queued);
  layer.dispatchEvent(new CustomEvent("sd:toast-queue", { detail: { visible, queued } }));
}

function usedStackHeight(layer, state, gap) {
  let total = 0;
  let count = 0;
  for (const rec of state.leaving) {
    total += measureToastHeight(layer, rec);
    count += 1;
  }
  for (const rec of state.active) {
    total += measureToastHeight(layer, rec);
    count += 1;
  }
  if (count > 1) total += gap * (count - 1);
  return { total, count };
}

function pauseToast(rec) {
  if (rec.rafId) {
    cancelAnimationFrame(rec.rafId);
    rec.rafId = 0;
  }
  rec.mounted = false;
  rec.el.remove();
}

function mountToast(layer, rec) {
  rec.mounted = true;
  rec.el.style.visibility = "";
  rec.el.style.transition = "";
  rec.lastTick = performance.now();
  layer.append(rec.el);
  rec.rafId = requestAnimationFrame(rec.step);
}

function reconcileToasts(layer, state) {
  const maxHeight = resolveMaxHeight(layer, state);
  const maxVisible = state.maxVisible ?? (maxHeight === null ? 4 : Infinity);
  const gap = resolveGap(layer);

  if (maxHeight !== null) {
    let stack = usedStackHeight(layer, state, gap);
    if (stack.total > maxHeight && state.leaving.length) {
      for (const rec of [...state.leaving]) {
        removeFrom(state.leaving, rec);
        if (rec.leaveTimer) clearTimeout(rec.leaveTimer);
        rec.leaving = false;
        rec.el.remove();
      }
      stack = usedStackHeight(layer, state, gap);
    }
    if (stack.total > maxHeight || state.active.length > maxVisible) {
      const keepOrder = [...state.active].sort(comparePriority);
      let used = 0;
      let kept = 0;
      for (const rec of state.leaving) {
        used += measureToastHeight(layer, rec);
        kept += 1;
      }
      const evict = [];
      for (const rec of keepOrder) {
        const h = measureToastHeight(layer, rec);
        const nextUsed = used + (kept > 0 ? gap : 0) + h;
        if (state.active.length - evict.length > 0 && (nextUsed > maxHeight || kept >= maxVisible)) {
          evict.push(rec);
        } else {
          used = nextUsed;
          kept += 1;
        }
      }
      for (const rec of evict) {
        removeFrom(state.active, rec);
        pauseToast(rec);
        state.queue.push(rec);
      }
    }
  } else {
    while (state.active.length > maxVisible) {
      const keepOrder = [...state.active].sort(comparePriority);
      const drop = keepOrder[keepOrder.length - 1];
      removeFrom(state.active, drop);
      pauseToast(drop);
      state.queue.push(drop);
    }
  }

  if (state.queue.length) {
    state.queue.sort(comparePriority);
    let { total: used, count } = usedStackHeight(layer, state, gap);
    let i = 0;
    while (i < state.queue.length && state.active.length < maxVisible) {
      const rec = state.queue[i];
      if (maxHeight !== null) {
        const h = measureToastHeight(layer, rec);
        const nextUsed = used + (count > 0 ? gap : 0) + h;
        if (nextUsed > maxHeight) {
          if (state.active.length > 0 || state.leaving.length > 0) break;
          i += 1;
          continue;
        }
        used = nextUsed;
      }
      state.queue.splice(i, 1);
      count += 1;
      state.active.push(rec);
      mountToast(layer, rec);
    }
  }

  syncQueueState(layer, state);
}

export function fitToasts(layer, maxHeight) {
  if (!layer) return;
  const state = getToastLayer(layer);
  if (maxHeight !== undefined) {
    state.maxHeight = Number.isFinite(maxHeight) && maxHeight >= 0 ? maxHeight : null;
  }
  reconcileToasts(layer, state);
}

export function spawnToast(layer, toast, options) {
  if (!layer || !toast) return null;
  const state = getToastLayer(layer);
  if (options?.maxHeight !== undefined) {
    state.maxHeight = Number.isFinite(options.maxHeight) && options.maxHeight >= 0 ? options.maxHeight : null;
  }
  if (options?.maxVisible !== undefined) {
    state.maxVisible = Number.isFinite(options.maxVisible) ? Math.max(1, Math.floor(options.maxVisible)) : null;
  }

  const durationMs = Math.max(1200, (toast.duration ?? 5) * 1000);
  const hasActions = toast.kind === "invite";
  const el = document.createElement("div");
  el.className = "sd-game-toast";
  el.dataset.kind = toast.kind ?? "quest";
  el.setAttribute("role", hasActions ? "alertdialog" : "status");
  if (toast.rarity) el.setAttribute("data-rarity", toast.rarity);

  const row = document.createElement("div");
  row.className = "sd-game-toast-row";

  const iconWrap = document.createElement("span");
  iconWrap.className = "sd-game-toast-icon";
  const schoolByKind = { achievement: "holy", quest: "nature", invite: "frost", item: "fire" };
  iconWrap.innerHTML = gameIcon(toast.icon ?? 701, toast.school ?? schoolByKind[toast.kind] ?? "physical");

  const copy = document.createElement("div");
  const kindLabel = document.createElement("span");
  kindLabel.className = "sd-game-toast-kind";
  kindLabel.textContent = toast.kindLabel ?? {
    achievement: "Achievement earned",
    quest: "Quest complete",
    item: `Item received · ${toast.rarity ? toast.rarity[0].toUpperCase() + toast.rarity.slice(1) : "Common"}`,
    invite: "Party invite",
  }[toast.kind] ?? "Notice";

  const title = document.createElement("p");
  title.className = "sd-game-toast-title";
  title.textContent = toast.title ?? "";

  copy.append(kindLabel, title);
  if (toast.text) {
    const body = document.createElement("p");
    body.className = "sd-game-toast-text";
    body.textContent = toast.text;
    copy.append(body);
  }

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "sd-btn sd-btn-ghost sd-btn-sm";
  closeBtn.setAttribute("aria-label", "Dismiss notice");
  closeBtn.textContent = "×";
  row.append(iconWrap, copy, closeBtn);
  el.append(row);

  if (hasActions) {
    const actions = document.createElement("div");
    actions.className = "sd-game-toast-actions";
    const accept = document.createElement("button");
    accept.type = "button";
    accept.className = "sd-btn sd-btn-sm";
    accept.textContent = "Accept";
    const decline = document.createElement("button");
    decline.type = "button";
    decline.className = "sd-btn sd-btn-ghost sd-btn-sm";
    decline.textContent = "Decline";
    accept.addEventListener("click", () => {
      toast.onAccept?.();
      dismiss();
    });
    decline.addEventListener("click", () => {
      toast.onDecline?.();
      dismiss();
    });
    actions.append(accept, decline);
    el.append(actions);
  }

  const life = document.createElement("span");
  life.className = "sd-game-toast-life";
  life.setAttribute("aria-hidden", "true");
  el.append(life);

  let remaining = durationMs;
  let hovered = false;
  let focused = false;

  const rec = {
    el,
    hasActions,
    seq: ++state.seq,
    mounted: false,
    leaving: false,
    closed: false,
    rafId: 0,
    leaveTimer: 0,
    lastTick: 0,
    step,
  };

  function dismiss() {
    if (rec.closed) return;
    rec.closed = true;
    if (rec.rafId) {
      cancelAnimationFrame(rec.rafId);
      rec.rafId = 0;
    }
    if (!rec.mounted) {
      removeFrom(state.queue, rec);
      syncQueueState(layer, state);
      return;
    }
    rec.mounted = false;
    removeFrom(state.active, rec);
    rec.leaving = true;
    state.leaving.push(rec);
    el.dataset.leaving = "";
    const wait = reducedMotion() ? 0 : 140;
    rec.leaveTimer = setTimeout(() => {
      rec.leaveTimer = 0;
      rec.leaving = false;
      removeFrom(state.leaving, rec);
      el.remove();
      reconcileToasts(layer, state);
    }, wait);
  }

  function step(now) {
    rec.rafId = 0;
    if (rec.closed || !rec.mounted) return;
    const dt = Math.max(0, now - rec.lastTick);
    rec.lastTick = now;
    const paused = hovered || focused || document.hidden;
    el.dataset.paused = paused ? "true" : "false";
    if (!paused) {
      remaining -= dt;
      life.style.setProperty("--_life", String(Math.max(0, remaining / durationMs)));
      if (remaining <= 0) {
        dismiss();
        return;
      }
    }
    rec.rafId = requestAnimationFrame(step);
  }

  el.addEventListener("pointerenter", () => { hovered = true; });
  el.addEventListener("pointerleave", () => { hovered = false; rec.lastTick = performance.now(); });
  el.addEventListener("focusin", () => { focused = true; });
  el.addEventListener("focusout", (e) => {
    if (!el.contains(e.relatedTarget)) {
      focused = false;
      rec.lastTick = performance.now();
    }
  });
  closeBtn.addEventListener("click", dismiss);

  state.queue.push(rec);
  reconcileToasts(layer, state);

  return { el, dismiss };
}

export function mountPrompt(el, options = {}) {
  if (!el) return { destroy() {} };
  const holdMs = Math.max(0, options.holdMs ?? 0);
  const key = (options.key ?? el.dataset.key ?? "f").toLowerCase();
  let progress = 0;
  let holding = false;
  let done = false;
  let rafId = 0;
  let last = performance.now();

  function sync() {
    el.style.setProperty("--_hold", progress.toFixed(4));
    el.dataset.done = done ? "true" : "false";
  }

  function tick(now) {
    rafId = 0;
    const dt = Math.max(0, now - last);
    last = now;
    if (holdMs === 0) return;
    if (holding && !done) {
      progress = Math.min(1, progress + dt / holdMs);
      if (progress >= 1) {
        done = true;
        holding = false;
        sync();
        options.onTrigger?.();
        setTimeout(() => {
          if (!holding) {
            done = false;
            progress = 0;
            sync();
          }
        }, 700);
        return;
      }
    } else if (!holding && !done && progress > 0) {
      progress = Math.max(0, progress - dt / (holdMs * 0.45));
    }
    sync();
    if (holding || (!done && progress > 0)) rafId = requestAnimationFrame(tick);
  }

  function startHold() {
    if (holdMs === 0) {
      done = true;
      progress = 1;
      sync();
      options.onTrigger?.();
      setTimeout(() => {
        done = false;
        progress = 0;
        sync();
      }, 420);
      return;
    }
    if (holding) return;
    holding = true;
    done = false;
    last = performance.now();
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function stopHold() {
    holding = false;
    last = performance.now();
    if (holdMs > 0 && progress > 0 && !done && !rafId) rafId = requestAnimationFrame(tick);
  }

  function onKeydown(event) {
    if (event.repeat) return;
    const k = event.key.toLowerCase();
    if (k === key || k === "enter" || k === " ") {
      event.preventDefault();
      startHold();
    }
  }

  function onKeyup(event) {
    const k = event.key.toLowerCase();
    if (k === key || k === "enter" || k === " ") stopHold();
  }

  el.addEventListener("pointerdown", startHold);
  el.addEventListener("pointerup", stopHold);
  el.addEventListener("pointercancel", stopHold);
  el.addEventListener("pointerleave", stopHold);
  el.addEventListener("keydown", onKeydown);
  el.addEventListener("keyup", onKeyup);
  sync();

  return {
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      el.removeEventListener("pointerdown", startHold);
      el.removeEventListener("pointerup", stopHold);
      el.removeEventListener("pointercancel", stopHold);
      el.removeEventListener("pointerleave", stopHold);
      el.removeEventListener("keydown", onKeydown);
      el.removeEventListener("keyup", onKeyup);
    },
  };
}

const WHEEL_DIRS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

export function mountWheel(stageEl, options = {}) {
  if (!stageEl) return { destroy() {} };
  const wheelEl = stageEl.querySelector(".sd-game-wheel");
  const cells = [...stageEl.querySelectorAll(".sd-game-wheel-cell")];
  const centerEl = stageEl.querySelector(".sd-game-wheel-center");
  const triggerKey = (options.key ?? "q").toLowerCase();
  let open = Boolean(options.defaultOpen ?? true);
  let activeIdx = 1;

  function sync() {
    if (wheelEl) wheelEl.dataset.open = open ? "true" : "false";
    for (let i = 0; i < cells.length; i++) {
      cells[i].dataset.active = i === activeIdx ? "true" : "false";
      cells[i].setAttribute("aria-pressed", String(i === activeIdx));
    }
    if (centerEl) {
      const label = cells[activeIdx]?.dataset.label ?? "Select";
      centerEl.textContent = open ? label : `Hold ${triggerKey.toUpperCase()}`;
    }
  }

  function commit(idx) {
    if (idx < 0 || idx >= cells.length) return;
    activeIdx = idx;
    sync();
    options.onPick?.(cells[idx].dataset.label ?? "", idx);
  }

  function onKeydown(event) {
    const k = event.key.toLowerCase();
    if (k === triggerKey && !event.repeat) {
      event.preventDefault();
      open = true;
      sync();
      return;
    }
    if (!open) return;
    if (k >= "1" && k <= "8") {
      event.preventDefault();
      commit(Number(k) - 1);
      return;
    }
    const dirMap = {
      ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    };
    const vec = dirMap[event.key] ?? dirMap[k];
    if (vec) {
      event.preventDefault();
      const idx = WHEEL_DIRS.findIndex(([dx, dy]) => dx === vec[0] && dy === vec[1]);
      if (idx >= 0) {
        activeIdx = idx;
        sync();
      }
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      commit(activeIdx);
    } else if (event.key === "Escape") {
      event.preventDefault();
      open = false;
      sync();
    }
  }

  function onKeyup(event) {
    if (event.key.toLowerCase() === triggerKey) {
      if (open) commit(activeIdx);
      open = false;
      sync();
    }
  }

  function onPointerMove(event) {
    if (!open || !wheelEl) return;
    const rect = wheelEl.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) < 28) return;
    const sx = dx < -rect.width * 0.14 ? -1 : dx > rect.width * 0.14 ? 1 : 0;
    const sy = dy < -rect.height * 0.14 ? -1 : dy > rect.height * 0.14 ? 1 : 0;
    const idx = WHEEL_DIRS.findIndex(([vx, vy]) => vx === sx && vy === sy);
    if (idx >= 0 && idx !== activeIdx) {
      activeIdx = idx;
      sync();
    }
  }

  function onClick(event) {
    const cell = event.target.closest?.(".sd-game-wheel-cell");
    if (!cell) return;
    const idx = cells.indexOf(cell);
    if (idx >= 0) {
      open = true;
      commit(idx);
    }
  }

  stageEl.addEventListener("keydown", onKeydown);
  stageEl.addEventListener("keyup", onKeyup);
  stageEl.addEventListener("pointermove", onPointerMove);
  stageEl.addEventListener("click", onClick);
  sync();

  return {
    setOpen(next) {
      open = Boolean(next);
      sync();
    },
    destroy() {
      stageEl.removeEventListener("keydown", onKeydown);
      stageEl.removeEventListener("keyup", onKeyup);
      stageEl.removeEventListener("pointermove", onPointerMove);
      stageEl.removeEventListener("click", onClick);
    },
  };
}

export function renderLoading(root, data) {
  if (!root || !data) return;
  const zoneEl = root.querySelector(".sd-game-loading-zone");
  const noteEl = root.querySelector(".sd-game-loading-note");
  const stepEl = root.querySelector("[data-role='step']");
  const pctEl = root.querySelector(".sd-game-loading-pct");
  const barEl = root.querySelector(".sd-game-bar");
  const arcsEl = root.querySelector(".sd-arcs");

  if (zoneEl && zoneEl.textContent !== data.zone) zoneEl.textContent = data.zone;
  if (noteEl && noteEl.textContent !== data.note) noteEl.textContent = data.note;

  const total = Math.max(1, data.total ?? 1);
  const step = Math.max(0, Math.min(total, data.step ?? 0));
  const pct = Math.round((step / total) * 100);
  const label = step >= total ? "Ready" : `${data.label} (${step}/${total})`;
  if (stepEl && stepEl.textContent !== label) stepEl.textContent = label;
  if (pctEl && pctEl.textContent !== `${pct}%`) pctEl.textContent = `${pct}%`;
  if (barEl) renderBar(barEl, { now: step, max: total }, { hit: false });
  if (arcsEl) {
    const nextState = step >= total ? "done" : "work";
    if (arcsEl.dataset.state !== nextState) arcsEl.dataset.state = nextState;
    arcsEl.setAttribute("aria-label", label);
  }
}