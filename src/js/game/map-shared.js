export const TWO_PI = Math.PI * 2;
export const DEG = 180 / Math.PI;
export const CARDINALS = new Map([
  [0, "N"],
  [45, "NE"],
  [90, "E"],
  [135, "SE"],
  [180, "S"],
  [225, "SW"],
  [270, "W"],
  [315, "NW"],
]);

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const normalizeDeg = (deg) => ((deg % 360) + 360) % 360;
export const wrapDeg = (deg) => {
  let d = normalizeDeg(deg);
  if (d >= 180) d -= 360;
  return d;
};

export function facingToBearing(facingRad) {
  return normalizeDeg(90 - facingRad * DEG);
}

export function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function readFontStack(el, varName, fallback) {
  const raw = getComputedStyle(el).getPropertyValue(varName).trim();
  return raw || fallback;
}

const TRK_FLASH_ANIMS = new WeakMap();

export function pulseCountEl(el) {
  if (!el || reducedMotion() || typeof el.animate !== "function") return;
  const prevAnim = TRK_FLASH_ANIMS.get(el);
  if (prevAnim) prevAnim.cancel();
  const anim = el.animate(
    [
      { transform: "scale(1)", filter: "brightness(1)" },
      { transform: "scale(1.22)", filter: "brightness(1.35)", offset: 0.4 },
      { transform: "scale(1)", filter: "brightness(1)" },
    ],
    { duration: 260, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
  );
  anim.id = "sd-game-trk-flash";
  TRK_FLASH_ANIMS.set(el, anim);
}

export function formatDuration(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function toneRgb(palette, tone, fallback) {
  if (!tone) return fallback;
  if (tone === "neutral") return palette.fgMuted;
  return palette[tone] ?? fallback;
}

export function setText(el, value) {
  if (el && el.textContent !== value) el.textContent = value;
}

export function setAttr(el, key, value) {
  if (!el) return;
  if (value == null) {
    if (el.hasAttribute(key)) el.removeAttribute(key);
  } else if (el.getAttribute(key) !== value) {
    el.setAttribute(key, value);
  }
}

export function setProp(el, key, value) {
  if (el && el.style.getPropertyValue(key) !== value) {
    el.style.setProperty(key, value);
  }
}

export function drawTriangle(ctx, x, y, angle, size, fill, stroke) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.72, -size * 0.62);
  ctx.lineTo(-size * 0.42, 0);
  ctx.lineTo(-size * 0.72, size * 0.62);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
  ctx.restore();
}
