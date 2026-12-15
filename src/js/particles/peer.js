const replaced = "input, textarea, select, img, picture, video, audio, canvas, object, iframe, progress, meter, hr, [contenteditable]";

export function placeLayer(host, canvas, detached) {
  if (!detached && !host.matches(replaced) && !(host instanceof SVGElement)) {
    host.append(canvas);
    return null;
  }
  let anchor = host;
  while (anchor.ownerSVGElement) anchor = anchor.ownerSVGElement;
  const style = getComputedStyle(host);
  let x, y, width, height;
  function place() {
    if (canvas.parentNode !== anchor.parentNode) anchor.parentNode?.append(canvas);
    const box = anchor.getBoundingClientRect();
    const container = canvas.offsetParent;
    if (!container) return false;
    const parent = container.getBoundingClientRect();
    const sx = parent.width / container.offsetWidth || 1;
    const sy = parent.height / container.offsetHeight || 1;
    const left = (box.left - parent.left) / sx - container.clientLeft + container.scrollLeft;
    const top = (box.top - parent.top) / sy - container.clientTop + container.scrollTop;
    if (left !== x || top !== y) {
      x = left;
      y = top;
      canvas.style.translate = `${x}px ${y}px`;
    }
    if (width === box.width / sx && height === box.height / sy) return false;
    width = box.width / sx;
    height = box.height / sy;
    canvas.style.inlineSize = `calc(${width}px + 2 * var(--_bleed))`;
    canvas.style.blockSize = `calc(${height}px + 2 * var(--_bleed))`;
    return true;
  }
  function sync() {
    canvas.style.setProperty("--sd-particles-bleed", style.getPropertyValue("--sd-particles-bleed"));
    canvas.style.setProperty("--tone", style.getPropertyValue("--sd-particles-color") || style.getPropertyValue("--glow") || style.getPropertyValue("--tone"));
    canvas.style.visibility = style.visibility === "visible" ? "" : style.visibility;
  }
  place();
  return { place, sync, anchor };
}
