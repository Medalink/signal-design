/**
 * Place a fixed-position element next to an anchor, flipping to the other
 * side when it would leave the viewport. No dependencies; works in every
 * engine Tauri ships (WebView2, WKWebView, WebKitGTK).
 *
 * The anchor is an element, anything with getBoundingClientRect, a rect
 * ({ left, top } with right and bottom or width and height; a missing right or
 * bottom is left or top plus the width or height, or just left or top without
 * one) or a point ({ x, y }). A point has no size to
 * clear, so the default offset is 0 and the floating element overlaps it by
 * INSIDE px on both axes, however it flipped or shifted. The element opens
 * under a pointer that is released over it next, and a release outside it
 * is a light dismiss, so the point has to be inside the element while it
 * scales in too: its `transform-origin` is the point itself. An explicit
 * positive offset keeps its gap. For every other anchor it writes `data-side` (the
 * side it placed on, after any flip) and a `transform-origin` on the edge facing the anchor, which
 * the entrance and exit transforms of a floating layer read.
 * The viewport is the floating element's own window, so a layer portalled into
 * another window (one opened with `window.open`) stays inside that window.
 * Nothing is placed without a floating element and an anchor.
 *
 * @param {HTMLElement | null} floating  element with position: fixed
 * @param {Element | { getBoundingClientRect(): object } | { left: number, top: number, right?: number, bottom?: number, width?: number, height?: number } | { x: number, y: number } | null} anchor
 * @param {{side?: "bottom"|"top"|"left"|"right", align?: "start"|"center"|"end", offset?: number}} [opts]
 */
export const INSIDE = 2;

export function place(floating, anchor, { side = "bottom", align = "start", offset } = {}) {
  if (!floating || !anchor) return;
  const a = measure(anchor);
  offset ??= a.point ? 0 : 6;
  const box = floating.offsetWidth === undefined ? floating.getBoundingClientRect() : { width: floating.offsetWidth, height: floating.offsetHeight };
  const f = { width: box.width, height: box.height };
  const viewport = floating.ownerDocument.documentElement;
  const vw = viewport.clientWidth;
  const vh = viewport.clientHeight;
  const pad = 8;

  const fits = {
    bottom: a.bottom + offset + f.height <= vh - pad,
    top: a.top - offset - f.height >= pad,
    right: a.right + offset + f.width <= vw - pad,
    left: a.left - offset - f.width >= pad,
  };
  const opposite = { bottom: "top", top: "bottom", left: "right", right: "left" };
  if (!fits[side] && fits[opposite[side]]) side = opposite[side];

  let top;
  let left;
  if (side === "bottom" || side === "top") {
    top = side === "bottom" ? a.bottom + offset : a.top - offset - f.height;
    left = align === "start" ? a.left : align === "end" ? a.right - f.width : a.left + (a.right - a.left - f.width) / 2;
  } else {
    left = side === "right" ? a.right + offset : a.left - offset - f.width;
    top = align === "start" ? a.top : align === "end" ? a.bottom - f.height : a.top + (a.bottom - a.top - f.height) / 2;
  }

  left = Math.min(Math.max(pad, left), vw - f.width - pad);
  top = Math.min(Math.max(pad, top), vh - f.height - pad);
  const under = a.point && offset <= 0;
  if (under) {
    left = Math.min(Math.max(left, a.left - f.width + INSIDE), a.left - INSIDE);
    top = Math.min(Math.max(top, a.top - f.height + INSIDE), a.top - INSIDE);
  }
  // Rounded down at a point, so snapping never moves the far edge back to the point.
  const snap = a.point ? Math.floor : Math.round;
  floating.style.left = `${snap(left)}px`;
  floating.style.top = `${snap(top)}px`;
  floating.dataset.side = side;
  const along = (from, size, lo, hi) => `${Math.min(Math.max((lo + hi) / 2 - from, 0), size)}px`;
  const [ox, oy] = under
    ? [`${a.left - snap(left)}px`, `${a.top - snap(top)}px`]
    : side === "bottom" || side === "top"
      ? [along(snap(left), f.width, a.left, a.right), side === "bottom" ? "0px" : `${f.height}px`]
      : [side === "right" ? "0px" : `${f.width}px`, along(snap(top), f.height, a.top, a.bottom)];
  floating.style.transformOrigin = `${ox} ${oy}`;
}

function measure(anchor) {
  if (typeof anchor.getBoundingClientRect === "function") return anchor.getBoundingClientRect();
  if ("left" in anchor) {
    const { left, top } = anchor;
    return { left, top, right: anchor.right ?? left + (anchor.width ?? 0), bottom: anchor.bottom ?? top + (anchor.height ?? 0) };
  }
  return { left: anchor.x, top: anchor.y, right: anchor.x, bottom: anchor.y, point: true };
}
