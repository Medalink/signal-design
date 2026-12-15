import { rgbOf } from "../decor/colors.js";

const textures = new Map();
const SIDE = 128;
const MID = SIDE / 2;
const WARM = 0.36;
const LEVELS = 512;
const KNEE = 220;

function texture(color, hot, cap) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = SIDE;
  const ctx = tile.getContext("2d");
  const tint = (mix, alpha) => `rgba(${color.map((v, i) => Math.round(v + mix * cap * (hot[i] - v)))},${alpha})`;
  const glow = ctx.createRadialGradient(MID, MID, 0, MID, MID, MID);
  glow.addColorStop(0, tint(1, 1));
  glow.addColorStop(0.05, tint(0.92, 0.95));
  glow.addColorStop(0.11, tint(0.45, 0.5));
  glow.addColorStop(0.24, tint(0.08, 0.2));
  glow.addColorStop(0.5, tint(0, 0.055));
  glow.addColorStop(1, tint(0, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SIDE, SIDE);
  ctx.translate(MID, MID);
  const ray = ctx.createRadialGradient(0, 0, 0, 0, 0, MID);
  ray.addColorStop(0, tint(1, 0.55));
  ray.addColorStop(0.3, tint(0.5, 0.2));
  ray.addColorStop(1, tint(0, 0));
  ctx.fillStyle = ray;
  for (let i = 0; i < 2; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.save();
    ctx.scale(1, 0.05);
    ctx.fillRect(-MID, -MID, SIDE, SIDE);
    ctx.restore();
  }
  return tile;
}

const PAD = 5;
const DIAMETER = PAD * 2 + 1;
let kernels;

function falloff() {
  const slices = [];
  for (let phase = 0; phase < 16; phase++) {
    const weights = new Float32Array(DIAMETER * DIAMETER);
    let i = 0;
    for (let y = -PAD; y <= PAD; y++) {
      for (let x = -PAD; x <= PAD; x++) {
        const distance = Math.hypot(x - (phase & 3) / 4, y - (phase >>> 2) / 4) / PAD;
        weights[i++] = Math.max(0, Math.exp(-distance * 5.3) - 0.005);
      }
    }
    slices.push(weights);
  }
  return slices;
}

export function shades(field, css) {
  const rgb = rgbOf(css);
  const hot = rgbOf(field.hot);
  if (!rgb || !hot) return null;
  const peak = Math.max(1, ...rgb);
  return {
    rgb, hot, cap: field.dark ? 1 : 0.18,
    deep: field.dark ? rgb.map((v) => v * (v / peak) ** 0.7) : rgb,
  };
}

function palette(field, css) {
  if (typeof css !== "string") css = field.tint;
  const key = [css, field.hot, field.dark].join("|");
  let colors = textures.get(key);
  if (!colors) {
    const mix = shades(field, css);
    if (!mix) return null;
    const { rgb, hot, cap, deep } = mix;
    const ramp = new Uint32Array(LEVELS);
    const ceiling = 1 - Math.exp(-(LEVELS - 1) / KNEE);
    const rgba = new Uint8ClampedArray(ramp.buffer);
    for (let i = 1; i < ramp.length; i++) {
      const k = i * 4;
      const level = (1 - Math.exp(-i / KNEE)) / ceiling;
      const warm = Math.min(1, level / WARM);
      const heat = Math.max(0, (level - WARM) / (1 - WARM)) ** 1.7;
      for (let c = 0; c < 3; c++) {
        const base = deep[c] + warm * (rgb[c] - deep[c]);
        rgba[k + c] = base + heat * cap * (hot[c] - base);
      }
      rgba[k + 3] = Math.max(1, 255 * level * (field.dark ? 1 : 0.6));
    }
    colors = { ramp, spark: texture(rgb, hot, cap) };
    if (textures.size >= 32) textures.clear();
    textures.set(key, colors);
  }
  return colors;
}

const PASSES = 3;
const AURA = 1.8;
const SPILL = [0.625, 0.875, 0.125, 0.375];

function edge(length, fade) {
  const out = new Float32Array(length).fill(1);
  if (fade > 0) {
    for (let i = 0; i < length; i++) {
      const t = Math.min(1, Math.max(0, (Math.min(i - PAD, length - 1 - PAD - i) + 0.5) / fade));
      out[i] = t * t * (3 - 2 * t);
    }
  }
  return out;
}

export function lights(field, color, width, height, bleed, radius, aura = field.options.aura, rim = 0) {
  if (!field.options.glow || !radius || !field.level || !field.options.opacity || !width || !height) return null;
  const colors = palette(field, color);
  if (!colors) return null;
  kernels ??= falloff();
  const scale = Math.min(1, PAD / radius, Math.sqrt(131072 / (width * height)));
  const w = Math.ceil(width * scale);
  const h = Math.ceil(height * scale);
  let batch = field.lights;
  if (!batch) {
    const tile = document.createElement("canvas");
    batch = field.lights = { tile, context: tile.getContext("2d"), glints: new Float32Array(256) };
  }
  if (batch.w !== w || batch.h !== h) {
    batch.w = w;
    batch.h = h;
    batch.tile.width = batch.stride = w + 2 * PAD;
    batch.tile.height = h + 2 * PAD;
    batch.image = batch.context.createImageData(batch.tile.width, batch.tile.height);
    batch.pixels = new Uint32Array(batch.image.data.buffer);
    batch.energy = new Float32Array(batch.pixels.length);
    batch.cw = (batch.tile.width >> 2) + 3;
    batch.coarse = new Float32Array(batch.cw * ((batch.tile.height >> 2) + 3));
    batch.scratch = new Float32Array(batch.coarse.length);
    batch.row = new Float32Array(batch.cw);
    batch.edges = "";
  } else batch.energy.fill(0);
  const fade = Math.min(radius * 2, Math.min(width, height) * 0.3);
  const edges = fade + "|" + rim;
  if (batch.edges !== edges) {
    batch.edges = edges;
    batch.fadeX = edge(batch.tile.width, fade * w / width);
    batch.fadeY = edge(batch.tile.height, fade * h / height);
    batch.rimX = edge(batch.tile.width, rim * w / width);
    batch.rimY = edge(batch.tile.height, rim * h / height);
  }
  batch.width = width;
  batch.height = height;
  batch.sx = w / width;
  batch.sy = h / height;
  batch.bleed = bleed;
  batch.colors = colors;
  batch.aura = aura;
  batch.used = 0;
  return batch;
}

export function glint(batch, x, y, radius, intensity) {
  if (intensity < 0.035) return;
  const i = batch.used;
  if (i === batch.glints.length) {
    const bigger = new Float32Array(i * 2);
    bigger.set(batch.glints);
    batch.glints = bigger;
  }
  const points = batch.glints;
  points[i] = x;
  points[i + 1] = y;
  points[i + 2] = radius;
  points[i + 3] = intensity;
  batch.used = i + 4;
}

export function emit(batch, x, y, intensity) {
  const { energy, stride, bleed } = batch;
  const u = Math.floor((x + bleed) * batch.sx * 4);
  const v = Math.floor((y + bleed) * batch.sy * 4);
  const left = u >> 2;
  const top = v >> 2;
  if (left < 0 || top < 0 || left >= batch.w || top >= batch.h) return;
  const weights = kernels[(u & 3) + (v & 3) * 4];
  const amount = 255 * intensity;
  let k = 0;
  let i = top * stride + left;
  for (let row = 0; row < DIAMETER; row++, i += stride) {
    for (let col = 0; col < DIAMETER; col++) energy[i + col] += amount * weights[k++];
  }
}

function soften(batch) {
  const { energy, stride, coarse, scratch, cw } = batch;
  coarse.fill(0);
  const rows = energy.length / stride;
  let i = 0;
  for (let y = 0; y < rows; y++) {
    const start = ((y >> 2) + 1) * cw + 1;
    for (let x = 0; x < stride; x++) coarse[start + (x >> 2)] += energy[i++];
  }
  const last = coarse.length - cw;
  for (let pass = 0; pass < PASSES; pass++) {
    for (let k = 1; k < coarse.length - 1; k++) scratch[k] = coarse[k - 1] + 2 * coarse[k] + coarse[k + 1];
    for (let k = cw; k < last; k++) coarse[k] = scratch[k - cw] + 2 * scratch[k] + scratch[k + cw];
  }
}

function expose(batch, gain) {
  const { energy, pixels, stride, coarse, cw, row, fadeX, fadeY, rimX, rimY } = batch;
  const { ramp } = batch.colors;
  const top = LEVELS - 1;
  const rows = energy.length / stride;
  let i = 0;
  for (let y = 0; y < rows; y++) {
    const near = ((y >> 2) + ((y & 3) >> 1)) * cw;
    const blend = SPILL[y & 3];
    const lift = gain * fadeY[y];
    const hold = rimY[y];
    for (let c = 0; c < cw; c++) row[c] = (coarse[near + c] + (coarse[near + cw + c] - coarse[near + c]) * blend) * lift;
    for (let x = 0; x < stride; x++, i++) {
      const c = (x >> 2) + ((x & 3) >> 1);
      const value = energy[i] * hold * rimX[x] + (row[c] + (row[c + 1] - row[c]) * SPILL[x & 3]) * fadeX[x];
      pixels[i] = ramp[value < top ? (value + 0.5) | 0 : top];
    }
  }
}

export function illuminate(ctx, batch, dark) {
  if (!batch) return;
  const { w, h, bleed, colors, glints, used, tile, aura } = batch;
  if (aura) soften(batch);
  else batch.coarse.fill(0);
  expose(batch, aura * AURA * (dark ? 1 : 0.5) / 16 ** (PASSES + 1));
  batch.context.putImageData(batch.image, 0, 0);
  if (dark) ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 1;
  ctx.drawImage(tile, PAD, PAD, w, h, -bleed, -bleed, batch.width, batch.height);
  for (let i = 0; i < used; i += 4) {
    const r = glints[i + 2];
    ctx.globalAlpha = Math.min(1, glints[i + 3]);
    ctx.drawImage(colors.spark, glints[i] - r, glints[i + 1] - r, 2 * r, 2 * r);
  }
  if (dark) ctx.globalCompositeOperation = "source-over";
}
