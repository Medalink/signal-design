export function boxPath(width, height, kind, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  const w = width - 2 * r;
  const h = height - 2 * r;
  const corner = r * Math.PI / 2;
  const half = w + h + 2 * corner;
  const edge = kind === "edge";
  return {
    length: edge ? half * 2 : width,
    inset: kind === "line" ? 0 : Math.min(6, height * 0.16),
    alpha: 1,
    flat: edge,
    sample(u) {
      if (!edge) {
        this.x = this.length * u;
        this.y = kind === "bottom" ? height - 1 : height * 0.5;
        this.nx = 0;
        this.ny = 1;
        return;
      }
      const reverse = u >= 0.5;
      let d = u * this.length - (reverse ? half : 0);
      if (d < w) {
        this.nx = 0;
        this.ny = -1;
        this.x = r + d;
        this.y = 0;
      } else if (d >= w + corner && d < half - corner) {
        this.nx = 1;
        this.ny = 0;
        this.x = width;
        this.y = r + d - w - corner;
      } else {
        const bottom = d >= half - corner;
        d -= bottom ? half - corner : w;
        const angle = (bottom ? 0 : -Math.PI / 2) + d / r;
        this.nx = Math.cos(angle);
        this.ny = Math.sin(angle);
        this.x = width - r + r * this.nx;
        this.y = (bottom ? height - r : r) + r * this.ny;
      }
      if (reverse) {
        this.x = width - this.x;
        this.y = height - this.y;
        this.nx = -this.nx;
        this.ny = -this.ny;
      }
    },
  };
}

const SHAPES = "path, circle, ellipse, line, polyline, polygon, rect";

function sampleLine(line, transform, steps) {
  const points = line.animatedPoints;
  const units = points ? 0 : line.getTotalLength();
  if (points) steps = points.numberOfItems - (line.localName === "polygon" ? 0 : 1);
  if (steps < 1 || (!points && !units)) return null;
  const table = new Float32Array((steps + 1) * 2);
  const offsets = new Float64Array(steps + 1);
  let length = 0;
  const limit = points ? Infinity : 1.1 * units / steps * Math.hypot(transform.a, transform.b, transform.c, transform.d);
  for (let i = 0; i <= steps; i++) {
    const p = points ? points.getItem(i % points.numberOfItems) : line.getPointAtLength((units * i) / steps);
    const k = 2 * i;
    const x = table[k] = transform.a * p.x + transform.c * p.y + transform.e;
    const y = table[k + 1] = transform.b * p.x + transform.d * p.y + transform.f;
    if (i) {
      const distance = Math.hypot(x - table[k - 2], y - table[k - 1]);
      if (distance < limit) length += distance;
      offsets[i] = length;
    }
  }
  return { table, length, offsets };
}

export function svgPath(source, canvas, bleed) {
  const rect = canvas.getBoundingClientRect();
  if (!source || !rect.width || !rect.height) return null;
  const matrix = new DOMMatrix().translate(-bleed, -bleed)
    .scale(canvas.clientWidth / rect.width, canvas.clientHeight / rect.height)
    .translate(-rect.left, -rect.top);
  const elements = source instanceof SVGGeometryElement ? [source] : source.querySelectorAll(SHAPES);
  const lines = [];
  let length = 0;
  for (const line of elements) {
    if (line.closest("defs, clipPath, mask, symbol") || !line.getClientRects().length) continue;
    const ctm = line.getScreenCTM();
    if (!ctm) continue;
    const segment = sampleLine(line, matrix.multiply(ctm), Math.max(24, Math.ceil(256 / elements.length)));
    if (!segment?.length) continue;
    segment.start = length;
    length += segment.length;
    lines.push(segment);
  }
  if (!length) return null;
  return {
    length, alpha: 1,
    sample(u) {
      const d = u * length;
      let i = 0;
      while (i + 1 < lines.length && d >= lines[i + 1].start) i++;
      const { table, start, offsets } = lines[i];
      const target = d - start;
      let lo = 0;
      let hi = offsets.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >>> 1;
        if (offsets[mid] <= target) lo = mid;
        else hi = mid;
      }
      const k = 2 * lo;
      const dx = table[k + 2] - table[k];
      const dy = table[k + 3] - table[k + 1];
      const distance = offsets[hi] - offsets[lo] || 1;
      const t = (target - offsets[lo]) / distance;
      this.x = table[k] + dx * t;
      this.y = table[k + 1] + dy * t;
      this.nx = -dy / distance;
      this.ny = dx / distance;
    },
  };
}
