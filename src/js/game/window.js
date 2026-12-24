const WINDOW_SELECTOR = ".sd-game-window";
const HEAD_SELECTOR = ".sd-game-window-head";
const CLOSE_SELECTOR = "[data-sd-game-close], .sd-game-window-close";
const OPEN_SELECTOR = "[data-sd-game-open]";
const INTERACTIVE_SELECTOR = "button, a, input, select, textarea, [role='button'], [role='tab']";
const EXPANDABLE_ROLES = new Set([
  "application",
  "button",
  "checkbox",
  "combobox",
  "gridcell",
  "link",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "row",
  "switch",
  "tab",
  "treeitem",
]);
const MARGIN = 12;
const KEY_STEP = 16;
const KEY_STEP_LARGE = 48;

let topZ = 40;
let initialized = false;
const openers = new WeakMap();
const states = new WeakMap();
const watched = new WeakSet();
const drags = new Map();

function resolve(target) {
  return typeof target === "string" ? document.getElementById(target) : target;
}

function getHome(win) {
  const id = win?.getAttribute?.("data-sd-game-home");
  return id ? document.getElementById(id) : null;
}

function getLane(win) {
  const lane = win?.getAttribute?.("data-sd-game-lane");
  return lane === "start" || lane === "end" ? lane : null;
}

function supportsAriaExpanded(el) {
  if (!(el instanceof Element)) return false;
  const tag = el.tagName;
  if (tag === "BUTTON" || tag === "SUMMARY") return true;
  if (tag === "A" && el.hasAttribute("href")) return true;
  const role = el.getAttribute("role");
  return Boolean(role && EXPANDABLE_ROLES.has(role));
}

function setHomeState(home, open) {
  if (!home) return;
  if (open) home.setAttribute("data-sd-game-home-open", "");
  else home.removeAttribute("data-sd-game-home-open");
  if (supportsAriaExpanded(home)) {
    home.setAttribute("aria-expanded", String(open));
  }
}

function getRecord(win) {
  let rec = states.get(win);
  if (!rec) {
    rec = { phase: "closed", anim: null, contentAnims: [], generation: 0 };
    states.set(win, rec);
  }
  return rec;
}

function watchWindow(win) {
  if (watched.has(win)) return;
  watched.add(win);
  win.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || !win.open) return;
    event.preventDefault();
    closeWindow(win);
  });
  win.addEventListener("close", () => {
    const rec = states.get(win);
    if (!rec || rec.phase === "closed") return;
    rec.generation += 1;
    cancelAnims(rec);
    rec.phase = "closed";
    delete win.dataset.sdGameState;
    win.style.removeProperty("clip-path");
    setHomeState(getHome(win), false);
  });
}

function cancelAnims(rec) {
  rec.anim?.cancel();
  rec.anim = null;
  for (const a of rec.contentAnims) a.cancel();
  rec.contentAnims = [];
}

function prefersReduced(win) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  return Boolean(win.closest?.('[data-reduced-motion="true"]'));
}

function readDurationMs(el, prop, fallback) {
  const raw = getComputedStyle(el).getPropertyValue(prop).trim();
  if (!raw) return fallback;
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return fallback;
  return raw.endsWith("ms") ? n : raw.endsWith("s") ? n * 1000 : n;
}

function readToken(el, prop, fallback) {
  const raw = getComputedStyle(el).getPropertyValue(prop).trim();
  return raw || fallback;
}

function clamp(v, max) {
  return Math.max(0, Math.min(max, v));
}

function computeClosedClip(winRect, homeRect) {
  const top = clamp(homeRect.top - winRect.top, winRect.height);
  const right = clamp(winRect.right - homeRect.right, winRect.width);
  const bottom = clamp(winRect.bottom - homeRect.bottom, winRect.height);
  const left = clamp(homeRect.left - winRect.left, winRect.width);
  return `inset(${top.toFixed(1)}px ${right.toFixed(1)}px ${bottom.toFixed(1)}px ${left.toFixed(1)}px)`;
}

function hasBox(rect) {
  return rect && (rect.width > 0 || rect.height > 0);
}

function getHomeRect(home, winRect) {
  if (home) {
    const r = home.getBoundingClientRect();
    if (hasBox(r)) return r;
  }
  const cx = winRect.left + winRect.width * 0.5;
  const cy = winRect.top + winRect.height * 0.5;
  return { top: cy, right: cx, bottom: cy, left: cx, width: 0, height: 0 };
}

function getCurrentClip(win, fallback) {
  const c = getComputedStyle(win).clipPath;
  return c && c !== "none" ? c : fallback;
}

function isWindowActive(win) {
  const rec = states.get(win);
  if (rec) return rec.phase === "open" || rec.phase === "opening";
  return Boolean(win?.open || win?.hasAttribute?.("open"));
}

function clampPosition(win, left, top) {
  const rect = win.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  const maxLeft = Math.max(MARGIN, vw - rect.width - MARGIN);
  const maxTop = Math.max(MARGIN, vh - rect.height - MARGIN);
  return {
    left: Math.round(Math.min(maxLeft, Math.max(MARGIN, left))),
    top: Math.round(Math.min(maxTop, Math.max(MARGIN, top))),
  };
}

function raiseWindow(win) {
  topZ += 1;
  win.style.setProperty("--_game-z", String(topZ));
}

function closeSameLane(win) {
  const lane = getLane(win);
  if (!lane) return;
  for (const other of document.querySelectorAll(`${WINDOW_SELECTOR}[data-sd-game-lane="${lane}"]`)) {
    if (other === win) continue;
    if (isWindowActive(other)) closeWindow(other, { restoreFocus: false });
  }
}

function resolveFocusTarget(win, home) {
  const opener = openers.get(win);
  if (opener instanceof HTMLElement && opener.isConnected && opener !== home && opener.offsetParent !== null) {
    return opener;
  }
  if (home instanceof HTMLElement && home.isConnected) return home;
  if (opener instanceof HTMLElement && opener.isConnected) return opener;
  return null;
}

function openHomedWindow(win, home, anchor) {
  watchWindow(win);
  const rec = getRecord(win);
  const wasClosing = rec.phase === "closing";
  const wasOpening = rec.phase === "opening";
  const midClip = wasClosing || wasOpening ? getCurrentClip(win, null) : null;
  const midOpacity = new Map();
  const parts = [...win.children].filter((el) => el instanceof HTMLElement);
  if (wasClosing || wasOpening) {
    for (const part of parts) midOpacity.set(part, getComputedStyle(part).opacity);
  }

  rec.generation += 1;
  const gen = rec.generation;
  cancelAnims(rec);

  if (anchor instanceof Element) openers.set(win, anchor);
  else if (document.activeElement instanceof HTMLElement && !win.contains(document.activeElement)) {
    openers.set(win, document.activeElement);
  }

  closeSameLane(win);
  win.style.removeProperty("left");
  win.style.removeProperty("top");
  win.style.removeProperty("transform-origin");
  raiseWindow(win);

  if (!win.open) {
    if (typeof win.show === "function") win.show();
    else win.setAttribute("open", "");
  }

  setHomeState(home, true);

  const winRect = win.getBoundingClientRect();
  const closedClip = computeClosedClip(winRect, getHomeRect(home, winRect));
  win.style.setProperty("--_game-closed-clip", closedClip);

  if (prefersReduced(win)) {
    rec.phase = "open";
    win.dataset.sdGameState = "open";
    win.style.removeProperty("clip-path");
  } else {
    rec.phase = "opening";
    win.dataset.sdGameState = "opening";
    const fromClip = midClip || closedClip;
    const enterMs = readDurationMs(win, "--sd-motion-enter", 180);
    const enterEase = readToken(win, "--sd-ease-enter", "cubic-bezier(0.22, 1, 0.36, 1)");
    const anim = win.animate(
      [{ clipPath: fromClip }, { clipPath: "inset(0px 0px 0px 0px)" }],
      { duration: enterMs, easing: enterEase, fill: "forwards" },
    );
    rec.anim = anim;

    const fadeDelay = midClip ? 0 : Math.round(enterMs * 0.3);
    const fadeMs = Math.max(60, Math.round(enterMs * 0.7));
    for (const part of parts) {
      const startOpacity = midOpacity.get(part) ?? "0";
      const ca = part.animate(
        [{ opacity: startOpacity }, { opacity: "1" }],
        { duration: fadeMs, delay: fadeDelay, easing: enterEase, fill: "both" },
      );
      rec.contentAnims.push(ca);
    }

    anim.finished.then(
      () => {
        if (rec.generation !== gen) return;
        cancelAnims(rec);
        win.style.removeProperty("clip-path");
        rec.phase = "open";
        win.dataset.sdGameState = "open";
      },
      () => {},
    );
  }

  const head = win.querySelector(HEAD_SELECTOR);
  if (head instanceof HTMLElement && !win.contains(document.activeElement)) {
    head.focus({ preventScroll: true });
  }
  return win;
}

function closeHomedWindow(win, home, options) {
  watchWindow(win);
  const rec = getRecord(win);
  const isOpen = win.open || win.hasAttribute("open") || rec.phase !== "closed";
  if (!isOpen) {
    setHomeState(home, false);
    return win;
  }

  const restoreFocus = options?.restoreFocus !== false;
  const instant = Boolean(options?.instant) || prefersReduced(win);
  const hadFocus = restoreFocus && win.contains(document.activeElement);
  const midClip = getCurrentClip(win, "inset(0px 0px 0px 0px)");
  const parts = [...win.children].filter((el) => el instanceof HTMLElement);
  const midOpacity = new Map();
  for (const part of parts) midOpacity.set(part, getComputedStyle(part).opacity);

  rec.generation += 1;
  const gen = rec.generation;
  cancelAnims(rec);

  const winRect = win.getBoundingClientRect();
  const closedClip = computeClosedClip(winRect, getHomeRect(home, winRect));
  win.style.setProperty("--_game-closed-clip", closedClip);

  const finishClose = () => {
    if (rec.generation !== gen) return;
    cancelAnims(rec);
    rec.phase = "closed";
    delete win.dataset.sdGameState;
    win.style.removeProperty("clip-path");
    setHomeState(home, false);
    if (typeof win.close === "function") win.close();
    else win.removeAttribute("open");
    if (hadFocus) {
      const target = resolveFocusTarget(win, home);
      target?.focus({ preventScroll: true });
    }
  };

  if (instant) {
    finishClose();
    return win;
  }

  rec.phase = "closing";
  win.dataset.sdGameState = "closing";
  const exitMs = readDurationMs(win, "--sd-motion-exit", 120);
  const exitEase = readToken(win, "--sd-ease-exit", "cubic-bezier(0.4, 0, 1, 1)");
  const anim = win.animate(
    [{ clipPath: midClip }, { clipPath: closedClip }],
    { duration: exitMs, easing: exitEase, fill: "forwards" },
  );
  rec.anim = anim;

  const fadeMs = Math.max(40, Math.round(exitMs * 0.6));
  for (const part of parts) {
    const startOpacity = midOpacity.get(part) ?? "1";
    const ca = part.animate(
      [{ opacity: startOpacity }, { opacity: "0" }],
      { duration: fadeMs, easing: exitEase, fill: "forwards" },
    );
    rec.contentAnims.push(ca);
  }

  anim.finished.then(finishClose, () => {});
  return win;
}

export function moveWindow(target, left, top) {
  const win = resolve(target);
  if (!win || win.hasAttribute("data-sd-game-home")) return;
  const pos = clampPosition(win, left, top);
  win.style.left = `${pos.left}px`;
  win.style.top = `${pos.top}px`;
}

export function openWindow(target, anchor) {
  const win = resolve(target);
  if (!win) return null;
  const home = getHome(win);
  if (home || win.hasAttribute("data-sd-game-home")) {
    return openHomedWindow(win, home, anchor);
  }
  if (anchor instanceof Element) openers.set(win, anchor);
  else if (document.activeElement instanceof HTMLElement && !win.contains(document.activeElement)) {
    openers.set(win, document.activeElement);
  }
  raiseWindow(win);
  if (!win.open) {
    if (typeof win.show === "function") win.show();
    else win.setAttribute("open", "");
  }
  if (!win.style.left && !win.style.top) {
    const rect = win.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    if (anchor instanceof Element) {
      const a = anchor.getBoundingClientRect();
      moveWindow(win, a.left, a.bottom + 8);
    } else {
      moveWindow(win, (vw - rect.width) / 2, (vh - rect.height) / 3);
    }
  } else {
    const curLeft = parseFloat(win.style.left) || MARGIN;
    const curTop = parseFloat(win.style.top) || MARGIN;
    moveWindow(win, curLeft, curTop);
  }
  const head = win.querySelector(HEAD_SELECTOR);
  if (head instanceof HTMLElement && !win.contains(document.activeElement)) {
    head.focus({ preventScroll: true });
  }
  return win;
}

export function closeWindow(target, options) {
  const win = resolve(target);
  if (!win) return null;
  const home = getHome(win);
  if (home || win.hasAttribute("data-sd-game-home")) {
    return closeHomedWindow(win, home, options);
  }
  const wasOpen = win.open || win.hasAttribute("open");
  if (wasOpen) {
    const restoreFocus = options?.restoreFocus !== false;
    if (typeof win.close === "function") win.close();
    else win.removeAttribute("open");
    if (restoreFocus) {
      const opener = openers.get(win);
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    }
  }
  return win;
}

function isHomeFor(el, win) {
  return Boolean(el?.id && win?.getAttribute("data-sd-game-home") === el.id);
}

function onClick(event) {
  const opener = event.target.closest?.(OPEN_SELECTOR);
  if (opener) {
    const nested = event.target.closest?.(INTERACTIVE_SELECTOR);
    if (nested && nested !== opener && opener.contains(nested)) return;
    event.preventDefault();
    const id = opener.getAttribute("data-sd-game-open");
    const win = id && document.getElementById(id);
    if (!win) return;
    if (isHomeFor(opener, win) && isWindowActive(win)) closeWindow(win);
    else openWindow(win, opener);
    return;
  }
  const closer = event.target.closest?.(CLOSE_SELECTOR);
  if (closer) {
    const win = closer.closest(WINDOW_SELECTOR);
    if (win) {
      event.preventDefault();
      closeWindow(win);
    }
  }
}

function onPointerDown(event) {
  const win = event.target.closest?.(WINDOW_SELECTOR);
  if (!win) return;
  raiseWindow(win);
  if (win.hasAttribute("data-sd-game-home")) return;
  const head = event.target.closest?.(HEAD_SELECTOR);
  if (!head || event.button !== 0) return;
  if (event.target.closest("button, a, input, select, textarea")) return;
  const rect = win.getBoundingClientRect();
  drags.set(event.pointerId, {
    win,
    offsetX: event.clientX - rect.left,
    offsetY: event.clientY - rect.top,
  });
  win.setAttribute("data-dragging", "");
  head.setPointerCapture?.(event.pointerId);
}

function onPointerMove(event) {
  const drag = drags.get(event.pointerId);
  if (!drag) return;
  moveWindow(drag.win, event.clientX - drag.offsetX, event.clientY - drag.offsetY);
}

function onPointerUp(event) {
  const drag = drags.get(event.pointerId);
  if (!drag) return;
  drags.delete(event.pointerId);
  drag.win.removeAttribute("data-dragging");
}

function onKeyDown(event) {
  if (!event.defaultPrevented && (event.key === "Enter" || event.key === " ")) {
    const target = event.target;
    if (target instanceof Element && target.matches(OPEN_SELECTOR) && !(target instanceof HTMLButtonElement || target instanceof HTMLAnchorElement)) {
      const id = target.getAttribute("data-sd-game-open");
      const win = id && document.getElementById(id);
      if (win && isHomeFor(target, win)) {
        event.preventDefault();
        if (isWindowActive(win)) closeWindow(win);
        else openWindow(win, target);
        return;
      }
    }
  }
  const win = event.target.closest?.(WINDOW_SELECTOR);
  if (!win || !win.open) return;
  if (event.key === "Escape" && !event.defaultPrevented) {
    event.preventDefault();
    closeWindow(win);
    return;
  }
  if (win.hasAttribute("data-sd-game-home")) return;
  const head = event.target.closest?.(HEAD_SELECTOR);
  if (!head || event.target !== head) return;
  const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
  const rect = win.getBoundingClientRect();
  const delta = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }[event.key];
  if (!delta) return;
  event.preventDefault();
  moveWindow(win, rect.left + delta[0], rect.top + delta[1]);
}

function onFocusIn(event) {
  const win = event.target.closest?.(WINDOW_SELECTOR);
  if (win) raiseWindow(win);
}

function onResize() {
  for (const win of document.querySelectorAll(`${WINDOW_SELECTOR}[open]`)) {
    if (win.hasAttribute("data-sd-game-home")) continue;
    const rect = win.getBoundingClientRect();
    moveWindow(win, rect.left, rect.top);
  }
}

export function initWindows() {
  if (initialized || typeof document === "undefined") return;
  initialized = true;
  document.addEventListener("click", onClick);
  document.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("pointermove", onPointerMove);
  document.addEventListener("pointerup", onPointerUp);
  document.addEventListener("pointercancel", onPointerUp);
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("focusin", onFocusIn);
  addEventListener("resize", onResize, { passive: true });
}
