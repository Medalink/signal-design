const TWO_PI = Math.PI * 2;
const DEFAULT_COLORS = {
  tone0: [7, 7, 8],
  tone1: [14, 15, 16],
  tone2: [19, 20, 22],
  tone3: [25, 26, 29],
  fg: [250, 250, 250],
  fgMuted: [184, 184, 184],
  fgSubtle: [130, 130, 136],
  lineStrong: [51, 51, 51],
  accent: [0, 212, 255],
  success: [0, 255, 136],
  danger: [255, 71, 117],
  warning: [255, 106, 0],
  pending: [255, 184, 0],
  extra: [157, 115, 255],
};

function hashSeed(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) {
    let h = seed | 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }
  const text = String(seed ?? 0);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 13)) >>> 0;
}

export function createSeededRng(seed = 42) {
  let state = hashSeed(seed) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

export function fbm2D(x, y, seed, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, y * freq, seed + i * 1013) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return norm > 0 ? sum / norm : 0;
}

export function sampleTerrainHeight(wx, wy, options = {}) {
  const seed = hashSeed(options.seed ?? 42);
  const freq = options.frequency ?? 0.022;
  const warp = options.warp ?? 0.65;
  const sx = wx * freq;
  const sy = wy * freq;
  const wxOff = warp > 0 ? (fbm2D(sx + 5.2, sy + 1.3, seed + 17, 3) - 0.5) * warp : 0;
  const wyOff = warp > 0 ? (fbm2D(sx + 1.7, sy + 9.2, seed + 53, 3) - 0.5) * warp : 0;
  let h = fbm2D(sx + wxOff, sy + wyOff, seed, 4);

  const ridge = 1 - Math.abs(fbm2D(sx * 1.4 - 3.1, sy * 1.4 + 2.4, seed + 97, 3) * 2 - 1);
  h = h * 0.72 + ridge * ridge * 0.28;

  if (options.arenaRadius > 0) {
    const dist = Math.hypot(wx, wy);
    const r = options.arenaRadius;
    const floorNorm = Math.min(1, dist / r);
    const inside = 0.16 + Math.pow(floorNorm, 3.2) * 0.08 + (h - 0.5) * 0.045;
    if (dist <= r * 0.94) return Math.max(0.05, Math.min(0.95, inside));
    const t = Math.min(1, (dist - r * 0.94) / (r * 0.52));
    const smooth = fade(t);
    const rim = 0.42 + h * 0.54 + Math.min(0.24, Math.max(0, (dist - r) / (r * 1.4)) * 0.24);
    return Math.max(0.05, Math.min(0.98, lerp(inside, rim, smooth)));
  }

  return Math.max(0, Math.min(1, h));
}

export function createMapColorParser() {
  if (typeof document === "undefined") {
    return (_, fallback) => fallback;
  }
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const pctx = probe.getContext("2d", { willReadFrequently: true });
  return (raw, fallback) => {
    if (!raw || !pctx) return fallback;
    pctx.clearRect(0, 0, 1, 1);
    pctx.fillStyle = raw;
    pctx.fillRect(0, 0, 1, 1);
    const d = pctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2]];
  };
}

export function mixRgb(a, b, t) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

export function rgba(rgb, alpha = 1) {
  if (alpha >= 0.999) return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`;
}

export function readMapPalette(el, parseColor) {
  const css = getComputedStyle(el);
  const tok = (name, fb) => parseColor(css.getPropertyValue("--sd-" + name).trim(), fb);
  const gameTok = (name, fb) => {
    const raw = css.getPropertyValue("--sd-game-" + name).trim();
    return raw ? parseColor(raw, fb) : fb;
  };
  const tone0 = tok("tone-0", DEFAULT_COLORS.tone0);
  const tone1 = tok("tone-1", DEFAULT_COLORS.tone1);
  const tone2 = tok("tone-2", DEFAULT_COLORS.tone2);
  const tone3 = tok("tone-3", DEFAULT_COLORS.tone3);
  const fg = tok("fg", DEFAULT_COLORS.fg);
  const fgMuted = tok("fg-muted", DEFAULT_COLORS.fgMuted);
  const fgSubtle = tok("fg-subtle", DEFAULT_COLORS.fgSubtle);
  const lineStrong = tok("line-strong", DEFAULT_COLORS.lineStrong);
  const accent = tok("accent", DEFAULT_COLORS.accent);
  const success = tok("success", DEFAULT_COLORS.success);
  const danger = tok("danger", DEFAULT_COLORS.danger);
  const warning = tok("warning", DEFAULT_COLORS.warning);
  const pending = tok("pending", DEFAULT_COLORS.pending);
  const extra = tok("extra", DEFAULT_COLORS.extra);
  const isLight = (tone0[0] + tone0[1] + tone0[2]) / 3 > 128;

  const signature = [tone0, tone2, fg, accent, danger].map((c) => c.join(",")).join("|");
  return {
    signature,
    isLight,
    tone0,
    tone1,
    tone2,
    tone3,
    fg,
    fgMuted,
    fgSubtle,
    lineStrong,
    accent,
    success,
    danger,
    warning,
    pending,
    extra,
    reactions: {
      friendly: gameTok("friendly", success),
      neutral: gameTok("neutral", pending),
      hostile: gameTok("hostile", danger),
    },
    schools: {
      physical: gameTok("physical", fg),
      fire: gameTok("fire", warning),
      frost: gameTok("frost", accent),
      nature: gameTok("nature", success),
      shadow: gameTok("shadow", extra),
      holy: gameTok("holy", pending),
      blood: gameTok("blood", danger),
    },
  };
}

function interpEdge(v0, v1, level) {
  const diff = v1 - v0;
  if (Math.abs(diff) < 1e-6) return 0.5;
  return Math.max(0, Math.min(1, (level - v0) / diff));
}

function traceContourSegments(ctx, grid, cols, rows, cellW, cellH, level) {
  ctx.beginPath();
  const stride = cols + 1;
  for (let y = 0; y < rows; y++) {
    const py = y * cellH;
    const rowOff = y * stride;
    for (let x = 0; x < cols; x++) {
      const v0 = grid[rowOff + x];
      const v1 = grid[rowOff + x + 1];
      const v2 = grid[rowOff + stride + x + 1];
      const v3 = grid[rowOff + stride + x];

      const idx =
        (v0 >= level ? 8 : 0) |
        (v1 >= level ? 4 : 0) |
        (v2 >= level ? 2 : 0) |
        (v3 >= level ? 1 : 0);
      if (idx === 0 || idx === 15) continue;

      const px = x * cellW;
      const tx = px + interpEdge(v0, v1, level) * cellW;
      const ry = py + interpEdge(v1, v2, level) * cellH;
      const bx = px + interpEdge(v3, v2, level) * cellW;
      const ly = py + interpEdge(v0, v3, level) * cellH;

      const seg = (x1, y1, x2, y2) => {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      };

      switch (idx) {
        case 1:
        case 14:
          seg(px, ly, bx, py + cellH);
          break;
        case 2:
        case 13:
          seg(bx, py + cellH, px + cellW, ry);
          break;
        case 3:
        case 12:
          seg(px, ly, px + cellW, ry);
          break;
        case 4:
        case 11:
          seg(tx, py, px + cellW, ry);
          break;
        case 5: {
          const mid = (v0 + v1 + v2 + v3) * 0.25;
          if (mid >= level) {
            seg(px, ly, tx, py);
            seg(bx, py + cellH, px + cellW, ry);
          } else {
            seg(px, ly, bx, py + cellH);
            seg(tx, py, px + cellW, ry);
          }
          break;
        }
        case 6:
        case 9:
          seg(tx, py, bx, py + cellH);
          break;
        case 7:
        case 8:
          seg(px, ly, tx, py);
          break;
        case 10: {
          const mid = (v0 + v1 + v2 + v3) * 0.25;
          if (mid >= level) {
            seg(px, ly, bx, py + cellH);
            seg(tx, py, px + cellW, ry);
          } else {
            seg(px, ly, tx, py);
            seg(bx, py + cellH, px + cellW, ry);
          }
          break;
        }
      }
    }
  }
  ctx.stroke();
}

export function drawContourTerrain(canvas, spec) {
  const {
    width,
    height,
    dpr = 1,
    centerX = 0,
    centerY = 0,
    worldSpan = 80,
    seed = 42,
    arenaRadius = 0,
    levels = 11,
    majorEvery = 3,
    waterLevel = 0,
    cellSize = 5,
    palette,
  } = spec;

  const pw = Math.max(1, Math.round(width * dpr));
  const ph = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const cols = Math.max(24, Math.min(112, Math.round(width / cellSize)));
  const rows = Math.max(24, Math.min(112, Math.round(height / cellSize)));
  const cellW = width / cols;
  const cellH = height / rows;
  const stride = cols + 1;
  const grid = new Float32Array(stride * (rows + 1));

  const scaleX = worldSpan / width;
  const scaleY = worldSpan / width;
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const sampleOpts = { seed, arenaRadius, frequency: spec.frequency ?? (arenaRadius > 0 ? 0.042 : 0.019), warp: spec.warp ?? 0.62 };

  for (let y = 0; y <= rows; y++) {
    const wy = centerY - (y * cellH - halfH) * scaleY;
    const rowOff = y * stride;
    for (let x = 0; x <= cols; x++) {
      const wx = centerX + (x * cellW - halfW) * scaleX;
      grid[rowOff + x] = sampleTerrainHeight(wx, wy, sampleOpts);
    }
  }

  const baseBg = palette.isLight ? mixRgb(palette.tone1, palette.tone2, 0.35) : palette.tone0;
  ctx.fillStyle = rgba(baseBg);
  ctx.fillRect(0, 0, width, height);

  const bandCanvas = document.createElement("canvas");
  bandCanvas.width = cols;
  bandCanvas.height = rows;
  const bctx = bandCanvas.getContext("2d");
  if (bctx) {
    const img = bctx.createImageData(cols, rows);
    const data = img.data;
    const lowCol = palette.isLight ? mixRgb(palette.tone0, palette.fgSubtle, 0.16) : palette.tone0;
    const highCol = palette.isLight ? mixRgb(palette.tone2, palette.fgMuted, 0.08) : mixRgb(palette.tone3, palette.fgSubtle, 0.3);
    const waterCol = palette.isLight ? mixRgb(palette.tone0, palette.accent, 0.08) : mixRgb(palette.tone0, palette.accent, 0.14);

    for (let y = 0; y < rows; y++) {
      const r0 = y * stride;
      const r1 = (y + 1) * stride;
      for (let x = 0; x < cols; x++) {
        const h00 = grid[r0 + x];
        const h10 = grid[r0 + x + 1];
        const h01 = grid[r1 + x];
        const h11 = grid[r1 + x + 1];
        const h = (h00 + h10 + h01 + h11) * 0.25;
        const slopeX = (h10 + h11 - h00 - h01) * 0.5;
        const slopeY = (h01 + h11 - h00 - h10) * 0.5;
        const shade = Math.max(-0.18, Math.min(0.22, (-slopeX * 0.72 - slopeY * 0.68) * 3.8));
        const quant = Math.floor(h * levels) / levels;
        const t = Math.max(0, Math.min(1, quant * 0.88 + shade * (palette.isLight ? -0.42 : 0.68) + 0.06));
        const rgb = waterLevel > 0 && h < waterLevel ? waterCol : mixRgb(lowCol, highCol, palette.isLight ? 1 - t : t);
        const o = (y * cols + x) * 4;
        data[o] = rgb[0];
        data[o + 1] = rgb[1];
        data[o + 2] = rgb[2];
        data[o + 3] = 255;
      }
    }
    bctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bandCanvas, 0, 0, width, height);
  }

  const minorColor = palette.isLight ? rgba(palette.fgSubtle, 0.26) : rgba(palette.fgMuted, 0.16);
  const majorColor = palette.isLight ? rgba(palette.fg, 0.38) : rgba(palette.fgMuted, 0.34);
  const crestColor = palette.isLight ? rgba(palette.fg, 0.5) : rgba(palette.fg, 0.44);

  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  for (let i = 1; i < levels; i++) {
    const level = i / levels;
    const isMajor = i % majorEvery === 0;
    const isCrest = i === levels - 2;
    ctx.lineWidth = isMajor ? 1.15 : 0.75;
    ctx.strokeStyle = isCrest ? crestColor : isMajor ? majorColor : minorColor;
    traceContourSegments(ctx, grid, cols, rows, cellW, cellH, level);
  }

  if (waterLevel > 0) {
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = rgba(palette.accent, palette.isLight ? 0.42 : 0.32);
    traceContourSegments(ctx, grid, cols, rows, cellW, cellH, waterLevel);
  }

  const gridSpacing = spec.gridSpacing ?? 0;
  if (gridSpacing > 0) {
    const halfSpanX = (width * 0.5) * scaleX;
    const halfSpanY = (height * 0.5) * scaleY;
    const xStart = Math.floor((centerX - halfSpanX) / gridSpacing) * gridSpacing;
    const xEnd = centerX + halfSpanX;
    const yStart = Math.floor((centerY - halfSpanY) / gridSpacing) * gridSpacing;
    const yEnd = centerY + halfSpanY;

    ctx.beginPath();
    for (let wx = xStart; wx <= xEnd; wx += gridSpacing) {
      const px = halfW + (wx - centerX) / scaleX;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
    }
    for (let wy = yStart; wy <= yEnd; wy += gridSpacing) {
      const py = halfH - (wy - centerY) / scaleY;
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
    }
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = palette.isLight ? rgba(palette.fgSubtle, 0.14) : rgba(palette.fgMuted, 0.08);
    ctx.stroke();
  }
}

export function generateWorldSpec(seed = 73) {
  const rng = createSeededRng(seed);
  const defs = [
    { id: "bellfoundry", name: "Sunken Bellfoundry", level: "60–63", x: 0, y: 8, rx: 28, ry: 21, discovered: true, summary: "Flooded bronze nave carved beneath the quarry rim." },
    { id: "ashfall", name: "Ashfall Causeway", level: "56–59", x: -46, y: 26, rx: 26, ry: 20, discovered: true, summary: "Raised slag viaduct crossing the western trench." },
    { id: "rimegate", name: "Rimegate Basin", level: "58–60", x: 48, y: 28, rx: 29, ry: 22, discovered: false, summary: "Wind-scoured frost depression ringed by basalt locks." },
    { id: "saltmire", name: "Saltmire Keep", level: "52–56", x: -42, y: -32, rx: 27, ry: 21, discovered: true, summary: "Brine cistern fortress guarding the south channel." },
    { id: "kilns", name: "Gilded Kilns", level: "54–58", x: 4, y: -42, rx: 25, ry: 18, discovered: false, summary: "Terraced ore stacks still venting banked coals." },
    { id: "spire", name: "Hollow Spire", level: "62–65", x: 52, y: -28, rx: 24, ry: 22, discovered: false, summary: "Shattered bell tower leaning above the eastern rift." },
  ];

  const regions = defs.map((d) => {
    const verts = 14;
    const polygon = [];
    for (let i = 0; i < verts; i++) {
      const a = (i / verts) * TWO_PI;
      const wobble = 0.8 + rng() * 0.34;
      polygon.push([
        Number((d.x + Math.cos(a) * d.rx * wobble).toFixed(1)),
        Number((d.y + Math.sin(a) * d.ry * wobble).toFixed(1)),
      ]);
    }
    return {
      id: d.id,
      name: d.name,
      level: d.level,
      x: d.x,
      y: d.y,
      discovered: d.discovered,
      summary: d.summary,
      polygon,
    };
  });

  const routes = [
    {
      id: "r-foundry",
      name: "Foundry Supply Line",
      from: "saltmire",
      to: "bellfoundry",
      points: [
        [-42, -32],
        [-28, -14],
        [-12, -4],
        [0, 8],
      ],
    },
    {
      id: "r-causeway",
      name: "Causeway Patrol",
      from: "ashfall",
      to: "bellfoundry",
      points: [
        [-46, 26],
        [-28, 22],
        [-14, 15],
        [0, 8],
      ],
    },
    {
      id: "r-rime",
      name: "Rimegate Descent",
      from: "bellfoundry",
      to: "rimegate",
      points: [
        [0, 8],
        [18, 12],
        [34, 21],
        [48, 28],
      ],
    },
    {
      id: "r-kilns",
      name: "Kiln Cart Track",
      from: "saltmire",
      to: "kilns",
      points: [
        [-42, -32],
        [-20, -39],
        [-8, -44],
        [4, -42],
      ],
    },
    {
      id: "r-spire",
      name: "Rift Approach",
      from: "kilns",
      to: "spire",
      points: [
        [4, -42],
        [24, -40],
        [39, -35],
        [52, -28],
      ],
    },
  ];

  return {
    seed,
    bounds: { minX: -96, maxX: 96, minY: -76, maxY: 68 },
    regions,
    routes,
    activeRouteId: "r-causeway",
  };
}

export function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
