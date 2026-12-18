const mounts = new WeakMap();
const drags = new WeakMap();
const arrows = new Map([
  ["ArrowLeft", [-1, 0]], ["ArrowRight", [1, 0]],
  ["ArrowUp", [0, -1]], ["ArrowDown", [0, 1]],
]);

function position(spot) {
  const style = getComputedStyle(spot);
  const read = (key) => parseFloat(style.getPropertyValue(key)) || 0;
  return { x: read("--x"), y: read("--y"), w: read("--w"), h: read("--h") };
}

function emit(spot, type, coords) {
  spot.dispatchEvent(new CustomEvent("sd:pinmap-" + type, {
    bubbles: true, detail: { id: spot.dataset.pinId, spot, ...coords },
  }));
}

function adjust({ x, y, w, h }, dx, dy, resize) {
  const clamp = (value, min, max) => Math.min(max, Math.max(min, Math.round(value * 1000) / 1000));
  if (resize) {
    w = clamp(w + dx, 0.5, 100 - x);
    h = clamp(h + dy, 0.5, 100 - y);
  } else {
    x = clamp(x + dx, 0, 100 - w);
    y = clamp(y + dy, 0, 100 - h);
  }
  return { x, y, w, h };
}

function move(spot, coords, resize) {
  for (const key of resize ? ["w", "h"] : ["x", "y"]) {
    spot.style.setProperty("--" + key, coords[key] + "%");
  }
  emit(spot, "move", coords);
}

function calibrating(root) {
  return root.matches('[data-calibrating], [data-sd-pinmap="calibrate"]');
}

function drag(root, spot, start) {
  const { pointerId, clientX, clientY } = start;
  const { width, height } = spot.parentElement.getBoundingClientRect();
  if (!width || !height) return;
  const initial = position(spot);
  const resize = !!start.target.closest('[data-handle="se"]') && initial.w > 0 && initial.h > 0;
  const controller = new AbortController();
  let last = initial;

  function end() {
    controller.abort();
    drags.delete(root);
    if (spot.hasPointerCapture(pointerId)) spot.releasePointerCapture(pointerId);
  }

  function cancel() {
    end();
    if (last !== initial) move(spot, initial, resize);
  }

  function update(event) {
    if (event.pointerId !== pointerId) return;
    if (!calibrating(root) || event.type === "pointercancel" || event.type === "lostpointercapture") {
      cancel();
      return;
    }
    const dx = (event.clientX - clientX) * 100 / width;
    const dy = (event.clientY - clientY) * 100 / height;
    const next = adjust(initial, dx, dy, resize);
    if (next.x !== last.x || next.y !== last.y || next.w !== last.w || next.h !== last.h) {
      last = next;
      move(spot, next, resize);
    }
    if (event.type === "pointerup") {
      end();
      if (last !== initial) emit(spot, "change", last);
    }
  }

  spot.setPointerCapture(pointerId);
  drags.set(root, cancel);
  for (const type of ["pointermove", "pointerup", "pointercancel", "lostpointercapture"]) {
    spot.addEventListener(type, update, { signal: controller.signal });
  }
}

export function onPinmap(event) {
  const spot = event.target.closest("button.sd-pinmap-spot[data-pin-id]");
  const root = spot?.closest(".sd-pinmap");
  if (!root?.hasAttribute("data-sd-pinmap") || spot.matches(":disabled")) return;
  if (event.currentTarget !== (mounts.has(root) ? root : root.ownerDocument)) return;
  if (event.type === "click") {
    if (root.dataset.sdPinmap !== "manual") {
      for (const other of root.querySelectorAll(".sd-pinmap-spot")) {
        if (other.closest(".sd-pinmap") === root) other.setAttribute("aria-pressed", String(other === spot));
      }
    }
    emit(spot, "select");
    return;
  }
  if (!calibrating(root) || drags.has(root) || event.defaultPrevented) return;
  if (event.type === "pointerdown") {
    if (event.button === 0 && event.isPrimary) drag(root, spot, event);
    return;
  }
  if (!arrows.has(event.key) || event.ctrlKey || event.metaKey) return;
  const initial = position(spot);
  if (event.altKey && !(initial.w && initial.h && spot.querySelector('[data-handle="se"]'))) return;
  event.preventDefault();
  const step = event.shiftKey ? 5 : 0.5;
  const [x, y] = arrows.get(event.key);
  const next = adjust(initial, x * step, y * step, event.altKey);
  move(spot, next, event.altKey);
  emit(spot, "change", next);
}

export function mountPinmap(root, { mode } = {}) {
  const previous = root.getAttribute("data-sd-pinmap");
  if (mode || previous === null) root.dataset.sdPinmap = mode ?? "";
  if (mounts.has(root)) return mounts.get(root);
  const controller = new AbortController();
  for (const type of ["click", "pointerdown", "keydown"]) {
    root.addEventListener(type, onPinmap, { signal: controller.signal });
  }
  const mount = {
    destroy() {
      if (mounts.get(root) !== mount) return;
      controller.abort();
      drags.get(root)?.();
      mounts.delete(root);
      if (previous === null) root.removeAttribute("data-sd-pinmap");
      else root.dataset.sdPinmap = previous;
    },
  };
  mounts.set(root, mount);
  return mount;
}
