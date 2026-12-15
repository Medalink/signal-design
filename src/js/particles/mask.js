const pixel = (length, base) => length.endsWith("%") ? parseFloat(length) * base / 100 : parseFloat(length);

function radius(length, nearest, farthest, base) {
  if (!length || length === "closest-side") return nearest;
  if (length === "farthest-side") return farthest;
  return pixel(length, base);
}

function clipShape(clip, width, height) {
  const body = clip.slice(clip.indexOf("(") + 1, -1);
  if (clip.startsWith("path(")) return new Path2D(body.split('"')[1]);
  if (body.includes("(")) return null;
  const path = new Path2D();
  if (clip.startsWith("polygon(")) {
    for (const pair of body.split(",")) {
      const [x, y] = pair.trim().split(" ");
      if (y) path.lineTo(pixel(x, width), pixel(y, height));
    }
    path.closePath();
  } else if (clip.startsWith("circle(") || clip.startsWith("ellipse(")) {
    const [radii, center = "50% 50%"] = body.split(/\s*at\s+/);
    const [cx, cy = "50%"] = center.split(" ");
    const x = pixel(cx, width);
    const y = pixel(cy, height);
    if (!Number.isFinite(x + y)) return null;
    const [rx, ry] = radii.split(" ");
    const left = Math.abs(x), right = Math.abs(width - x);
    const top = Math.abs(y), bottom = Math.abs(height - y);
    if (clip.startsWith("circle(")) {
      const r = radius(rx, Math.min(left, right, top, bottom), Math.max(left, right, top, bottom), Math.hypot(width, height) / Math.SQRT2);
      path.arc(x, y, r, 0, Math.PI * 2);
    } else {
      path.ellipse(x, y, radius(rx, Math.min(left, right), Math.max(left, right), width),
        radius(ry, Math.min(top, bottom), Math.max(top, bottom), height), 0, 0, Math.PI * 2);
    }
  } else {
    return null;
  }
  return path;
}

function drawText(ctx, host, box, sx, sy) {
  const nodes = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    if (!node.data.trim() || node.parentElement.closest("script, style, canvas")) continue;
    const style = getComputedStyle(node.parentElement);
    ctx.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(" ");
    ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
    ctx.direction = style.direction;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let start = 0; start < node.length;) {
      range.setStart(node, start);
      let end = node.length;
      range.setEnd(node, end);
      if (range.getClientRects().length > 1) {
        let high = end;
        end = start + 1;
        while (end + 1 < high) {
          const mid = (end + high) >>> 1;
          range.setEnd(node, mid);
          if (range.getClientRects().length > 1) high = mid;
          else end = mid;
        }
        range.setEnd(node, end);
      }
      const rect = range.getBoundingClientRect();
      const value = node.data.slice(start, end);
      if (rect.width && rect.height) {
        ctx.fillText(value, (rect.left - box.left) * sx, (rect.top + rect.height / 2 - box.top) * sy, rect.width * sx);
      }
      start = end;
    }
  }
}

function drawImage(ctx, source, width, height) {
  const fit = getComputedStyle(source).objectFit;
  const w = source.naturalWidth || source.videoWidth || source.width;
  const h = source.naturalHeight || source.videoHeight || source.height;
  if (!w || !h) return;
  if (fit === "fill") return ctx.drawImage(source, 0, 0, width, height);
  const scale = fit === "cover" ? Math.max(width / w, height / h)
    : fit === "none" ? 1 : Math.min(width / w, height / h, fit === "scale-down" ? 1 : Infinity);
  ctx.drawImage(source, (width - w * scale) / 2, (height - h * scale) / 2, w * scale, h * scale);
}

function maskPixels(host, width, height, kind, mask) {
  const scale = Math.min(2, 1536 / Math.max(width, height), Math.sqrt(524288 / (width * height)));
  const scratch = document.createElement("canvas");
  const w = scratch.width = Math.ceil(width * scale);
  const h = scratch.height = Math.ceil(height * scale);
  const ctx = scratch.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.scale(scale, scale);
  const box = host.getBoundingClientRect();
  if (mask) mask(ctx, width, height);
  else if (kind === "text") drawText(ctx, host, box, width / box.width, height / box.height);
  else {
    const style = getComputedStyle(host);
    const clip = clipShape(style.clipPath, width, height);
    if (!clip && style.clipPath !== "none") return null;
    if (clip) ctx.clip(clip, style.clipPath.includes("(evenodd,") ? "evenodd" : "nonzero");
    if (host.matches("img,canvas,video")) {
      if (host.complete === false || host.readyState < 2) return null;
      drawImage(ctx, host, width, height);
    } else if (!clip && host.textContent.trim()) {
      drawText(ctx, host, box, width / box.width, height / box.height);
    } else {
      const corners = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((corner) =>
        pixel(style["border" + corner + "Radius"], Math.min(width, height)));
      ctx.roundRect(0, 0, width, height, corners);
      ctx.fill();
    }
  }
  return { w, h, scale, data: ctx.getImageData(0, 0, w, h).data };
}

const FILL = 24;

export function maskPath(host, width, height, kind, mask) {
  if (!(width > 0 && height > 0)) return null;
  let pixels;
  try {
    pixels = maskPixels(host, width, height, kind, mask);
  } catch (error) {
    if (error.name === "SecurityError" || error.name === "InvalidStateError") return null;
    throw error;
  }
  if (!pixels) return null;
  const { w, h, scale, data } = pixels;
  const points = new Uint32Array(w * h);
  const text = kind === "text";
  let count = 0;
  let rim = 0;
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      const index = (y * w + x) * 4 + 3;
      if (data[index] < 100) continue;
      const inside = x && y && x < w - 1 && y < h - 1 && data[index - 4] >= 100 && data[index + 4] >= 100
        && data[index - w * 4] >= 100 && data[index + w * 4] >= 100;
      if (inside && (!text || ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) % FILL)) continue;
      if (!inside) rim++;
      points[count++] = y * w + x;
    }
  }
  if (!count) return null;
  const coordinates = new Float32Array(Math.min(count, 16384) * 2);
  for (let i = 0; i < coordinates.length; i += 2) {
    const point = points[Math.floor(i * count / coordinates.length)];
    coordinates[i] = (point % w + 0.5) / scale;
    coordinates[i + 1] = (Math.floor(point / w) + 0.5) / scale;
  }
  return {
    length: rim / scale + (count - rim) * FILL / (7 * scale * scale),
    alpha: 1,
    sample(u) {
      const k = Math.floor(u * coordinates.length / 2) * 2;
      this.x = coordinates[k];
      this.y = coordinates[k + 1];
      this.nx = Math.cos(u * 107);
      this.ny = Math.sin(u * 107);
    },
  };
}
