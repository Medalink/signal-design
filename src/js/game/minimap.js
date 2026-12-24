import { createMapColorParser, drawContourTerrain, mixRgb, readMapPalette, rgba } from "./terrain.js";

import { TWO_PI, clamp, drawTriangle, readFontStack, reducedMotion, setText, toneRgb } from "./map-shared.js";

export function mountMinimap(canvas, options = {}) {
  const ctx = canvas.getContext("2d");
  const parseColor = createMapColorParser();
  const tileCanvas = document.createElement("canvas");

  const minZoom = options.minZoom ?? 0.5;
  const maxZoom = options.maxZoom ?? 2.8;
  const baseSpan = options.baseSpan ?? 68;
  const seed = options.seed ?? 42;
  const arenaRadius = options.arenaRadius ?? 0;
  const gridSpacing = options.gridSpacing ?? 0;

  let zoom = clamp(options.zoom ?? 1, minZoom, maxZoom);
  let northLock = options.northLock !== false;
  let width = 220;
  let height = 220;
  let dpr = 1;
  let lastNow = 0;
  let lastCenterX = 0;
  let lastCenterY = 0;
  let lastArenaRadius = arenaRadius;
  let destroyed = false;
  let palette = readMapPalette(canvas, parseColor);

  const localPings = [];
  const cache = {
    valid: false,
    seed: null,
    zoom: 0,
    size: 0,
    dpr: 0,
    arenaRadius: -1,
    anchorX: 0,
    anchorY: 0,
    worldSpan: 0,
    themeSig: "",
  };
  const metrics = {
    terrainBuilds: 0,
    frameDraws: 0,
    lastFrameMs: 0,
    totalFrameMs: 0,
  };

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    width = Math.max(80, Math.round(rect.width || canvas.clientWidth || 220));
    height = Math.max(80, Math.round(rect.height || canvas.clientHeight || 220));
    const pw = Math.round(width * dpr);
    const ph = Math.round(height * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    cache.valid = false;
  }

  function refreshPalette() {
    const next = readMapPalette(canvas, parseColor);
    if (next.signature !== palette.signature) {
      palette = next;
      cache.valid = false;
    }
  }

  function ensureTerrain(centerX, centerY, effectiveArenaRadius) {
    const viewWorldSpan = baseSpan / zoom;
    const tileCss = Math.ceil(Math.max(width, height) * 1.85);
    const tileWorldSpan = viewWorldSpan * (tileCss / Math.max(width, height));
    const moveLimit = viewWorldSpan * 0.18;
    const moved = Math.hypot(centerX - cache.anchorX, centerY - cache.anchorY) > moveLimit;

    if (
      !cache.valid ||
      moved ||
      cache.seed !== seed ||
      cache.zoom !== zoom ||
      cache.size !== tileCss ||
      cache.dpr !== dpr ||
      cache.arenaRadius !== effectiveArenaRadius ||
      cache.themeSig !== palette.signature
    ) {
      const anchorX = Math.round(centerX * 2) / 2;
      const anchorY = Math.round(centerY * 2) / 2;
      drawContourTerrain(tileCanvas, {
        width: tileCss,
        height: tileCss,
        dpr,
        centerX: anchorX,
        centerY: anchorY,
        worldSpan: tileWorldSpan,
        seed,
        arenaRadius: effectiveArenaRadius,
        gridSpacing,
        levels: effectiveArenaRadius > 0 ? 12 : 11,
        majorEvery: 3,
        cellSize: effectiveArenaRadius > 0 ? 4.5 : 4.5,
        palette,
      });
      cache.valid = true;
      cache.seed = seed;
      cache.zoom = zoom;
      cache.size = tileCss;
      cache.dpr = dpr;
      cache.arenaRadius = effectiveArenaRadius;
      cache.anchorX = anchorX;
      cache.anchorY = anchorY;
      cache.worldSpan = tileWorldSpan;
      cache.themeSig = palette.signature;
      metrics.terrainBuilds += 1;
    }
    return { viewWorldSpan, tileCss };
  }

  function drawArenaOverlay(arena, pxPerUnit) {
    const r = arena.radius;
    const rings = arena.rings ?? [4.5, 7.4, 12.2, 17.8, 23.8];
    ctx.strokeStyle = rgba(palette.fgMuted, palette.isLight ? 0.28 : 0.2);
    ctx.lineWidth = 0.85;
    for (let i = 0; i < rings.length; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, rings[i] * pxPerUnit, 0, TWO_PI);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * pxPerUnit, 0, TWO_PI);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = rgba(palette.fg, palette.isLight ? 0.45 : 0.34);
    ctx.stroke();

    const pillars = arena.pillars;
    if (pillars) {
      for (let i = 0; i < pillars.length; i++) {
        const p = pillars[i];
        const px = p.x * pxPerUnit;
        const py = -p.z * pxPerUnit;
        const sz = Math.max(2.5, (p.width ?? 1.8) * pxPerUnit);
        ctx.fillStyle = p.isGate ? rgba(palette.fg, 0.52) : rgba(palette.fgMuted, p.broken ? 0.34 : 0.48);
        ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
      }
    }
  }

  function drawPath(path, pxPerUnit) {
    if (!path || path.length < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(path[0][0] * pxPerUnit, -path[0][1] * pxPerUnit);
    for (let i = 1; i < path.length; i++) {
      ctx.lineTo(path[i][0] * pxPerUnit, -path[i][1] * pxPerUnit);
    }
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = rgba(palette.fgMuted, 0.52);
    ctx.stroke();
    ctx.restore();
  }

  function drawTelegraphs(telegraphs, now, pxPerUnit) {
    if (!telegraphs) return;
    for (let i = 0; i < telegraphs.length; i++) {
      const t = telegraphs[i];
      const color = palette.schools[t.school] ?? palette.warning;
      const dur = Math.max(0.1, (t.end ?? t.start + 1) - t.start);
      const progress = clamp((now - t.start) / dur, 0, 1);
      const isBurst = t.state === "burst";
      const burstFrac = isBurst ? clamp((now - t.end) / Math.max(0.1, (t.burstEnd ?? t.end + 0.5) - t.end), 0, 1) : 0;
      const tx = t.x * pxPerUnit;
      const ty = -t.y * pxPerUnit;
      const rad = t.radius * pxPerUnit;

      if (t.kind === "cone") {
        const ang = -(t.angle ?? 0);
        const arc = t.arc ?? 1;
        const a0 = ang - arc * 0.5;
        const a1 = ang + arc * 0.5;
        const drawSector = (rr, fillA, strokeA) => {
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.arc(tx, ty, rr, a0, a1);
          ctx.closePath();
          ctx.fillStyle = rgba(color, fillA);
          ctx.fill();
          ctx.strokeStyle = rgba(color, strokeA);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        };
        if (isBurst) {
          drawSector(rad * (1 + burstFrac * 0.06), (1 - burstFrac) * 0.55, (1 - burstFrac) * 0.9);
        } else {
          drawSector(rad, 0.14, 0.65);
          drawSector(rad * progress, 0.28 + progress * 0.18, 0.92);
        }
      } else if (t.kind === "ring") {
        ctx.beginPath();
        const rDraw = isBurst ? rad * (0.4 + burstFrac * 0.65) : rad * progress;
        ctx.arc(tx, ty, Math.max(1, rDraw), 0, TWO_PI);
        ctx.strokeStyle = rgba(color, isBurst ? (1 - burstFrac) * 0.95 : 0.85);
        ctx.lineWidth = isBurst ? 2.4 : 1.7;
        ctx.stroke();
        if (!isBurst) {
          ctx.beginPath();
          ctx.arc(tx, ty, rad, 0, TWO_PI);
          ctx.strokeStyle = rgba(color, 0.36);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      } else if (t.kind === "pool") {
        ctx.beginPath();
        ctx.arc(tx, ty, rad, 0, TWO_PI);
        ctx.fillStyle = rgba(color, 0.26);
        ctx.fill();
        ctx.strokeStyle = rgba(color, 0.68);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  function render(view, now = performance.now() / 1000) {
    if (destroyed || !ctx || !view?.player) return;
    const t0 = performance.now();
    lastNow = now;
    if (typeof view.zoom === "number") zoom = clamp(view.zoom, minZoom, maxZoom);
    if (typeof view.northLock === "boolean") northLock = view.northLock;

    const px = view.player.x;
    const py = view.player.y;
    const facing = view.player.facing ?? Math.PI * 0.5;
    const effectiveArenaRadius = view.arena?.radius ?? arenaRadius;
    lastCenterX = px;
    lastCenterY = py;
    lastArenaRadius = effectiveArenaRadius;
    const { viewWorldSpan, tileCss } = ensureTerrain(px, py, effectiveArenaRadius);
    const pxPerUnit = Math.max(width, height) / viewWorldSpan;
    const rot = northLock ? 0 : facing - Math.PI * 0.5;
    const halfW = width * 0.5;
    const halfH = height * 0.5;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    ctx.translate(halfW, halfH);
    if (rot !== 0) ctx.rotate(rot);

    const tileDrawX = (cache.anchorX - px) * pxPerUnit - tileCss * 0.5;
    const tileDrawY = -(cache.anchorY - py) * pxPerUnit - tileCss * 0.5;
    ctx.drawImage(tileCanvas, tileDrawX, tileDrawY, tileCss, tileCss);

    ctx.translate(-px * pxPerUnit, py * pxPerUnit);
    if (view.arena) drawArenaOverlay(view.arena, pxPerUnit);
    if (view.path) drawPath(view.path, pxPerUnit);
    if (view.telegraphs) drawTelegraphs(view.telegraphs, now, pxPerUnit);

    if (view.units) {
      for (let i = 0; i < view.units.length; i++) {
        const u = view.units[i];
        if (u.isPlayer || u.id === "player") continue;
        const ux = u.x * pxPerUnit;
        const uy = -u.y * pxPerUnit;
        const color = palette.reactions[u.reaction] ?? palette.fgMuted;
        if (u.dead) {
          ctx.strokeStyle = rgba(palette.fgSubtle, 0.7);
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(ux - 2.5, uy - 2.5);
          ctx.lineTo(ux + 2.5, uy + 2.5);
          ctx.moveTo(ux + 2.5, uy - 2.5);
          ctx.lineTo(ux - 2.5, uy + 2.5);
          ctx.stroke();
          continue;
        }
        if (u.rank === "boss") {
          ctx.save();
          ctx.translate(ux, uy);
          ctx.rotate(Math.PI * 0.25);
          ctx.fillStyle = rgba(color, 1);
          ctx.strokeStyle = rgba(palette.tone0, 0.92);
          ctx.lineWidth = 1.5;
          ctx.fillRect(-5, -5, 10, 10);
          ctx.strokeRect(-5, -5, 10, 10);
          ctx.restore();
        } else if (u.rank === "elite") {
          ctx.fillStyle = rgba(color, 1);
          ctx.strokeStyle = rgba(palette.tone0, 0.9);
          ctx.lineWidth = 1.2;
          ctx.fillRect(ux - 3.5, uy - 3.5, 7, 7);
          ctx.strokeRect(ux - 3.5, uy - 3.5, 7, 7);
        } else {
          ctx.fillStyle = rgba(color, u.target ? 1 : 0.88);
          ctx.fillRect(ux - 2.5, uy - 2.5, 5, 5);
        }
      }
    }

    const activePings = view.pings ? [...localPings, ...view.pings] : localPings;
    const isReduced = reducedMotion();
    for (let i = localPings.length - 1; i >= 0; i--) {
      const p = localPings[i];
      if (now - p.start > (p.duration ?? 1.4)) localPings.splice(i, 1);
    }
    for (let i = 0; i < activePings.length; i++) {
      const p = activePings[i];
      const dur = p.duration ?? 1.4;
      const elapsed = now - p.start;
      if (elapsed < 0 || elapsed > dur) continue;
      const k = isReduced ? 0.55 : elapsed / dur;
      const col = toneRgb(palette, p.tone, palette.accent);
      const pxPos = p.x * pxPerUnit;
      const pyPos = -p.y * pxPerUnit;
      const s1 = 6 + k * 28;
      ctx.strokeStyle = rgba(col, isReduced ? 0.85 : (1 - k) * 0.95);
      ctx.lineWidth = 1.75;
      ctx.strokeRect(pxPos - s1 * 0.5, pyPos - s1 * 0.5, s1, s1);
      if (!isReduced && k > 0.2) {
        const k2 = (k - 0.2) / 0.8;
        const s2 = 4 + k2 * 18;
        ctx.strokeStyle = rgba(col, (1 - k2) * 0.65);
        ctx.lineWidth = 1.1;
        ctx.strokeRect(pxPos - s2 * 0.5, pyPos - s2 * 0.5, s2, s2);
      }
    }

    ctx.restore();

    const bound = Math.min(halfW, halfH) - 10;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    if (view.objectives) {
      for (let i = 0; i < view.objectives.length; i++) {
        const obj = view.objectives[i];
        const rx0 = (obj.x - px) * pxPerUnit;
        const ry0 = -(obj.y - py) * pxPerUnit;
        const sx = rx0 * cosR - ry0 * sinR;
        const sy = rx0 * sinR + ry0 * cosR;
        const col = toneRgb(palette, obj.tone, obj.kind === "boss" ? palette.danger : palette.pending);
        const inside = Math.abs(sx) <= bound && Math.abs(sy) <= bound;

        if (inside) {
          ctx.save();
          ctx.translate(halfW + sx, halfH + sy);
          ctx.rotate(Math.PI * 0.25);
          ctx.fillStyle = obj.tracked ? rgba(col, 1) : rgba(palette.tone0, 0.9);
          ctx.strokeStyle = rgba(col, 1);
          ctx.lineWidth = 1.5;
          ctx.fillRect(-4, -4, 8, 8);
          ctx.strokeRect(-4, -4, 8, 8);
          ctx.restore();
        } else {
          const maxAxis = Math.max(Math.abs(sx), Math.abs(sy), 1);
          const scale = bound / maxAxis;
          const cxEdge = halfW + sx * scale;
          const cyEdge = halfH + sy * scale;
          const ang = Math.atan2(sy, sx);
          drawTriangle(ctx, cxEdge, cyEdge, ang, 6.5, rgba(col, 1), rgba(palette.tone0, 0.9));
        }
      }
    }

    const playerAngle = northLock ? -facing : -Math.PI * 0.5;
    drawTriangle(ctx, halfW, halfH, playerAngle, 7.5, rgba(palette.fg, 1), rgba(palette.tone0, 0.95));

    ctx.strokeStyle = rgba(palette.fg, 0.14);
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

    if (options.northEl) {
      const nAngle = rot - Math.PI * 0.5;
      const nr = Math.min(halfW, halfH) - 11;
      const nx = Math.cos(nAngle) * nr;
      const ny = Math.sin(nAngle) * nr;
      options.northEl.style.transform = `translate3d(${nx.toFixed(1)}px, ${ny.toFixed(1)}px, 0)`;
    }
    if (options.zoneEl && view.zone !== undefined) setText(options.zoneEl, view.zone);
    if (options.coordsEl) {
      setText(options.coordsEl, `${Math.round(px)}, ${Math.round(py)}`);
    }
    if (options.clockEl && view.clock !== undefined) setText(options.clockEl, view.clock);

    const ms = performance.now() - t0;
    metrics.frameDraws += 1;
    metrics.lastFrameMs = ms;
    metrics.totalFrameMs += ms;
  }

  function ping(x, y, pingOpts = {}) {
    localPings.push({
      x,
      y,
      start: pingOpts.time ?? lastNow,
      duration: pingOpts.duration ?? 1.4,
      tone: pingOpts.tone ?? "accent",
    });
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);
  const mo = new MutationObserver(refreshPalette);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const onTheme = () => refreshPalette();
  document.addEventListener("sd:theme", onTheme);

  resize();

  return {
    render,
    ping,
    setZoom(next) {
      zoom = clamp(Number(next) || 1, minZoom, maxZoom);
      cache.valid = false;
      return zoom;
    },
    getZoom() {
      return zoom;
    },
    setNorthLock(locked) {
      northLock = Boolean(locked);
      return northLock;
    },
    getNorthLock() {
      return northLock;
    },
    getView() {
      const span = baseSpan / zoom;
      const pxPerUnit = Math.max(width, height) / span;
      return {
        x: lastCenterX,
        y: lastCenterY,
        span,
        zoom,
        pxPerUnit,
        width,
        height,
        northLock,
        arenaRadius: lastArenaRadius,
      };
    },
    stats() {
      return {
        terrainBuilds: metrics.terrainBuilds,
        frameDraws: metrics.frameDraws,
        lastFrameMs: Number(metrics.lastFrameMs.toFixed(3)),
        avgFrameMs: metrics.frameDraws ? Number((metrics.totalFrameMs / metrics.frameDraws).toFixed(3)) : 0,
        cacheSize: cache.size,
      };
    },
    destroy() {
      destroyed = true;
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener("sd:theme", onTheme);
    },
  };
}
