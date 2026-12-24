import { mixRgbArr } from "./world-theme.js";
import { drawBox, mixRgb, project, rgbString } from "./world-draw.js";

const TURN = Math.PI * 2;

export function drawBackdrop(ctx, palette, width, height) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  if (palette.isLight) {
    grad.addColorStop(0, rgbString(palette.tone1));
    grad.addColorStop(0.44, rgbString(palette.tone2));
    grad.addColorStop(1, rgbString(palette.tone0));
  } else {
    grad.addColorStop(0, rgbString(palette.tone0));
    grad.addColorStop(0.38, rgbString(palette.tone1));
    grad.addColorStop(0.68, mixRgb(palette.tone0, palette.tone2, 0.55));
    grad.addColorStop(1, rgbString(palette.tone0));
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width * 0.5, height * 0.34, 12, width * 0.5, height * 0.34, Math.max(width, height) * 0.58);
  glow.addColorStop(0, rgbString(palette.fg, palette.isLight ? 0.14 : 0.08));
  glow.addColorStop(1, rgbString(palette.fg, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
}

export function drawOuterVault(ctx, cam, arena, palette, pA, pB) {
  const arches = arena.outerArches;
  for (let i = 0; i < arches.length; i++) {
    const a = arches[i];
    project(a.x, a.height * 0.4, a.z, cam, pA);
    if (!pA.visible || pA.fz < 12) continue;
    const fogT = Math.max(0.32, Math.min(0.82, (pA.fz - 28) / 48));
    const base = mixRgbArr(palette.stoneShade, palette.fog, fogT);
    drawBox(ctx, cam, a.x, a.height * 0.5 - 3, a.z, a.width, a.height, a.depth, -a.angle, base, palette.fog, palette.stone, 0.72, 0.05);
  }

  ctx.strokeStyle = rgbString(palette.stone, palette.isLight ? 0.24 : 0.18);
  ctx.lineWidth = 2;
  ctx.globalAlpha = 1;
  for (let i = 0; i < arena.ribs.length; i++) {
    const rb = arena.ribs[i];
    project(rb.x0, 26, rb.z0, cam, pA);
    project(rb.x1, 32, rb.z1, cam, pB);
    if (pA.visible && pB.visible) {
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
    }
  }
}

export function drawFloorSlabs(ctx, cam, arena, palette, pA) {
  const slabs = arena.floorRings;
  for (let i = 0; i < slabs.length; i++) {
    const s = slabs[i];
    project(Math.cos(s.aMid) * s.rMid, s.y, Math.sin(s.aMid) * s.rMid, cam, pA);
    if (!pA.visible) continue;

    project(Math.cos(s.a0) * s.r0, s.y, Math.sin(s.a0) * s.r0, cam, pA);
    if (!pA.visible) continue;
    const sx0 = pA.x;
    const sy0 = pA.y;
    const fz0 = pA.fz;

    project(Math.cos(s.a1) * s.r0, s.y, Math.sin(s.a1) * s.r0, cam, pA);
    if (!pA.visible) continue;
    const sx1 = pA.x;
    const sy1 = pA.y;

    project(Math.cos(s.a1) * s.r1, s.y, Math.sin(s.a1) * s.r1, cam, pA);
    if (!pA.visible) continue;
    const sx2 = pA.x;
    const sy2 = pA.y;

    project(Math.cos(s.a0) * s.r1, s.y, Math.sin(s.a0) * s.r1, cam, pA);
    if (!pA.visible) continue;

    const distFade = Math.max(0, Math.min(0.68, (fz0 - 24) / 40));
    const base = s.ring <= 1
      ? mixRgbArr(palette.floorBase, palette.floorLight, 0.34 + s.tone * 0.015)
      : s.tone >= 0
        ? mixRgbArr(palette.floorBase, palette.floorLight, s.tone * 0.025)
        : mixRgbArr(palette.floorBase, palette.floorDark, -s.tone * 0.03);
    ctx.fillStyle = mixRgb(base, palette.fog, distFade);
    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(sx1, sy1);
    ctx.lineTo(sx2, sy2);
    ctx.lineTo(pA.x, pA.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = rgbString(s.ring === 0 ? palette.rim : palette.stoneShade, s.ring === 0 ? 0.24 : 0.42);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

export function drawRuneRing(ctx, cam, boss, palette, reduced, now, phaseIndex, stackCount, pA, pB) {
  const cx = boss && !boss.dead ? boss.x : 0;
  const cz = boss && !boss.dead ? boss.y : 7.5;
  const rot = reduced ? 0 : now * (0.14 + phaseIndex * 0.09);
  const activeColor = phaseIndex >= 2
    ? palette.danger
    : boss?.cast
      ? palette.schools[boss.cast.school] ?? palette.accent
      : palette.rim;
  const ringAlpha = phaseIndex >= 2 ? 0.42 + Math.min(0.35, stackCount * 0.04) : boss?.cast ? 0.5 : 0.28;
  const radii = [5.1, 6.4, 7.6];

  for (let r = 0; r < radii.length; r++) {
    const rad = radii[r];
    const segs = r === 1 ? 12 : 8;
    const dir = r === 1 ? -1 : 1;
    const step = TURN / segs;
    ctx.strokeStyle = rgbString(r === 1 ? activeColor : palette.rim, r === 1 ? ringAlpha : 0.2);
    ctx.lineWidth = r === 1 ? 1.8 : 1.1;
    ctx.globalAlpha = 1;
    for (let i = 0; i < segs; i++) {
      const a0 = rot * dir + i * step + 0.08;
      const a1 = rot * dir + (i + 1) * step - 0.14;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k <= 5; k++) {
        const a = a0 + ((a1 - a0) * k) / 5;
        project(cx + Math.cos(a) * rad, 0.31, cz + Math.sin(a) * rad, cam, pA);
        if (!pA.visible) continue;
        if (!started) { ctx.moveTo(pA.x, pA.y); started = true; }
        else ctx.lineTo(pA.x, pA.y);
      }
      if (started) ctx.stroke();
    }
  }

  ctx.strokeStyle = rgbString(activeColor, ringAlpha * 0.65);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    const a = rot * 0.6 + (i / 8) * TURN;
    project(cx + Math.cos(a) * 4.9, 0.31, cz + Math.sin(a) * 4.9, cam, pA);
    project(cx + Math.cos(a) * 6.5, 0.31, cz + Math.sin(a) * 6.5, cam, pB);
    if (pA.visible && pB.visible) {
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
    }
  }
}

export function drawLightShafts(ctx, cam, palette, reduced, now, pA, pB) {
  const sway = reduced ? 0 : Math.sin(now * 0.25) * 0.8;
  const shafts = [
    { x0: -11 + sway, z0: 9, w: 3.6, x1: -2 + sway, z1: 7 },
    { x0: 8 - sway, z0: 11, w: 4.2, x1: 1 - sway, z1: 6.5 },
  ];
  for (let i = 0; i < shafts.length; i++) {
    const s = shafts[i];
    project(s.x0 - s.w, 19, s.z0, cam, pA);
    const t0x = pA.x, t0y = pA.y, tv0 = pA.visible;
    project(s.x0 + s.w, 19, s.z0, cam, pA);
    const t1x = pA.x, t1y = pA.y, tv1 = pA.visible;
    project(s.x1 + s.w * 1.4, 0, s.z1, cam, pB);
    const b1x = pB.x, b1y = pB.y, bv1 = pB.visible;
    project(s.x1 - s.w * 1.4, 0, s.z1, cam, pB);
    if (!tv0 || !tv1 || !bv1 || !pB.visible) continue;

    const sg = ctx.createLinearGradient(t0x, t0y, pB.x, pB.y);
    sg.addColorStop(0, rgbString(palette.fg, palette.isLight ? 0.04 : 0.055));
    sg.addColorStop(0.7, rgbString(palette.fg, palette.isLight ? 0.015 : 0.025));
    sg.addColorStop(1, rgbString(palette.fg, 0));
    ctx.globalAlpha = 1;
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(t0x, t0y);
    ctx.lineTo(t1x, t1y);
    ctx.lineTo(b1x, b1y);
    ctx.lineTo(pB.x, pB.y);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawArenaProps(ctx, cam, arena, palette) {
  for (let i = 0; i < arena.rimBlocks.length; i++) {
    const b = arena.rimBlocks[i];
    if (b.missing) continue;
    const bdx = b.x - cam.x;
    const bdz = b.z - cam.z;
    if (bdx * cam.fx + bdz * cam.fz < 6 && Math.abs(bdx * cam.rx + bdz * cam.rz) < 6) continue;
    drawBox(ctx, cam, b.x, -1.45, b.z, b.w, b.h, b.d, -b.angle + Math.PI * 0.5, palette.stoneShade, palette.fog, palette.stone, 0.94, 0.14);
  }
  const sortedPillars = arena.pillars.slice().sort((a, b) => ((b.x - cam.x) ** 2 + (b.z - cam.z) ** 2) - ((a.x - cam.x) ** 2 + (a.z - cam.z) ** 2));
  for (let i = 0; i < sortedPillars.length; i++) {
    const pl = sortedPillars[i];
    const pdx = pl.x - cam.x;
    const pdz = pl.z - cam.z;
    const fwd = pdx * cam.fx + pdz * cam.fz;
    const lat = Math.abs(pdx * cam.rx + pdz * cam.rz);
    if (fwd < 15 && lat < 5.5) continue;
    drawBox(ctx, cam, pl.x, 0.48, pl.z, pl.width * 1.32, 0.96, pl.width * 1.32, -pl.angle, palette.stone, palette.stoneShade, palette.rim, 1, 0.16);
    drawBox(ctx, cam, pl.x, 0.96 + pl.height * 0.5, pl.z, pl.width, pl.height, pl.width, -pl.angle + pl.tilt, palette.stone, palette.stoneShade, palette.rim, 1, 0.16);
    if (pl.capStep && !pl.broken) {
      drawBox(ctx, cam, pl.x, 0.96 + pl.height + 0.35, pl.z, pl.width * 1.36, 0.7, pl.width * 1.36, -pl.angle, palette.stone, palette.stoneShade, palette.rim, 1, 0.24);
    }
  }
  for (let i = 0; i < arena.rubble.length; i++) {
    const rb = arena.rubble[i];
    drawBox(ctx, cam, rb.x, rb.h * 0.5 - 0.05, rb.z, rb.w, rb.h, rb.d, rb.yaw, palette.stone, palette.stoneShade, palette.rim, 0.94, 0.12);
  }
}

export function drawDust(ctx, cam, arena, palette, reduced, now, pA) {
  const dust = arena.dust;
  const count = dust.length / 4;
  ctx.fillStyle = rgbString(palette.rim);
  ctx.globalAlpha = 0.26;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    const sway = reduced ? 0 : Math.sin(now * 0.45 + i * 1.3) * 0.85;
    const rise = reduced ? 0 : ((now * (0.4 + dust[o + 3] * 0.35) + i * 0.7) % 14);
    const y = ((dust[o + 1] + rise) % 14.5) + 0.5;
    project(dust[o] + sway, y, dust[o + 2] + Math.cos(now * 0.32 + i) * 0.5, cam, pA);
    if (!pA.visible || pA.fz < 3 || pA.fz > 54) continue;
    const sz = Math.max(1.2, Math.min(3.2, 2.2 * pA.scale * 0.008));
    ctx.rect(pA.x, pA.y, sz, sz);
  }
  ctx.fill();
}
