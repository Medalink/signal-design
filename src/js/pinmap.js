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

const views = new WeakMap();
const initialView = { scale: 1, tx: 0, ty: 0 };
const min = 0.5;
const max = 4;
const zoomStep = 1.25;
const zoomable = "[data-sd-pinmap][data-sd-pinmap-zoom]";
let resizes;

function viewport(root) {
  return root.querySelector(".sd-pinmap-stage") || root;
}

function setView(root, { scale, tx, ty }) {
  const stage = viewport(root);
  const image = root.querySelector(".sd-pinmap-img");
  if (!image) return;
  const clamp = (offset, space) => Math.max(Math.min(0, space), Math.min(Math.max(0, space), offset));
  tx = clamp(tx, stage.clientWidth - image.offsetWidth * scale);
  ty = clamp(ty, stage.clientHeight - image.offsetHeight * scale);
  const previous = views.get(root) ?? initialView;
  if (scale === previous.scale && tx === previous.tx && ty === previous.ty) return;
  views.set(root, { scale, tx, ty });
  root.style.setProperty("--pinmap-scale", scale);
  root.style.setProperty("--pinmap-tx", tx + "px");
  root.style.setProperty("--pinmap-ty", ty + "px");
  root.toggleAttribute("data-pannable", scale > 1 || tx !== 0 || ty !== 0);
  resizes ??= new ResizeObserver((entries) => {
    for (const { target } of entries) {
      if (views.has(target) && target.matches(zoomable)) setView(target, views.get(target));
    }
  });
  if (scale === 1 && !tx && !ty) resizes.unobserve(root);
  else resizes.observe(root);
  root.dispatchEvent(new CustomEvent("sd:pinmap-zoom", {
    bubbles: true, detail: { scale, tx, ty, min, max },
  }));
}

function zoom(root, value, cursor) {
  if (!root.matches(zoomable) || drags.has(root) || !Number.isFinite(value)) return;
  const view = views.get(root) ?? initialView;
  const scale = Math.max(min, Math.min(max, value));
  if (scale === view.scale) return;
  const ratio = scale / view.scale;
  const rect = viewport(root).getBoundingClientRect();
  const x = cursor ? cursor.clientX - rect.left : rect.width / 2;
  const y = cursor ? cursor.clientY - rect.top : rect.height / 2;
  setView(root, { scale, tx: x - (x - view.tx) * ratio, ty: y - (y - view.ty) * ratio });
}

function zoomCommand(root, key) {
  if (!root?.matches(zoomable) || drags.has(root)) return;
  const { scale } = views.get(root) ?? initialView;
  if (key === "0") setView(root, initialView);
  else zoom(root, key === "-" ? scale / zoomStep : scale * zoomStep);
}

export function onPinmapControl(event, mountedRoot) {
  const control = event.target.closest("[data-sd-pinmap-zoom-in], [data-sd-pinmap-zoom-out], [data-sd-pinmap-zoom-reset]");
  const id = control?.getAttribute("aria-controls");
  if (!id || event.defaultPrevented) return;
  const root = control.ownerDocument.getElementById(id);
  if (!root || (mountedRoot ? root !== mountedRoot : mounts.has(root))) return;
  if (control.hasAttribute("data-sd-pinmap-zoom-reset")) zoomCommand(root, "0");
  else zoomCommand(root, control.hasAttribute("data-sd-pinmap-zoom-out") ? "-" : "+");
}

function pan(root, start) {
  const { pointerId, clientX, clientY } = start;
  const view = views.get(root) ?? initialView;
  const stage = viewport(root);
  if (!root.hasAttribute("data-pannable") && stage.scrollHeight <= stage.clientHeight) return;
  const controller = new AbortController();
  function end() {
    controller.abort();
    drags.delete(root);
    if (root.hasPointerCapture(pointerId)) root.releasePointerCapture(pointerId);
  }
  function update(event) {
    if (event.pointerId !== pointerId) return;
    if (event.type !== "pointermove") return end();
    const dx = event.clientX - clientX;
    const dy = event.clientY - clientY;
    if (!root.hasPointerCapture(pointerId)) {
      if (Math.hypot(dx, dy) < 4) return;
      root.setPointerCapture(pointerId);
    }
    setView(root, { scale: view.scale, tx: view.tx + dx, ty: view.ty + dy });
  }
  drags.set(root, end);
  root.ownerDocument.defaultView.addEventListener("blur", end, { signal: controller.signal });
  for (const type of ["pointermove", "pointerup", "pointercancel"]) {
    root.ownerDocument.addEventListener(type, update, { signal: controller.signal });
  }
}

function onZoom(event, root, spot) {
  if (event.defaultPrevented) return;
  const view = views.get(root) ?? initialView;
  if (event.type === "wheel") {
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? root.clientHeight : 1;
    const pixels = Math.max(-120, Math.min(120, event.deltaY * unit));
    zoom(root, view.scale * Math.exp(-pixels * 0.002), event);
  } else if (event.type === "keydown" && !event.ctrlKey && !event.metaKey && !event.altKey && ["+", "=", "-", "0"].includes(event.key)) {
    event.preventDefault();
    zoomCommand(root, event.key);
  } else if (event.type === "dblclick" && !spot) {
    zoomCommand(root, "0");
  } else if (event.type === "pointerdown" && event.button === 0 && event.isPrimary && !drags.has(root) && !(spot && calibrating(root))) {
    pan(root, event);
  } else if (event.type === "focusin" && spot?.matches(":focus-visible")) {
    const stage = viewport(root);
    stage.scrollTop = stage.scrollLeft = 0;
    const box = stage.getBoundingClientRect();
    const pin = spot.getBoundingClientRect();
    const x = pin.left + pin.width / 2 - box.left;
    const y = pin.top + pin.height / 2 - box.top;
    if (x < 0 || y < 0 || x > box.width || y > box.height) {
      setView(root, { scale: view.scale, tx: view.tx + box.width / 2 - x, ty: view.ty + box.height / 2 - y });
    }
  }
}

export function onPinmap(event) {
  const root = event.target.closest(".sd-pinmap");
  if (!root?.hasAttribute("data-sd-pinmap")) return;
  if (event.currentTarget !== (mounts.has(root) ? root : root.ownerDocument)) return;
  const spot = event.target.closest("button.sd-pinmap-spot[data-pin-id]");
  if (root.matches(zoomable)) onZoom(event, root, spot);
  if (!spot || spot.matches(":disabled")) return;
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
  root.ownerDocument.addEventListener("click", (event) => onPinmapControl(event, root), { signal: controller.signal });
  root.addEventListener("wheel", onPinmap, { signal: controller.signal, passive: false });
  for (const type of ["click", "pointerdown", "keydown", "dblclick", "focusin"]) {
    root.addEventListener(type, onPinmap, { signal: controller.signal });
  }
  const mount = {
    setZoom(scale) {
      if (!controller.signal.aborted) zoom(root, scale);
    },
    resetZoom() {
      if (!controller.signal.aborted) zoomCommand(root, "0");
    },
    destroy() {
      if (mounts.get(root) !== mount) return;
      controller.abort();
      drags.get(root)?.();
      if (views.delete(root)) {
        resizes.unobserve(root);
        root.removeAttribute("data-pannable");
        for (const key of ["scale", "tx", "ty"]) root.style.removeProperty("--pinmap-" + key);
      }
      mounts.delete(root);
      if (previous === null) root.removeAttribute("data-sd-pinmap");
      else root.dataset.sdPinmap = previous;
    },
  };
  mounts.set(root, mount);
  return mount;
}
