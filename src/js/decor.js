/**
 * sd-decor: a canvas that animates inside an element, behind its text, around
 * it or in front of it, and marks it as selected. It never touches the element's
 * own text or styles: it draws into a `<canvas class="sd-decor">` that is the
 * element's last child, and a kind may steer particles around the text's box.
 *
 *   <a class="sd-sidebar-link" aria-current="page" data-sd-decor="snow" data-sd-decor-color="heat">
 *     <svg>…</svg>general
 *   </a>
 *
 * The engine reads, and never writes, data-sd-decor (a kind: embers, march, snow,
 * rain, circuit, confetti, mesh, leaves, sparkles or dapple; empty is embers),
 * data-sd-decor-color (element, custom, spectrum, sweep, radiance, heat; default
 * radiance, and element for mesh), data-sd-decor-text (around, behind, front; default the kind's own),
 * data-sd-decor-direction (ltr, rtl), data-sd-decor-tempo (0.25 to 3),
 * data-sd-decor-density (0.25 to 2.5) and data-sd-decor-avoid (0 to 3, default 1: how
 * strongly particles keep off the text when it is "around") and data-sd-decor-pile
 * (0 to 3, default 1: how far leaves build up before the oldest fade). The custom color is `--sd-decor-color` on the
 * element or an ancestor (default `--sd-warning`); "element" is the element's own
 * `color`; spectrum, sweep, radiance and heat come from Signal's palette tokens.
 *
 *   import { mountDecor } from "signal-design/js";
 *   const decor = mountDecor(host, { kind: "snow" });   // decor.update({ tempo: 2 }), decor.destroy()
 *
 * Every mount draws on one shared animation frame. A mount sleeps while its
 * canvas is off screen, while the tab is hidden and under
 * prefers-reduced-motion, and the loop stops when no mount is awake.
 */
import { readHues } from "./decor/colors.js";
import { decorHosts } from "./decor/hosts.js";
import { KINDS } from "./decor/kinds.js";
import { labelBox } from "./decor/label.js";
import { CLEAR, clamp } from "./decor/paint.js";

/** The kinds, in the order the library lists them. */
export const DECOR_KINDS = Object.keys(KINDS);
/** How the particles are colored. */
export const DECOR_COLORS = ["element", "custom", "spectrum", "sweep", "radiance", "heat"];
/** What the particles do at the host's text: go around its box, pass behind it, or pass in front of it. */
export const DECOR_TEXT = ["around", "behind", "front"];

const DEFAULT_KIND = "embers";
const DEFAULT_COLOR = "radiance";
const TEMPO = [0.25, 3];
const DENSITY = [0.25, 2.5];
const AVOID = [0, 3];
const PILE = [0, 3];
const LEAD_ETA = [80, 400];
const LEAD_FALL = 0.6;
const LEAD_PACE = 0.6;
const LEAD_GLOW = 0.5;
const MAX_DPR = 3;
const MAX_STEP = 0.05;
const MIN_FADE = 0.001;
const COLOR_EVERY = 0.2;
const OBSERVED = ["data-sd-decor", "data-sd-decor-color", "data-sd-decor-text", "data-sd-decor-direction", "data-sd-decor-tempo", "data-sd-decor-density", "data-sd-decor-avoid", "data-sd-decor-pile", "style", "class"];

/** The text mode a kind uses when the author names none. An unknown `kind` or `text` falls back to the default kind's. */
export function decorText(kind, text) {
  return DECOR_TEXT.includes(text) ? text : (KINDS[kind] ?? KINDS[DEFAULT_KIND]).text;
}

/** The color mode a kind uses when the author names none: its own, else radiance. An unknown `kind` or `color` falls back the same way. */
export function decorColor(kind, color) {
  return DECOR_COLORS.includes(color) ? color : ((KINDS[kind] ?? KINDS[DEFAULT_KIND]).color ?? DEFAULT_COLOR);
}

const mounts = new Map();
const fromDocument = new Set();
const frames = new Set();
let handle = 0;
let last = 0;

function tickDecor(now) {
  handle = 0;
  if (!frames.size) {
    last = 0;
    return;
  }
  const raw = last ? Math.min(MAX_STEP, (now - last) / 1000) : 0;
  last = now;
  for (const run of frames) {
    try {
      run(raw);
    } catch (error) {
      frames.delete(run);
      reportError(error);
    }
  }
  schedule();
}

function schedule() {
  if (!handle && frames.size) handle = requestAnimationFrame(tickDecor);
}

function stopIfIdle() {
  if (frames.size || !handle) return;
  cancelAnimationFrame(handle);
  handle = 0;
  last = 0;
}

function milliseconds(style, name, fallback) {
  const raw = style.getPropertyValue(name).trim();
  const value = parseFloat(raw);
  if (!Number.isFinite(value)) return fallback;
  return raw.endsWith("ms") ? value : raw.endsWith("s") ? value * 1000 : fallback;
}

function number(raw, [lo, hi]) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return 1;
  const value = Number(raw);
  return Number.isFinite(value) ? clamp(value, lo, hi) : 1;
}

function fromHost(host) {
  const d = host.dataset;
  return { kind: d.sdDecor, color: d.sdDecorColor, text: d.sdDecorText, direction: d.sdDecorDirection, tempo: d.sdDecorTempo, density: d.sdDecorDensity, avoid: d.sdDecorAvoid, pile: d.sdDecorPile };
}

const sameBox = (a, b) => a && b && Math.abs(a.x0 - b.x0) < 0.5 && Math.abs(a.x1 - b.x1) < 0.5 && Math.abs(a.y0 - b.y0) < 0.5 && Math.abs(a.y1 - b.y1) < 0.5;

/**
 * Mount the decorator on one host. Without `options.canvas` the engine creates
 * the canvas, appends it to the host and owns its attributes; with one (React)
 * it only draws into it. Options override the host's `data-sd-decor-*` attributes
 * field by field. Mounting a mounted host applies the options and returns the same handle.
 */
export function mountDecor(host, options) {
  const known = mounts.get(host);
  if (known) {
    if (options) known.update(options);
    return known;
  }
  const owned = !options?.canvas;
  const canvas = options?.canvas ?? document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return { update() {}, destroy() {} };
  if (owned) {
    canvas.className = "sd-decor";
    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);
  }

  const style = getComputedStyle(canvas);
  const fade = Math.max(MIN_FADE, milliseconds(style, "--sd-motion-fast", 120) / 1000);
  const reducedQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const schemeQuery = matchMedia("(prefers-color-scheme: dark)");
  const given = {};
  const r = {
    w: 0,
    h: 0,
    dpr: 1,
    t: 0,
    k: 0,
    lead: 0,
    bright: 1,
    ct: 0,
    dir: 1,
    density: 1,
    tempo: 1,
    avoid: 1,
    pile: 1,
    mode: "behind",
    cm: DEFAULT_COLOR,
    hues: null,
    lab: { x0: 0, x1: 0, y0: 0, y1: 0 },
    ob: { cx: 0, cy: 0, hw: CLEAR, hh: CLEAR },
    p: [],
    s: {},
    fx: KINDS[DEFAULT_KIND],
  };
  let kind = "";
  let box = null;
  let visible = false;
  let destroyed = false;
  let pending = 0;
  let dprQuery = null;
  let goal = host.hasAttribute("data-sd-predicted") ? 1 : 0;
  let rise = 1 / fade;
  r.lead = goal;
  r.bright = 1 + LEAD_GLOW * goal;

  function reset() {
    r.s = {};
    r.p = [];
    if (r.w) r.fx.init(r);
  }

  function apply() {
    const o = { ...fromHost(host), ...given };
    const next = DECOR_KINDS.includes(o.kind) ? o.kind : DEFAULT_KIND;
    r.cm = decorColor(next, o.color);
    r.mode = decorText(next, o.text);
    r.dir = o.direction === "rtl" ? -1 : 1;
    r.tempo = number(o.tempo, TEMPO);
    r.density = number(o.density, DENSITY);
    r.avoid = number(o.avoid, AVOID);
    r.pile = number(o.pile, PILE);
    if (owned && canvas.dataset.text !== r.mode) canvas.dataset.text = r.mode;
    if (next !== kind) {
      kind = next;
      r.fx = KINDS[kind];
      reset();
    }
    r.ct = 0;
  }

  function measure() {
    pending = 0;
    if (destroyed) return;
    const cr = canvas.getBoundingClientRect();
    if (!cr.width || !cr.height) {
      r.w = 0;
      sync();
      return;
    }
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const next = labelBox(host, canvas, cr) ?? { x0: cr.width / 2, x1: cr.width / 2, y0: cr.height / 2, y1: cr.height / 2 };
    const same = r.w === cr.width && r.h === cr.height && r.dpr === dpr && sameBox(next, box);
    r.w = cr.width;
    r.h = cr.height;
    r.dpr = dpr;
    const px = Math.round(r.w * dpr);
    const py = Math.round(r.h * dpr);
    if (canvas.width !== px || canvas.height !== py) {
      canvas.width = px;
      canvas.height = py;
    }
    if (!same) {
      box = next;
      r.lab = next;
      r.ob = { cx: (next.x0 + next.x1) / 2, cy: (next.y0 + next.y1) / 2, hw: (next.x1 - next.x0) / 2 + CLEAR, hh: (next.y1 - next.y0) / 2 + CLEAR };
      reset();
    }
    sync();
  }

  function remeasure() {
    if (!pending && !destroyed) pending = requestAnimationFrame(measure);
  }

  function frame(raw) {
    r.k += (1 - r.k) * (1 - Math.exp(-raw / fade));
    if (r.lead !== goal) {
      r.lead = goal > r.lead ? Math.min(goal, r.lead + rise * raw) : Math.max(goal, r.lead - raw / LEAD_FALL);
      r.bright = 1 + LEAD_GLOW * r.lead;
    }
    const dt = raw * r.tempo * (1 + LEAD_PACE * r.lead);
    r.t += dt;
    r.ct -= raw;
    if (r.ct <= 0) {
      r.ct = COLOR_EVERY;
      r.hues = readHues(style, r.hues);
    }
    ctx.setTransform(r.dpr, 0, 0, r.dpr, 0, 0);
    ctx.clearRect(0, 0, r.w, r.h);
    r.fx.step(r, dt, ctx);
    ctx.globalAlpha = 1;
  }

  function sync() {
    if (!destroyed && visible && r.w > 0 && !document.hidden && !reducedQuery.matches) {
      frames.add(frame);
      schedule();
      return;
    }
    frames.delete(frame);
    stopIfIdle();
  }

  const resize = new ResizeObserver(remeasure);
  const intersect = new IntersectionObserver(
    (entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    },
    { rootMargin: "64px" },
  );
  const attributes = new MutationObserver(() => {
    apply();
    remeasure();
  });
  const content = new MutationObserver((records) => {
    const own = (record) => record.type === "childList" && [...record.addedNodes, ...record.removedNodes].every((node) => node === canvas);
    if (!records.every(own)) remeasure();
  });
  const predicted = new MutationObserver(() => {
    goal = host.hasAttribute("data-sd-predicted") ? 1 : 0;
    if (goal && !rise) rise = 1 / fade;
  });
  const onPredict = (event) => {
    if (event.target !== host || !host.hasAttribute("data-sd-predicted")) return;
    const { via, eta } = event.detail ?? {};
    const seconds = via === "path" && Number.isFinite(eta) ? clamp(eta, LEAD_ETA[0], LEAD_ETA[1]) / 1000 : fade;
    goal = 1;
    rise = (1 - r.lead) / seconds;
  };
  const rootTheme = new MutationObserver(() => {
    r.ct = 0;
    remeasure();
  });
  const onTheme = () => {
    r.ct = 0;
  };
  const onReduced = () => {
    if (reducedQuery.matches) ctx.clearRect(0, 0, canvas.width, canvas.height);
    remeasure();
    sync();
  };
  const onDpr = () => {
    watchDpr();
    remeasure();
  };
  function watchDpr() {
    dprQuery?.removeEventListener("change", onDpr);
    dprQuery = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    dprQuery.addEventListener("change", onDpr);
  }

  for (const [name, value] of Object.entries(options ?? {})) if (name !== "canvas" && value !== undefined) given[name] = value;
  apply();
  watchDpr();
  measure();
  resize.observe(canvas);
  intersect.observe(canvas);
  attributes.observe(host, { attributes: true, attributeFilter: OBSERVED });
  content.observe(host, { childList: true, characterData: true, subtree: true });
  predicted.observe(host, { attributes: true, attributeFilter: ["data-sd-predicted"] });
  host.addEventListener("sd:predict", onPredict);
  rootTheme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font", "class", "style"] });
  document.addEventListener("sd:theme", onTheme);
  document.addEventListener("visibilitychange", sync);
  document.fonts?.addEventListener?.("loadingdone", remeasure);
  document.fonts?.ready.then(remeasure);
  reducedQuery.addEventListener("change", onReduced);
  schemeQuery.addEventListener("change", onTheme);

  const handleOf = {
    update(patch) {
      if (destroyed) return;
      for (const [name, value] of Object.entries(patch ?? {})) {
        if (name === "canvas") continue;
        if (value === undefined) delete given[name];
        else given[name] = value;
      }
      apply();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      frames.delete(frame);
      stopIfIdle();
      cancelAnimationFrame(pending);
      resize.disconnect();
      intersect.disconnect();
      attributes.disconnect();
      content.disconnect();
      predicted.disconnect();
      host.removeEventListener("sd:predict", onPredict);
      rootTheme.disconnect();
      document.removeEventListener("sd:theme", onTheme);
      document.removeEventListener("visibilitychange", sync);
      document.fonts?.removeEventListener?.("loadingdone", remeasure);
      reducedQuery.removeEventListener("change", onReduced);
      schemeQuery.removeEventListener("change", onTheme);
      dprQuery?.removeEventListener("change", onDpr);
      if (owned) canvas.remove();
      else {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      mounts.delete(host);
      decorHosts.delete(host);
      fromDocument.delete(host);
    },
  };
  mounts.set(host, handleOf);
  decorHosts.add(host);
  return handleOf;
}

let watching = false;

/** Mount every [data-sd-decor] under root, and the ones added later; a mount whose host leaves the document or loses the attribute is destroyed. */
export function initDecor(root = document) {
  const mountAll = (node) => {
    const hosts = [...(node.matches?.("[data-sd-decor]") ? [node] : []), ...(node.querySelectorAll?.("[data-sd-decor]") ?? [])];
    for (const host of hosts) {
      if (mounts.has(host)) continue;
      mountDecor(host);
      fromDocument.add(host);
    }
  };
  mountAll(root);
  if (watching) return;
  watching = true;
  new MutationObserver((records) => {
    for (const host of fromDocument) if (!host.isConnected || !host.hasAttribute("data-sd-decor")) mounts.get(host)?.destroy();
    for (const record of records) {
      for (const node of record.addedNodes) if (node.nodeType === 1) mountAll(node);
      if (record.type === "attributes") mountAll(record.target);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-sd-decor"] });
}
