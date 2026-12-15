import { shades } from "./light.js";

export const RASTER_PIXELS = 1572864;
const LEVELS = 1024;
const UNIT = 256;
const ROUND = 0.75;
const SPRITE = 16;
const tones = new Map();

function tone(field, color) {
  const key = [color, field.hot, field.dark].join("|");
  let lut = tones.get(key);
  if (!lut) {
    const mix = shades(field, color);
    if (!mix) return null;
    const { rgb, deep, hot, cap } = mix;
    lut = new Uint32Array(LEVELS);
    const rgba = new Uint8ClampedArray(lut.buffer);
    for (let i = 1; i < LEVELS; i++) {
      const heat = i / UNIT;
      const warm = Math.min(1, Math.max(0, (heat - 0.4) / 0.6));
      const white = Math.min(1, Math.max(0, (heat - 1.35) / 2.2)) ** 0.8 * cap;
      for (let c = 0; c < 3; c++) {
        const base = deep[c] + warm * (rgb[c] - deep[c]);
        rgba[i * 4 + c] = base + white * (hot[c] - base);
      }
      rgba[i * 4 + 3] = 255 * (1 - Math.exp(-heat * 5));
    }
    if (tones.size >= 32) tones.clear();
    tones.set(key, lut);
  }
  return lut;
}

export function prepareRaster(ctx, field, color, scale, bleed) {
  const { width, height } = ctx.canvas;
  const lut = width && height && width * height <= RASTER_PIXELS + width + height && typeof color === "string" ? tone(field, color) : null;
  if (!lut) {
    field.raster = null;
    return;
  }
  let raster = field.raster;
  if (raster?.width !== width || raster.height !== height) {
    const image = ctx.createImageData(width, height);
    raster = field.raster = {
      image, width, height, pixels: new Uint32Array(image.data.buffer), heat: new Float32Array(width * height),
      x0: width, y0: height, x1: 0, y1: 0,
    };
  }
  raster.lut = lut;
  raster.scale = scale;
  raster.bleed = bleed;
}

export function dot(field, color, scale) {
  field.scale = typeof color === "string" ? scale : 0;
  if (!field.scale || field.dot?.color === color) return;
  const tile = field.dot?.tile ?? document.createElement("canvas");
  tile.width = tile.height = SPRITE;
  const ctx = tile.getContext("2d");
  ctx.fillStyle = color;
  ctx.arc(SPRITE / 2, SPRITE / 2, SPRITE / 2, 0, 2 * Math.PI);
  ctx.fill();
  field.dot = { tile, color };
}

export function grain(ctx, field, x, y, size, alpha) {
  ctx.globalAlpha = Math.min(1, alpha);
  if (size * field.scale >= 2.5) ctx.drawImage(field.dot.tile, x - size / 2, y - size / 2, size, size);
  else ctx.fillRect(x - size / 2, y - size / 2, size, size);
}

export function stamp(raster, x, y, size, amount) {
  const { width, height, scale, bleed, heat } = raster;
  const half = size * scale / 2;
  const cx = (x + bleed) * scale;
  const cy = (y + bleed) * scale;
  const l = cx - half;
  const t = cy - half;
  const r = Math.min(width, cx + half);
  const b = Math.min(height, cy + half);
  const left = Math.max(0, Math.floor(l));
  const top = Math.max(0, Math.floor(t));
  if (left >= r || top >= b) return;
  if (left < raster.x0) raster.x0 = left;
  if (top < raster.y0) raster.y0 = top;
  if (r > raster.x1) raster.x1 = r;
  if (b > raster.y1) raster.y1 = b;
  const round = half >= ROUND;
  for (let row = top; row < b; row++) {
    const coverage = amount * (Math.min(row + 1, b) - Math.max(row, t));
    const dy = row + 0.5 - cy;
    let p = row * width + left;
    for (let col = left; col < r; col++, p++) {
      const dx = col + 0.5 - cx;
      heat[p] += round ? amount * Math.min(1, Math.max(0, half + 0.5 - Math.sqrt(dx * dx + dy * dy)))
        : coverage * (Math.min(col + 1, r) - Math.max(col, l));
    }
  }
}

export function develop(ctx, raster) {
  const { width, heat, pixels, lut, x0, y0 } = raster;
  const x1 = Math.ceil(raster.x1);
  const y1 = Math.ceil(raster.y1);
  if (x1 <= x0 || y1 <= y0) return;
  const last = LEVELS - 1;
  const limit = last / UNIT;
  for (let y = y0; y < y1; y++) {
    let i = y * width + x0;
    for (let x = x0; x < x1; x++, i++) {
      const value = heat[i];
      if (value > 0) {
        pixels[i] = lut[value < limit ? (value * UNIT) | 0 : last];
        heat[i] = 0;
      } else pixels[i] = 0;
    }
  }
  ctx.putImageData(raster.image, 0, 0, x0, y0, x1 - x0, y1 - y0);
  raster.x0 = width;
  raster.y0 = raster.height;
  raster.x1 = raster.y1 = 0;
}
