import { CARDINALS, DEG, clamp, facingToBearing, formatDuration, pulseCountEl, reducedMotion, setAttr, setProp, setText, wrapDeg } from "./map-shared.js";

const COMPASS_CACHE = new WeakMap();

export function renderCompass(el, data) {
  if (!el || !data) return;
  let state = COMPASS_CACHE.get(el);
  if (!state) {
    const track = el.querySelector(".sd-game-compass-track");
    const marksHost = el.querySelector(".sd-game-compass-marks");
    const bearingEl = el.querySelector(".sd-game-compass-bearing");
    const targetEl = el.querySelector(".sd-game-compass-target");
    const distEl = el.querySelector(".sd-game-compass-dist");
    const viewport = el.querySelector(".sd-game-compass-viewport") || el;
    const ticks = [];
    if (track) {
      track.textContent = "";
      for (let deg = 0; deg < 360; deg += 15) {
        const tick = document.createElement("span");
        tick.className = "sd-game-compass-tick";
        const label = CARDINALS.get(deg);
        if (deg % 90 === 0) {
          tick.dataset.major = "cardinal";
          tick.dataset.cardinal = label;
        } else if (deg % 45 === 0) {
          tick.dataset.major = "inter";
        }
        const txt = document.createElement("span");
        txt.className = "sd-game-compass-deg";
        txt.textContent = label ?? String(deg);
        tick.append(txt);
        track.append(tick);
        ticks.push({ deg, el: tick });
      }
    }
    state = { viewport, track, marksHost, bearingEl, targetEl, distEl, ticks, marks: new Map(), lastBearing: -1 };
    COMPASS_CACHE.set(el, state);
  }

  const fov = data.fov ?? 160;
  const halfFov = fov * 0.5;
  const width = Math.max(120, state.viewport.clientWidth || 360);
  const pxPerDeg = width / fov;
  const bearing = facingToBearing(data.facing ?? Math.PI * 0.5);

  for (let i = 0; i < state.ticks.length; i++) {
    const t = state.ticks[i];
    const diff = wrapDeg(t.deg - bearing);
    if (Math.abs(diff) > halfFov + 18) {
      if (t.el.style.opacity !== "0") t.el.style.opacity = "0";
      continue;
    }
    const x = diff * pxPerDeg;
    const tr = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    if (t.el.style.transform !== tr) t.el.style.transform = tr;
    if (t.el.style.opacity !== "1") t.el.style.opacity = "1";
  }

  const objectives = data.objectives ?? [];
  const seen = new Set();
  let tracked = null;
  if (state.marksHost) {
    const clampX = width * 0.5 - 10;
    for (let i = 0; i < objectives.length; i++) {
      const o = objectives[i];
      seen.add(o.id);
      if (o.id === data.trackedId || (!tracked && o.tracked)) tracked = o;
      let mark = state.marks.get(o.id);
      if (!mark) {
        mark = document.createElement("span");
        mark.className = "sd-game-compass-mark";
        mark.dataset.key = o.id;
        state.marksHost.append(mark);
        state.marks.set(o.id, mark);
      }
      setAttr(mark, "data-tone", o.tone ?? (o.kind === "boss" ? "danger" : "pending"));
      setAttr(mark, "data-tracked", o.id === data.trackedId || o.tracked ? "" : null);
      const diff = wrapDeg(o.bearing - bearing);
      const rawX = diff * pxPerDeg;
      const clamped = Math.abs(rawX) > clampX;
      const x = clamp(rawX, -clampX, clampX);
      setAttr(mark, "data-clamped", clamped ? "" : null);
      const tr = `translate3d(${x.toFixed(1)}px, 0, 0) rotate(45deg)`;
      if (mark.style.transform !== tr) mark.style.transform = tr;
    }
    for (const [key, mark] of state.marks) {
      if (!seen.has(key)) {
        mark.remove();
        state.marks.delete(key);
      }
    }
  }
  if (!tracked && objectives.length) tracked = objectives[0];

  const rounded = Math.round(bearing) % 360;
  if (state.bearingEl && state.lastBearing !== rounded) {
    state.lastBearing = rounded;
    setText(state.bearingEl, `${String(rounded).padStart(3, "0")}°`);
  }
  if (state.targetEl) setText(state.targetEl, tracked?.label ?? "No target");
  if (state.distEl) {
    setText(state.distEl, tracked && Number.isFinite(tracked.distance) ? `${Math.round(tracked.distance)} m` : "—");
    setAttr(state.distEl, "data-tone", tracked?.tone ?? (tracked?.kind === "boss" ? "danger" : "pending"));
  }
}


export function renderMarker(el, data, viewport = { width: 800, height: 480, pad: 28 }) {
  if (!el || !data) return;
  const w = viewport.width || 800;
  const h = viewport.height || 480;
  const pad = viewport.pad ?? 30;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const dx = data.x - cx;
  const dy = data.y - cy;
  const isOut =
    data.visible === false ||
    data.x < pad ||
    data.x > w - pad ||
    data.y < pad ||
    data.y > h - pad;

  let mx = data.x;
  let my = data.y;
  let arrowDeg = 0;
  if (isOut) {
    const hw = Math.max(10, cx - pad);
    const hh = Math.max(10, cy - pad);
    const sx = Math.abs(dx) > 0.001 ? hw / Math.abs(dx) : Infinity;
    const sy = Math.abs(dy) > 0.001 ? hh / Math.abs(dy) : Infinity;
    const t = Math.min(sx, sy);
    mx = cx + dx * (Number.isFinite(t) ? t : 0);
    my = cy + dy * (Number.isFinite(t) ? t : 0);
    arrowDeg = (Math.atan2(dy, dx) * DEG) + 90;
  }

  setAttr(el, "data-kind", data.kind ?? "main");
  setAttr(el, "data-tone", data.tone ?? null);
  setAttr(el, "data-clamped", isOut ? "true" : null);
  setAttr(el, "data-state", data.urgent ? "urgent" : null);
  const tr = `translate3d(${mx.toFixed(1)}px, ${my.toFixed(1)}px, 0) translate(-50%, -50%)`;
  if (el.style.transform !== tr) el.style.transform = tr;

  const arrowEl = el.querySelector(".sd-game-marker-arrow");
  if (arrowEl) {
    const atr = `rotate(${arrowDeg.toFixed(1)}deg)`;
    if (arrowEl.style.transform !== atr) arrowEl.style.transform = atr;
  }
  const labelEl = el.querySelector(".sd-game-marker-label");
  if (labelEl) setText(labelEl, data.label ?? "");
  const distEl = el.querySelector(".sd-game-marker-dist");
  if (distEl) setText(distEl, `${Math.round(Math.max(0, data.distance ?? 0))} m`);
}

export function renderMarkers(layer, markers, viewport) {
  if (!layer) return;
  const tpl = layer.querySelector("template");
  const seen = new Set();
  for (let i = 0; i < markers.length; i++) {
    const m = markers[i];
    seen.add(m.id);
    let el = layer.querySelector(`:scope > .sd-game-marker[data-key="${CSS.escape(m.id)}"]`);
    if (!el) {
      if (tpl?.content?.firstElementChild) {
        el = tpl.content.firstElementChild.cloneNode(true);
      } else {
        el = document.createElement("div");
        el.className = "sd-game-marker";
        el.innerHTML = `<span class="sd-game-marker-box" aria-hidden="true"><span class="sd-game-marker-arrow"></span></span><span class="sd-game-marker-meta"><span class="sd-game-marker-label"></span><span class="sd-game-marker-dist"></span></span>`;
      }
      el.dataset.key = m.id;
      layer.append(el);
    }
    renderMarker(el, m, viewport);
  }
  for (const el of layer.querySelectorAll(":scope > .sd-game-marker")) {
    if (!seen.has(el.dataset.key)) el.remove();
  }
}

const TRACKER_MEM = new WeakMap();

export function renderTracker(host, quests = [], now = performance.now() / 1000, options = {}) {
  if (!host) return;
  let mem = TRACKER_MEM.get(host);
  if (!mem) {
    mem = { objState: new Map(), onUntrack: null };
    host.addEventListener("click", (e) => {
      const btn = e.target.closest?.(".sd-game-quest-untrack");
      if (!btn || !host.contains(btn)) return;
      const qEl = btn.closest(".sd-game-quest");
      if (qEl?.dataset.key) mem.onUntrack?.(qEl.dataset.key);
    });
    TRACKER_MEM.set(host, mem);
  }
  mem.onUntrack = options.onUntrack ?? null;
  const list = host.querySelector(".sd-game-tracker-list") || host;
  const countEl = host.querySelector(".sd-game-tracker-count");
  setText(countEl, `${quests.length} tracked`);

  const questTpl = host.querySelector("template[data-sd-template='quest']");
  const objTpl = host.querySelector("template[data-sd-template='objective']");
  const seenQuests = new Set();

  for (let qi = 0; qi < quests.length; qi++) {
    const q = quests[qi];
    seenQuests.add(q.id);
    let qEl = list.querySelector(`:scope > .sd-game-quest[data-key="${CSS.escape(q.id)}"]`);
    if (!qEl) {
      if (questTpl?.content?.firstElementChild) {
        qEl = questTpl.content.firstElementChild.cloneNode(true);
      } else {
        qEl = document.createElement("li");
        qEl.className = "sd-game-quest";
        qEl.innerHTML = `<div class="sd-game-quest-head"><div class="sd-game-quest-title-wrap"><span class="sd-game-quest-mark" aria-hidden="true"></span><h3 class="sd-game-quest-title"></h3></div><span class="sd-game-quest-timer"></span></div><ul class="sd-game-quest-objs"></ul>`;
      }
      qEl.dataset.key = q.id;
      list.append(qEl);
    }

    const tone = q.tone ?? (q.kind === "raid" ? "danger" : q.kind === "side" ? "accent" : "pending");
    setAttr(qEl, "data-tone", tone);
    setText(qEl.querySelector(".sd-game-quest-title"), q.name);

    const timerEl = qEl.querySelector(".sd-game-quest-timer");
    if (timerEl) {
      if (Number.isFinite(q.distance)) {
        setText(timerEl, `${Math.round(Math.max(0, q.distance))} m`);
        setAttr(timerEl, "data-state", null);
      } else if (Number.isFinite(q.expiresAt)) {
        const rem = q.expiresAt - now;
        setText(timerEl, formatDuration(rem));
        setAttr(timerEl, "data-state", rem <= 10 ? "critical" : rem <= 30 ? "low" : null);
      } else {
        setText(timerEl, "");
        setAttr(timerEl, "data-state", null);
      }
    }

    const headEl = qEl.querySelector(".sd-game-quest-head");
    let untrackBtn = headEl?.querySelector(".sd-game-quest-untrack") ?? null;
    if (q.removable && headEl) {
      if (!untrackBtn) {
        untrackBtn = document.createElement("button");
        untrackBtn.type = "button";
        untrackBtn.className = "sd-game-quest-untrack";
        untrackBtn.textContent = "\u00d7";
        headEl.append(untrackBtn);
      }
      setAttr(untrackBtn, "aria-label", `Stop tracking ${q.name}`);
      untrackBtn.hidden = false;
    } else if (untrackBtn) {
      untrackBtn.hidden = true;
    }

    const objList = qEl.querySelector(".sd-game-quest-objs") || qEl;
    const seenObjs = new Set();
    const objs = q.objectives ?? [];
    for (let oi = 0; oi < objs.length; oi++) {
      const o = objs[oi];
      const oKey = `${q.id}:${o.id}`;
      seenObjs.add(o.id);
      let oEl = objList.querySelector(`:scope > .sd-game-quest-obj[data-key="${CSS.escape(o.id)}"]`);
      if (!oEl) {
        if (objTpl?.content?.firstElementChild) {
          oEl = objTpl.content.firstElementChild.cloneNode(true);
        } else {
          oEl = document.createElement("li");
          oEl.className = "sd-game-quest-obj";
          oEl.innerHTML = `<div class="sd-game-quest-obj-inner"><div class="sd-game-quest-obj-row"><span class="sd-game-quest-obj-text"></span><span class="sd-game-quest-obj-count"></span></div><div class="sd-game-quest-line"><span class="sd-game-quest-line-fill"></span></div></div>`;
        }
        oEl.dataset.key = o.id;
        objList.append(oEl);
      }

      const prev = mem.objState.get(oKey);
      const max = Math.max(1, o.max || 1);
      const cur = clamp(o.now ?? 0, 0, max);
      const isDone = Boolean(o.done) || cur >= max;
      const frac = cur / max;

      setText(oEl.querySelector(".sd-game-quest-obj-text"), o.text);
      const objCountEl = oEl.querySelector(".sd-game-quest-obj-count");
      const countLabel = Number.isFinite(o.expiresAt) ? `${Math.round(cur)}/${Math.round(max)} · ${formatDuration(o.expiresAt - now)}` : `${Math.round(cur)}/${Math.round(max)}`;
      setText(objCountEl, countLabel);
      setProp(oEl.querySelector(".sd-game-quest-line-fill"), "--_trk-progress", frac.toFixed(4));

      if (prev && prev.now !== cur && objCountEl) {
        pulseCountEl(objCountEl);
      }

      setAttr(oEl, "data-state", isDone ? "done" : null);
      mem.objState.set(oKey, { now: cur, done: isDone });
    }
    const allDone = objs.length > 0 && objs.every((o) => Boolean(o.done) || (o.now ?? 0) >= Math.max(1, o.max || 1));
    setAttr(qEl, "data-complete", allDone ? "true" : null);
    for (const oEl of objList.querySelectorAll(":scope > .sd-game-quest-obj")) {
      if (!seenObjs.has(oEl.dataset.key)) oEl.remove();
    }
  }

  for (const qEl of list.querySelectorAll(":scope > .sd-game-quest")) {
    if (!seenQuests.has(qEl.dataset.key)) qEl.remove();
  }
}

const ZONE_TIMERS = new WeakMap();

export function showZone(el, zone) {
  if (!el || !zone) return;
  const prevTimer = ZONE_TIMERS.get(el);
  if (prevTimer) clearTimeout(prevTimer);

  setText(el.querySelector(".sd-game-zone-title"), zone.name);
  setText(
    el.querySelector(".sd-game-zone-sub"),
    zone.subtitle ?? (zone.discovered ? "Area discovered" : ""),
  );
  setAttr(el, "data-discovered", zone.discovered ? "true" : null);
  setAttr(el, "data-state", "visible");

  if (zone.duration !== Infinity) {
    const ms = Math.max(400, (zone.duration ?? 3.6) * 1000);
    ZONE_TIMERS.set(
      el,
      setTimeout(() => {
        setAttr(el, "data-state", null);
        ZONE_TIMERS.delete(el);
      }, ms),
    );
  }
}

export function clearZone(el) {
  if (!el) return;
  const prevTimer = ZONE_TIMERS.get(el);
  if (prevTimer) {
    clearTimeout(prevTimer);
    ZONE_TIMERS.delete(el);
  }
  setAttr(el, "data-state", null);
}
