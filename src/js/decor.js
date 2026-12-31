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
 * The engine reads data-sd-decor (a kind: embers, march, snow,
 * rain, circuit, confetti, mesh, leaves, sparkles, dapple or voice; empty is embers),
 * data-sd-decor-color (element, custom, spectrum, sweep, radiance, heat, person; default
 * radiance, element for mesh and person for voice), data-sd-decor-text (around, behind, front; default the kind's own),
 * data-sd-decor-direction (ltr, rtl; default the kind's own, rtl for voice), data-sd-decor-tempo (0.25 to 3),
 * data-sd-decor-density (0.25 to 2.5) and data-sd-decor-avoid (0 to 3, default 1: how
 * strongly particles keep off the text when it is "around") and data-sd-decor-pile
 * (0 to 3, default 1: how far leaves build up before the oldest fade). The custom color is `--sd-decor-color` on the
 * element or an ancestor (default `--sd-warning`); "element" is the element's own
 * `color`; "person" is the host's `--who`, else its `color`; spectrum, sweep, radiance and heat come from Signal's palette tokens.
 *
 * The voice kind draws a level history that an app feeds with decorLevel(host, peak, average) or decorMeter(host,
 * analyser), in the version named by data-sd-decor-voice (see DECOR_VOICES). Voice rows with the same
 * data-sd-decor-group (on the host or an ancestor) share one active talker, chosen from their levels alone: the
 * engine then writes data-sd-talker on a host ("active", "recent"; absent otherwise) and fires a bubbling
 * sd:talker event, and the row draws the others receded (data-sd-decor-recede, 0 to 1, default 0.75) and the talker
 * with a mark (data-sd-decor-talker fill, glow or off; data-sd-decor-highlight match, person or custom, the custom
 * color being `--sd-decor-highlight`; data-sd-decor-strength, 0 to 1, default 0.65; data-sd-decor-edge on or off).
 * data-sd-talker is the only attribute the engine writes, and only on a voice row in a group.
 *
 *   import { mountDecor } from "signal-design/js";
 *   const decor = mountDecor(host, { kind: "snow" });   // decor.update({ tempo: 2 }), decor.leave(), decor.destroy()
 *
 * Tempo and density glide to a new value (a time constant of 0.8 s) instead of jumping, so an app can set them
 * from a poll. A mount leaves gracefully: it stops adding particles, lets the ones in flight finish, fades them
 * out over twice `--sd-motion-move` (embers lose lift and fall) and only then removes its canvas. `initDecor`
 * does this when `data-sd-decor` is removed from a host, and setting the attribute again during the exit keeps
 * the same canvas and resumes. `destroy()` is immediate, and so is the exit under reduced motion and forced colors.
 *
 * Every mount draws on one shared animation frame. A mount sleeps while its
 * canvas is off screen, while the tab is hidden, while it is paused (the `paused` option or
 * data-sd-decor-paused, which hold the last frame) and under
 * prefers-reduced-motion, and the loop stops when no mount is awake.
 */
import { readHues } from "./decor/colors.js";
import { decorHosts } from "./decor/hosts.js";
import { KINDS } from "./decor/kinds.js";
import { labelBox } from "./decor/label.js";
import { FATES, feedLevel, feedQuality, levelOf } from "./decor/level.js";
import { feeders, frames, schedule, stopIfIdle } from "./decor/loop.js";
import { CLEAR, clamp } from "./decor/paint.js";
import { joinGroup, leaveGroup } from "./decor/talker.js";
import { VOICES } from "./decor/voice.js";

/** The kinds, in the order the library lists them. */
export const DECOR_KINDS = Object.keys(KINDS);
/** The versions of the voice kind, the first being the default. */
export const DECOR_VOICES = Object.keys(VOICES);
/** How the particles are colored. */
export const DECOR_COLORS = ["element", "custom", "spectrum", "sweep", "radiance", "heat", "person"];
/** What the particles do at the host's text: go around its box, pass behind it, or pass in front of it. */
export const DECOR_TEXT = ["around", "behind", "front"];

const DIRECTIONS = ["ltr", "rtl"];
const DEFAULT_KIND = "embers";
const DEFAULT_COLOR = "radiance";
const DEFAULT_DIRECTION = "ltr";
const DEFAULT_VOICE = DECOR_VOICES[0];
const TEMPO = [0.25, 3];
const DENSITY = [0.25, 2.5];
const AVOID = [0, 3];
const PILE = [0, 3];
const UNIT = [0, 1];
const TALKERS = ["fill", "glow", "off"];
const HIGHLIGHTS = ["match", "person", "custom"];
const DEFAULT_TALKER = TALKERS[0];
const DEFAULT_HIGHLIGHT = HIGHLIGHTS[0];
const DEFAULT_STRENGTH = 0.65;
const DEFAULT_RECEDE = 0.75;
const LEAD_ETA = [80, 400];
const LEAD_FALL = 0.6;
const LEAD_PACE = 0.6;
const LEAD_GLOW = 0.5;
const MAX_DPR = 3;
const MIN_FADE = 0.001;
const GLIDE = 0.8;
const EXIT_MOVES = 2;
const COLOR_EVERY = 0.2;
const OBSERVED = ["data-sd-decor", "data-sd-decor-color", "data-sd-decor-text", "data-sd-decor-direction", "data-sd-decor-tempo", "data-sd-decor-density", "data-sd-decor-avoid", "data-sd-decor-pile", "data-sd-decor-voice", "data-sd-decor-group", "data-sd-decor-talker", "data-sd-decor-highlight", "data-sd-decor-strength", "data-sd-decor-edge", "data-sd-decor-recede", "data-sd-decor-paused", "style", "class"];

/** The text mode a kind uses when the author names none. An unknown `kind` or `text` falls back to the default kind's. */
export function decorText(kind, text) {
  return DECOR_TEXT.includes(text) ? text : (KINDS[kind] ?? KINDS[DEFAULT_KIND]).text;
}

/** The color mode a kind uses when the author names none: its own, else radiance. An unknown `kind` or `color` falls back the same way. */
export function decorColor(kind, color) {
  return DECOR_COLORS.includes(color) ? color : ((KINDS[kind] ?? KINDS[DEFAULT_KIND]).color ?? DEFAULT_COLOR);
}

/** The direction a kind travels when the author names none: its own, else left to right. An unknown `kind` or `direction` falls back the same way. */
export function decorDirection(kind, direction) {
  return DIRECTIONS.includes(direction) ? direction : ((KINDS[kind] ?? KINDS[DEFAULT_KIND]).direction ?? DEFAULT_DIRECTION);
}

const mounts = new Map();
const fromDocument = new Set();

/**
 * Feed a voice row one reading: `peak` and `average` are linear amplitudes from 0 to 1 (a
 * sample's peak and the RMS of a buffer). Call it as often as you have a reading; the row
 * keeps the loudest peak and the mean between its own steps, holds the last reading for 250ms
 * and then draws silence. Works before the host is mounted and after it is remounted.
 */
export function decorLevel(host, peak, average = peak) {
  feedLevel(levelOf(host), peak, average);
}

/** What happened to a moment of a voice row's audio. */
export const DECOR_FATES = FATES;

/**
 * Tell the voice row on `host` about the link its voice came over: `quality` from 0 (best) to
 * 4 (worst), which stays until the next call (`null` is "not measured"), and what happened to
 * the audio of this moment, one of DECOR_FATES, which holds 250 ms like a reading. The skyline
 * version colors each bar by the quality it arrived with, draws a repaired bar in the muted
 * text color and a dropped one as a mark on the base line.
 */
export function decorQuality(host, quality, fate = FATES[0]) {
  feedQuality(levelOf(host), quality, fate);
}

const METER_GAIN = 3;

/**
 * Read an AnalyserNode on every frame and feed `host` with its level (the peak and the RMS of
 * the time-domain buffer, times 3 so ordinary speech reaches the middle of the scale). Returns
 * a function that stops it; it also stops by itself once the host is out of the document.
 */
export function decorMeter(host, analyser) {
  const samples = new Float32Array(analyser.fftSize);
  const level = levelOf(host);
  const stop = () => {
    feeders.delete(run);
    stopIfIdle();
  };
  const run = () => {
    if (!host.isConnected) return stop();
    analyser.getFloatTimeDomainData(samples);
    let peak = 0;
    let sum = 0;
    for (let i = 0; i < samples.length; i++) {
      const v = samples[i];
      const a = v < 0 ? -v : v;
      if (a > peak) peak = a;
      sum += v * v;
    }
    feedLevel(level, peak * METER_GAIN, Math.sqrt(sum / samples.length) * METER_GAIN);
  };
  feeders.add(run);
  schedule();
  return stop;
}

const groupOf = (host) => host.closest("[data-sd-decor-group]")?.dataset.sdDecorGroup;

function milliseconds(style, name, fallback) {
  const raw = style.getPropertyValue(name).trim();
  const value = parseFloat(raw);
  if (!Number.isFinite(value)) return fallback;
  return raw.endsWith("ms") ? value : raw.endsWith("s") ? value * 1000 : fallback;
}

function number(raw, [lo, hi], fallback = 1) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? clamp(value, lo, hi) : fallback;
}

const oneOf = (list, value, fallback) => (list.includes(value) ? value : fallback);

function fromHost(host) {
  const d = host.dataset;
  return {
    kind: d.sdDecor,
    color: d.sdDecorColor,
    text: d.sdDecorText,
    direction: d.sdDecorDirection,
    tempo: d.sdDecorTempo,
    density: d.sdDecorDensity,
    avoid: d.sdDecorAvoid,
    pile: d.sdDecorPile,
    voice: d.sdDecorVoice,
    group: groupOf(host),
    talker: d.sdDecorTalker,
    highlight: d.sdDecorHighlight,
    strength: d.sdDecorStrength,
    edge: d.sdDecorEdge,
    recede: d.sdDecorRecede,
    paused: d.sdDecorPaused === undefined ? undefined : d.sdDecorPaused !== "off",
  };
}

const sameEdges = (a, b) => Math.abs(a.x0 - b.x0) < 0.5 && Math.abs(a.x1 - b.x1) < 0.5 && Math.abs(a.y0 - b.y0) < 0.5 && Math.abs(a.y1 - b.y1) < 0.5;
const sameBox = (a, b) => a && b && sameEdges(a, b) && (a.runs?.length ?? 0) === (b.runs?.length ?? 0) && (a.runs ?? []).every((run, i) => sameEdges(run, b.runs[i]));
const obstacle = (box) => ({ cx: (box.x0 + box.x1) / 2, cy: (box.y0 + box.y1) / 2, hw: (box.x1 - box.x0) / 2 + CLEAR, hh: (box.y1 - box.y0) / 2 + CLEAR });

/**
 * Mount the decorator on one host. Without `options.canvas` the engine creates
 * the canvas, appends it to the host and owns its attributes; with one (React)
 * it only draws into it. Options override the host's `data-sd-decor-*` attributes
 * field by field. Mounting a mounted host applies the options and returns the same handle.
 */
export function mountDecor(host, options) {
  const known = mounts.get(host);
  if (known) {
    known.stay();
    if (options) known.update(options);
    return known;
  }
  const owned = !options?.canvas;
  const canvas = options?.canvas ?? document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return { update() {}, level() {}, quality() {}, leave() {}, stay() {}, destroy() {} };
  if (owned) {
    canvas.className = "sd-decor";
    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);
  }

  const style = getComputedStyle(canvas);
  const fade = Math.max(MIN_FADE, milliseconds(style, "--sd-motion-fast", 120) / 1000);
  const exit = Math.max(MIN_FADE, EXIT_MOVES * milliseconds(style, "--sd-motion-move", 200) / 1000);
  const reducedQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const schemeQuery = matchMedia("(prefers-color-scheme: dark)");
  const given = {};
  const r = {
    host,
    w: 0,
    h: 0,
    dpr: 1,
    t: 0,
    k: 0,
    out: 0,
    lead: 0,
    bright: 1,
    ct: 0,
    dir: 1,
    density: 1,
    crowd: 1,
    tempo: 1,
    avoid: 1,
    pile: 1,
    rtl: false,
    mode: "behind",
    voice: DEFAULT_VOICE,
    talker: DEFAULT_TALKER,
    highlight: DEFAULT_HIGHLIGHT,
    edge: false,
    strength: DEFAULT_STRENGTH,
    recede: DEFAULT_RECEDE,
    member: null,
    cm: DEFAULT_COLOR,
    hues: null,
    lab: { x0: 0, x1: 0, y0: 0, y1: 0 },
    ob: { cx: 0, cy: 0, hw: CLEAR, hh: CLEAR },
    p: [],
    s: {},
    fx: KINDS[DEFAULT_KIND],
  };
  let kind = "";
  let groupKey = "";
  let box = null;
  let visible = false;
  let destroyed = false;
  let pending = 0;
  let dprQuery = null;
  let goal = host.hasAttribute("data-sd-predicted") ? 1 : 0;
  let rise = 1 / fade;
  let appear = 0;
  let pace = 1;
  let leaving = false;
  let paused = false;
  r.lead = goal;
  r.bright = 1 + LEAD_GLOW * goal;

  function reset() {
    r.s = {};
    r.p = [];
    if (r.w) r.fx.init(r);
  }

  function regroup(key) {
    if (key === groupKey) return;
    if (r.member) leaveGroup(r.member);
    groupKey = key;
    r.member = key ? joinGroup(key, host, levelOf(host)) : null;
  }

  function apply() {
    const o = { ...fromHost(host), ...given };
    const next = DECOR_KINDS.includes(o.kind) ? o.kind : DEFAULT_KIND;
    r.cm = decorColor(next, o.color);
    r.mode = decorText(next, o.text);
    r.dir = decorDirection(next, o.direction) === "rtl" ? -1 : 1;
    pace = number(o.tempo, TEMPO);
    r.density = number(o.density, DENSITY);
    r.avoid = number(o.avoid, AVOID);
    r.pile = number(o.pile, PILE);
    r.voice = oneOf(DECOR_VOICES, o.voice, DEFAULT_VOICE);
    r.talker = oneOf(TALKERS, o.talker, DEFAULT_TALKER);
    r.highlight = oneOf(HIGHLIGHTS, o.highlight, DEFAULT_HIGHLIGHT);
    r.edge = o.edge === "on";
    r.strength = number(o.strength, UNIT, DEFAULT_STRENGTH);
    r.recede = number(o.recede, UNIT, DEFAULT_RECEDE);
    regroup(KINDS[next].talk && o.group ? String(o.group) : "");
    const hold = o.paused === true;
    if (owned && canvas.dataset.text !== r.mode) canvas.dataset.text = r.mode;
    if (next !== kind) {
      kind = next;
      r.fx = KINDS[kind];
      reset();
      if (frames.has(frame)) r.fx.wake?.(r);
    }
    r.ct = 0;
    if (hold !== paused) {
      paused = hold;
      sync();
    }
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
    r.rtl = style.direction === "rtl";
    const px = Math.round(r.w * dpr);
    const py = Math.round(r.h * dpr);
    if (canvas.width !== px || canvas.height !== py) {
      canvas.width = px;
      canvas.height = py;
    }
    if (!same) {
      box = next;
      r.lab = next;
      r.ob = obstacle(next);
      r.obs = (next.runs ?? [next]).map(obstacle);
      reset();
    }
    sync();
  }

  function remeasure() {
    if (!pending && !destroyed) pending = requestAnimationFrame(measure);
  }

  function frame(raw) {
    const glide = 1 - Math.exp(-raw / GLIDE);
    r.tempo += (pace - r.tempo) * glide;
    r.crowd += (r.density - r.crowd) * glide;
    appear += (1 - appear) * (1 - Math.exp(-raw / fade));
    r.out = leaving ? Math.min(1, r.out + raw / exit) : Math.max(0, r.out - raw / fade);
    if (r.out === 1) return handleOf.destroy();
    r.k = appear * (1 - r.out);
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
      if (r.fx.talk && !("group" in given)) regroup(groupOf(host) || "");
    }
    ctx.setTransform(r.dpr, 0, 0, r.dpr, 0, 0);
    ctx.clearRect(0, 0, r.w, r.h);
    r.fx.step(r, dt, ctx);
    ctx.globalAlpha = 1;
  }

  function sync() {
    if (!destroyed && !paused && visible && r.w > 0 && !document.hidden && !reducedQuery.matches) {
      if (!frames.has(frame)) r.fx.wake?.(r);
      frames.add(frame);
      schedule();
      return;
    }
    frames.delete(frame);
    stopIfIdle();
    if (leaving) handleOf.destroy();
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
    if (fromDocument.has(host)) {
      if (!host.hasAttribute("data-sd-decor")) return handleOf.leave();
      handleOf.stay();
    }
    apply();
    remeasure();
  });
  const content = new MutationObserver((records) => {
    const own = (record) =>
      record.type === "attributes" ? record.target === canvas || record.target === host : record.type === "childList" && [...record.addedNodes, ...record.removedNodes].every((node) => node === canvas);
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
  r.tempo = pace;
  r.crowd = r.density;
  watchDpr();
  measure();
  resize.observe(canvas);
  intersect.observe(canvas);
  attributes.observe(host, { attributes: true, attributeFilter: OBSERVED });
  content.observe(host, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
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
    level(peak, average = peak) {
      if (!destroyed) feedLevel(levelOf(host), peak, average);
    },
    quality(quality, fate = FATES[0]) {
      if (!destroyed) feedQuality(levelOf(host), quality, fate);
    },
    leave() {
      if (destroyed || leaving) return;
      leaving = true;
      sync();
    },
    stay() {
      leaving = false;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (r.member) leaveGroup(r.member);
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

/** Mount every [data-sd-decor] under root, and the ones added later; a mount whose host leaves the document is destroyed, and one whose host loses the attribute leaves gracefully. */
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
    for (const host of fromDocument) if (!host.isConnected) mounts.get(host)?.destroy();
    for (const record of records) {
      for (const node of record.addedNodes) if (node.nodeType === 1) mountAll(node);
      if (record.type === "attributes") mountAll(record.target);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-sd-decor"] });
}
