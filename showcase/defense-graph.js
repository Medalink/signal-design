import { roles, severities } from "./defense-feed.js";

const TURN = Math.PI * 2;
const HUB = Symbol("hub");
const MAX_PACKETS = 400;
const MAX_NODES = 250;
const MAX_LINKS = 1200;
const AMBIENT_COUNT = 600;
const CLOUD_SIZES = [1.5, 2.3, 3.1, 4.0];
const CLOUD_ALPHAS = [0.24, 0.56, 0.68, 0.4];
const CAM = 3.2;
const SHELL_RADIUS = { sensor: 0.42, host: 0.72, network: 0.72, service: 0.72, external: 1.02 };
const POSTURES = ["clear", "watch", "elevated", "critical"];
const RATE_WINDOW_MS = 10000;
const BIN_MS = 100;
const BIN_COUNT = 101;
const MIN_HUB_VERTS = 6;
const BASE_HUB_RADIUS = 0.19;
const MAX_HUB_SPIKE = 0.42;

function hashString(id) {
  let hash = 2166136261;
  for (const char of id) {
    hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return hash >>> 0;
}

function nodeCoords(id, kind) {
  const h1 = hashString(id);
  const h2 = hashString(id + "\0");
  const theta = (h1 / 4294967296) * TURN;
  const elev = ((h2 / 4294967296) * 2 - 1) * 0.68;
  const ring = Math.cos(elev);
  const r = SHELL_RADIUS[kind] ?? SHELL_RADIUS.host;
  return {
    kind,
    angle: theta,
    x: Math.cos(theta) * ring * r,
    y: Math.sin(elev) * r,
    z: Math.sin(theta) * ring * r,
  };
}

function buildAmbientTargets(count) {
  const targets = {};
  for (const name of POSTURES) targets[name] = new Float32Array(count * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const y = 1 - 2 * t;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    const ux = Math.cos(theta) * ring;
    const uz = Math.sin(theta) * ring;
    const r = 0.50 + (((i * 73) % 100) / 100) * 0.54;
    const o = i * 3;
    targets.clear[o] = ux * r;
    targets.clear[o + 1] = y * r;
    targets.clear[o + 2] = uz * r;

    const discR = 0.42 + (((i * 59) % 100) / 100) * 0.72;
    targets.watch[o] = Math.cos(theta) * discR;
    targets.watch[o + 1] = y * 0.22;
    targets.watch[o + 2] = Math.sin(theta) * discR;

    const major = 0.78;
    const minor = 0.16 + (((i * 41) % 100) / 100) * 0.14;
    const phi = ((i * 29) % 360) * (TURN / 360);
    const tube = major + Math.cos(phi) * minor;
    targets.elevated[o] = Math.cos(theta) * tube;
    targets.elevated[o + 1] = Math.sin(phi) * minor;
    targets.elevated[o + 2] = Math.sin(theta) * tube;

    const coreR = 0.24 + (((i * 73) % 100) / 100) * 0.30;
    targets.critical[o] = ux * coreR;
    targets.critical[o + 1] = y * coreR;
    targets.critical[o + 2] = uz * coreR;
  }
  return { targets };
}

function buildHubGeometry(streamCount) {
  const count = Math.max(MIN_HUB_VERTS, streamCount);
  const dirs = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = count === 1 ? 0 : 1 - (2 * (i + 0.5)) / count;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    dirs.push([Math.cos(theta) * ring, y, Math.sin(theta) * ring]);
  }
  const edgeSet = new Set();
  const edges = [];
  const k = Math.min(4, count - 1);
  for (let i = 0; i < count; i++) {
    const dists = [];
    for (let j = 0; j < count; j++) {
      if (i === j) continue;
      const dx = dirs[i][0] - dirs[j][0];
      const dy = dirs[i][1] - dirs[j][1];
      const dz = dirs[i][2] - dirs[j][2];
      dists.push([dx * dx + dy * dy + dz * dz, j]);
    }
    dists.sort((a, b) => a[0] - b[0]);
    for (let m = 0; m < k; m++) {
      const j = dists[m][1];
      const a = i < j ? i : j;
      const b = i < j ? j : i;
      const key = a * count + b;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edges.push([a, b]);
      }
    }
  }
  return { dirs, edges, ext: new Float32Array(count) };
}

function bumpBins(bins, now) {
  const bucket = Math.floor(now / BIN_MS);
  const i = bucket % BIN_COUNT;
  if (bins[i] && bins[i].bucket > bucket) return;
  if (bins[i]?.bucket !== bucket) bins[i] = { bucket, count: 1 };
  else bins[i].count++;
}

function rateFromBins(bins, now) {
  const start = (now - RATE_WINDOW_MS) / BIN_MS;
  let total = 0;
  for (let i = 0; i < bins.length; i++) {
    const bin = bins[i];
    if (bin && bin.bucket + 1 > start) {
      total += bin.count * Math.min(1, bin.bucket + 1 - start);
    }
  }
  return total / 10;
}

function bumpRate(entry, now) {
  bumpBins(entry.bins, now);
  entry.dirty = true;
}

function readRate(entry, now) {
  const bucket = Math.floor(now / BIN_MS);
  if (entry.dirty || (entry.bucket !== bucket && entry.rate > 0)) {
    entry.rate = rateFromBins(entry.bins, now);
    entry.bucket = bucket;
    entry.dirty = false;
  }
  return entry.rate;
}

function createColorConverter() {
  const sample = document.createElement("canvas");
  sample.width = 1;
  sample.height = 1;
  const sctx = sample.getContext("2d", { willReadFrequently: true });
  return (raw, fallback) => {
    if (!raw || !sctx) return fallback;
    sctx.clearRect(0, 0, 1, 1);
    sctx.fillStyle = raw;
    sctx.fillRect(0, 0, 1, 1);
    const d = sctx.getImageData(0, 0, 1, 1).data;
    return `rgb(${d[0]}, ${d[1]}, ${d[2]})`;
  };
}

function pruneMap(map, cap, keep) {
  for (const key of map.keys()) {
    if (!keep(key)) map.delete(key);
  }
  while (map.size > cap) map.delete(map.keys().next().value);
}

export function mountGraph(canvas, { onSelect, onFocus, onView, paused = () => false }) {
  const ctx = canvas.getContext("2d");
  const toRgb = createColorConverter();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const scheme = matchMedia("(prefers-color-scheme: dark)");
  const controller = new AbortController();
  const { signal } = controller;

  const ambient = buildAmbientTargets(AMBIENT_COUNT);
  const ambientFrom = new Float32Array(ambient.targets.clear);
  const ambientCurr = new Float32Array(ambient.targets.clear);
  const ambientBuckets = [[], [], [], []];
  let morphStart = 0;

  let width = 1;
  let height = 1;
  let radius = 1;
  let cx = 0;
  let cy = 0;
  let ink = {};
  let fontData = "sans-serif";
  let fontSpec = "500 14px sans-serif";
  const labelWidths = new Map();
  let morphMs = 0;
  let hopMs = 0;
  let haloMs = 0;
  let frame = 0;
  let lastTime = 0;
  let lastDraw = 0;
  let wasPaused = false;
  let destroyed = false;

  let yaw = 1.95;
  let pitch = 0.31;
  let lastAz = null;
  let lastEl = null;
  let drag = null;
  let draggedClick = false;

  let nodes = new Map();
  let links = [];
  let streamIds = [];
  let streamSet = new Set();
  let streamRates = new Map();
  let hub = buildHubGeometry(0);
  let selected = null;
  let cursor = null;
  let posture = "clear";
  let chips = [];

  const posCache = new Map();
  const activity = new Map();
  const linkFlow = new Map();
  let linkFlowCount = 0;
  const packets = [];
  const projected = new Map();
  let lastSorted = [];
  const hubFlash = { at: -Infinity, level: 0 };

  function emitView() {
    if (!onView) return;
    const az = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360;
    const el = Math.round((pitch * 180) / Math.PI);
    if (az !== lastAz || el !== lastEl) {
      lastAz = az;
      lastEl = el;
      onView({ az, el });
    }
  }

  function readTheme() {
    const css = getComputedStyle(canvas);
    const token = (name) => css.getPropertyValue("--sd-" + name).trim();
    const parseMs = (name) => {
      const raw = token(name);
      const val = parseFloat(raw);
      return Number.isFinite(val) ? (raw.endsWith("s") && !raw.endsWith("ms") ? val * 1000 : val) : 0;
    };
    const fallback = css.color;
    const names = [
      "fg", "fg-muted", "fg-subtle", "tone-0", "tone-1", "tone-3",
      "line", "line-strong", "accent", "success", "warning", "danger", "pending",
      ...Object.values(roles),
    ];
    ink = {};
    for (const key of new Set(names)) {
      ink[key] = toRgb(token(key), fallback);
    }
    fontData = token("font-data") || token("font-sans") || "sans-serif";
    fontSpec = "500 14px " + fontData;
    labelWidths.clear();
    morphMs = parseMs("motion-move") * 6;
    hopMs = parseMs("motion-enter") * 2.5;
    haloMs = parseMs("motion-glow-flash") * 4;
    schedule();
  }

  function resize() {
    const scale = Math.min(2, devicePixelRatio || 1);
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    cx = width * 0.5;
    cy = height * 0.5;
    radius = Math.min(width, height) * (0.43 / SHELL_RADIUS.external);
    readTheme();
  }

  function projectPoint(x, y, z, sinY, cosY, sinP, cosP) {
    const rx = x * cosY - z * sinY;
    const rz = x * sinY + z * cosY;
    const ry = y * cosP - rz * sinP;
    const fz = y * sinP + rz * cosP;
    const scale = CAM / Math.max(0.85, CAM - fz);
    return {
      sx: cx + rx * radius * scale,
      sy: cy - ry * radius * scale,
      z: fz,
      scale,
    };
  }

  function ensureActivity(id) {
    let entry = activity.get(id);
    if (!entry) {
      entry = { bins: [], times: [], at: -Infinity, count: 0, bucket: -1, rate: 0, dirty: false };
      activity.set(id, entry);
      if (activity.size > MAX_NODES) activity.delete(activity.keys().next().value);
    }
    return entry;
  }

  function getLinkFlow(from, to) {
    return linkFlow.get(from)?.get(to);
  }

  function ensureLinkFlow(from, to) {
    let inner = linkFlow.get(from);
    if (!inner) {
      inner = new Map();
      linkFlow.set(from, inner);
    }
    let entry = inner.get(to);
    if (!entry) {
      entry = { bins: [], bucket: -1, rate: 0, dirty: false };
      inner.set(to, entry);
      linkFlowCount++;
      while (linkFlowCount > MAX_LINKS) {
        const oldestFrom = linkFlow.keys().next().value;
        const oldestInner = linkFlow.get(oldestFrom);
        const oldestTo = oldestInner.keys().next().value;
        oldestInner.delete(oldestTo);
        linkFlowCount--;
        if (!oldestInner.size) linkFlow.delete(oldestFrom);
      }
    }
    return entry;
  }

  function pruneLinkFlow(keepNode) {
    for (const [from, inner] of linkFlow) {
      if (!keepNode(from)) {
        linkFlowCount -= inner.size;
        linkFlow.delete(from);
        continue;
      }
      for (const to of inner.keys()) {
        if (!keepNode(to)) {
          inner.delete(to);
          linkFlowCount--;
        }
      }
      if (!inner.size) linkFlow.delete(from);
    }
  }

  function schedule() {
    if (destroyed || document.hidden || frame) return;
    frame = requestAnimationFrame(draw);
  }

  function resolvePos(node) {
    let pos = posCache.get(node.id);
    if (!pos || pos.kind !== node.kind) {
      pos = nodeCoords(node.id, node.kind);
      posCache.set(node.id, pos);
      if (posCache.size > MAX_NODES) posCache.delete(posCache.keys().next().value);
    }
    return pos;
  }

  function updateAmbient(now) {
    const target = ambient.targets[posture];
    const u = reduced.matches || morphMs <= 0
      ? 1
      : Math.max(0, Math.min(1, (now - morphStart) / morphMs));
    const eased = 1 - (1 - u) ** 3;
    for (let i = 0; i < ambientCurr.length; i++) {
      ambientCurr[i] = ambientFrom[i] + (target[i] - ambientFrom[i]) * eased;
    }
    return u < 1;
  }

  function drawBackdrop(postColor, sinY, cosY, sinP, cosP) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = ink["fg-subtle"];
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.moveTo(0, cy + 0.5);
    ctx.lineTo(width, cy + 0.5);
    ctx.moveTo(cx + 0.5, 0);
    ctx.lineTo(cx + 0.5, height);
    ctx.stroke();

    ctx.strokeStyle = ink["fg-muted"];
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    for (const r of [0.42, 0.72, 1.02]) {
      const rr = radius * r;
      ctx.moveTo(cx + rr, cy);
      ctx.arc(cx, cy, rr, 0, TURN);
    }
    ctx.stroke();

    ctx.strokeStyle = postColor;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * TURN;
      const p = projectPoint(Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02, sinY, cosY, sinP, cosP);
      if (i === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.stroke();

    const m = 12;
    const arm = 14;
    ctx.strokeStyle = ink["fg-muted"];
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(m, m + arm); ctx.lineTo(m, m); ctx.lineTo(m + arm, m);
    ctx.moveTo(width - m - arm, m); ctx.lineTo(width - m, m); ctx.lineTo(width - m, m + arm);
    ctx.moveTo(m, height - m - arm); ctx.lineTo(m, height - m); ctx.lineTo(m + arm, height - m);
    ctx.moveTo(width - m - arm, height - m); ctx.lineTo(width - m, height - m); ctx.lineTo(width - m, height - m - arm);
    ctx.stroke();
  }

  function drawAmbient(postColor, now, sinY, cosY, sinP, cosP) {
    const tremble = posture === "critical" && !reduced.matches;
    const zRange = posture === "critical" ? 0.54 : 1.04;
    const sizeScale = Math.max(0.75, Math.min(1.25, radius / 227));
    for (let b = 0; b < 4; b++) ambientBuckets[b].length = 0;
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      const o = i * 3;
      let x = ambientCurr[o];
      let y = ambientCurr[o + 1];
      let z = ambientCurr[o + 2];
      if (tremble) {
        const t = now * 0.017 + i * 1.7;
        x += Math.sin(t) * 0.028;
        y += Math.cos(t * 1.3) * 0.028;
        z += Math.sin(t * 0.9 + 1) * 0.028;
      }
      const p = projectPoint(x, y, z, sinY, cosY, sinP, cosP);
      const depth = (p.z + zRange) / (zRange * 2);
      const bucket = depth < 0.25 ? 0 : depth < 0.52 ? 1 : depth < 0.78 ? 2 : 3;
      ambientBuckets[bucket].push(p.sx, p.sy);
    }
    ctx.fillStyle = postColor;
    for (let b = 0; b < 4; b++) {
      const list = ambientBuckets[b];
      if (!list.length) continue;
      const size = CLOUD_SIZES[b] * sizeScale;
      const half = size * 0.5;
      ctx.globalAlpha = CLOUD_ALPHAS[b];
      ctx.beginPath();
      for (let i = 0; i < list.length; i += 2) {
        ctx.rect(list[i] - half, list[i + 1] - half, size, size);
      }
      ctx.fill();
    }
  }

  function drawHub(postColor, now, dt) {
    const hSinY = Math.sin(yaw * 1.08 + 0.25);
    const hCosY = Math.cos(yaw * 1.08 + 0.25);
    const hSinP = Math.sin(pitch * 1.05 + 0.15);
    const hCosP = Math.cos(pitch * 1.05 + 0.15);
    const smooth = reduced.matches ? 1 : Math.min(1, dt * 8);
    const verts = [];
    for (let i = 0; i < hub.dirs.length; i++) {
      const sid = i < streamIds.length ? streamIds[i] : null;
      const r = sid ? (streamRates.get(sid) ?? 0) : 0;
      const targetExt = Math.min(MAX_HUB_SPIKE, Math.log1p(r) * 0.14);
      hub.ext[i] += (targetExt - hub.ext[i]) * smooth;
      const len = BASE_HUB_RADIUS + hub.ext[i];
      const d = hub.dirs[i];
      verts.push(projectPoint(d[0] * len, d[1] * len, d[2] * len, hSinY, hCosY, hSinP, hCosP));
    }

    const flashAge = now - hubFlash.at;
    if (haloMs > 0 && flashAge >= 0 && flashAge < haloMs && !reduced.matches) {
      const p = flashAge / haloMs;
      ctx.strokeStyle = ink[roles[posture]];
      ctx.globalAlpha = (1 - p) * 0.55;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * (BASE_HUB_RADIUS + p * 0.22), 0, TURN);
      ctx.stroke();
    }

    ctx.fillStyle = postColor;
    ctx.globalAlpha = 0.08;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * BASE_HUB_RADIUS * 0.85, 0, TURN);
    ctx.fill();

    ctx.strokeStyle = postColor;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = 0; i < hub.edges.length; i++) {
      const [a, b] = hub.edges[i];
      ctx.moveTo(verts[a].sx, verts[a].sy);
      ctx.lineTo(verts[b].sx, verts[b].sy);
    }
    ctx.stroke();

    ctx.fillStyle = postColor;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    for (let i = 0; i < verts.length; i++) {
      const sz = hub.ext[i] > 0.04 ? 5 : 3.5;
      ctx.rect(verts[i].sx - sz * 0.5, verts[i].sy - sz * 0.5, sz, sz);
    }
    ctx.fill();
    ctx.fillRect(cx - 3.5, cy - 3.5, 7, 7);
  }

  function measureCached(text) {
    let w = labelWidths.get(text);
    if (w === undefined) {
      w = ctx.measureText(text).width;
      if (labelWidths.size >= MAX_NODES * 2) labelWidths.delete(labelWidths.keys().next().value);
      labelWidths.set(text, w);
    }
    return w;
  }

  function drawLabels(sorted, postColor) {
    chips = [];
    const maxChips = width < 520 ? 6 : 14;
    const picked = [];
    const pickedPri = [];
    const pickedAngle = [];
    for (let i = 0; i < sorted.length; i++) {
      const item = sorted[i];
      const isPinned = item.node.id === cursor || item.node.id === selected;
      if (!isPinned && item.z < -0.25) continue;
      const pri = item.node.id === cursor ? Infinity : item.node.id === selected ? 1e9 : item.rate * 10 + item.sevRank * 4 + item.z * 2;
      if (picked.length === maxChips) {
        const lastIdx = maxChips - 1;
        if (pri < pickedPri[lastIdx] || (pri === pickedPri[lastIdx] && item.angle >= pickedAngle[lastIdx])) continue;
      }
      let pos = picked.length < maxChips ? picked.length : maxChips - 1;
      while (pos > 0 && (pri > pickedPri[pos - 1] || (pri === pickedPri[pos - 1] && item.angle < pickedAngle[pos - 1]))) {
        picked[pos] = picked[pos - 1];
        pickedPri[pos] = pickedPri[pos - 1];
        pickedAngle[pos] = pickedAngle[pos - 1];
        pos--;
      }
      picked[pos] = item;
      pickedPri[pos] = pri;
      pickedAngle[pos] = item.angle;
    }

    if (ctx.font !== fontSpec) ctx.font = fontSpec;
    const chipH = 26;
    const padX = 10;
    const marginX = 12;
    const minY = 20;
    const maxY = height - 20;
    const sideSpace = Math.max(0, Math.floor(cx - 28 - marginX - padX * 2));
    const maxText = Math.max(24, Math.min(164, width * 0.34, sideSpace || width - marginX * 2 - padX * 2));

    const left = [];
    const right = [];
    for (const item of picked) {
      if (item.sx < cx) left.push(item);
      else right.push(item);
    }

    const gap = 6;
    const findChipSlot = (desiredY, placed) => {
      const fits = (y) => {
        if (y < minY || y + chipH > maxY) return false;
        for (let i = 0; i < placed.length; i++) {
          const [py0, py1] = placed[i];
          if (y + chipH + gap > py0 && y < py1 + gap) return false;
        }
        return true;
      };
      if (fits(desiredY)) return desiredY;
      let best = null;
      let bestDist = Infinity;
      const consider = (y) => {
        if (!fits(y)) return;
        const d = Math.abs(y - desiredY);
        if (d < bestDist) {
          bestDist = d;
          best = y;
        }
      };
      consider(minY);
      consider(maxY - chipH);
      for (let i = 0; i < placed.length; i++) {
        consider(placed[i][0] - gap - chipH);
        consider(placed[i][1] + gap);
      }
      return best;
    };

    const placeSide = (items, isRight) => {
      const pinned = [];
      const others = [];
      for (const item of items) {
        if (item.node.id === cursor || item.node.id === selected) pinned.push(item);
        else others.push(item);
      }
      pinned.sort((a, b) => (a.node.id === cursor ? -1 : b.node.id === cursor ? 1 : 0));
      others.sort((a, b) => a.sy - b.sy);
      const placed = [];
      for (const item of [...pinned, ...others]) {
        let label = item.node.label || item.node.id;
        let tw = measureCached(label);
        if (tw > maxText) {
          label = label.slice(0, 26);
          while (label && measureCached(label + "…") > maxText) label = label.slice(0, -1);
          label += "…";
          tw = measureCached(label);
        }
        const w = Math.min(Math.ceil(tw) + padX * 2, Math.max(0, width - marginX * 2));
        const desiredY = Math.max(minY, Math.min(maxY - chipH, item.sy - chipH * 0.5));
        const y = findChipSlot(desiredY, placed);
        if (y === null) continue;
        placed.push([y, y + chipH]);
        const rawX = isRight
          ? Math.max(cx + 28, item.sx + 28)
          : Math.min(cx - 28 - w, item.sx - 28 - w);
        const x = Math.max(marginX, Math.min(width - marginX - w, rawX));
        chips.push({ node: item.node, label, x, y, w, h: chipH, sx: item.sx, sy: item.sy, isRight, sevColor: item.sevColor, hasAlert: item.sevRank >= 2, marked: item.marked });
      }
    };
    placeSide(left, false);
    placeSide(right, true);

    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.strokeStyle = ink["fg-muted"];
    ctx.globalAlpha = 0.55;
    for (const c of chips) {
      const ax = c.isRight ? c.x : c.x + c.w;
      const ay = c.y + c.h * 0.5;
      const elbow = c.isRight ? ax - 10 : ax + 10;
      ctx.moveTo(c.sx, c.sy);
      ctx.lineTo(elbow, ay);
      ctx.lineTo(ax, ay);
    }
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (const c of chips) {
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = ink["tone-3"];
      ctx.fillRect(c.x, c.y, c.w, c.h);

      ctx.globalAlpha = 1;
      ctx.fillStyle = c.hasAlert ? c.sevColor : postColor;
      ctx.fillRect(c.x, c.y, 2, c.h);

      if (c.marked) {
        ctx.strokeStyle = c.node.id === cursor ? ink.fg : ink.accent;
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      }

      ctx.fillStyle = ink.fg;
      ctx.fillText(c.label, c.x + padX, c.y + c.h * 0.5 + 0.5);
    }
  }

  function dropExpiredPackets(now) {
    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i];
      const totalMs = (p.hops.length - p.seg) * hopMs;
      if (hopMs <= 0 || now - p.segStart >= totalMs) {
        packets.splice(i, 1);
      } else {
        while (p.seg < p.hops.length && now - p.segStart >= hopMs) {
          p.seg++;
          p.segStart += hopMs;
        }
        if (p.seg >= p.hops.length) packets.splice(i, 1);
      }
    }
  }

  function advancePackets(now) {
    if (hopMs <= 0) {
      for (let i = packets.length - 1; i >= 0; i--) {
        const p = packets[i];
        for (let s = p.seg; s < p.hops.length; s++) {
          const landed = p.hops[s][1];
          if (landed === HUB) {
            if (now - hubFlash.at > haloMs * 0.4 || p.level >= hubFlash.level) {
              hubFlash.at = now;
              hubFlash.level = p.level;
            }
          } else if (nodes.has(landed)) {
            const entry = ensureActivity(landed);
            entry.times[p.level] = entry.at = now;
          }
        }
        packets.splice(i, 1);
      }
      return;
    }
    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i];
      while (p.seg < p.hops.length && now - p.segStart >= hopMs) {
        const landed = p.hops[p.seg][1];
        if (landed === HUB) {
          if (now - hubFlash.at > haloMs * 0.4 || p.level >= hubFlash.level) {
            hubFlash.at = now;
            hubFlash.level = p.level;
          }
        } else if (nodes.has(landed)) {
          const entry = ensureActivity(landed);
          entry.times[p.level] = entry.at = now;
        }
        p.seg++;
        p.segStart += hopMs;
      }
      if (p.seg >= p.hops.length) packets.splice(i, 1);
    }
  }

  function draw(rawTime) {
    frame = 0;
    if (destroyed || document.hidden) return;
    const isPaused = paused();
    if (wasPaused && !isPaused) dropExpiredPackets(rawTime);
    wasPaused = isPaused;
    const now = isPaused && lastDraw ? lastDraw : rawTime;
    const dt = lastTime && !isPaused ? Math.min(0.05, Math.max(0, (now - lastTime) / 1000)) : 0;
    lastTime = isPaused ? lastTime : rawTime;
    lastDraw = now;

    if (!isPaused && !reduced.matches && !drag) {
      yaw += dt * 0.14;
      emitView();
    }

    const postColor = ink[roles[posture]];
    const tones = [postColor, ink.accent, ink.warning, ink.danger, ink.danger];
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const sinP = Math.sin(pitch);
    const cosP = Math.cos(pitch);

    updateAmbient(now);
    ctx.clearRect(0, 0, width, height);
    drawBackdrop(postColor, sinY, cosY, sinP, cosP);
    drawAmbient(postColor, now, sinY, cosY, sinP, cosP);

    projected.clear();
    const sorted = [];
    for (const node of nodes.values()) {
      const pos = resolvePos(node);
      const p = projectPoint(pos.x, pos.y, pos.z, sinY, cosY, sinP, cosP);
      const entry = activity.get(node.id);
      const r = entry ? readRate(entry, now) : 0;
      const haloAge = entry ? now - entry.at : Infinity;
      const haloActive = haloMs > 0 && haloAge >= 0 && haloAge < haloMs;
      const recentLevel = entry ? entry.times.findLastIndex((at) => at !== undefined && now - at < haloMs) : -1;
      const sevRank = Math.max(severities.indexOf(node.state), recentLevel);
      const item = {
        node,
        angle: pos.angle,
        sx: p.sx,
        sy: p.sy,
        z: p.z,
        scale: p.scale,
        rate: r,
        sevRank,
        sevColor: sevRank > 0 ? tones[sevRank] : postColor,
        haloAge,
        haloActive,
        marked: node.id === selected || node.id === cursor,
      };
      projected.set(node.id, item);
      sorted.push(item);
    }

    ctx.strokeStyle = postColor;
    for (const item of sorted) {
      if (streamSet.has(item.node.id) || (streamIds.length === 0 && item.node.kind === "sensor")) {
        const r = streamRates.get(item.node.id) ?? 0;
        const boost = Math.min(1, r / 18);
        ctx.lineWidth = r > 0 ? 1.2 + boost * 1.8 : 1;
        ctx.globalAlpha = r > 0 ? (selected ? 0.24 : 0.46 + boost * 0.44) : (selected ? 0.08 : 0.16);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(item.sx, item.sy);
        ctx.stroke();
      }
    }

    const activeLinks = [];
    const baseLinkBuckets = new Map();
    for (const { from, to, state } of links) {
      const a = projected.get(from);
      const b = projected.get(to);
      if (!a || !b) continue;
      const flowEntry = getLinkFlow(from, to);
      const flow = flowEntry ? readRate(flowEntry, now) : 0;
      const isSelected = selected && (selected === from || selected === to);
      if (isSelected || flow > 0) {
        activeLinks.push({ a, b, state, flow, isSelected });
      } else {
        const stroke = state && state !== "info" ? tones[severities.indexOf(state)] : ink["fg-muted"];
        let list = baseLinkBuckets.get(stroke);
        if (!list) {
          list = [];
          baseLinkBuckets.set(stroke, list);
        }
        list.push(a.sx, a.sy, b.sx, b.sy);
      }
    }
    ctx.lineWidth = 1;
    ctx.globalAlpha = selected ? 0.06 : 0.14;
    for (const [color, segs] of baseLinkBuckets) {
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let i = 0; i < segs.length; i += 4) {
        ctx.moveTo(segs[i], segs[i + 1]);
        ctx.lineTo(segs[i + 2], segs[i + 3]);
      }
      ctx.stroke();
    }
    for (const { a, b, state, flow, isSelected } of activeLinks) {
      const boost = Math.min(1, flow / 18);
      ctx.lineWidth = isSelected ? 2 : 1.2 + boost * 2;
      ctx.globalAlpha = isSelected ? 0.94 : 0.5 + boost * 0.44;
      ctx.strokeStyle = isSelected ? ink.accent : (state && state !== "info" ? tones[severities.indexOf(state)] : postColor);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }

    drawHub(postColor, now, dt);

    if (!isPaused) advancePackets(now);
    if (!reduced.matches && hopMs > 0 && packets.length) {
      const trails = new Map();
      const heads = new Map();
      for (let i = 0; i < packets.length; i++) {
        const p = packets[i];
        const [fromId, toId] = p.hops[p.seg];
        const a = fromId === HUB ? { sx: cx, sy: cy, scale: 1 } : projected.get(fromId);
        const b = toId === HUB ? { sx: cx, sy: cy, scale: 1 } : projected.get(toId);
        if (!a || !b) continue;
        const t = Math.max(0, Math.min(1, (now - p.segStart) / hopMs));
        const t0 = Math.max(0, t - 0.06);
        const x1 = a.sx + (b.sx - a.sx) * t;
        const y1 = a.sy + (b.sy - a.sy) * t;
        const x0 = a.sx + (b.sx - a.sx) * t0;
        const y0 = a.sy + (b.sy - a.sy) * t0;
        const color = tones[p.level] ?? postColor;
        const sz = 5.5 * (0.75 + (a.scale + (b.scale - a.scale) * t) * 0.28);

        let tl = trails.get(color);
        if (!tl) { tl = []; trails.set(color, tl); }
        tl.push(x0, y0, x1, y1);
        let hl = heads.get(color);
        if (!hl) { hl = []; heads.set(color, hl); }
        hl.push(x1 - sz * 0.5, y1 - sz * 0.5, sz);
      }
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.85;
      for (const [color, segs] of trails) {
        ctx.strokeStyle = color;
        ctx.beginPath();
        for (let i = 0; i < segs.length; i += 4) {
          ctx.moveTo(segs[i], segs[i + 1]);
          ctx.lineTo(segs[i + 2], segs[i + 3]);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const [color, rects] of heads) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < rects.length; i += 3) {
          ctx.rect(rects[i], rects[i + 1], rects[i + 2], rects[i + 2]);
        }
        ctx.fill();
      }
    }

    sorted.sort((a, b) => a.z - b.z);
    lastSorted = sorted;
    for (const item of sorted) {
      const base = item.node.kind === "sensor" ? 7 : item.node.kind === "external" ? 6 : 7.5;
      const rateScale = 1 + Math.min(0.9, Math.log1p(item.rate) * 0.26);
      const size = base * (0.68 + item.scale * 0.34) * rateScale;
      const depthAlpha = Math.max(0.38, Math.min(1, 0.5 + (item.z + 1) * 0.26));

      item.hitHalf = (size + 3) * 0.5;
      if (item.haloActive) {
        const u = reduced.matches || haloMs <= 0 ? 0.35 : item.haloAge / haloMs;
        const hSize = size + 8 + u * 16;
        ctx.globalAlpha = (1 - u) * 0.72;
        ctx.strokeStyle = item.sevColor;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(item.sx - hSize * 0.5, item.sy - hSize * 0.5, hSize, hSize);
      }

      ctx.globalAlpha = depthAlpha;
      ctx.fillStyle = ink["tone-0"];
      ctx.fillRect(item.sx - (size + 3) * 0.5, item.sy - (size + 3) * 0.5, size + 3, size + 3);
      ctx.fillStyle = item.marked ? ink.accent : (item.sevRank > 0 ? item.sevColor : ink.fg);
      ctx.fillRect(item.sx - size * 0.5, item.sy - size * 0.5, size, size);

      if (item.marked) {
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = item.node.id === cursor ? ink.fg : ink.accent;
        const mSize = size + 8;
        const mx = Math.max(2, Math.min(width - mSize - 2, item.sx - mSize * 0.5));
        const my = Math.max(2, Math.min(height - mSize - 2, item.sy - mSize * 0.5));
        ctx.strokeRect(mx, my, mSize, mSize);
      }
    }

    drawLabels(sorted, postColor);
    ctx.globalAlpha = 1;

    if (!isPaused && !reduced.matches) schedule();
  }

  function choose(id) {
    selected = id && id === selected ? null : id;
    onSelect?.(nodes.get(selected));
    schedule();
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch, moved: false };
    draggedClick = false;
    canvas.setPointerCapture?.(e.pointerId);
  }, { signal });

  canvas.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true;
    if (drag.moved) {
      yaw = drag.yaw + dx * 0.008;
      pitch = Math.max(-1.25, Math.min(1.25, drag.pitch + dy * 0.008));
      emitView();
      schedule();
    }
  }, { signal });

  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    draggedClick = e.type === "pointerup" && drag.moved;
    drag = null;
    canvas.releasePointerCapture?.(e.pointerId);
  };
  canvas.addEventListener("pointerup", endDrag, { signal });
  canvas.addEventListener("pointercancel", endDrag, { signal });

  canvas.addEventListener("click", (e) => {
    if (draggedClick) {
      draggedClick = false;
      return;
    }
    const x = e.offsetX;
    const y = e.offsetY;
    let chip = null;
    for (let i = chips.length - 1; i >= 0; i--) {
      const c = chips[i];
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) {
        chip = c;
        break;
      }
    }
    let hit = null;
    if (!chip) {
      for (let i = lastSorted.length - 1; i >= 0; i--) {
        const item = lastSorted[i];
        const half = item.hitHalf ?? 6;
        if (Math.abs(x - item.sx) <= half && Math.abs(y - item.sy) <= half) {
          hit = item.node;
          break;
        }
      }
      if (!hit) {
        let bestDist = 22;
        for (let i = lastSorted.length - 1; i >= 0; i--) {
          const item = lastSorted[i];
          const d = Math.hypot(item.sx - x, item.sy - y);
          if (d < bestDist) {
            bestDist = d;
            hit = item.node;
          }
        }
      }
    }
    cursor = null;
    choose(chip?.node.id ?? hit?.id ?? null);
  }, { signal });

  canvas.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      cursor = null;
      choose(null);
      return;
    }
    if (e.key === "Enter" && cursor) {
      choose(cursor);
      return;
    }
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    if (e.shiftKey) {
      if (e.key === "ArrowLeft") yaw -= 0.15;
      else if (e.key === "ArrowRight") yaw += 0.15;
      else if (e.key === "ArrowUp") pitch = Math.min(1.25, pitch + 0.12);
      else if (e.key === "ArrowDown") pitch = Math.max(-1.25, pitch - 0.12);
      emitView();
      schedule();
      return;
    }
    if (!nodes.size) return;
    const ordered = [...nodes.values()].sort((a, b) => resolvePos(a).angle - resolvePos(b).angle || a.id.localeCompare(b.id));
    const idx = ordered.findIndex((n) => n.id === (cursor ?? selected));
    const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    cursor = ordered[(idx + step + ordered.length) % ordered.length].id;
    onFocus?.(nodes.get(cursor).label || nodes.get(cursor).id);
    schedule();
  }, { signal });

  canvas.addEventListener("blur", () => {
    cursor = null;
    schedule();
  }, { signal });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      return;
    }
    const now = performance.now();
    lastTime = now;
    dropExpiredPackets(now);
    schedule();
  }, { signal });

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  const themeObserver = new MutationObserver(readTheme);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  document.addEventListener("sd:theme", readTheme, { signal });
  document.fonts?.addEventListener?.("loadingdone", () => {
    labelWidths.clear();
    schedule();
  }, { signal });
  scheme.addEventListener("change", readTheme, { signal });
  reduced.addEventListener("change", () => {
    if (reduced.matches) {
      packets.length = 0;
      ambientFrom.set(ambient.targets[posture]);
      ambientCurr.set(ambient.targets[posture]);
    }
    schedule();
  }, { signal });

  resize();
  emitView();

  return {
    reset() {
      if (destroyed) return;
      nodes = new Map();
      links = [];
      streamIds = [];
      streamSet = new Set();
      streamRates = new Map();
      hub = buildHubGeometry(0);
      selected = null;
      cursor = null;
      posture = "clear";
      ambientFrom.set(ambient.targets.clear);
      ambientCurr.set(ambient.targets.clear);
      morphStart = 0;
      chips = [];
      posCache.clear();
      activity.clear();
      linkFlow.clear();
      linkFlowCount = 0;
      packets.length = 0;
      wasPaused = false;
      projected.clear();
      lastSorted = [];
      labelWidths.clear();
      hubFlash.at = -Infinity;
      hubFlash.level = 0;
      schedule();
    },
    setScene(scene) {
      if (destroyed || !scene) return;
      nodes = new Map(scene.nodes.map((n) => [n.id, n]));
      links = scene.links;
      selected = scene.selected ?? null;
      const nextStreams = Array.isArray(scene.streams)
        ? scene.streams.slice().sort()
        : [...nodes.values()].filter((n) => n.kind === "sensor").map((n) => n.id).sort();
      if (nextStreams.length !== streamIds.length || nextStreams.some((id, i) => id !== streamIds[i])) {
        const prevCount = hub.dirs.length;
        streamIds = nextStreams;
        streamSet = new Set(nextStreams);
        if (Math.max(MIN_HUB_VERTS, streamIds.length) !== prevCount) {
          hub = buildHubGeometry(streamIds.length);
        }
      }
      if (scene.streamRates instanceof Map) {
        streamRates = new Map(scene.streamRates);
      } else if (scene.streamRates && typeof scene.streamRates === "object") {
        streamRates = new Map(Object.entries(scene.streamRates));
      }
      const keepNode = (id) => nodes.has(id);
      pruneMap(posCache, MAX_NODES, keepNode);
      pruneMap(activity, MAX_NODES, keepNode);
      pruneLinkFlow(keepNode);
      if (cursor && !nodes.has(cursor)) cursor = null;
      schedule();
    },
    pulse(path, severity, arrivedAt = performance.now()) {
      if (destroyed || paused() || document.hidden || !Array.isArray(path) || !path.length) return;
      const now = performance.now();
      const age = Math.max(0, now - arrivedAt);
      const level = Math.max(0, severities.indexOf(severity));
      const collapsed = [];
      for (const id of path) {
        if (id && collapsed[collapsed.length - 1] !== id) collapsed.push(id);
      }
      if (!collapsed.length) return;
      let best = [];
      let run = [];
      for (let i = 0; i < collapsed.length - 1; i++) {
        const from = collapsed[i];
        const to = collapsed[i + 1];
        if (nodes.has(from) && nodes.has(to)) {
          run.push([from, to]);
          if (run.length >= best.length) best = run;
        } else {
          run = [];
        }
      }
      const last = collapsed[collapsed.length - 1];
      if (last && nodes.has(last)) {
        run.push([last, HUB]);
        if (run.length >= best.length) best = run;
      }
      const hops = best;
      if (!hops.length) return;
      if (age <= RATE_WINDOW_MS) {
        const touched = new Set();
        for (const [from, to] of hops) {
          touched.add(from);
          if (to !== HUB) {
            touched.add(to);
            bumpRate(ensureLinkFlow(from, to), arrivedAt);
          }
        }
        for (const id of touched) {
          const entry = ensureActivity(id);
          bumpRate(entry, arrivedAt);
          if (arrivedAt > (entry.times[level] ?? -Infinity)) entry.times[level] = arrivedAt;
          if (arrivedAt > entry.at) entry.at = arrivedAt;
          entry.count++;
        }
      }
      if (hopMs <= 0) {
        if (age <= RATE_WINDOW_MS) {
          hubFlash.at = arrivedAt;
          hubFlash.level = level;
        }
        schedule();
        return;
      }
      const travelMs = hops.length * hopMs;
      if (age > travelMs) return;
      if (reduced.matches) {
        hubFlash.at = arrivedAt;
        hubFlash.level = level;
        schedule();
        return;
      }
      if (packets.length < MAX_PACKETS) {
        const seg = Math.min(hops.length - 1, Math.floor(age / hopMs));
        packets.push({ hops, seg, segStart: arrivedAt + seg * hopMs, level });
      }
      schedule();
    },
    setPosture(level) {
      if (destroyed || !POSTURES.includes(level) || posture === level) return;
      ambientFrom.set(ambientCurr);
      posture = level;
      morphStart = performance.now();
      if (reduced.matches) {
        ambientFrom.set(ambient.targets[posture]);
        ambientCurr.set(ambient.targets[posture]);
      }
      schedule();
    },
    destroy() {
      destroyed = true;
      if (frame) cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      controller.abort();
    },
  };
}
