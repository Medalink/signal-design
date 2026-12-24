const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

let onGraphicsCard = null;

function hasGraphicsCard() {
  if (onGraphicsCard !== null) return onGraphicsCard;
  const probe = typeof document === "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas");
  const gl = probe.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  onGraphicsCard = !SOFTWARE_RENDERER.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return onGraphicsCard;
}

/**
 * A WebGL2 context on a graphics card, or null: drawn in software, one frame can block the page for seconds.
 * Null leaves `canvas` untouched, so the caller can still draw on it another way.
 */
export function openWebGL2(canvas) {
  try {
    if (!hasGraphicsCard()) return null;
    return canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
}
