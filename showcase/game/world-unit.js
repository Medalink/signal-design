import { drawBox, drawFilledDisc, drawFloorRing, project, rgbString } from "./world-draw.js";

const TURN = Math.PI * 2;

function blendRgb(a, b, t) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

export function drawUnitFigure(ctx, cam, unit, anim, palette, reduced, now, p, p2) {
  const isBoss = unit.rank === "boss";
  const isAdd = unit.reaction === "hostile" && !isBoss;
  const isPlayer = unit.id === "player";
  const baseScale = isBoss ? 2.55 : isAdd ? 1.3 : 0.92;
  const floorY = isBoss ? 0.28 : 0.04;

  let lungeOffset = 0;
  if (!reduced && anim.lungeAt > 0) {
    const dt = now - anim.lungeAt;
    if (dt >= 0 && dt < 0.24) {
      lungeOffset = Math.sin((dt / 0.24) * Math.PI) * (isBoss ? 1.2 : 0.72);
    }
  }

  const collapse = unit.dead
    ? reduced
      ? 1
      : Math.min(1, Math.max(0, (now - (anim.diedAt || now)) / 0.45))
    : 0;

  const breath = reduced || unit.dead ? 0 : Math.sin(now * (isBoss ? 1.75 : 3.0) + anim.phase) * (isBoss ? 0.16 : 0.032);
  const ux = unit.x + Math.cos(unit.facing) * lungeOffset;
  const uz = unit.y + Math.sin(unit.facing) * lungeOffset;
  const fCos = Math.cos(unit.facing);
  const fSin = Math.sin(unit.facing);
  const rCos = -fSin;
  const rSin = fCos;
  const yaw = -unit.facing + Math.PI * 0.5;

  const hitAge = now - anim.hitAt;
  const hitStrength = !reduced && anim.hitAt > 0 && hitAge >= 0 && hitAge < 0.11
    ? (1 - hitAge / 0.11) * (isBoss ? 0.2 : 0.36)
    : 0;

  const rawBase = isBoss
    ? palette.bossBody
    : isAdd
      ? palette.addBody
      : isPlayer
        ? palette.playerBody
        : palette.unitBody;
  const rawShade = isBoss ? palette.bossShade : palette.unitShade;
  const rawRim = isPlayer ? palette.fg : palette.rim;

  const baseColor = hitStrength > 0 ? blendRgb(rawBase, palette.fg, hitStrength) : rawBase;
  const shadeColor = hitStrength > 0 ? blendRgb(rawShade, palette.fg, hitStrength * 0.5) : rawShade;
  const rimColor = hitStrength > 0 ? palette.fg : rawRim;
  const figAlpha = unit.dead ? 0.4 : 1;

  drawFilledDisc(ctx, cam, ux, floorY + 0.02, uz, isBoss ? 3.5 : isAdd ? 1.5 : 0.98, rgbString(palette.shadow), null, unit.dead ? 0.14 : 0.48, 20, p);

  const ringColor = unit.reaction === "hostile"
    ? palette.danger
    : anim.whoRgb ?? palette.success;
  if (!unit.dead) {
    drawFloorRing(ctx, cam, ux, floorY + 0.04, uz, isBoss ? 3.95 : isAdd ? 1.65 : 1.05, rgbString(ringColor), isPlayer || isBoss ? 0.88 : 0.52, isPlayer || isBoss ? 2.4 : 1.35, isBoss ? 38 : 22, p);
    if (isPlayer) {
      drawFloorRing(ctx, cam, ux, floorY + 0.045, uz, 1.46, rgbString(palette.fg), 0.78, 1.5, 24, p);
      project(ux + fCos * 1.46, floorY + 0.06, uz + fSin * 1.46, cam, p);
      project(ux + fCos * 2.15, floorY + 0.06, uz + fSin * 2.15, cam, p2);
      if (p.visible && p2.visible) {
        ctx.strokeStyle = rgbString(palette.fg, 0.92);
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }
    if (anim.isTarget) {
      const tr = isBoss ? 4.55 : 2.12;
      const pulse = reduced ? 0.78 : 0.6 + Math.sin(now * 5) * 0.28;
      drawFloorRing(ctx, cam, ux, floorY + 0.05, uz, tr, rgbString(palette.accent), pulse, 2.2, isBoss ? 42 : 24, p);
    }
  }

  const hMul = 1 - collapse * 0.78;
  const s = baseScale;

  if (isBoss) {
    drawBossFigure(ctx, cam, unit, ux, uz, floorY, fCos, fSin, rCos, rSin, yaw, s, hMul, breath, baseColor, shadeColor, rimColor, figAlpha, palette, reduced, now, p, p2);
    return;
  }

  const legH = 0.84 * s * hMul;
  const torsoH = (unit.role === "healer" ? 1.08 : 0.92) * s * hMul;
  const torsoW = (unit.role === "tank" ? 0.94 : isAdd ? 0.86 : 0.72) * s;
  const torsoY = floorY + legH + torsoH * 0.5 + breath;
  const headY = torsoY + torsoH * 0.5 + 0.32 * s * hMul;

  const legWidth = unit.role === "healer" ? torsoW * 0.82 : torsoW * 0.64;
  drawBox(ctx, cam, ux, floorY + legH * 0.5, uz, legWidth, legH, 0.42 * s, yaw, shadeColor, palette.shadow, rimColor, figAlpha, 0.1);
  if (unit.role === "damage" && !unit.dead) {
    drawBox(ctx, cam, ux - fCos * 0.3 * s, floorY + (legH + torsoH * 0.65) * 0.5, uz - fSin * 0.3 * s, torsoW * 0.86, (legH + torsoH * 0.5) * 0.86, 0.14 * s, yaw, shadeColor, palette.shadow, rimColor, figAlpha * 0.88, 0.14);
  }
  drawBox(ctx, cam, ux, torsoY, uz, torsoW, torsoH, 0.52 * s, yaw, baseColor, shadeColor, rimColor, figAlpha, isPlayer ? 0.42 : 0.2);
  drawBox(ctx, cam, ux, torsoY + torsoH * 0.36, uz, torsoW * 1.24, 0.28 * s * hMul, 0.58 * s, yaw, baseColor, shadeColor, rimColor, figAlpha, isPlayer ? 0.46 : 0.24);
  drawBox(ctx, cam, ux, headY, uz, 0.46 * s, 0.48 * s * hMul, 0.46 * s, yaw, baseColor, shadeColor, rimColor, figAlpha, isPlayer ? 0.48 : 0.24);

  if (unit.role === "tank" && !unit.dead) {
    drawBox(ctx, cam, ux - 0.62 * s * rCos, torsoY, uz - 0.62 * s * rSin, 0.18 * s, 1.18 * s, 0.8 * s, yaw, palette.bossTrim, shadeColor, rimColor, figAlpha, 0.34);
  }
  if (unit.role === "healer" && !unit.dead) {
    const sx = ux + 0.54 * s * rCos;
    const sz = uz + 0.54 * s * rSin;
    drawBox(ctx, cam, sx, torsoY + 0.22 * s, sz, 0.1 * s, 2.15 * s, 0.1 * s, yaw, shadeColor, palette.shadow, rimColor, figAlpha, 0.2);
    if (unit.cast) {
      project(sx, torsoY + 1.35 * s, sz, cam, p);
      if (p.visible) {
        ctx.fillStyle = rgbString(palette.schools[unit.cast.school] ?? palette.success);
        ctx.globalAlpha = 0.92;
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      }
    }
  }
  if (unit.role === "damage" && !unit.dead) {
    const wx = ux + 0.54 * s * rCos + 0.18 * s * fCos;
    const wz = uz + 0.54 * s * rSin + 0.18 * s * fSin;
    drawBox(ctx, cam, wx, torsoY + 0.18 * s, wz, 0.12 * s, 1.32 * s, 0.12 * s, yaw, rimColor, shadeColor, rimColor, figAlpha, 0.26);
  }
  if (unit.cast && !unit.dead) {
    const castCol = palette.schools[unit.cast.school] ?? palette.accent;
    const r = (isAdd ? 1.55 : 1.0) * (0.9 + (reduced ? 0 : Math.sin(now * 6) * 0.1));
    drawFloorRing(ctx, cam, ux, headY - 0.1, uz, r, rgbString(castCol), 0.85, 2.0, 18, p);
  }
}

function drawBossFigure(ctx, cam, unit, ux, uz, floorY, fCos, fSin, rCos, rSin, yaw, s, hMul, breath, baseColor, shadeColor, rimColor, figAlpha, palette, reduced, now, p, p2) {
  const legH = 1.18 * s * hMul;
  const waistH = 0.42 * s * hMul;
  const torsoH = 1.02 * s * hMul;
  const waistY = floorY + legH + waistH * 0.5;
  const torsoY = waistY + waistH * 0.5 + torsoH * 0.5 + breath;
  const headY = torsoY + torsoH * 0.5 + 0.46 * s * hMul;
  const schoolRgb = unit.cast ? (palette.schools[unit.cast.school] ?? palette.danger) : palette.danger;

  if (!unit.dead) {
    const haloY = torsoY + 0.85 * s;
    const haloX = ux - fCos * 0.95 * s;
    const haloZ = uz - fSin * 0.95 * s;
    const rot = reduced ? 0 : now * 0.34;
    const segs = 6;
    const haloR = 1.88 * s;
    ctx.strokeStyle = rgbString(unit.cast ? schoolRgb : palette.rim, unit.cast ? 0.88 : 0.55);
    ctx.lineWidth = unit.cast ? 2.6 : 1.8;
    ctx.globalAlpha = 1;
    for (let sg = 0; sg < segs; sg++) {
      const a0 = rot + (sg / segs) * TURN + 0.12;
      const a1 = rot + ((sg + 1) / segs) * TURN - 0.18;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k <= 5; k++) {
        const a = a0 + ((a1 - a0) * k) / 5;
        const ox = Math.cos(a) * haloR;
        const oy = Math.sin(a) * haloR;
        project(haloX + ox * rCos, haloY + oy, haloZ + ox * rSin, cam, p);
        if (!p.visible) continue;
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }
      if (started) ctx.stroke();

      const aMid = (a0 + a1) * 0.5;
      const mx0 = Math.cos(aMid) * (haloR - 0.12 * s);
      const my0 = Math.sin(aMid) * (haloR - 0.12 * s);
      const mx1 = Math.cos(aMid) * (haloR + 0.32 * s);
      const my1 = Math.sin(aMid) * (haloR + 0.32 * s);
      project(haloX + mx0 * rCos, haloY + my0, haloZ + mx0 * rSin, cam, p);
      project(haloX + mx1 * rCos, haloY + my1, haloZ + mx1 * rSin, cam, p2);
      if (p.visible && p2.visible) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }
  }

  const mantleX = ux - fCos * 0.58 * s;
  const mantleZ = uz - fSin * 0.58 * s;
  drawBox(ctx, cam, mantleX, floorY + (legH + waistH + torsoH * 0.6) * 0.5, mantleZ, 1.38 * s, (legH + waistH + torsoH * 0.55) * 0.92, 0.24 * s, yaw, shadeColor, palette.shadow, rimColor, figAlpha * 0.92, 0.16);

  const legOff = 0.44 * s;
  drawBox(ctx, cam, ux - legOff * rCos, floorY + legH * 0.5, uz - legOff * rSin, 0.52 * s, legH, 0.58 * s, yaw, baseColor, shadeColor, rimColor, figAlpha, 0.2);
  drawBox(ctx, cam, ux + legOff * rCos, floorY + legH * 0.5, uz + legOff * rSin, 0.52 * s, legH, 0.58 * s, yaw, baseColor, shadeColor, rimColor, figAlpha, 0.2);

  drawBox(ctx, cam, ux, waistY, uz, 1.05 * s, waistH, 0.7 * s, yaw, shadeColor, palette.shadow, rimColor, figAlpha, 0.18);
  drawBox(ctx, cam, ux, torsoY, uz, 1.56 * s, torsoH, 0.96 * s, yaw, baseColor, shadeColor, rimColor, figAlpha, 0.28);

  const pOff = 1.04 * s;
  drawBox(ctx, cam, ux - pOff * rCos, torsoY + 0.34 * s * hMul, uz - pOff * rSin, 0.78 * s, 0.68 * s * hMul, 0.98 * s, yaw, baseColor, shadeColor, rimColor, figAlpha, 0.34);
  drawBox(ctx, cam, ux + pOff * rCos, torsoY + 0.34 * s * hMul, uz + pOff * rSin, 0.78 * s, 0.68 * s * hMul, 0.98 * s, yaw, baseColor, shadeColor, rimColor, figAlpha, 0.34);
  drawBox(ctx, cam, ux - pOff * rCos, torsoY + 0.74 * s * hMul, uz - pOff * rSin, 0.56 * s, 0.26 * s * hMul, 0.72 * s, yaw, palette.bossTrim, shadeColor, rimColor, figAlpha, 0.32);
  drawBox(ctx, cam, ux + pOff * rCos, torsoY + 0.74 * s * hMul, uz + pOff * rSin, 0.56 * s, 0.26 * s * hMul, 0.72 * s, yaw, palette.bossTrim, shadeColor, rimColor, figAlpha, 0.32);

  if (!unit.dead) {
    const cx = ux + fCos * 0.51 * s;
    const cz = uz + fSin * 0.51 * s;
    project(cx, torsoY + 0.08 * s, cz, cam, p);
    if (p.visible) {
      const coreSz = Math.max(4, 0.34 * s * p.scale);
      ctx.fillStyle = rgbString(schoolRgb);
      ctx.globalAlpha = 0.88;
      ctx.fillRect(p.x - coreSz * 0.5, p.y - coreSz * 0.5, coreSz, coreSz);
    }
  }

  const castLift = unit.cast && !unit.dead ? 0.48 * s : 0;
  const armX = ux + 1.38 * s * rCos + 0.35 * s * fCos;
  const armZ = uz + 1.38 * s * rSin + 0.35 * s * fSin;
  drawBox(ctx, cam, armX, torsoY + castLift + 0.1 * s * hMul, armZ, 0.24 * s, 2.2 * s * hMul, 0.24 * s, yaw, shadeColor, palette.shadow, rimColor, figAlpha, 0.2);
  drawBox(ctx, cam, armX + 0.1 * s * fCos, torsoY + castLift + 1.15 * s * hMul, armZ + 0.1 * s * fSin, 0.82 * s, 0.72 * s * hMul, 0.82 * s, yaw, palette.bossTrim, shadeColor, rimColor, figAlpha, 0.32);
  drawBox(ctx, cam, armX + 0.1 * s * fCos, torsoY + castLift + 1.62 * s * hMul, armZ + 0.1 * s * fSin, 0.52 * s, 0.34 * s * hMul, 0.52 * s, yaw, baseColor, shadeColor, rimColor, figAlpha, 0.34);

  drawBox(ctx, cam, ux, headY, uz, 0.66 * s, 0.74 * s * hMul, 0.72 * s, yaw, baseColor, shadeColor, rimColor, figAlpha, 0.32);
  drawBox(ctx, cam, ux, headY + 0.54 * s * hMul, uz, 0.54 * s, 0.38 * s * hMul, 0.58 * s, yaw, palette.bossTrim, shadeColor, rimColor, figAlpha, 0.32);
  drawBox(ctx, cam, ux, headY + 0.88 * s * hMul, uz, 0.22 * s, 0.38 * s * hMul, 0.22 * s, yaw, palette.bossTrim, shadeColor, rimColor, figAlpha, 0.36);

  if (!unit.dead) {
    const ex = ux + fCos * 0.38 * s;
    const ez = uz + fSin * 0.38 * s;
    project(ex, headY + 0.04 * s, ez, cam, p);
    if (p.visible) {
      const ew = Math.max(5, 0.48 * s * p.scale);
      ctx.fillStyle = rgbString(schoolRgb);
      ctx.globalAlpha = 0.96;
      ctx.fillRect(p.x - ew * 0.5, p.y - 2, ew, 4);
    }
  }
}
