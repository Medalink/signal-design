import { createMapColorParser, drawContourTerrain, generateWorldSpec, mixRgb, pointInPolygon, readMapPalette, rgba } from "./terrain.js";

import { TWO_PI, clamp, drawTriangle, pulseCountEl, readFontStack, reducedMotion, setAttr, setText, toneRgb } from "./map-shared.js";

function parseDurationMs(el, propName, fallbackMs) {
  if (!el) return fallbackMs;
  const raw = getComputedStyle(el).getPropertyValue(propName).trim();
  if (!raw) return fallbackMs;
  const m = raw.match(/^([0-9.]+)\s*(ms|s)?$/);
  if (!m) return fallbackMs;
  const val = Number(m[1]);
  if (!Number.isFinite(val)) return fallbackMs;
  return m[2] === "s" ? val * 1000 : val;
}

function cubicBezier(x1, y1, x2, y2) {
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const inv = 1 - t;
      const bx = 3 * inv * inv * t * x1 + 3 * inv * t * t * x2 + t * t * t;
      if (bx < x) lo = t;
      else hi = t;
      t = (lo + hi) * 0.5;
    }
    const inv = 1 - t;
    return 3 * inv * inv * t * y1 + 3 * inv * t * t * y2 + t * t * t;
  };
}

const EASE_MOVE = cubicBezier(0.4, 0, 0.2, 1);
const EASE_ENTER = cubicBezier(0.16, 1, 0.3, 1);

function defaultPinsForSpec(spec) {
  if (Array.isArray(spec.pins)) return spec.pins.map((p) => ({ ...p }));
  const byId = new Map(spec.regions.map((r) => [r.id, r]));
  const foundry = byId.get("bellfoundry");
  const ashfall = byId.get("ashfall");
  const rimegate = byId.get("rimegate");
  const saltmire = byId.get("saltmire");
  const kilns = byId.get("kilns");
  const spire = byId.get("spire");
  if (foundry && ashfall && rimegate) {
    return [
      { id: "kethar", name: "Kethar, Iron Cantor", kind: "boss", tone: "danger", x: foundry.x, y: foundry.y + 4, via: [[foundry.x, foundry.y - 4]] },
      { id: "hymn", name: "Cut the Hymn", kind: "quest", tone: "pending", x: rimegate.x, y: rimegate.y, via: [[18, 12], [34, 21]] },
      { id: "foundry", name: "Silence the Foundry", kind: "quest", tone: "pending", x: ashfall.x, y: ashfall.y, via: [[-14, 15], [-28, 22]] },
      ...(saltmire ? [{ id: "saltmire", name: "Saltmire Keep", kind: "place", tone: "neutral", x: saltmire.x, y: saltmire.y, via: [[-12, -4], [-28, -14]] }] : []),
      ...(kilns ? [{ id: "kilns", name: "Gilded Kilns", kind: "place", tone: "neutral", x: kilns.x, y: kilns.y, via: [[-6, -16], [0, -30]] }] : []),
      ...(spire ? [{ id: "spire", name: "Hollow Spire", kind: "place", tone: "neutral", x: spire.x, y: spire.y, via: [[20, -10], [38, -22]] }] : []),
    ];
  }
  return spec.regions.slice(0, 6).map((r, i) => ({
    id: r.id,
    name: r.name,
    kind: i === 0 ? "boss" : i < 3 ? "quest" : "place",
    tone: i === 0 ? "danger" : i < 3 ? "pending" : "neutral",
    x: r.x,
    y: r.y,
    via: [],
  }));
}

export function mountWorldMap(host, specInput, options = {}) {
  const spec = specInput ?? generateWorldSpec(73);
  const canvas = host.querySelector(".sd-game-worldmap-canvas");
  const stage = host.querySelector(".sd-game-worldmap-stage") || host;
  const ctx = canvas?.getContext("2d");
  const parseColor = createMapColorParser();
  const baseCanvas = document.createElement("canvas");

  let palette = readMapPalette(host, parseColor);
  let sansFont = readFontStack(host, "--sd-font-sans", "sans-serif");
  let dataFont = readFontStack(host, "--sd-font-data", sansFont);
  let paletteDirty = false;
  let width = 640;
  let height = 480;
  let dpr = 1;
  let zoom = 1;
  const minZoom = options.minZoom ?? 0.75;
  const maxZoom = options.maxZoom ?? 4.0;
  const defaultCenterX = (spec.bounds.minX + spec.bounds.maxX) * 0.5;
  const defaultCenterY = (spec.bounds.minY + spec.bounds.maxY) * 0.5;
  let centerX = defaultCenterX;
  let centerY = defaultCenterY;
  let selectedId = spec.regions[0]?.id ?? null;
  let activeRouteId = spec.activeRouteId ?? spec.routes[0]?.id ?? null;
  let cacheThemeSig = "";
  let cacheReady = false;
  let destroyed = false;

  let pins = Array.isArray(options.pins) ? options.pins.map((p) => ({ ...p })) : defaultPinsForSpec(spec);
  let selectedPinId = null;
  let trackedPinId = options.trackedPinId ?? null;
  let routeAnimStart = 0;
  let routeAnimDur = 180;
  let travelRaf = 0;
  let travelResolve = null;
  let routeRaf = 0;
  let lastRenderState = {};
  let lastRenderNow = 0;
  let lastPlayerPos = { x: 0, y: 0, facing: Math.PI * 0.5 };
  let pinLayer = stage.querySelector(".sd-game-worldmap-pins");
  if (!pinLayer) {
    pinLayer = document.createElement("div");
    pinLayer.className = "sd-game-worldmap-pins";
    stage.append(pinLayer);
  }
  const pinEls = new Map();

  let infoEl = host.querySelector(".sd-game-worldmap-info");
  if (!infoEl) {
    infoEl = document.createElement("div");
    infoEl.className = "sd-game-worldmap-info";
    infoEl.hidden = true;
    infoEl.innerHTML = `<div class="sd-game-worldmap-info-meta"><strong class="sd-game-worldmap-info-name"></strong><span class="sd-game-worldmap-info-dist"></span></div><button type="button" class="sd-btn sd-btn-sm" data-wm-track aria-pressed="false">Track</button>`;
    if (stage.parentElement && stage.parentElement !== host) stage.after(infoEl);
    else {
      const bar = host.querySelector(".sd-game-worldmap-bar");
      if (bar) bar.before(infoEl);
      else host.append(infoEl);
    }
  } else if (stage.contains(infoEl)) {
    stage.after(infoEl);
  }
  const infoNameEl = infoEl.querySelector(".sd-game-worldmap-info-name");
  const infoDistEl = infoEl.querySelector(".sd-game-worldmap-info-dist");
  const infoTrackBtn = infoEl.querySelector("[data-wm-track]");

  const fogLevel = new Map();
  for (const r of spec.regions) fogLevel.set(r.id, r.discovered ? 0 : 1);

  const listEl = options.listEl ?? host.querySelector(".sd-game-worldmap-list");
  const metaEl = options.metaEl ?? host.querySelector(".sd-game-worldmap-detail");
  const legendEl = host.querySelector(".sd-game-worldmap-legend");
  const listButtons = new Map();

  const boundsW = spec.bounds.maxX - spec.bounds.minX;
  const boundsH = spec.bounds.maxY - spec.bounds.minY;

  function baseScale() {
    return Math.max(width / boundsW, height / boundsH);
  }

  function worldToScreen(wx, wy) {
    const scale = baseScale() * zoom;
    return [width * 0.5 + (wx - centerX) * scale, height * 0.5 - (wy - centerY) * scale, scale];
  }

  function screenToWorld(sx, sy) {
    const scale = baseScale() * zoom;
    return [centerX + (sx - width * 0.5) / scale, centerY - (sy - height * 0.5) / scale];
  }

  function clampCenter() {
    const scale = baseScale() * zoom;
    const halfViewW = Math.min(boundsW * 0.5, (width * 0.5) / scale);
    const halfViewH = Math.min(boundsH * 0.5, (height * 0.5) / scale);
    centerX = clamp(centerX, spec.bounds.minX + halfViewW, spec.bounds.maxX - halfViewW);
    centerY = clamp(centerY, spec.bounds.minY + halfViewH, spec.bounds.maxY - halfViewH);
  }

  function distanceToPin(pin, player = lastPlayerPos) {
    if (!pin || !player) return 0;
    return Math.hypot(pin.x - player.x, pin.y - player.y);
  }

  function cancelTravel() {
    if (travelRaf) {
      cancelAnimationFrame(travelRaf);
      travelRaf = 0;
    }
    if (travelResolve) {
      const done = travelResolve;
      travelResolve = null;
      done();
    }
  }

  function cancelRouteAnim() {
    if (routeRaf) {
      cancelAnimationFrame(routeRaf);
      routeRaf = 0;
    }
  }

  function syncInfoBar() {
    if (!infoEl) return;
    const pin = selectedPinId ? pins.find((p) => p.id === selectedPinId) : null;
    if (!pin) {
      infoEl.hidden = true;
      return;
    }
    infoEl.hidden = false;
    setText(infoNameEl, pin.name);
    const dist = Math.round(distanceToPin(pin));
    setText(infoDistEl, `${dist} m`);
    const isTracked = trackedPinId === pin.id;
    if (infoTrackBtn) {
      setText(infoTrackBtn, isTracked ? "Tracking" : "Track");
      setAttr(infoTrackBtn, "aria-pressed", String(isTracked));
    }
  }

  function rectOverlaps(a, b, pad = 4) {
    return a.l - pad < b.r && a.r + pad > b.l && a.t - pad < b.b && a.b + pad > b.t;
  }

  function rectInBounds(r, pad = 2) {
    return r.l >= pad && r.r <= width - pad && r.t >= pad && r.b <= height - pad;
  }

  function resolveLabelLayout() {
    const placed = [];
    const pinLayout = new Map();
    const visiblePins = [];
    const pinDots = [];

    for (const pin of pins) {
      const [sx, sy] = worldToScreen(pin.x, pin.y);
      const off = sx < -32 || sx > width + 32 || sy < -32 || sy > height + 32;
      if (!off) {
        visiblePins.push({ pin, sx, sy });
        pinDots.push({ id: pin.id, l: sx - 8, r: sx + 8, t: sy - 8, b: sy + 8 });
      }
      pinLayout.set(pin.id, { sx, sy, off, side: sx > width * 0.62 ? "left" : "right", hidden: true });
    }

    const pinDotHit = (rect, ownId = null) => {
      for (const dot of pinDots) {
        if (ownId && dot.id === ownId) continue;
        if (rectOverlaps(rect, dot, 2)) return true;
      }
      return false;
    };

    const placedHit = (rect) => {
      for (const box of placed) {
        if (rectOverlaps(rect, box, 4)) return true;
      }
      return false;
    };

    const tryPinLabel = (entry, force = false) => {
      const { pin, sx, sy } = entry;
      const layout = pinLayout.get(pin.id);
      if (!layout || layout.off) return;
      ctx.font = `500 14px ${sansFont}`;
      const textW = Math.ceil(ctx.measureText(pin.name).width);
      const pref = sx > width * 0.62 ? "left" : "right";
      const alt = pref === "right" ? "left" : "right";
      const makeRect = (side) => (
        side === "right"
          ? { l: sx + 14, r: sx + 14 + textW, t: sy - 9, b: sy + 9 }
          : { l: sx - 14 - textW, r: sx - 14, t: sy - 9, b: sy + 9 }
      );
      const candidates = [pref, alt].map((side) => ({ side, rect: makeRect(side) }));
      for (const cand of candidates) {
        if (rectInBounds(cand.rect, 4) && !placedHit(cand.rect) && !pinDotHit(cand.rect, pin.id)) {
          layout.side = cand.side;
          layout.hidden = false;
          placed.push(cand.rect);
          return;
        }
      }
      if (force) {
        const best = candidates.find((cand) => rectInBounds(cand.rect, 2)) ?? candidates[0];
        layout.side = best.side;
        layout.hidden = false;
        placed.push(best.rect);
      }
    };

    const selectedEntry = visiblePins.find((e) => e.pin.id === selectedPinId);
    if (selectedEntry) tryPinLabel(selectedEntry, true);

    if (trackedPinId && trackedPinId !== selectedPinId) {
      const trackedEntry = visiblePins.find((e) => e.pin.id === trackedPinId);
      if (trackedEntry) tryPinLabel(trackedEntry, false);
    }

    const regionsToDraw = [];
    const tryRegionLabel = (region) => {
      if (zoom >= 2.15) return;
      const [sx, sy] = worldToScreen(region.x, region.y);
      const ly = sy + 20;
      const subText = region.discovered ? region.level : "Unexplored";
      ctx.font = `600 13px ${sansFont}`;
      const nameW = ctx.measureText(region.name).width;
      ctx.font = `500 12px ${dataFont}`;
      const subW = ctx.measureText(subText).width;
      const halfW = Math.ceil(Math.max(nameW, subW) * 0.5);
      const rect = { l: sx - halfW - 2, r: sx + halfW + 2, t: ly - 8, b: ly + 22 };
      if (!rectInBounds(rect, 2) || placedHit(rect) || pinDotHit(rect)) return;
      placed.push(rect);
      regionsToDraw.push({ region, sx, ly, subText });
    };

    const playerRegion = spec.regions.find((r) => pointInPolygon(lastPlayerPos.x, lastPlayerPos.y, r.polygon));
    if (playerRegion) tryRegionLabel(playerRegion);

    const kindRank = (pin) => (pin.kind === "boss" ? 0 : pin.kind === "quest" ? 1 : 2);
    const otherPins = visiblePins
      .filter((e) => e.pin.id !== selectedPinId && e.pin.id !== trackedPinId)
      .sort((a, b) => kindRank(a.pin) - kindRank(b.pin));
    for (const entry of otherPins) tryPinLabel(entry, false);

    const otherRegions = spec.regions
      .filter((r) => r !== playerRegion)
      .sort((a, b) => Number(b.discovered) - Number(a.discovered));
    for (const region of otherRegions) tryRegionLabel(region);

    return { pinLayout, regionsToDraw };
  }

  function syncPinElements(pinLayout = null) {
    const lod = zoom < 1.15 ? "far" : zoom < 2.0 ? "mid" : "near";
    setAttr(stage, "data-lod", lod);

    const seen = new Set();
    for (const pin of pins) {
      seen.add(pin.id);
      let el = pinEls.get(pin.id);
      if (!el) {
        el = document.createElement("button");
        el.type = "button";
        el.className = "sd-game-worldmap-pin";
        el.dataset.pinId = pin.id;
        el.innerHTML = `<span class="sd-game-worldmap-pin-dot" aria-hidden="true"></span><span class="sd-game-worldmap-pin-label"></span>`;
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          selectPin(pin.id);
        });
        pinLayer.append(el);
        pinEls.set(pin.id, el);
      }
      const isSelected = pin.id === selectedPinId;
      const isTracked = pin.id === trackedPinId;
      const dist = Math.round(distanceToPin(pin));
      setAttr(el, "data-kind", pin.kind ?? "place");
      setAttr(el, "data-tone", pin.tone ?? (pin.kind === "boss" ? "danger" : pin.kind === "quest" ? "pending" : "neutral"));
      setAttr(el, "data-selected", isSelected ? "true" : null);
      setAttr(el, "data-tracked", isTracked ? "true" : null);
      setAttr(el, "aria-pressed", String(isSelected));
      setAttr(el, "aria-label", `${pin.name}, ${dist} m${isTracked ? ", tracking" : ""}`);
      setText(el.querySelector(".sd-game-worldmap-pin-label"), pin.name);

      const layout = pinLayout?.get(pin.id);
      const [sx, sy] = layout ? [layout.sx, layout.sy] : worldToScreen(pin.x, pin.y);
      const off = layout ? layout.off : (sx < -32 || sx > width + 32 || sy < -32 || sy > height + 32);
      const side = layout ? layout.side : (sx > width * 0.62 ? "left" : "right");
      const labelHidden = layout ? layout.hidden : false;
      el.style.visibility = off ? "hidden" : "";
      setAttr(el, "data-label-side", side);
      setAttr(el, "data-label-hidden", labelHidden ? "true" : null);
      const tr = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      if (el.style.transform !== tr) el.style.transform = tr;
    }
    for (const [id, el] of pinEls) {
      if (!seen.has(id)) {
        el.remove();
        pinEls.delete(id);
      }
    }
    syncInfoBar();
  }

  function drawSelectedPinRoute(nowMs, isReduced) {
    if (!selectedPinId) return;
    const pin = pins.find((p) => p.id === selectedPinId);
    if (!pin) return;
    const pts = [[lastPlayerPos.x, lastPlayerPos.y], ...(pin.via ?? []), [pin.x, pin.y]];
    const screenPts = pts.map(([wx, wy]) => worldToScreen(wx, wy));
    const segLens = [];
    let totalLen = 0;
    for (let i = 1; i < screenPts.length; i++) {
      const len = Math.hypot(screenPts[i][0] - screenPts[i - 1][0], screenPts[i][1] - screenPts[i - 1][1]);
      segLens.push(len);
      totalLen += len;
    }
    if (totalLen < 1) return;

    const rawT = isReduced || routeAnimDur <= 0 ? 1 : clamp((nowMs - routeAnimStart) / routeAnimDur, 0, 1);
    const progress = isReduced ? 1 : EASE_ENTER(rawT);
    const drawLen = totalLen * progress;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(screenPts[0][0], screenPts[0][1]);
    let rem = drawLen;
    let tipX = screenPts[0][0];
    let tipY = screenPts[0][1];
    for (let i = 0; i < segLens.length; i++) {
      const sl = segLens[i];
      if (rem >= sl) {
        tipX = screenPts[i + 1][0];
        tipY = screenPts[i + 1][1];
        ctx.lineTo(tipX, tipY);
        rem -= sl;
      } else if (rem > 0) {
        const k = sl > 0 ? rem / sl : 0;
        tipX = screenPts[i][0] + (screenPts[i + 1][0] - screenPts[i][0]) * k;
        tipY = screenPts[i][1] + (screenPts[i + 1][1] - screenPts[i][1]) * k;
        ctx.lineTo(tipX, tipY);
        rem = 0;
        break;
      } else {
        break;
      }
    }
    ctx.strokeStyle = rgba(palette.accent, 0.96);
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.lineCap = "square";
    ctx.stroke();

    if (progress < 1) {
      ctx.fillStyle = rgba(palette.accent, 1);
      ctx.fillRect(tipX - 3, tipY - 3, 6, 6);
    }
    ctx.restore();

    if (rawT < 1 && !destroyed && !routeRaf) {
      routeRaf = requestAnimationFrame(() => {
        routeRaf = 0;
        render(lastRenderState, lastRenderNow);
      });
    }
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    const rect = stage.getBoundingClientRect();
    width = Math.max(120, Math.round(rect.width || 640));
    height = Math.max(120, Math.round(rect.height || 480));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  function ensureBase() {
    if (cacheReady && cacheThemeSig === palette.signature) return;
    drawContourTerrain(baseCanvas, {
      width: 760,
      height: Math.round(760 * (boundsH / boundsW)),
      dpr: 1.5,
      centerX: (spec.bounds.minX + spec.bounds.maxX) * 0.5,
      centerY: (spec.bounds.minY + spec.bounds.maxY) * 0.5,
      worldSpan: boundsW,
      seed: spec.seed,
      waterLevel: 0.24,
      gridSpacing: 24,
      levels: 12,
      majorEvery: 3,
      cellSize: 6.5,
      palette,
    });
    cacheReady = true;
    cacheThemeSig = palette.signature;
  }

  function syncList() {
    if (!listEl) return;
    if (listButtons.size === 0) {
      listEl.textContent = "";
      for (const r of spec.regions) {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sd-game-worldmap-item";
        btn.dataset.regionId = r.id;
        btn.innerHTML = `<span class="sd-game-worldmap-pip" aria-hidden="true"></span><span>${r.name}</span><span class="sd-game-worldmap-level">${r.level}</span>`;
        btn.addEventListener("click", () => {
          selectedId = r.id;
          focusRegion(r.id);
          options.onSelectRegion?.(r);
          syncList();
        });
        li.append(btn);
        listEl.append(li);
        listButtons.set(r.id, btn);
      }
    }
    for (const r of spec.regions) {
      const btn = listButtons.get(r.id);
      if (!btn) continue;
      setAttr(btn, "aria-current", r.id === selectedId ? "true" : null);
      setAttr(btn, "data-discovered", r.discovered ? "true" : "false");
    }
    if (metaEl) {
      const region = spec.regions.find((r) => r.id === selectedId);
      if (region) {
        const nameEl = metaEl.querySelector(".sd-game-worldmap-detail-name");
        const statusEl = metaEl.querySelector("[data-field='status']");
        const levelEl = metaEl.querySelector("[data-field='level']");
        const sumEl = metaEl.querySelector("[data-field='summary']");
        setText(nameEl, region.name);
        if (statusEl) {
          setText(statusEl, region.discovered ? "Discovered" : "Unexplored");
          setAttr(statusEl, "data-tone", region.discovered ? "success" : "pending");
        }
        setText(levelEl, `Levels ${region.level}`);
        setText(sumEl, region.summary ?? "");
      }
    }
  }

  function render(state = {}, now = performance.now() / 1000) {
    if (destroyed || !ctx) return;
    lastRenderState = state;
    lastRenderNow = now;
    if (state.player) {
      lastPlayerPos = {
        x: state.player.x,
        y: state.player.y,
        facing: state.player.facing ?? Math.PI * 0.5,
      };
    }
    if (Array.isArray(state.pins)) {
      pins = state.pins.map((p) => ({ ...p }));
    }
    if (state.trackedPinId !== undefined) trackedPinId = state.trackedPinId;
    if (state.selectedRegionId !== undefined && state.selectedRegionId !== selectedId) {
      selectedId = state.selectedRegionId;
      syncList();
    }
    if (state.activeRouteId !== undefined) activeRouteId = state.activeRouteId;

    if (paletteDirty) {
      paletteDirty = false;
      const nextPalette = readMapPalette(host, parseColor);
      if (nextPalette.signature !== palette.signature) {
        palette = nextPalette;
        cacheReady = false;
      }
      sansFont = readFontStack(host, "--sd-font-sans", "sans-serif");
      dataFont = readFontStack(host, "--sd-font-data", sansFont);
    }
    ensureBase();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = rgba(palette.tone0);
    ctx.fillRect(0, 0, width, height);

    const [leftX, topY] = worldToScreen(spec.bounds.minX, spec.bounds.maxY);
    const [rightX, botY] = worldToScreen(spec.bounds.maxX, spec.bounds.minY);
    ctx.drawImage(baseCanvas, leftX, topY, rightX - leftX, botY - topY);

    const isReduced = reducedMotion();
    for (let i = 0; i < spec.regions.length; i++) {
      const r = spec.regions[i];
      const targetFog = r.discovered ? 0 : 1;
      const curFog = fogLevel.get(r.id) ?? targetFog;
      const nextFog = isReduced ? targetFog : curFog + (targetFog - curFog) * 0.12;
      fogLevel.set(r.id, Math.abs(targetFog - nextFog) < 0.005 ? targetFog : nextFog);

      ctx.beginPath();
      for (let v = 0; v < r.polygon.length; v++) {
        const [sx, sy] = worldToScreen(r.polygon[v][0], r.polygon[v][1]);
        if (v === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();

      if (nextFog > 0.01) {
        ctx.fillStyle = rgba(palette.tone0, nextFog * 0.8);
        ctx.fill();
      }
      if (r.id === selectedId) {
        ctx.strokeStyle = rgba(palette.fg, 0.85);
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.strokeStyle = rgba(palette.fgMuted, r.discovered ? 0.34 : 0.16);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    for (let i = 0; i < spec.routes.length; i++) {
      const route = spec.routes[i];
      const active = route.id === activeRouteId;
      ctx.save();
      ctx.beginPath();
      for (let p = 0; p < route.points.length; p++) {
        const [sx, sy] = worldToScreen(route.points[p][0], route.points[p][1]);
        if (p === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.setLineDash(active ? [7, 5] : [4, 6]);
      ctx.lineWidth = active ? 1.8 : 1.1;
      ctx.strokeStyle = active ? rgba(palette.accent, 0.9) : rgba(palette.fgMuted, 0.36);
      ctx.stroke();
      ctx.restore();

      if (active && route.points.length >= 2) {
        const segLens = [];
        let totalLen = 0;
        for (let p = 1; p < route.points.length; p++) {
          const d = Math.hypot(route.points[p][0] - route.points[p - 1][0], route.points[p][1] - route.points[p - 1][1]);
          segLens.push(d);
          totalLen += d;
        }
        const speed = state.routeSpeed ?? 0.14;
        const frac = isReduced ? 0.45 : (now * speed) % 1;
        let dist = frac * totalLen;
        let tx = route.points[0][0];
        let ty = route.points[0][1];
        for (let p = 0; p < segLens.length; p++) {
          if (dist <= segLens[p] || p === segLens.length - 1) {
            const k = segLens[p] > 0 ? clamp(dist / segLens[p], 0, 1) : 0;
            tx = route.points[p][0] + (route.points[p + 1][0] - route.points[p][0]) * k;
            ty = route.points[p][1] + (route.points[p + 1][1] - route.points[p][1]) * k;
            break;
          }
          dist -= segLens[p];
        }
        const [dsx, dsy] = worldToScreen(tx, ty);
        ctx.fillStyle = rgba(palette.accent, 1);
        ctx.strokeStyle = rgba(palette.tone0, 0.95);
        ctx.lineWidth = 1.5;
        ctx.fillRect(dsx - 4.5, dsy - 4.5, 9, 9);
        ctx.strokeRect(dsx - 4.5, dsy - 4.5, 9, 9);
      }
    }

    const { pinLayout, regionsToDraw } = resolveLabelLayout();
    if (regionsToDraw.length) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const { region: r, sx, ly, subText } of regionsToDraw) {
        ctx.font = `600 13px ${sansFont}`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = rgba(palette.tone0, 0.9);
        ctx.strokeText(r.name, sx, ly);
        ctx.fillStyle = r.discovered ? rgba(palette.fg, 0.96) : rgba(palette.fgMuted, 0.62);
        ctx.fillText(r.name, sx, ly);
        ctx.font = `500 12px ${dataFont}`;
        ctx.strokeText(subText, sx, ly + 15);
        ctx.fillStyle = r.discovered ? rgba(palette.fgMuted, 0.85) : rgba(palette.fgSubtle, 0.68);
        ctx.fillText(subText, sx, ly + 15);
      }
    }

    drawSelectedPinRoute(performance.now(), isReduced);

    if (state.objectives) {
      for (const obj of state.objectives) {
        const [sx, sy] = worldToScreen(obj.x, obj.y);
        const oy = sy - 18;
        const col = toneRgb(palette, obj.tone, palette.pending);
        ctx.save();
        ctx.translate(sx, oy);
        ctx.rotate(Math.PI * 0.25);
        ctx.fillStyle = rgba(col, 1);
        ctx.strokeStyle = rgba(palette.tone0, 0.9);
        ctx.lineWidth = 1.5;
        ctx.fillRect(-4.5, -4.5, 9, 9);
        ctx.strokeRect(-4.5, -4.5, 9, 9);
        ctx.restore();
      }
    }

    if (state.player) {
      const [psx, psy] = worldToScreen(state.player.x, state.player.y);
      drawTriangle(ctx, psx, psy, -(state.player.facing ?? Math.PI * 0.5), 7.5, rgba(palette.fg, 1), rgba(palette.tone0, 0.95));
    }

    syncPinElements(pinLayout);

    if (legendEl) {
      const discovered = spec.regions.filter((r) => r.discovered).length;
      setText(legendEl, `${discovered}/${spec.regions.length} regions · ${Math.round(zoom * 100)}%`);
    }
  }

  function selectPin(pinId) {
    const pin = pinId ? pins.find((p) => p.id === pinId) : null;
    selectedPinId = pin ? pin.id : null;
    cancelRouteAnim();
    if (pin) {
      routeAnimDur = reducedMotion() ? 0 : parseDurationMs(host, "--sd-motion-enter", 180);
      routeAnimStart = performance.now();
      options.onSelectPin?.(pin, distanceToPin(pin));
    } else {
      options.onSelectPin?.(null, 0);
    }
    render(lastRenderState, lastRenderNow);
  }

  function setTrackedPin(pinId) {
    const pin = pinId ? pins.find((p) => p.id === pinId) : null;
    trackedPinId = pin ? pin.id : null;
    render(lastRenderState, lastRenderNow);
    options.onTrackPin?.(trackedPinId, pin, pin ? distanceToPin(pin) : 0);
  }

  function travelFrom(fromView, travelOptions = {}) {
    cancelTravel();
    const to = travelOptions.to ?? { x: defaultCenterX, y: defaultCenterY, zoom: 1 };
    const coordScale = travelOptions.coordScale ?? 1;
    const bs = baseScale();
    const fromX = Number.isFinite(fromView?.x) ? fromView.x * coordScale : to.x;
    const fromY = Number.isFinite(fromView?.y) ? fromView.y * coordScale : to.y;
    const rawZoom = Number.isFinite(fromView?.span) && fromView.span > 0
      ? boundsW / (fromView.span * coordScale)
      : Number.isFinite(fromView?.zoom)
        ? fromView.zoom
        : to.zoom;
    const fromZoom = clamp(rawZoom, 0.75, 6);
    const dur = travelOptions.durationMs ?? parseDurationMs(host, "--sd-game-motion-travel", 360);

    if (reducedMotion() || dur <= 0) {
      centerX = to.x;
      centerY = to.y;
      zoom = clamp(to.zoom, minZoom, maxZoom);
      clampCenter();
      render(lastRenderState, lastRenderNow);
      return Promise.resolve();
    }

    centerX = fromX;
    centerY = fromY;
    zoom = fromZoom;
    clampCenter();
    render(lastRenderState, lastRenderNow);

    const startMs = performance.now();
    return new Promise((resolve) => {
      travelResolve = resolve;
      function step(nowMs) {
        travelRaf = 0;
        if (destroyed) {
          travelResolve = null;
          resolve();
          return;
        }
        const t = clamp((nowMs - startMs) / dur, 0, 1);
        const e = EASE_MOVE(t);
        centerX = fromX + (to.x - fromX) * e;
        centerY = fromY + (to.y - fromY) * e;
        zoom = fromZoom + (to.zoom - fromZoom) * e;
        render(lastRenderState, lastRenderNow);
        if (t < 1) {
          travelRaf = requestAnimationFrame(step);
        } else {
          centerX = to.x;
          centerY = to.y;
          zoom = clamp(to.zoom, minZoom, maxZoom);
          clampCenter();
          travelResolve = null;
          render(lastRenderState, lastRenderNow);
          resolve();
        }
      }
      travelRaf = requestAnimationFrame(step);
    });
  }

  function focusRegion(id) {
    const r = spec.regions.find((item) => item.id === id);
    if (!r) return;
    selectedId = r.id;
    centerX = r.x;
    centerY = r.y;
    clampCenter();
    syncList();
  }

  function setDiscovered(id, discovered) {
    const r = spec.regions.find((item) => item.id === id);
    if (!r) return;
    r.discovered = Boolean(discovered);
    syncList();
    options.onToggleDiscover?.(r);
  }

  function onTrackClick(e) {
    e.stopPropagation();
    if (!selectedPinId) return;
    setTrackedPin(trackedPinId === selectedPinId ? null : selectedPinId);
  }
  infoTrackBtn?.addEventListener("click", onTrackClick);

  let drag = null;
  function onPointerDown(e) {
    if (e.button !== 0 || e.target.closest("button") || e.target.closest(".sd-game-worldmap-info")) return;
    cancelTravel();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: centerX, startY: centerY, moved: false };
    stage.setAttribute("data-dragging", "");
    stage.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    const scale = baseScale() * zoom;
    centerX = drag.startX - dx / scale;
    centerY = drag.startY + dy / scale;
    clampCenter();
    render(lastRenderState, lastRenderNow);
  }
  function onPointerUp(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const wasClick = !drag.moved;
    drag = null;
    stage.removeAttribute("data-dragging");
    if (wasClick && canvas) {
      const rect = canvas.getBoundingClientRect();
      const [wx, wy] = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const hit = spec.regions.find((r) => pointInPolygon(wx, wy, r.polygon));
      if (hit) {
        selectedId = hit.id;
        syncList();
        options.onSelectRegion?.(hit);
      }
    }
  }
  function onWheel(e) {
    e.preventDefault();
    cancelTravel();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    zoom = clamp(zoom * factor, minZoom, maxZoom);
    clampCenter();
    render(lastRenderState, lastRenderNow);
  }
  function onKeyDown(e) {
    if (e.target.closest?.(".sd-game-worldmap-info") && e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "ArrowUp" && e.key !== "ArrowDown") {
      return;
    }
    const step = (e.shiftKey ? 24 : 12) / zoom;
    let handled = true;
    if (e.key === "ArrowLeft") centerX -= step;
    else if (e.key === "ArrowRight") centerX += step;
    else if (e.key === "ArrowUp") centerY += step;
    else if (e.key === "ArrowDown") centerY -= step;
    else if (e.key === "+" || e.key === "=") zoom = clamp(zoom * 1.2, minZoom, maxZoom);
    else if (e.key === "-" || e.key === "_") zoom = clamp(zoom * 0.82, minZoom, maxZoom);
    else if (e.key === "0") { zoom = 1; centerX = defaultCenterX; centerY = defaultCenterY; }
    else handled = false;
    if (handled) {
      e.preventDefault();
      cancelTravel();
      clampCenter();
      render(lastRenderState, lastRenderNow);
    }
  }

  stage.addEventListener("pointerdown", onPointerDown);
  stage.addEventListener("pointermove", onPointerMove);
  stage.addEventListener("pointerup", onPointerUp);
  stage.addEventListener("pointercancel", onPointerUp);
  stage.addEventListener("wheel", onWheel, { passive: false });
  stage.addEventListener("keydown", onKeyDown);
  stage.addEventListener("dblclick", (e) => {
    if (e.target.closest("button") || e.target.closest(".sd-game-worldmap-info")) return;
    cancelTravel();
    zoom = 1;
    centerX = defaultCenterX;
    centerY = defaultCenterY;
    render(lastRenderState, lastRenderNow);
  });

  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  const markPaletteDirty = () => {
    paletteDirty = true;
    cacheReady = false;
  };
  const mo = new MutationObserver(markPaletteDirty);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  const scopedTheme = host.closest?.("[data-theme]");
  if (scopedTheme && scopedTheme !== document.documentElement) {
    mo.observe(scopedTheme, { attributes: true, attributeFilter: ["data-theme"] });
  }
  document.addEventListener("sd:theme", markPaletteDirty);
  document.addEventListener("sd:font", markPaletteDirty);
  resize();
  syncList();

  return {
    render,
    setView(view) {
      cancelTravel();
      if (typeof view.x === "number") centerX = view.x;
      if (typeof view.y === "number") centerY = view.y;
      if (typeof view.zoom === "number") zoom = clamp(view.zoom, minZoom, maxZoom);
      clampCenter();
      render(lastRenderState, lastRenderNow);
    },
    getView() {
      return {
        x: centerX,
        y: centerY,
        zoom,
        pxPerUnit: baseScale() * zoom,
        width,
        height,
      };
    },
    travelFrom,
    selectPin,
    setTrackedPin,
    getTrackedPin() {
      return trackedPinId ? pins.find((p) => p.id === trackedPinId) ?? null : null;
    },
    getSelectedPin() {
      return selectedPinId ? pins.find((p) => p.id === selectedPinId) ?? null : null;
    },
    getPinDistance(pinId, player = lastPlayerPos) {
      const pin = pins.find((p) => p.id === pinId);
      return pin ? distanceToPin(pin, player) : null;
    },
    getPins() {
      return pins.map((p) => ({ ...p }));
    },
    focusRegion,
    setDiscovered,
    setActiveRoute(routeId) {
      activeRouteId = routeId;
      render(lastRenderState, lastRenderNow);
    },
    resetView() {
      cancelTravel();
      zoom = 1;
      centerX = defaultCenterX;
      centerY = defaultCenterY;
      render(lastRenderState, lastRenderNow);
    },
    zoomBy(factor) {
      cancelTravel();
      zoom = clamp(zoom * factor, minZoom, maxZoom);
      clampCenter();
      render(lastRenderState, lastRenderNow);
      return zoom;
    },
    getSpec() {
      return spec;
    },
    destroy() {
      destroyed = true;
      cancelTravel();
      cancelRouteAnim();
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener("sd:theme", markPaletteDirty);
      document.removeEventListener("sd:font", markPaletteDirty);
      infoTrackBtn?.removeEventListener("click", onTrackClick);
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerup", onPointerUp);
      stage.removeEventListener("pointercancel", onPointerUp);
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("keydown", onKeyDown);
    },
  };
}
