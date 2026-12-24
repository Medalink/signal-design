import { linearColorReader } from "../linear-color.js";
import { DESIGN_ASPECT, PALETTE, SLOTS, VERTEX } from "./glsl.js";

const MAX_SIDE = 2048;
const MAX_STEP = 0.05;
const JUMP = 0.5;
const UNIFORMS = ["uTime", "uPx", "uAspect", "uFit", "uMain", "uA", "uB", "uPalette", "uHeights"];

let shared = null;

export const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const unit = (value, fallback = 0) => (Number.isFinite(value) ? clamp(value) : fallback);
export const finite = (value, fallback = 0) => (Number.isFinite(value) ? value : fallback);

function createRenderer() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
  });
  if (!gl) return null;

  const programs = new Map();
  let textures = new WeakMap();
  let lost = false;

  function setup() {
    programs.clear();
    textures = new WeakMap();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  function link(source) {
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, source]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(program, 0, "aPos");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    return { program, at: Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) };
  }

  function prepare(source) {
    if (!programs.has(source)) programs.set(source, link(source));
    return programs.get(source);
  }

  function bindHeights({ heights, columns, rows }) {
    let texture = textures.get(heights);
    if (texture) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      return;
    }
    texture = gl.createTexture();
    textures.set(heights, texture);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, columns, rows, 0, gl.RED, gl.FLOAT, heights);
    for (const [key, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  }

  function dropHeights(heights) {
    gl.deleteTexture(textures.get(heights) ?? null);
    textures.delete(heights);
  }

  function draw(target, source, uniforms, terrain) {
    const entry = lost ? null : prepare(source);
    if (!entry) return;
    const { width, height } = target.canvas;
    if (canvas.width < width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, width);
      canvas.height = Math.max(canvas.height, height);
    }
    const aspect = width / height;
    const fit = Math.min(1, aspect / DESIGN_ASPECT);
    gl.viewport(0, 0, width, height);
    gl.useProgram(entry.program);
    gl.uniform1f(entry.at.uTime, uniforms.time);
    gl.uniform1f(entry.at.uPx, 2 / (height * fit));
    gl.uniform1f(entry.at.uAspect, aspect);
    gl.uniform1f(entry.at.uFit, fit);
    gl.uniform4fv(entry.at.uMain, uniforms.main);
    gl.uniform4fv(entry.at.uA, uniforms.a);
    gl.uniform4fv(entry.at.uB, uniforms.b);
    gl.uniform3fv(entry.at.uPalette, uniforms.palette);
    if (terrain) bindHeights(terrain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    target.globalCompositeOperation = "copy";
    target.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
  }

  const onLost = (event) => {
    event.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    lost = false;
    setup();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  setup();

  return {
    supports: (source) => gl.isContextLost() || Boolean(prepare(source)),
    draw,
    dropHeights,
    destroy() {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

function acquire() {
  shared ??= { renderer: createRenderer(), users: 0 };
  if (!shared.renderer) {
    shared = null;
    return null;
  }
  shared.users += 1;
  return shared.renderer;
}

function release() {
  shared.users -= 1;
  if (shared.users > 0) return;
  shared.renderer.destroy();
  shared = null;
}

function readPalette(canvas, colors = {}) {
  const read = linearColorReader(canvas);
  const own = read(colors.own, "--sd-accent", [0, 0.67, 1]);
  const bad = read(colors.danger, "--sd-danger", [1, 0.06, 0.19]);
  const gold = read(colors.gold, "--sd-pending", [1, 0.49, 0]);
  const good = read(colors.good, "--sd-success", [0, 1, 0.25]);
  const fire = read(colors.fire, "--sd-warning", [1, 0.15, 0]);
  const epic = read(undefined, "--sd-extra", [0.34, 0.17, 1]);
  const plain = read(undefined, "--sd-fg-muted", [0.49, 0.49, 0.49]);
  const scale = (color, by) => color.map((v, i) => v * by[i]);
  const lift = (color, white, add = [0, 0, 0]) => color.map((v, i) => Math.min(1, v + (1 - v) * white + add[i]));
  const goldEdge = lift(gold, 0.28, [0, 0.1, 0]);
  const goodEdge = lift(good, 0.12, [0, 0, 0.12]);
  const tones = {
    OWN: scale(own, [0.26, 0.188, 0.26]),
    OWN_EDGE: lift(own, 0.16),
    BAD: scale(bad, [0.36, 0.22, 0.12]),
    BAD_EDGE: scale(bad, [1, 2, 0.7]),
    GOLD: scale(goldEdge, [0.42, 0.3, 0.11]),
    GOLD_EDGE: goldEdge,
    GOOD: scale(goodEdge, [0.1, 0.26, 0.27]),
    GOOD_EDGE: goodEdge,
    LOW: lift(bad, 0.25),
    EMBER: scale(fire, [0.3, 0.07, 0.07]),
    FIRE: lift(fire, 0.02, [0, 0.04, 0]),
    HOT: scale(goldEdge, [1.4, 1.3, 1.5]),
    EPIC: lift(epic, 0.3),
    LEGEND: lift(fire, 0.15, [0, 0.27, 0]),
    PLAIN: lift(plain, 0, [0, 0.05, 0.11]),
  };
  return new Float32Array(PALETTE.flatMap((name) => tones[name]));
}

/**
 * One animated picture on `canvas`. `advance(state, frame, uniforms)` turns the
 * caller's state into shader inputs; `frame.toward` eases a value and
 * `frame.fade` lets a flash die down. Both settle at once with reduced motion.
 */
export function createPart(canvas, options, { source, advance, terrain = null }) {
  if (canvas?.tagName !== "CANVAS") return null;
  const target = canvas.getContext("2d");
  const renderer = target && acquire();
  if (!renderer) return null;
  if (!renderer.supports(source)) {
    release();
    return null;
  }

  const reducedQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const uniforms = {
    time: 0,
    main: new Float32Array(12),
    a: new Float32Array(SLOTS * 4),
    b: new Float32Array(SLOTS * 4),
    palette: readPalette(canvas, options.colors),
  };
  const frame = {
    dt: 0,
    snap: true,
    edge: { x: DESIGN_ASPECT, y: 1 },
    toward: (from, to, rate) => (frame.snap ? to : to + (from - to) * Math.exp(-rate * frame.dt)),
    fade: (value, rate) => (frame.snap || value < 0.004 ? 0 : value * Math.exp(-rate * frame.dt)),
  };
  let lastNow = null;
  let destroyed = false;
  let sizeChecked = false;
  let cssWidth = canvas.clientWidth;
  let cssHeight = canvas.clientHeight;
  const observer = new ResizeObserver(([{ contentRect }]) => {
    cssWidth = contentRect.width;
    cssHeight = contentRect.height;
  });
  observer.observe(canvas);

  function shape() {
    const aspect = (cssWidth || canvas.width) / (cssHeight || canvas.height);
    return { aspect, fit: Math.min(1, aspect / DESIGN_ASPECT) };
  }

  function stopLayoutFollowingPixels() {
    sizeChecked = true;
    const { width, height, clientWidth } = canvas;
    canvas.width = width * 2;
    canvas.height = height * 2;
    if (canvas.clientWidth !== clientWidth) {
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;
    }
    canvas.width = width;
    canvas.height = height;
  }

  function fitCanvas() {
    if (!cssWidth || !cssHeight) return;
    if (!sizeChecked) stopLayoutFollowingPixels();
    const wanted = Math.max(0.25, finite(options.pixelRatio, Math.min(2, Math.max(1.5, devicePixelRatio))));
    const ratio = Math.min(wanted, MAX_SIDE / Math.max(cssWidth, cssHeight));
    const width = Math.max(1, Math.round(cssWidth * ratio));
    const height = Math.max(1, Math.round(cssHeight * ratio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }

  return {
    render(state, now) {
      if (destroyed || !state) return;
      const clock = finite(now, performance.now() / 1000);
      const elapsed = lastNow === null ? Infinity : clock - lastNow;
      const still = options.reducedMotion ?? reducedQuery.matches;
      lastNow = clock;
      frame.snap = still || elapsed < 0 || elapsed > JUMP;
      frame.dt = frame.snap ? 0 : Math.min(elapsed, MAX_STEP);
      uniforms.time = (uniforms.time + frame.dt) % 3600;
      const { aspect, fit } = shape();
      frame.edge = { x: aspect / fit, y: 1 / fit };
      advance(state, frame, uniforms);
      fitCanvas();
      renderer.draw(target, source, uniforms, terrain);
    },
    unitsAt(clientX, clientY) {
      const box = canvas.getBoundingClientRect();
      const { aspect, fit } = shape();
      return {
        x: (((clientX - box.left) / box.width) * 2 - 1) * (aspect / fit),
        y: (1 - ((clientY - box.top) / box.height) * 2) / fit,
      };
    },
    fractionOf({ x, y }) {
      const { aspect, fit } = shape();
      return { x: 0.5 + (x * fit) / aspect / 2, y: 0.5 - (y * fit) / 2 };
    },
    refreshColors() {
      uniforms.palette = readPalette(canvas, options.colors);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      observer.disconnect();
      if (terrain) renderer.dropHeights(terrain.heights);
      release();
    },
  };
}

export function resetFrom(slots, count, make) {
  for (let i = count; i < slots.length; i++) slots[i] = make();
}

export function nearest(points, { x, y }, reach = Infinity) {
  let best = -1;
  let bestDistance = reach;
  points.forEach((point, i) => {
    const distance = Math.hypot(point.x - x, point.y - y);
    if (distance >= bestDistance) return;
    best = i;
    bestDistance = distance;
  });
  return best;
}

export function rowOf(count, spacing) {
  const step = Math.min(spacing, (spacing * Math.floor(2.88 / spacing)) / Math.max(1, count));
  return { step, scale: step / spacing, points: Array.from({ length: count }, (_, i) => ({ x: (i - (count - 1) / 2) * step, y: 0 })) };
}
