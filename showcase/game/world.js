import { generateArena } from "./world-arena.js";
import { createColorParser, readThemePalette } from "./world-theme.js";
import { buildCamera, drawEffect, drawTelegraph, project, rgbString } from "./world-draw.js";
import { drawArenaProps, drawBackdrop, drawDust, drawFloorSlabs, drawLightShafts, drawOuterVault, drawRuneRing } from "./world-scene.js";
import { drawUnitFigure } from "./world-unit.js";

const TURN = Math.PI * 2;
const MAX_SPARKS = 120;

export function mountWorld(canvas, encounter) {
  const ctx = canvas.getContext("2d");
  const parseColor = createColorParser();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const scheme = matchMedia("(prefers-color-scheme: dark)");
  const controller = new AbortController();
  const { signal } = controller;

  let arena = generateArena(encounter.state.fight?.seed ?? 42, encounter.state.worldRadius ?? 26);
  let lastSeed = encounter.state.fight?.seed ?? 42;
  let width = 1280;
  let height = 800;
  let destroyed = false;
  let frame = 0;
  let shakeAmp = 0;
  let lastWall = performance.now();
  let palette = null;
  let camReady = false;
  let camPx = 0;
  let camPz = -5.2;
  let camYaw = Math.PI * 0.5;
  let lastSimTime = -1;
  let lastFightIdx = -1;

  const unitAnims = new Map();
  const screenMap = new Map();
  const sortedUnits = [];
  const pA = { x: 0, y: 0, scale: 1, fz: 1, visible: false };
  const pB = { x: 0, y: 0, scale: 1, fz: 1, visible: false };
  const cam = { x: 0, y: 0, z: 0, cx: 0, cy: 0, focal: 1, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: 1 };

  const sparks = new Float32Array(MAX_SPARKS * 8);
  const sparkColors = new Array(MAX_SPARKS);
  let sparkCursor = 0;

  function ensureAnim(id) {
    let a = unitAnims.get(id);
    if (!a) {
      let h = 0;
      for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
      a = { hitAt: -10, lungeAt: -10, diedAt: -10, phase: (h % 628) / 100, whoRgb: null, isTarget: false };
      unitAnims.set(id, a);
    }
    return a;
  }

  function spawnSparks(x, y, z, colorRgb, count = 6, speed = 4.2) {
    if (reduced.matches) return;
    for (let i = 0; i < count; i++) {
      const o = sparkCursor * 8;
      const a = (i / count) * TURN + (sparkCursor % 7) * 0.41;
      const v = speed * (0.45 + ((i * 37) % 100) / 100);
      sparks[o] = x;
      sparks[o + 1] = y;
      sparks[o + 2] = z;
      sparks[o + 3] = Math.cos(a) * v;
      sparks[o + 4] = 2.2 + ((i * 19) % 10) * 0.4;
      sparks[o + 5] = Math.sin(a) * v;
      sparks[o + 6] = 0.55;
      sparks[o + 7] = 0.55;
      sparkColors[sparkCursor] = colorRgb;
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    }
  }

  function readTheme() {
    palette = readThemePalette(canvas, parseColor);
  }

  function resize() {
    const scale = Math.min(2, devicePixelRatio || 1);
    width = Math.max(1, canvas.clientWidth || window.innerWidth);
    height = Math.max(1, canvas.clientHeight || window.innerHeight);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    readTheme();
  }

  const unsub = encounter.on("*", (e) => {
    if (destroyed) return;
    const now = encounter.state.time;
    if (e.type === "damage") {
      const target = encounter.state.units.get(e.target);
      const source = encounter.state.units.get(e.source);
      if (target) {
        const anim = ensureAnim(target.id);
        const allowFlash = target.rank !== "boss" || e.crit || e.source === "player";
        if (allowFlash && now - anim.hitAt > 0.16) anim.hitAt = now;
        if (e.crit || target.id === "player") {
          const col = palette?.schools[e.school] ?? palette?.danger;
          if (col) spawnSparks(target.x, target.rank === "boss" ? 3.8 : 1.5, target.y, col, e.crit ? 8 : 4, e.crit ? 5.6 : 3.2);
        }
      }
      if (source) ensureAnim(source.id).lungeAt = now;
      if (e.crit && (e.source === "player" || e.target === "player" || e.source === "boss")) {
        shakeAmp = Math.min(0.45, shakeAmp + (e.target === "player" ? 0.34 : 0.14));
      }
    } else if (e.type === "death") {
      const u = encounter.state.units.get(e.unit);
      ensureAnim(e.unit).diedAt = now;
      if (u && palette) {
        spawnSparks(u.x, u.rank === "boss" ? 3.5 : 1.2, u.y, u.reaction === "hostile" ? palette.warning : palette.danger, u.rank === "boss" ? 28 : 10, u.rank === "boss" ? 8 : 4.5);
      }
      if (u?.rank === "boss") shakeAmp = 0.65;
    } else if (e.type === "interrupt") {
      const u = encounter.state.units.get(e.target);
      if (u && palette) spawnSparks(u.x, u.rank === "boss" ? 5 : 2, u.y, palette.accent, 14, 6.2);
      shakeAmp = Math.min(0.5, shakeAmp + 0.24);
    } else if (e.type === "phase" && e.phase > 0 && e.phase < 3) {
      shakeAmp = Math.min(0.6, shakeAmp + 0.32);
    }
  });

  function drawSparks(dt) {
    for (let i = 0; i < MAX_SPARKS; i++) {
      const o = i * 8;
      if (sparks[o + 6] <= 0) continue;
      sparks[o + 6] -= dt;
      sparks[o] += sparks[o + 3] * dt;
      sparks[o + 1] = Math.max(0.1, sparks[o + 1] + sparks[o + 4] * dt);
      sparks[o + 2] += sparks[o + 5] * dt;
      sparks[o + 4] -= 9.5 * dt;

      project(sparks[o], sparks[o + 1], sparks[o + 2], cam, pA);
      if (!pA.visible) continue;
      const life = Math.max(0, sparks[o + 6] / sparks[o + 7]);
      const sz = Math.max(2, 4.2 * life);
      ctx.fillStyle = rgbString(sparkColors[i] ?? palette.fg);
      ctx.globalAlpha = life;
      ctx.fillRect(pA.x - sz * 0.5, pA.y - sz * 0.5, sz, sz);
    }
  }

  function renderFrame(wallNow) {
    frame = 0;
    if (destroyed || document.hidden) return;
    if (!palette) readTheme();

    const dt = Math.min(0.05, Math.max(0.001, (wallNow - lastWall) / 1000));
    lastWall = wallNow;
    const state = encounter.state;
    const now = state.time;
    const currentSeed = state.fight?.seed ?? 42;
    if (currentSeed !== lastSeed) {
      lastSeed = currentSeed;
      arena = generateArena(currentSeed, state.worldRadius ?? 26);
    }
    shakeAmp = !reduced.matches && shakeAmp > 0.001 ? Math.max(0, shakeAmp - dt * 1.9) : 0;

    const player = state.player;
    const boss = state.boss;
    const targetUnit = player?.target ? state.units.get(player.target) : null;
    const aimUnit = targetUnit && targetUnit.reaction === "hostile" && !targetUnit.dead
      ? targetUnit
      : boss && !boss.dead
        ? boss
        : boss ?? null;

    let aimX = 0;
    let aimZ = 7.5;
    if (aimUnit) {
      if (boss && !boss.dead && aimUnit.id !== boss.id) {
        aimX = aimUnit.x * 0.58 + boss.x * 0.42;
        aimZ = aimUnit.y * 0.58 + boss.y * 0.42;
      } else {
        aimX = aimUnit.x;
        aimZ = aimUnit.y;
      }
    }

    const rawPx = player ? player.x : 0;
    const rawPz = player ? player.y : -5.2;
    const rawYaw = Math.atan2(aimZ - rawPz, aimX - rawPx);
    const fightIdx = state.fight?.index ?? 0;
    const jumped = Math.hypot(rawPx - camPx, rawPz - camPz) > 12;

    if (!camReady || fightIdx !== lastFightIdx || now < lastSimTime || jumped) {
      camReady = true;
      camPx = rawPx;
      camPz = rawPz;
      camYaw = rawYaw;
    } else {
      const posEase = 1 - Math.exp(-18 * dt);
      const yawEase = 1 - Math.exp(-3.8 * dt);
      camPx += (rawPx - camPx) * posEase;
      camPz += (rawPz - camPz) * posEase;
      let dYaw = rawYaw - camYaw;
      while (dYaw > Math.PI) dYaw -= TURN;
      while (dYaw < -Math.PI) dYaw += TURN;
      camYaw += dYaw * yawEase;

      const fx = Math.cos(camYaw);
      const fz = Math.sin(camYaw);
      const rx = fz;
      const rz = -fx;
      const errX = rawPx - camPx;
      const errZ = rawPz - camPz;
      const latErr = errX * rx + errZ * rz;
      const maxLat = 0.52;
      if (Math.abs(latErr) > maxLat) {
        const pull = latErr - Math.sign(latErr) * maxLat;
        camPx += rx * pull;
        camPz += rz * pull;
      }
    }
    lastSimTime = now;
    lastFightIdx = fightIdx;

    const swayYaw = reduced.matches ? 0 : Math.sin(now * 0.22) * 0.036;
    const dolly = reduced.matches ? 0 : Math.sin(now * 0.26) * 0.35;
    const swayY = reduced.matches ? 0 : Math.sin(now * 0.31) * 0.2;
    const clampedShake = Math.min(0.22, shakeAmp);
    const shakeX = reduced.matches ? 0 : Math.sin(wallNow * 0.071) * clampedShake;
    const shakeY = reduced.matches ? 0 : Math.cos(wallNow * 0.093) * clampedShake * 0.6;

    const viewYaw = camYaw + swayYaw;
    const dirX = Math.cos(viewYaw);
    const dirZ = Math.sin(viewYaw);
    const rightX = dirZ;
    const rightZ = -dirX;
    const camDist = 14.5 + dolly;
    const camH = 8.2 + swayY + shakeY;
    const lookAhead = 6;
    const lookY = 2.6;
    const posX = camPx - dirX * camDist + rightX * shakeX;
    const posZ = camPz - dirZ * camDist + rightZ * shakeX;
    const lookX = camPx + dirX * lookAhead + rightX * shakeX * 0.3;
    const lookZ = camPz + dirZ * lookAhead + rightZ * shakeX * 0.3;
    buildCamera(cam, width, height, lookX, lookY, lookZ, posX, camH, posZ, 0.64, 0.47);

    drawBackdrop(ctx, palette, width, height);
    drawOuterVault(ctx, cam, arena, palette, pA, pB);
    drawFloorSlabs(ctx, cam, arena, palette, pA);
    drawRuneRing(ctx, cam, boss, palette, reduced.matches, now, state.phase.index, boss?.auras?.find((a) => a.id === "sundered-resonance")?.stacks ?? 0, pA, pB);
    drawLightShafts(ctx, cam, palette, reduced.matches, now, pA, pB);
    for (let i = 0; i < state.telegraphs.length; i++) {
      const t = state.telegraphs[i];
      drawTelegraph(ctx, cam, t, now, palette.schools[t.school] ?? palette.warning, pA, pB);
    }
    drawArenaProps(ctx, cam, arena, palette);

    sortedUnits.length = 0;
    const targetId = player?.target;
    for (const unit of state.units.values()) {
      const anim = ensureAnim(unit.id);
      anim.whoRgb = unit.who ? (palette.varMap[unit.who] ?? palette.extra) : null;
      anim.isTarget = unit.id === targetId;
      sortedUnits.push({ unit, anim, distSq: (unit.x - cam.x) ** 2 + (unit.y - cam.z) ** 2 });
    }
    sortedUnits.sort((a, b) => b.distSq - a.distSq);

    for (let i = 0; i < sortedUnits.length; i++) {
      const item = sortedUnits[i];
      drawUnitFigure(ctx, cam, item.unit, item.anim, palette, reduced.matches, now, pA, pB);
      project(item.unit.x, item.unit.rank === "boss" ? 9.8 : item.unit.reaction === "hostile" ? 3.9 : 2.9, item.unit.y, cam, pA);
      project(item.unit.x, item.unit.rank === "boss" ? 0.28 : 0.04, item.unit.y, cam, pB);
      let scr = screenMap.get(item.unit.id);
      if (!scr) {
        scr = { x: 0, y: 0, footY: 0, scale: 1, visible: false };
        screenMap.set(item.unit.id, scr);
      }
      scr.x = pA.x;
      scr.y = pA.y;
      scr.footY = pB.visible ? pB.y : pA.y + 42;
      scr.scale = pA.visible ? Math.max(0.4, Math.min(1.6, pA.scale * 0.025)) : 0;
      scr.visible = pA.visible && pA.x >= -60 && pA.x <= width + 60 && pA.y >= -60 && pA.y <= height + 60;
    }

    for (let i = 0; i < state.effects.length; i++) {
      const fx = state.effects[i];
      drawEffect(ctx, cam, fx, now, palette.schools[fx.school] ?? palette.fg, pA, pB);
    }
    drawDust(ctx, cam, arena, palette, reduced.matches, now, pA);
    drawSparks(dt);
    ctx.globalAlpha = 1;
    schedule();
  }

  function schedule() {
    if (destroyed || document.hidden || frame) return;
    frame = requestAnimationFrame(renderFrame);
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  const themeObserver = new MutationObserver(readTheme);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font"] });
  document.addEventListener("sd:theme", readTheme, { signal });
  scheme.addEventListener("change", readTheme, { signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      return;
    }
    lastWall = performance.now();
    schedule();
  }, { signal });

  resize();
  schedule();

  return {
    screenOf(unitId) {
      const entry = screenMap.get(unitId);
      return entry ? { ...entry } : { x: 0, y: 0, footY: 0, scale: 0, visible: false };
    },
    resize,
    destroy() {
      destroyed = true;
      if (frame) cancelAnimationFrame(frame);
      unsub();
      resizeObserver.disconnect();
      themeObserver.disconnect();
      controller.abort();
    },
  };
}
