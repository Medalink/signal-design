const TURN = Math.PI * 2;
const BOX_CORNERS = new Float32Array(24);
const BOX_SX = new Float32Array(8);
const BOX_SY = new Float32Array(8);

const BOX_FACES = [
  [0, 1, 2, 3, 0, -1, 0],
  [4, 7, 6, 5, 0, 1, 0],
  [0, 4, 5, 1, 0, 0, -1],
  [2, 6, 7, 3, 0, 0, 1],
  [0, 3, 7, 4, -1, 0, 0],
  [1, 5, 6, 2, 1, 0, 0],
];

const LIGHT_X = -0.36;
const LIGHT_Y = 0.82;
const LIGHT_Z = -0.44;

export function mixRgb(a, b, t) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const r = Math.round(a[0] + (b[0] - a[0]) * k);
  const g = Math.round(a[1] + (b[1] - a[1]) * k);
  const bl = Math.round(a[2] + (b[2] - a[2]) * k);
  return `rgb(${r},${g},${bl})`;
}

export function rgbString(c, alpha = 1) {
  if (alpha >= 0.999) return `rgb(${c[0]},${c[1]},${c[2]})`;
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha.toFixed(3)})`;
}

export function project(wx, wy, wz, cam, out) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const dz = wz - cam.z;
  const rx = dx * cam.rx + dy * cam.ry + dz * cam.rz;
  const uy = dx * cam.ux + dy * cam.uy + dz * cam.uz;
  const fz = dx * cam.fx + dy * cam.fy + dz * cam.fz;
  if (fz <= 0.6) {
    out.visible = false;
    out.fz = fz;
    return out;
  }
  const s = cam.focal / fz;
  out.x = cam.cx + rx * s;
  out.y = cam.cy - uy * s;
  out.scale = s;
  out.fz = fz;
  out.visible = true;
  return out;
}

export function buildCamera(cam, width, height, targetX, targetY, targetZ, posX, posY, posZ, fovScale, cyFrac = 0.5) {
  cam.x = posX;
  cam.y = posY;
  cam.z = posZ;
  cam.cx = width * 0.5;
  cam.cy = height * cyFrac;
  const aspect = width / Math.max(1, height);
  const adjustedScale = aspect < 1 ? fovScale * Math.max(0.76, aspect * 1.1) : fovScale;
  cam.focal = height * adjustedScale;

  let fx = targetX - posX;
  let fy = targetY - posY;
  let fz = targetZ - posZ;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl;
  fy /= fl;
  fz /= fl;

  let rx = fz;
  let rz = -fx;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl;
  rz /= rl;

  cam.fx = fx;
  cam.fy = fy;
  cam.fz = fz;
  cam.rx = rx;
  cam.ry = 0;
  cam.rz = rz;
  cam.ux = fy * rz;
  cam.uy = fz * rx - fx * rz;
  cam.uz = -fy * rx;
}

export function drawBox(ctx, cam, cx, cy, cz, w, h, d, yaw, baseRgb, shadeRgb, rimRgb, alpha = 1, edgeAlpha = 0.14) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);

  const lx = [-hw, hw, hw, -hw, -hw, hw, hw, -hw];
  const ly = [-hh, -hh, -hh, -hh, hh, hh, hh, hh];
  const lz = [-hd, -hd, hd, hd, -hd, -hd, hd, hd];

  for (let i = 0; i < 8; i++) {
    const wx = cx + lx[i] * cos - lz[i] * sin;
    const wy = cy + ly[i];
    const wz = cz + lx[i] * sin + lz[i] * cos;
    BOX_CORNERS[i * 3] = wx;
    BOX_CORNERS[i * 3 + 1] = wy;
    BOX_CORNERS[i * 3 + 2] = wz;

    const dx = wx - cam.x;
    const dy = wy - cam.y;
    const dz = wz - cam.z;
    const fz = dx * cam.fx + dy * cam.fy + dz * cam.fz;
    if (fz <= 0.5) return;
    const s = cam.focal / fz;
    const rx = dx * cam.rx + dy * cam.ry + dz * cam.rz;
    const uy = dx * cam.ux + dy * cam.uy + dz * cam.uz;
    BOX_SX[i] = cam.cx + rx * s;
    BOX_SY[i] = cam.cy - uy * s;
  }

  for (let f = 0; f < 6; f++) {
    const face = BOX_FACES[f];
    const i0 = face[0];
    const i1 = face[1];
    const i2 = face[2];
    const i3 = face[3];
    const nx = face[4] * cos - face[6] * sin;
    const ny = face[5];
    const nz = face[4] * sin + face[6] * cos;

    const vx = (BOX_CORNERS[i0 * 3] + BOX_CORNERS[i2 * 3]) * 0.5 - cam.x;
    const vy = (BOX_CORNERS[i0 * 3 + 1] + BOX_CORNERS[i2 * 3 + 1]) * 0.5 - cam.y;
    const vz = (BOX_CORNERS[i0 * 3 + 2] + BOX_CORNERS[i2 * 3 + 2]) * 0.5 - cam.z;
    if (nx * vx + ny * vy + nz * vz >= 0) continue;

    const lit = Math.max(0, Math.min(1, 0.5 + 0.5 * (nx * LIGHT_X + ny * LIGHT_Y + nz * LIGHT_Z)));
    ctx.fillStyle = lit > 0.52 ? mixRgb(baseRgb, rimRgb, (lit - 0.52) * 0.72) : mixRgb(shadeRgb, baseRgb, lit / 0.52);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(BOX_SX[i0], BOX_SY[i0]);
    ctx.lineTo(BOX_SX[i1], BOX_SY[i1]);
    ctx.lineTo(BOX_SX[i2], BOX_SY[i2]);
    ctx.lineTo(BOX_SX[i3], BOX_SY[i3]);
    ctx.closePath();
    ctx.fill();

    if (edgeAlpha > 0 && ny >= 0) {
      ctx.strokeStyle = rgbString(rimRgb, edgeAlpha * alpha);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

export function drawFloorRing(ctx, cam, x, y, z, radius, color, alpha, lineWidth = 1.6, segs = 28, p) {
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * TURN;
    project(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius, cam, p);
    if (!p.visible) continue;
    if (!started) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  if (!started) return;
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

export function drawFilledDisc(ctx, cam, x, y, z, radius, fill, stroke, alpha, segs = 24, p) {
  ctx.beginPath();
  let count = 0;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * TURN;
    project(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius, cam, p);
    if (!p.visible) continue;
    if (count === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
    count++;
  }
  if (count < 3) return;
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.globalAlpha = alpha;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.globalAlpha = Math.min(1, alpha * 1.9);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export function drawTelegraph(ctx, cam, t, now, colorRgb, p, p2) {
  const dur = Math.max(0.1, t.end - t.start);
  const progress = Math.max(0, Math.min(1, (now - t.start) / dur));
  const burstProgress = t.state === "burst" ? Math.max(0, Math.min(1, (now - t.end) / Math.max(0.1, t.burstEnd - t.end))) : 0;

  if (t.kind === "cone") {
    const segs = 18;
    const a0 = t.angle - t.arc * 0.5;
    const drawSector = (rad, fillAlpha, strokeAlpha) => {
      ctx.beginPath();
      project(t.x, 0.19, t.y, cam, p);
      if (!p.visible) return;
      ctx.moveTo(p.x, p.y);
      for (let i = 0; i <= segs; i++) {
        const a = a0 + (i / segs) * t.arc;
        project(t.x + Math.cos(a) * rad, 0.19, t.y + Math.sin(a) * rad, cam, p2);
        if (p2.visible) ctx.lineTo(p2.x, p2.y);
      }
      ctx.closePath();
      if (fillAlpha > 0) {
        ctx.fillStyle = rgbString(colorRgb, fillAlpha);
        ctx.globalAlpha = 1;
        ctx.fill();
      }
      if (strokeAlpha > 0) {
        ctx.strokeStyle = rgbString(colorRgb, strokeAlpha);
        ctx.lineWidth = 2;
        ctx.globalAlpha = 1;
        ctx.stroke();
      }
    };
    if (t.state === "burst") {
      drawSector(t.radius * (1 + burstProgress * 0.08), (1 - burstProgress) * 0.48, (1 - burstProgress) * 0.9);
    } else {
      drawSector(t.radius, 0.08, 0.55);
      drawSector(t.radius * progress, 0.24 + progress * 0.16, 0.92);
    }
    return;
  }

  if (t.kind === "ring") {
    if (t.state === "burst") {
      const r = t.radius * (0.4 + burstProgress * 0.72);
      drawFloorRing(ctx, cam, t.x, 0.22, t.y, r, rgbString(colorRgb), (1 - burstProgress) * 0.92, 4.5, 44, p);
      drawFloorRing(ctx, cam, t.x, 0.22, t.y, r * 0.85, rgbString(colorRgb), (1 - burstProgress) * 0.5, 2, 36, p);
    } else {
      drawFloorRing(ctx, cam, t.x, 0.2, t.y, t.radius, rgbString(colorRgb), 0.42, 1.5, 44, p);
      drawFloorRing(ctx, cam, t.x, 0.21, t.y, t.radius * progress, rgbString(colorRgb), 0.86, 2.8, 44, p);
    }
    return;
  }

  if (t.kind === "pool") {
    const pulse = 0.2 + Math.sin(now * 4 + t.x) * 0.06;
    drawFilledDisc(ctx, cam, t.x, 0.16, t.y, t.radius, rgbString(colorRgb), rgbString(colorRgb), pulse, 24, p);
    drawFloorRing(ctx, cam, t.x, 0.17, t.y, t.radius * (0.45 + 0.35 * ((now * 0.7 + t.x * 0.1) % 1)), rgbString(colorRgb), 0.42, 1.3, 20, p);
  }
}

export function drawEffect(ctx, cam, fx, now, colorRgb, p, p2) {
  const dur = Math.max(0.05, fx.end - fx.start);
  const t = Math.max(0, Math.min(1, (now - fx.start) / dur));
  const yFrom = fx.fromId === "boss" ? 5.2 : 1.5;
  const yTo = fx.toId === "boss" ? 4.4 : 1.3;

  if (fx.kind === "beam") {
    project(fx.fromX, yFrom, fx.fromY, cam, p);
    project(fx.toX, yTo, fx.toY, cam, p2);
    if (!p.visible || !p2.visible) return;
    ctx.strokeStyle = rgbString(colorRgb);
    ctx.globalAlpha = (1 - t) * 0.35;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    ctx.globalAlpha = (1 - t) * 0.96;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    return;
  }

  if (fx.kind === "projectile") {
    const arc = Math.sin(t * Math.PI) * 1.4;
    const x = fx.fromX + (fx.toX - fx.fromX) * t;
    const y = yFrom + (yTo - yFrom) * t + arc;
    const z = fx.fromY + (fx.toY - fx.fromY) * t;
    const t0 = Math.max(0, t - 0.18);
    const arc0 = Math.sin(t0 * Math.PI) * 1.4;
    const x0 = fx.fromX + (fx.toX - fx.fromX) * t0;
    const y0 = yFrom + (yTo - yFrom) * t0 + arc0;
    const z0 = fx.fromY + (fx.toY - fx.fromY) * t0;
    project(x0, y0, z0, cam, p);
    project(x, y, z, cam, p2);
    if (!p.visible || !p2.visible) return;
    ctx.strokeStyle = rgbString(colorRgb);
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(1.5, 4.5 * Math.min(1.4, p2.scale * 0.025));
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    const sz = Math.max(3, 6 * Math.min(1.5, p2.scale * 0.03));
    ctx.fillStyle = rgbString(colorRgb);
    ctx.globalAlpha = 1;
    ctx.fillRect(p2.x - sz * 0.5, p2.y - sz * 0.5, sz, sz);
    return;
  }

  if (fx.kind === "slash") {
    project(fx.toX, yTo, fx.toY, cam, p);
    if (!p.visible) return;
    const r = Math.max(10, 26 * Math.min(1.8, p.scale * 0.04)) * (0.7 + t * 0.7);
    ctx.strokeStyle = rgbString(colorRgb);
    ctx.globalAlpha = (1 - t) * 0.92;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, -0.7 + t, 0.9 + t);
    ctx.stroke();
  }
}
