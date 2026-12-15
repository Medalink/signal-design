import { arcSurfaces } from "./arcs.js";
import { frames, schedule, stopIfIdle } from "./decor/loop.js";
import { advanceParticles, arcPath, drawParticles, particleCount, particleField } from "./particles/line.js";
import { particleMotions, particleRanges as ranges } from "./particles/settings.js";
import { boxPath, svgPath } from "./particles/path.js";
import { maskPath } from "./particles/mask.js";
import { develop, dot, prepareRaster, RASTER_PIXELS } from "./particles/raster.js";
import { lights, illuminate } from "./particles/light.js";
import { placeLayer } from "./particles/peer.js";

const mounts = new WeakMap();
const automatic = new Set();
const selector = "[data-sd-particles]";
const MAX_SIDE = 8192;
const geometry = ["style", "class", "role", "aria-valuenow", "aria-valuemin", "aria-valuemax"];
const svgAttributes = ["d", "viewBox", "transform", "preserveAspectRatio", "x", "y", "width", "height",
  "cx", "cy", "r", "rx", "ry", "x1", "x2", "y1", "y2", "points"];
const attributes = ["data-sd-particles", "aria-busy", "disabled", "aria-disabled", "data-tone", "data-theme", "hidden", ...geometry,
  ...["motion", "path", "render", "paused", ...Object.keys(ranges)].map((key) => `data-sd-particles-${key}`)];

function settings(host, overrides) {
  const read = (key) => overrides[key] ?? host.getAttribute(`data-sd-particles-${key}`);
  const motion = read("motion");
  const path = read("path") ?? (overrides.mask ? "silhouette" : host instanceof SVGElement ? "svg" : "edge");
  const opts = {
    trigger: overrides.trigger ?? host.dataset.sdParticles,
    motion: particleMotions.includes(motion) ? motion : particleMotions[0],
    path: ["line", "bottom", "svg", "text", "silhouette"].includes(path) ? path : "edge",
    mask: overrides.mask,
    render: read("render") === "overlay" ? "overlay" : "replace",
    paused: overrides.paused ?? host.hasAttribute("data-sd-particles-paused"),
  };
  for (const [name, [min, max, fallback]] of Object.entries(ranges)) {
    const raw = read(name);
    const value = raw === null || raw === "" ? NaN : Number(raw);
    opts[name] = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  }
  opts.seed = Math.round(opts.seed);
  return opts;
}

export function mountParticles(host, options) {
  const known = mounts.get(host);
  if (known) {
    if (options) known.update(options);
    return known;
  }
  const surface = arcSurfaces.get(host);
  const overrides = { ...options };
  const field = particleField();
  const ring = arcPath();
  const quiet = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  const events = new AbortController();
  const on = (node, event, handler) => node.addEventListener(event, handler, { signal: events.signal, passive: true });
  const style = getComputedStyle(host);
  const move = style.getPropertyValue("--sd-motion-move").trim();
  const duration = (parseFloat(move) || 200) / (move.endsWith("ms") || !move ? 1000 : 1);
  let canvas, ctx, paint, resize, intersect, path, peer;
  let hovered = host.matches(":hover") && matchMedia("(any-hover: hover)").matches;
  let focused = host.matches(":focus-visible, :has(:focus-visible)");
  let visible = false;
  let dirty = true;
  let artChanged = false;
  let destroyed = false;
  let bleed = 0;
  let dpr = 1;
  let scale = 1;
  let source;
  let covered;

  function lightPalette() {
    field.hot = style.getPropertyValue("--sd-fg").trim() || style.color;
    field.dark = style.colorScheme !== "light";
    field.tint = getComputedStyle(surface?.canvas ?? canvas).color;
  }

  function cover(next) {
    if (covered === next) return;
    covered?.removeAttribute("data-sd-particles-source");
    covered = next;
    if (next) next.setAttribute("data-sd-particles-source", field.options.path === "text" ? "text" : "art");
  }

  function active() {
    const { trigger } = field.options;
    if (field.burst || field.shatter || host.getAttribute("aria-busy") === "true") return true;
    if (trigger === "busy") return false;
    if (trigger !== "hover") return true;
    return (hovered || focused) && !host.matches(":disabled, [aria-disabled=true]");
  }

  function step(dt, paused = false, done = false, segments = 1) {
    const enabled = !quiet.matches && !done;
    const show = enabled && active();
    const hold = paused || field.options.paused;
    if (!enabled) field.level = field.burst = field.returning = field.arrive = 0;
    advanceParticles(field, hold ? 0 : dt, show, duration, segments);
    const changing = field.burst || field.returning || field.level !== Number(show) || (show && field.arrive < 1);
    const looping = surface || field.options.motion !== "assemble";
    field.running = !hold && enabled && (changing || (show && looping && field.options.speed && field.options.opacity));
  }

  function drawRing(context, center, radius, start, span, cuts, j, pose, alpha, rotation) {
    ring.center = center;
    ring.radius = radius;
    ring.length = Math.abs(span * radius);
    ring.span = span;
    ring.rotation = rotation;
    ring.from = pose.litFrom;
    ring.to = pose.litTo;
    ring.tail = pose.tail;
    const { a, b } = context.getTransform();
    dot(field, context.fillStyle, Math.hypot(a, b));
    const batch = lights(field, context.fillStyle, center * 2, center * 2, 0, field.options.halo, field.options.aura * 0.5, center * 0.2);
    for (let i = 0; i < cuts; i++) {
      ring.start = start + (i * Math.PI * 2) / cuts;
      drawParticles(context, field, ring, batch, j * 8 + i, alpha);
    }
    illuminate(context, batch, field.dark);
  }

  function scatter(from = null) {
    if (field.assemble) {
      field.from = from ?? field.capture;
      field.capture = null;
      field.shatter = true;
      field.arrive = 0;
    } else {
      field.from = from;
      field.burst = 1;
    }
  }

  function measure() {
    dirty = false;
    dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    bleed = -(parseFloat(paint.left) || 0);
    scale = Math.min(dpr, 3, MAX_SIDE / Math.max(w, h, 1), Math.sqrt(RASTER_PIXELS / Math.max(1, w * h)));
    const width = Math.round(w * scale);
    const height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      path = null;
    }
    ctx.setTransform(scale, 0, 0, scale, bleed * scale, bleed * scale);
    const kind = field.options.path;
    const widthCSS = w - 2 * bleed;
    const heightCSS = h - 2 * bleed;
    const art = kind === "svg" || kind === "text" || kind === "silhouette";
    source = art ? host : null;
    let next;
    if (kind === "svg" || (kind === "silhouette" && !field.options.mask && host instanceof SVGElement)) {
      source = host instanceof SVGElement ? host : host.querySelector("svg");
      next = svgPath(source, canvas, bleed);
    } else if (art) {
      next = maskPath(host, widthCSS, heightCSS, kind, field.options.mask);
    } else {
      next = boxPath(widthCSS, heightCSS, kind, parseFloat(style.borderTopLeftRadius) || 0);
    }
    if (kind === "line" && host.matches('[role="progressbar"][aria-valuenow]')) {
      const low = Number(host.getAttribute("aria-valuemin") ?? 0);
      const high = Number(host.getAttribute("aria-valuemax") ?? 100);
      const fraction = (Number(host.getAttribute("aria-valuenow")) - low) / (high - low);
      if (Number.isFinite(fraction)) next.length *= Math.min(1, Math.max(0, fraction));
    }
    if (artChanged && art && next && path && field.capture?.length && !field.options.paused && active()) {
      scatter(field.capture);
    }
    artChanged = false;
    if (!art) field.capture = null;
    path = next;
  }

  function clear() {
    ctx?.clearRect(-bleed, -bleed, canvas.width / scale, canvas.height / scale);
  }

  function frame(dt) {
    if (peer?.place() || dirty || dpr !== (window.devicePixelRatio || 1)) measure();
    step(dt);
    const lit = path && field.level && field.options.opacity;
    const formed = field.level === 1 || field.assemble;
    cover(lit && formed && field.options.render === "replace" ? source : null);
    if (lit) {
      const count = particleCount(path, field);
      if (source) {
        const length = 2 * count;
        if (field.capture?.length !== length) field.capture = new Float32Array(length);
      }
      const color = paint.color;
      prepareRaster(ctx, field, color, scale, bleed);
      clear();
      if (!field.raster) {
        ctx.fillStyle = color;
        dot(field, color, scale);
      }
      const radius = path.inset ? Math.min(field.options.halo, 14) : field.options.halo;
      const aura = field.options.aura * (path.inset ? 0.4 : 1);
      const batch = lights(field, color, canvas.width / scale, canvas.height / scale, bleed, radius, aura);
      drawParticles(ctx, field, path, batch);
      if (field.raster) develop(ctx, field.raster);
      illuminate(ctx, batch, field.dark);
    } else clear();
    if (!field.running || !path) frames.delete(frame);
  }

  function wake() {
    if (destroyed) return;
    if (surface) return surface.wake();
    if (!ctx || !visible || document.hidden || quiet.matches || (!active() && !field.level)) {
      frames.delete(frame);
      stopIfIdle();
      return;
    }
    frames.add(frame);
    schedule();
  }

  function place() {
    resize.disconnect();
    intersect.disconnect();
    if (peer) {
      const props = ["translate", "inline-size", "block-size", "--sd-particles-bleed", "--tone", "visibility"];
      for (const key of props) canvas.style.removeProperty(key);
    }
    peer = placeLayer(host, canvas, field.options.path === "silhouette");
    paint = getComputedStyle(canvas);
    resize.observe(canvas);
    if (peer) resize.observe(peer.anchor);
    intersect.observe(peer?.anchor ?? host);
  }

  function apply() {
    const previous = field.options;
    field.options = settings(host, overrides);
    const { motion, path: kind } = field.options;
    field.assemble = motion === "assemble" || (motion === "trail" && ["svg", "text", "silhouette"].includes(kind));
    if (previous?.path !== field.options.path || previous?.mask !== field.options.mask) {
      artChanged = !!previous;
      dirty = true;
      observer.disconnect();
      cover(null);
      if (!surface && (!previous || (previous.path === "silhouette") !== (field.options.path === "silhouette"))) place();
      observer.observe(host, { attributes: true, attributeFilter: attributes, childList: !surface && !peer });
      observePath();
    }
    peer?.sync();
    lightPalette();
    if (!previous && active()) field.level = 1;
    wake();
  }

  function point(event) {
    if (event.pointerType === "touch" && event.type !== "pointerdown") return;
    if (event.pointerType === "touch" && field.options.trigger === "hover" && !host.matches(":disabled, [aria-disabled=true]")) {
      scatter(field.from);
    }
    const anchor = peer?.anchor ?? host;
    const rect = anchor.getBoundingClientRect();
    const width = anchor.offsetWidth || rect.width;
    const height = anchor.offsetHeight || rect.height;
    field.pointer = {
      x: (event.clientX - rect.left) * (width / rect.width || 1),
      y: (event.clientY - rect.top) * (height / rect.height || 1),
    };
    hovered = true;
    field.returning = field.options.reassembly / 1000;
    wake();
  }
  function leave() {
    hovered = false;
    field.pointer = null;
    field.returning = field.options.reassembly / 1000;
    wake();
  }
  function focus() {
    focused = host.matches(":focus-visible, :has(:focus-visible)");
    wake();
  }

  function observePath() {
    if (surface) return;
    if (field.options.path === "text" || field.options.path === "silhouette") {
      observer.observe(host, {
        subtree: true, attributes: true, attributeFilter: [...attributes, ...svgAttributes, "src", "srcset"],
        characterData: true, childList: true,
      });
      return;
    }
    if (field.options.path !== "svg") return;
    const svg = peer?.anchor ?? host.querySelector("svg");
    if (svg) observer.observe(svg, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: svg === host ? [...attributes, ...svgAttributes] : svgAttributes,
    });
  }
  const observer = new MutationObserver((records) => {
    if (!surface && automatic.has(host) && arcSurfaces.has(host)) {
      handle.destroy();
      mountParticles(host, overrides);
      automatic.add(host);
      return;
    }
    if (!surface) {
      for (const r of records) {
        if (r.target === canvas) continue;
        if (r.type !== "attributes" || svgAttributes.includes(r.attributeName) || r.attributeName === "src" || r.attributeName === "srcset") {
          artChanged = dirty = true;
        } else if (geometry.includes(r.attributeName)) dirty = true;
      }
    }
    if (canvas && !peer && canvas.parentNode !== host) host.append(canvas);
    if (records.some((r) => r.type === "childList" && r.target === host)) observePath();
    if (records.some((r) => r.type === "attributes" && r.target === host)) apply();
    else wake();
  });
  if (!surface) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = 0;
    canvas.className = "sd-particles";
    canvas.setAttribute("aria-hidden", "true");
    ctx = canvas.getContext("2d");
    resize = new ResizeObserver(() => {
      dirty = true;
      wake();
    });
    function refreshSource() {
      if (field.options.path === "text" || field.options.path === "silhouette") {
        dirty = true;
        wake();
      }
    }
    on(host, "load", refreshSource);
    on(host, "loadeddata", refreshSource);
    on(document.fonts, "loadingdone", refreshSource);
    on(document, "sd:font", refreshSource);
    intersect = new IntersectionObserver((entries) => {
      visible = entries.at(-1).isIntersecting;
      if (!visible && peer) {
        clear();
        cover(null);
      }
      wake();
    });
    on(document, "visibilitychange", wake);
  }
  on(document, "sd:theme", apply);
  on(matchMedia("(prefers-color-scheme: dark)"), "change", apply);
  on(quiet, "change", () => {
    field.burst = field.returning = field.arrive = 0;
    field.shatter = false;
    field.from = field.pointer = null;
    field.offsets.length = 0;
    field.level = !quiet.matches && active() ? 1 : 0;
    cover(null);
    clear();
    wake();
  });
  on(host, "pointerenter", point);
  on(host, "pointermove", point);
  on(host, "pointerdown", point);
  on(host, "pointerleave", leave);
  on(host, "pointercancel", leave);
  on(host, "pointerup", (event) => {
    if (event.pointerType === "touch") leave();
  });
  on(host, "focusin", focus);
  on(host, "focusout", () => queueMicrotask(focus));

  const layer = surface?.canvas ?? canvas;
  function setColor() {
    layer.style.setProperty("--sd-particles-color", overrides.color ?? "");
  }

  const handle = {
    burst() {
      if (destroyed || quiet.matches) return;
      scatter();
      wake();
    },
    update(patch) {
      if (destroyed) return;
      Object.assign(overrides, patch);
      if ("color" in patch) setColor();
      apply();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      events.abort();
      observer.disconnect();
      resize?.disconnect();
      intersect?.disconnect();
      frames.delete(frame);
      stopIfIdle();
      cover(null);
      canvas?.remove();
      if (surface && overrides.color) layer.style.removeProperty("--sd-particles-color");
      surface?.attach(null);
      mounts.delete(host);
      automatic.delete(host);
    },
  };
  mounts.set(host, handle);
  if (overrides.color) setColor();
  apply();
  if (surface) surface.attach(Object.assign(field, { step, ring: drawRing, destroy: handle.destroy }));
  return handle;
}

let watching = false;

export function initParticles(root = document) {
  function mount(host) {
    if (mounts.has(host)) return;
    mountParticles(host);
    automatic.add(host);
  }
  function scan(node) {
    if (node.matches?.(selector)) mount(node);
    node.querySelectorAll?.(selector).forEach(mount);
  }
  scan(root);
  if (watching) return;
  watching = true;
  new MutationObserver((records) => {
    let removed = false;
    for (const record of records) {
      if (record.type === "attributes") {
        if (record.target.matches(selector)) mount(record.target);
        else if (automatic.has(record.target)) mounts.get(record.target)?.destroy();
      }
      if (!removed) for (const node of record.removedNodes) if (node.nodeType === 1) removed = true;
      for (const node of record.addedNodes) if (node.nodeType === 1 && node.isConnected) scan(node);
    }
    if (removed) for (const host of automatic) if (!host.isConnected) mounts.get(host)?.destroy();
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-sd-particles"] });
}
