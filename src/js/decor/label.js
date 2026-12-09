/**
 * The box a decor goes around when its text is "around": the union of what the
 * host itself holds, measured relative to the canvas. Text is measured through a
 * Range, a leaf element (an icon, an image, a button, an empty mark) or one with
 * a painted background (a badge's pill) through its own rect, and any other
 * element through what it holds, so a wide wrapper does not stand for its words.
 * The canvas and elements out of flow (position absolute or fixed, such as
 * `sd-glow`) are left out. Content is grouped into runs; two
 * pieces more than one em apart belong to different runs, and the widest run is
 * the box, so a count pushed to the far end of a row does not stretch the box
 * across it.
 */
const INSET = 0.1;
const MIN_HEIGHT = 4;
const LEAVES = new Set(["svg", "img", "canvas", "video", "picture", "input", "select", "textarea", "progress", "meter", "iframe", "object", "embed", "button"]);

const painted = (style) => style.backgroundImage !== "none" || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(style.backgroundColor);

const holdsContent = (el) => [...el.childNodes].some((node) => node.nodeType === 1 || (node.nodeType === 3 && node.nodeValue.trim()));

function collect(parent, canvas, range, out) {
  for (const node of parent.childNodes) {
    if (node === canvas) continue;
    if (node.nodeType === 3) {
      if (!node.nodeValue.trim()) continue;
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 0) out.push(rect);
    } else if (node.nodeType === 1) {
      const style = getComputedStyle(node);
      if (style.position === "absolute" || style.position === "fixed") continue;
      if (LEAVES.has(node.localName) || !holdsContent(node) || painted(style)) {
        const rect = node.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) out.push(rect);
      } else collect(node, canvas, range, out);
    }
  }
}

/** { x0, x1, y0, y1, runs } in canvas pixels, or null when the host holds nothing visible. `runs` is every run's box, for a kind that routes around them all. */
export function labelBox(host, canvas, origin) {
  const found = [];
  collect(host, canvas, document.createRange(), found);
  if (!found.length) return null;
  const gap = parseFloat(getComputedStyle(host).fontSize) || 16;
  found.sort((a, b) => a.left - b.left);
  const runs = [];
  for (const rect of found) {
    const run = runs[runs.length - 1];
    if (run && rect.left - run.right <= gap) {
      run.right = Math.max(run.right, rect.right);
      run.top = Math.min(run.top, rect.top);
      run.bottom = Math.max(run.bottom, rect.bottom);
    } else runs.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
  }
  const widest = runs.reduce((a, b) => (b.right - b.left > a.right - a.left ? b : a));
  return { ...toBox(widest, origin), runs: runs.map((run) => toBox(run, origin)) };
}

function toBox(run, origin) {
  const height = run.bottom - run.top;
  let y0 = run.top - origin.top + height * INSET;
  let y1 = run.bottom - origin.top - height * INSET;
  if (y1 - y0 < MIN_HEIGHT) {
    const mid = (y0 + y1) / 2;
    y0 = mid - MIN_HEIGHT / 2;
    y1 = mid + MIN_HEIGHT / 2;
  }
  return { x0: run.left - origin.left, x1: run.right - origin.left, y0, y1 };
}
