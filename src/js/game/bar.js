const FORMAT = new Intl.NumberFormat("en-US");
const BAR_STATE = new WeakMap();
const BAR_EDGE_ANIMS = new WeakMap();
const BAR_HIT_ANIMS = new WeakMap();
const clamp01 = (n) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function pulseEdge(el) {
  if (reducedMotion() || typeof el.animate !== "function") return;
  const prevAnim = BAR_EDGE_ANIMS.get(el);
  if (prevAnim) prevAnim.cancel();
  const anim = el.animate({ "--_game-edge-flash": [1, 0] }, { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  anim.id = "sd-game-edge";
  BAR_EDGE_ANIMS.set(el, anim);
}

function playHit(el) {
  if (reducedMotion() || typeof el.animate !== "function") return;
  const prevAnim = BAR_HIT_ANIMS.get(el);
  if (prevAnim) prevAnim.cancel();
  const duration = parseFloat(getComputedStyle(el).getPropertyValue("--sd-game-motion-hit")) || 160;
  const anim = el.animate(
    [
      { transform: "translateX(0)", filter: "brightness(1)" },
      { transform: "translateX(2px)", filter: "brightness(1.55)", offset: 0.18 },
      { transform: "translateX(-2px)", filter: "brightness(1.25)", offset: 0.45 },
      { transform: "translateX(1px)", filter: "brightness(1.08)", offset: 0.75 },
      { transform: "translateX(0)", filter: "brightness(1)" },
    ],
    { duration, easing: "linear" },
  );
  anim.id = "sd-game-hit";
  BAR_HIT_ANIMS.set(el, anim);
}

function setProp(el, prev, key, value) {
  if (prev[key] !== value) {
    el.style.setProperty(key, value);
    prev[key] = value;
  }
}

function setAttr(el, prev, key, value) {
  if (prev[key] !== value) {
    if (value == null) el.removeAttribute(key);
    else el.setAttribute(key, value);
    prev[key] = value;
  }
}

export function renderBar(el, meter, options = {}) {
  if (!el || !meter) return;
  let prev = BAR_STATE.get(el);
  if (!prev) {
    prev = { fraction: undefined };
    BAR_STATE.set(el, prev);
  }

  const max = Math.max(0, Number(meter.max) || 0);
  const now = Math.max(0, Math.min(max > 0 ? max : Number(meter.now) || 0, Number(meter.now) || 0));
  const fraction = max > 0 ? clamp01(now / max) : 0;
  const absorb = max > 0 ? clamp01((Number(meter.absorb) || 0) / max) : 0;
  const incoming = max > 0 ? clamp01((Number(meter.incoming) || 0) / max) : 0;

  const isHealth = el.dataset.resource === "health" || options.low !== undefined || options.critical !== undefined;
  const low = options.low ?? 0.35;
  const critical = options.critical ?? 0.2;
  const state = isHealth ? (fraction <= critical ? "critical" : fraction <= low ? "low" : null) : null;

  const priorFraction = prev.fraction;
  const dropped = priorFraction !== undefined && fraction < priorFraction - 0.0001;
  const rose = priorFraction !== undefined && fraction > priorFraction + 0.0001;
  if (dropped) setAttr(el, prev, "data-trend", "down");
  else if (rose) setAttr(el, prev, "data-trend", "up");

  const segments = Number(options.segments);
  const hasSegments = Number.isFinite(segments) && segments > 1;
  if (Number.isFinite(segments)) {
    const segStr = String(Math.round(segments));
    setProp(el, prev, "--segments", segStr);
    setAttr(el, prev, "data-segmented", hasSegments ? "" : null);
    if (hasSegments && priorFraction !== undefined) {
      const prevSeg = Math.ceil(priorFraction * segments);
      const nextSeg = Math.ceil(fraction * segments);
      if (nextSeg < prevSeg && options.hit !== false) playHit(el);
    }
  }

  setProp(el, prev, "--value", fraction.toFixed(4));
  setProp(el, prev, "--absorb", absorb.toFixed(4));
  setProp(el, prev, "--incoming", incoming.toFixed(4));
  setAttr(el, prev, "aria-valuemin", "0");
  setAttr(el, prev, "aria-valuemax", String(Math.round(max)));
  setAttr(el, prev, "aria-valuenow", String(Math.round(now)));
  setAttr(el, prev, "data-state", state);

  const labelEl = el.querySelector(":scope > .sd-game-bar-label");
  if (options.label !== undefined && labelEl && labelEl.textContent !== options.label) {
    labelEl.textContent = options.label;
  }

  const valueEl = el.querySelector(":scope > .sd-game-bar-value");
  if (valueEl) {
    const text = options.format
      ? options.format(now, max)
      : options.maxText
        ? `${FORMAT.format(Math.round(now))} / ${FORMAT.format(Math.round(max))}`
        : FORMAT.format(Math.round(now));
    if (valueEl.textContent !== text) valueEl.textContent = text;
  }

  if (options.hit === true || (dropped && el.dataset.resource === "health" && priorFraction - fraction >= 0.03 && options.hit !== false)) {
    playHit(el);
  } else if (rose && fraction - priorFraction >= 0.015) {
    pulseEdge(el);
  }

  prev.fraction = fraction;
}

export function triggerBarHit(el) {
  if (el) playHit(el);
}
