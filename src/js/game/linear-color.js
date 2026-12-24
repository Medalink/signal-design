function isCssColor(value, ctx) {
  ctx.fillStyle = "#000";
  ctx.fillStyle = value;
  const overBlack = ctx.fillStyle;
  ctx.fillStyle = "#fff";
  ctx.fillStyle = value;
  return overBlack === ctx.fillStyle;
}

function parseLinear(value, ctx) {
  if (Array.isArray(value) && value.length >= 3) {
    return value.slice(0, 3).map((v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0));
  }
  if (typeof value !== "string" || !value.trim() || !ctx || !isCssColor(value.trim(), ctx)) return null;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = value.trim();
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return a > 0 ? [r, g, b].map((v) => Math.pow(v / 255, 2.2)) : null;
}

/** Returns `read(custom, token, fallback)`: the custom color, else the token's value on `el`, as linear RGB. */
export function linearColorReader(el) {
  if (typeof document === "undefined") return (custom, token, fallback) => parseLinear(custom, null) ?? fallback;
  const css = getComputedStyle(el.isConnected ? el : document.documentElement);
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext("2d", { willReadFrequently: true });
  return (custom, token, fallback) => parseLinear(custom, ctx) ?? parseLinear(css.getPropertyValue(token), ctx) ?? fallback;
}
