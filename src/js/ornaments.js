/**
 * Ornaments: a field of small squares in two opposite corners of a
 * box, dense and strong at the corner and thinning out as it spreads.
 *
 *   <div class="sd-shell-content" data-sd-ornaments>…</div>          bottom right (default)
 *   <div data-sd-ornaments="tl br">…</div>                          two corners: blocks + dust
 *   <div data-sd-ornaments data-sd-ornaments-size="420">…</div>       reach in px (default 340)
 *   <nav data-sd-ornaments="bottom" data-sd-ornaments-size="240">     full width, rising from the bottom
 *   <div data-sd-edges>…</div>   border bright at the corners, faint along the sides, sharp at each center
 *   <div data-sd-ornaments="br" data-sd-ornaments-style="circuit">…</div>   circuit traces instead of dust
 *
 * The first corner gets "blocks" (large squares, mostly outlines and dotted
 * outlines, spreading along a straight diagonal); the second gets "dust"
 * (small filled squares and dots, spreading in a curve), so the two read as
 * separate pieces rather than a mirror image.
 *
 * The "circuit" style grows traces instead: square-cornered runs that leave
 * the box's edges near the corner, turn on the grid, and end in pads, with a
 * via at some turns. Same seed, same thinning, same sparkle (on the pads).
 *
 * Squares use the theme's text color only (white on dark, black on light).
 * The pattern is seeded, so it is the same on every load, and it is drawn as
 * the element's own background: it stays put while the content scrolls and
 * never takes clicks.
 *
 * Name an art style (contours, lattice, waveform, dashed, book, stack) and the corner
 * gets that drawing instead; see ornament-art.js.
 *   <article data-sd-ornaments="contours">…</article>                 bottom right
 *   <article data-sd-ornaments="tl book" data-sd-ornaments-seed="elderwood">
 */
import { ORNAMENT_ART, ornamentArt, seeded } from "./ornament-art.js";

const DEFAULT_SIZE = 340;

// Each style: grid step, how the reach is measured, merge chance near the
// corner, and the mix of square kinds (filled, outline, dotted, dot).
export const ORNAMENT_STYLES = {
  blocks: { cell: 12, metric: "diagonal", falloff: 1.15, merge: 0.18, mix: [0.18, 0.42, 0.3, 0.1] },
  dust: { cell: 8, metric: "radial", falloff: 1.6, merge: 0.05, mix: [0.42, 0.12, 0.12, 0.34] },
  // Traces: the mix is the pad kinds (outline, filled, dotted) and the share of turns with a via.
  circuit: { cell: 12, metric: "diagonal", falloff: 1.3, merge: 0, mix: [0.5, 0.3, 0.2, 0.25] },
};

/**
 * One ornament as SVG shapes, with the origin at the top-left. Flip it with a
 * transform for other corners. edge: true spreads from the whole top edge
 * (full width) instead of from the corner point.
 */
/**
 * sparkle: the share of squares that brighten now and then (0 = still).
 * Each one rests most of a slow 6–14s cycle and lifts briefly, at its own
 * offset, so the ornament glints without drawing the eye.
 *
 * With a `glints` array the sparkling squares are pushed there (for CSS
 * animation on the compositor) instead of animating inside the SVG.
 */
export function ornamentShapes({ size = DEFAULT_SIZE, width = size, edge = false, center = false, color = "#fff", seed = 7, strength = 1, style = "blocks", sparkle = 0, glints = null } = {}) {
  if (style === "circuit") return circuitShapes({ size, width, edge, color, seed, strength, sparkle, glints });
  const preset = ORNAMENT_STYLES[style] ?? ORNAMENT_STYLES.blocks;
  const { cell, falloff, merge, mix } = preset;
  const metric = edge ? "edge" : center ? "center" : preset.metric;
  const random = seeded(seed);
  const cells = Math.floor(size / cell);
  const cols = Math.ceil(width / cell);
  const shapes = [];
  const taken = new Set();
  const [filled, outline, dotted] = [mix[0], mix[0] + mix[1], mix[0] + mix[1] + mix[2]];
  const gap = cell >= 12 ? 3 : 2;

  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cols; col++) {
      if (taken.has(`${col},${row}`)) continue;
      // Edge mode keeps a clear column on each side so dividers stay crisp.
      if (metric === "edge" && (col === 0 || col >= cols - 1)) continue;
      // 0 at the corner (or edge), 1 at the reach.
      const d =
        metric === "edge" ? (row + 0.5) / cells
        : metric === "center" ? Math.hypot(col + 0.5 - cells / 2, row + 0.5 - cells / 2) / (cells / 2)
        : metric === "diagonal" ? (col + row + 1) / cells
        : Math.hypot(col + 0.5, row + 0.5) / cells;
      if (d >= 1) continue;
      const near = 1 - d;
      if (random() > Math.pow(near, falloff) * 0.92) continue;

      const x = col * cell;
      const y = row * cell;
      const alpha = Math.min(1, (0.04 + 0.62 * Math.pow(near, 1.8)) * strength).toFixed(3);
      const pick = random();

      let span = 1;
      // Merged squares stay small: never more than 2x2 cells.
      if (near > 0.5 && random() < merge) span = 2;
      if (span > 1) {
        let free = col + span <= cols && row + span <= cells;
        for (let a = 0; free && a < span; a++) for (let b = 0; b < span; b++) if (taken.has(`${col + a},${row + b}`)) free = false;
        if (!free) span = 1;
        else for (let a = 0; a < span; a++) for (let b = 0; b < span; b++) taken.add(`${col + a},${row + b}`);
      }

      const w = span * cell - gap;
      const at = `x="${x + gap / 2}" y="${y + gap / 2}" width="${w}" height="${w}"`;
      const kind = pick < filled ? "fill" : pick < outline ? "line" : pick < dotted ? "dots" : "dot";
      const dot = kind === "dot" ? Math.max(2, Math.round(cell / 4 + random() * 2)) : 0;
      // A twinkle: rest at the base alpha, lift to a peak, settle back.
      let glint = "";
      if (sparkle > 0 && random() < sparkle) {
        const peak = Math.min(1, alpha * 2.6 + 0.12 * strength);
        const dur = 6 + random() * 8;
        const begin = random() * 14;
        if (glints) {
          const o = kind === "dot" ? (cell - dot) / 2 : gap / 2;
          glints.push({ x: x + o, y: y + o, w: kind === "dot" ? dot : w, kind, lift: +(peak - alpha).toFixed(3), dur: +dur.toFixed(1), begin: +begin.toFixed(1) });
        } else {
          const attr = kind === "line" || kind === "dots" ? "stroke-opacity" : "fill-opacity";
          glint = `<animate attributeName="${attr}" values="${alpha};${alpha};${peak.toFixed(3)};${alpha}" keyTimes="0;0.72;0.84;1" dur="${dur.toFixed(1)}s" begin="${begin.toFixed(1)}s" repeatCount="indefinite"/>`;
        }
      }
      const rect = (attrs) => (glint ? `<rect ${attrs}>${glint}</rect>` : `<rect ${attrs}/>`);
      if (kind === "fill") shapes.push(rect(`${at} fill="${color}" fill-opacity="${alpha}"`));
      else if (kind === "line") shapes.push(rect(`${at} fill="none" stroke="${color}" stroke-opacity="${alpha}"`));
      else if (kind === "dots") shapes.push(rect(`${at} fill="none" stroke="${color}" stroke-opacity="${alpha}" stroke-dasharray="1 2"`));
      else {
        const o = (cell - dot) / 2;
        shapes.push(rect(`x="${x + o}" y="${y + o}" width="${dot}" height="${dot}" fill="${color}" fill-opacity="${alpha}"`));
      }
    }
  }
  return shapes.join("");
}

/** A seed attribute: digits as they are, any other text hashed, so an id draws its own pattern. */
function seedOf(value) {
  if (!value) return null;
  if (/^\d+$/.test(value)) return Number(value);
  return Array.from(value).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0);
}

/**
 * Circuit traces, origin at the top-left like ornamentShapes. In a corner,
 * traces enter from the top and left edges close to the corner and run right
 * and down; from an edge (edge: true) they drop from the whole top edge and
 * jog left or right. Each one stops at its own reach, or where it would cross
 * another, and ends in a pad.
 */
function circuitShapes({ size, width, edge, color, seed, strength, sparkle, glints }) {
  const { cell, falloff, mix } = ORNAMENT_STYLES.circuit;
  const [outline, filled, , via] = mix;
  const random = seeded(seed * 7 + 3);
  const rows = Math.floor(size / cell);
  const cols = edge ? Math.floor(width / cell) : rows;
  const taken = new Set();
  const shapes = [];
  // Grid points sit mid-cell, on a half pixel so 1px lines stay crisp after a flip.
  const at = (n) => n * cell + cell / 2 + 0.5;
  const reachOf = (c, r) => (edge ? (r + 1) / rows : (c + r + 1) / rows);
  const alphaAt = (d, lift = 0) => Math.min(1, (0.05 + (0.5 + lift) * Math.pow(Math.max(0, 1 - d), falloff)) * strength);
  const DOWN = [0, 1];
  const RIGHT = [1, 0];
  const count = edge ? Math.max(3, Math.round(cols * 0.55)) : Math.max(4, Math.round(rows * 0.75));

  const pad = (c, r, d) => {
    const pick = random();
    const kind = pick < outline ? "line" : pick < outline + filled ? "fill" : "dots";
    const w = kind === "fill" ? 4 : 7;
    const x = c * cell + (cell - w) / 2;
    const y = r * cell + (cell - w) / 2;
    const alpha = alphaAt(d, 0.15);
    const a = alpha.toFixed(3);
    if (kind === "fill") shapes.push(`<rect x="${x}" y="${y}" width="${w}" height="${w}" fill="${color}" fill-opacity="${a}"/>`);
    else shapes.push(`<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${w - 1}" fill="none" stroke="${color}" stroke-opacity="${a}"${kind === "dots" ? ' stroke-dasharray="1 2"' : ""}/>`);
    if (sparkle > 0 && glints && random() < sparkle * 2.5) {
      glints.push({ x: kind === "fill" ? x : x + 0.5, y: kind === "fill" ? y : y + 0.5, w: kind === "fill" ? w : w - 1, kind, lift: +Math.min(1 - alpha, alpha * 1.6 + 0.1 * strength).toFixed(3), dur: 6, begin: +(random() * 14).toFixed(1) });
    }
  };

  for (let t = 0; t < count; t++) {
    let c, r, dir, from;
    if (edge) {
      c = 1 + Math.floor(random() * Math.max(1, cols - 2));
      r = 0;
      dir = DOWN;
      from = [at(c), 0];
    } else {
      // Dense near the corner: starts bunch up close to it.
      const u = Math.floor(Math.pow(random(), 1.5) * rows * 0.6);
      if (random() < 0.5) [c, r, dir, from] = [0, u, RIGHT, [0, at(u)]];
      else [c, r, dir, from] = [u, 0, DOWN, [at(u), 0]];
    }
    if (taken.has(`${c},${r}`)) continue;
    const reach = 0.25 + Math.pow(random(), 0.8) * 0.75;
    const points = [from, [at(c), at(r)]];
    taken.add(`${c},${r}`);
    let run = 0;
    let leg = 2 + Math.floor(random() * 4);
    let blocked = false;
    for (let step = 0; step < 60; step++) {
      if (run >= leg) {
        // Turn on the grid: corners alternate right and down; edges jog sideways and drop again.
        const turn = random() < 0.6;
        if (turn) {
          const next = edge ? (dir === DOWN ? [random() < 0.5 ? -1 : 1, 0] : DOWN) : dir === DOWN ? RIGHT : DOWN;
          dir = next;
        }
        run = 0;
        leg = 2 + Math.floor(random() * 4);
      }
      const nc = c + dir[0];
      const nr = r + dir[1];
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || reachOf(nc, nr) >= reach) break;
      if (taken.has(`${nc},${nr}`)) {
        blocked = true;
        break;
      }
      c = nc;
      r = nr;
      taken.add(`${c},${r}`);
      points.push([at(c), at(r)]);
      run++;
    }
    // Collapse to corner points, then draw each leg at the alpha of its middle.
    const path = [];
    points.forEach((p) => {
      if (path.length < 2) path.push(p);
      else {
        const [a, b] = [path[path.length - 2], path[path.length - 1]];
        const straight = (a[0] === b[0] && b[0] === p[0]) || (a[1] === b[1] && b[1] === p[1]);
        if (straight) path[path.length - 1] = p;
        else path.push(p);
      }
    });
    for (let i = 1; i < path.length; i++) {
      const [x1, y1] = path[i - 1];
      const [x2, y2] = path[i];
      if (x1 === x2 && y1 === y2) continue;
      const d = reachOf(((x1 + x2) / 2 - 6.5) / cell, ((y1 + y2) / 2 - 6.5) / cell);
      shapes.push(`<path d="M${x1} ${y1}${x1 === x2 ? `V${y2}` : `H${x2}`}" stroke="${color}" stroke-opacity="${alphaAt(d).toFixed(3)}" fill="none"/>`);
      // A via on some turns: a small filled square on the bend.
      if (i < path.length - 1 && random() < via) {
        shapes.push(`<rect x="${x2 - 2}" y="${y2 - 2}" width="3" height="3" fill="${color}" fill-opacity="${alphaAt(reachOf(c, r), 0.1).toFixed(3)}"/>`);
      }
    }
    if (path.length > 2 || !blocked) pad(c, r, reachOf(c, r));
  }
  return shapes.join("");
}

const POSITION = { tl: "left top", tr: "right top", bl: "left bottom", br: "right bottom", top: "left top", bottom: "left bottom", center: "center center" };
const EDGES = new Set(["top", "bottom"]);

function ornamentURL(corner, options) {
  const { size } = options;
  const edge = EDGES.has(corner);
  const center = corner === "center";
  const width = edge ? options.width : size;
  const flipX = !edge && corner.endsWith("r");
  const flipY = corner.startsWith("b");
  const art = Object.hasOwn(ORNAMENT_ART, options.style) ? ORNAMENT_ART[options.style] : null;
  // A field is mirrored into its corner; an upright figure is placed there instead.
  const transform = !art?.figure && (flipX || flipY) ? ` transform="translate(${flipX ? width : 0} ${flipY ? size : 0}) scale(${flipX ? -1 : 1} ${flipY ? -1 : 1})"` : "";
  const shapes = art ? ornamentArt({ ...options, width, edge, center, right: flipX, bottom: flipY }) : ornamentShapes({ ...options, width, edge, center });
  // Squares and straight lines snap to pixels; the art's curves stay smooth.
  const rendering = !art || art.crisp ? ' shape-rendering="crispEdges"' : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${size}" viewBox="0 0 ${width} ${size}"${rendering}><g${transform}>${shapes}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * A border drawn as an image: white for a short stretch at each corner,
 * falling fast to a dark-grey hairline. The top edge also eases up into a
 * short white segment at its center. Sizes are the element's border box.
 */
export function edgesSVG({ width, height, color = "#fff", dim = 0.12, center = 32, corner = 14, fall = 48, ramp = 60, base = {} }) {
  // Distances are in px along each side, so short and long sides look alike.
  const side = (id, x1, y1, x2, y2, length, withCenter) => {
    const at = (px) => Math.max(0, Math.min(1, px / length));
    const mid = length / 2;
    const middle = withCenter
      ? [
          [at(mid - center / 2 - ramp), dim],
          [at(mid - center / 2), 1],
          [at(mid + center / 2), 1],
          [at(mid + center / 2 + ramp), dim],
        ]
      : [];
    const stops = [
      [0, 1],
      [at(corner), 0.95],
      [at(fall), dim],
      ...middle,
      [at(length - fall), dim],
      [at(length - corner), 0.95],
      [1, 1],
    ]
      .map(([o, a]) => `<stop offset="${o.toFixed(4)}" stop-color="${color}" stop-opacity="${a}"/>`)
      .join("");
    return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient>`;
  };
  // Only the top edge carries the center segment.
  const defs = side("t", 0, 0, width, 0, width, true) + side("b", 0, 0, width, 0, width, false) + side("l", 0, 0, 0, height, height, false);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">` +
    `<defs>${defs}</defs>` +
    // The element's own border under the glow, so a side never reads fainter
    // than the edge the CSS gave it (a field's edge stays 3:1). base maps a
    // side (t, r, b, l) to its color; a side left out has no border.
    [
      ["t", 0, 0, width, 1],
      ["r", width - 1, 0, 1, height],
      ["b", 0, height - 1, width, 1],
      ["l", 0, 0, 1, height],
    ]
      .filter(([k]) => base[k])
      .map(([k, x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${base[k]}"/>`)
      .join("") +
    `<rect x="0" y="0" width="${width}" height="1" fill="url(#t)"/>` +
    `<rect x="0" y="${height - 1}" width="${width}" height="1" fill="url(#b)"/>` +
    `<rect x="0" y="0" width="1" height="${height}" fill="url(#l)"/>` +
    `<rect x="${width - 1}" y="0" width="1" height="${height}" fill="url(#l)"/>` +
    `</svg>`
  );
}

/** Paint the ornaments on one element, in the current theme's text color. */
export function paintOrnaments(el) {
  // Empty states get a center ornament unless they ask for something else
  // (data-sd-ornaments="none" turns it off).
  const fallback = el.matches(".sd-empty") ? "center" : "br";
  const words = "sdOrnaments" in el.dataset || el.matches(".sd-empty") ? (el.dataset.sdOrnaments || fallback).split(/\s+/) : [];
  // An art style in the list replaces the dust and blocks; the corners keep their meaning.
  const art = words.find((w) => Object.hasOwn(ORNAMENT_ART, w));
  const corners = words.filter((c) => Object.hasOwn(POSITION, c));
  if (art && !corners.length && !words.includes("none")) corners.push(fallback);
  const size = Number(el.dataset.sdOrnamentsSize) || DEFAULT_SIZE;
  // A center ornament fits the box's height, so it sits behind the message.
  const centerSize = Math.max(80, Math.min(size, Math.round(el.clientHeight) || size, 320));
  const width = Math.max(1, Math.round(el.clientWidth));
  const style = getComputedStyle(el);
  const color = style.getPropertyValue("--sd-fg").trim() || "#ffffff";
  // Light themes need a touch more ink to read on white.
  const strength = style.colorScheme === "light" ? 0.42 : 0.28;
  // A slow sparkle on a few squares, unless the user asks for less motion or
  // the element opts out with data-sd-ornaments-still.
  const sparkle = matchMedia("(prefers-reduced-motion: reduce)").matches || "sdOrnamentsStill" in el.dataset ? 0 : 0.12;
  // One corner gets "dust"; a second corner, when asked for, gets "blocks".
  // data-sd-ornaments-style="circuit" swaps every corner and edge for traces.
  const look = el.dataset.sdOrnamentsStyle === "circuit" ? "circuit" : null;
  const styles = look ? [look] : corners.filter((c) => !EDGES.has(c)).length > 1 ? ["blocks", "dust"] : ["dust"];
  const images = [];
  const positions = [];
  const sizes = [];
  // Sparkling squares, placed in CSS px from the corner they grow from.
  const glints = [];
  const collect = (corner, list, area) => {
    for (const g of list) glints.push({ ...g, corner, area });
  };

  // The border glow goes on top; the element's own border turns transparent.
  if ("sdEdges" in el.dataset) {
    const w = Math.max(2, Math.round(el.offsetWidth));
    const h = Math.max(2, Math.round(el.offsetHeight));
    const dim = style.colorScheme === "light" ? 0.16 : 0.14;
    // Read the border the element has without its transition (a reduced-motion
    // transition would report its starting color), then hide it the same way.
    const transition = el.style.getPropertyValue("transition");
    el.style.setProperty("transition", "none", "important");
    el.style.borderColor = "";
    const own = getComputedStyle(el);
    const border = Object.fromEntries(["Top", "Right", "Bottom", "Left"].filter((side) => parseFloat(own[`border${side}Width`]) > 0).map((side) => [side[0].toLowerCase(), own[`border${side}Color`]]));
    images.push(`url("data:image/svg+xml,${encodeURIComponent(edgesSVG({ width: w, height: h, color, dim, base: border }))}")`);
    positions.push("left top");
    sizes.push(`${w}px ${h}px`);
    el.style.borderColor = "transparent";
    void own.borderTopColor;
    el.style.setProperty("transition", transition);
  }

  const base = seedOf(el.dataset.sdOrnamentsSeed) ?? 11;

  // Edges always use a softer "dust"; corners alternate blocks, dust.
  corners.forEach((corner, i) => {
    const edge = EDGES.has(corner);
    if (art) {
      // Art is a picture, not a field: still, and quieter behind a list or a message.
      const centered = corner === "center";
      const area = centered ? centerSize : size;
      images.push(ornamentURL(corner, { size: area, width, color, strength: strength * (centered ? 0.75 : edge ? 0.6 : 1), seed: base + i * 97 + (edge ? width : 0) + (centered ? centerSize : 0), style: art }));
      positions.push(POSITION[corner]);
      sizes.push(edge ? `${width}px ${size}px` : `${area}px ${area}px`);
      return;
    }
    if (corner === "center") {
      const list = [];
      images.push(ornamentURL(corner, { size: centerSize, width: centerSize, color, strength: strength * 0.7, seed: 31 + centerSize, style: "dust", sparkle: sparkle ? sparkle * 1.5 : 0, glints: list }));
      collect(corner, list, centerSize);
      positions.push(POSITION.center);
      sizes.push(`${centerSize}px ${centerSize}px`);
      return;
    }
    const list = [];
    images.push(
      ornamentURL(corner, {
        size,
        width,
        color,
        // Blocks sit behind headings, so they stay quieter than the dust.
        strength: look ? strength * (edge ? 0.9 : 1.25) : edge ? strength * 0.5 : styles[i % styles.length] === "blocks" ? strength * 0.5 : strength,
        seed: 11 + i * 97 + (edge ? width : 0),
        sparkle,
        glints: list,
        style: look ?? (edge ? "dust" : styles[i % styles.length]),
      }),
    );
    collect(corner, list, size);
    positions.push(POSITION[corner]);
    sizes.push(edge ? `${width}px ${size}px` : `${size}px ${size}px`);
  });

  el.style.backgroundImage = images.join(", ");
  el.style.backgroundPosition = positions.join(", ");
  el.style.backgroundSize = sizes.join(", ");
  el.style.backgroundRepeat = "no-repeat";
  el.style.backgroundOrigin = "border-box";
  layGlints(el, glints, color, style, width);
}

/**
 * The sparkle runs as CSS opacity animations on small squares in a layer
 * under the content, so the compositor animates it and the page itself does
 * no work per frame. In a scroller the layer is a sticky first child, so it
 * stays put like the background does.
 */
const measured = new WeakMap();
const gutter = (size) => (size > 2 ? size : 0);
const lengthOrNone = (gap) => (gap.endsWith("px") ? gap : "0px");

let stickyTopFromContentEdge;
function stickyTopIsFromContentEdge() {
  if (stickyTopFromContentEdge === undefined) {
    const scroller = document.createElement("div");
    const pinned = scroller.appendChild(document.createElement("div"));
    const filler = scroller.appendChild(document.createElement("div"));
    Object.assign(scroller.style, { position: "absolute", visibility: "hidden", overflow: "auto", width: "100px", height: "100px", padding: "20px 0 0", border: "0" });
    Object.assign(pinned.style, { position: "sticky", top: "20px", height: "0" });
    filler.style.height = "300px";
    document.body.appendChild(scroller);
    if (scroller.offsetHeight) stickyTopFromContentEdge = pinned.offsetTop > 30;
    scroller.remove();
  }
  return stickyTopFromContentEdge ?? false;
}

function layGlints(el, glints, color, style, edgeWidth) {
  let layer = el.querySelector(":scope > .sd-glints");
  if (!glints.length) {
    layer?.remove();
    followCtl.get(el)?.abort();
    followCtl.delete(el);
    return;
  }
  const scroller = /(auto|scroll)/.test(style.overflowY);
  const px = (v) => parseFloat(v) || 0;
  const display = style.display;
  const grid = display.includes("grid");
  const follow = grid || (display.includes("flex") && (px(style.rowGap) > 0 || px(style.columnGap) > 0));
  const vertical = /^(vertical|sideways)/.test(style.writingMode);
  const bt = px(style.borderTopWidth);
  const bl = px(style.borderLeftWidth);
  const br = px(style.borderRightWidth);
  const bb = px(style.borderBottomWidth);
  const W = el.offsetWidth;
  const H = el.offsetHeight;
  if (!layer) {
    layer = document.createElement("span");
    layer.className = "sd-glints";
    layer.setAttribute("aria-hidden", "true");
    // First, so the box's own rows keep :last-child (spacing and divider
    // utilities key on it); motion.css strips the margin and line they give the layer.
    el.prepend(layer);
  }
  if (style.position === "static") el.style.position = "relative";
  el.style.isolation = "isolate";
  layer.style.cssText = "";
  layer.style.color = color;
  layer.removeAttribute("data-sticky");
  layer.removeAttribute("data-vertical");
  layer.removeAttribute("data-follow");
  if (!scroller) {
    followCtl.get(el)?.abort();
    followCtl.delete(el);
  }
  let box = layer;
  let underStart = 0;
  let underEnd = 0;
  let underBottom = 0;
  if (scroller && follow) {
    layer.dataset.follow = "";
    followScroll(el, layer, vertical);
    box = layer.firstElementChild || layer.appendChild(document.createElement("span"));
    box.className = "sd-glints-box";
    Object.assign(box.style, { top: "0px", left: "0px", right: "", width: `${W - bl - br}px`, height: `${H - bt - bb}px` });
  } else if (scroller && vertical) {
    layer.dataset.sticky = "";
    layer.dataset.vertical = "";
    layer.style.insetBlockStart = `${px(style.paddingBlockStart)}px`;
    box = layer.firstElementChild || layer.appendChild(document.createElement("span"));
    box.className = "sd-glints-box";
    Object.assign(box.style, {
      insetBlockStart: `${-px(style.paddingBlockStart)}px`,
      insetInlineStart: `${-px(style.paddingInlineStart)}px`,
      blockSize: `${W - bl - br}px`,
      inlineSize: `${H - bt - bb}px`,
    });
  } else if (scroller) {
    // Pinned at the top of the visible area; the box inside covers it.
    const padTop = px(style.paddingTop);
    const padBottom = px(style.paddingBottom);
    const padLeft = px(style.paddingLeft);
    const padRight = px(style.paddingRight);
    const size = measured.get(el);
    const upright = !style.writingMode.startsWith("vertical");
    const view = size ? (upright ? size.contentBlock : size.contentInline) + padTop + padBottom : el.clientHeight - 1;
    const beside = size
      ? Math.max(0, (upright ? size.borderInline - size.contentInline : size.borderBlock - size.contentBlock) - bl - br - padLeft - padRight)
      : gutter(W - bl - br - el.clientWidth);
    underBottom = size ? Math.max(0, (upright ? size.borderBlock : size.borderInline) - bt - bb - view) : gutter(H - bt - bb - el.clientHeight);
    if (style.direction === "rtl") underStart = beside;
    else underEnd = beside;
    layer.dataset.sticky = "";
    const flexHost = style.display.endsWith("flex");
    const stacked = style.flexDirection.startsWith("column");
    layer.style.setProperty("--sd-glints-gap-block", flexHost && stacked ? lengthOrNone(style.rowGap) : "0px");
    layer.style.setProperty("--sd-glints-gap-inline", flexHost && !stacked ? lengthOrNone(style.columnGap) : "0px");
    layer.style.top = stickyTopIsFromContentEdge() ? "0px" : `${padTop}px`;
    box = layer.firstElementChild || layer.appendChild(document.createElement("span"));
    box.className = "sd-glints-box";
    Object.assign(box.style, { top: `${-padTop}px`, left: `${-padLeft}px`, right: `${-padRight}px`, width: "", height: `${view}px` });
    resize(el);
  }
  // Each ornament's glints split into three groups, each one SVG layer with
  // its own slow rhythm. A few composited layers instead of one element per
  // square keeps the per-frame style work near zero when the page is busy.
  const groups = new Map();
  glints.forEach((g, i) => {
    const key = `${g.corner}|${i % GLINT_RHYTHMS.length}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(g);
  });
  while (box.firstElementChild) box.firstElementChild.remove();
  for (const [key, list] of groups) {
    const [corner, n] = key.split("|");
    const edge = EDGES.has(corner);
    const w = edge ? edgeWidth : list[0].area;
    const h = list[0].area;
    const flipX = corner === "tr" || corner === "br";
    const flipY = corner === "bl" || corner === "br" || corner === "bottom";
    const transform = flipX || flipY ? ` transform="translate(${flipX ? w : 0} ${flipY ? h : 0}) scale(${flipX ? -1 : 1} ${flipY ? -1 : 1})"` : "";
    const rects = list
      .map((g) =>
        g.kind === "line" || g.kind === "dots"
          ? `<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.w}" fill="none" stroke="${color}" stroke-opacity="${g.lift}"${g.kind === "dots" ? ' stroke-dasharray="1 2"' : ""}/>`
          : `<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.w}" fill="${color}" fill-opacity="${g.lift}"/>`,
      )
      .join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges"><g${transform}>${rects}</g></svg>`;
    const rhythm = GLINT_RHYTHMS[n];
    const delay = (list[0].begin % rhythm).toFixed(1);
    const node = box.appendChild(document.createElement("i"));
    Object.assign(node.style, {
      width: `${w}px`,
      height: `${h}px`,
      backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
      animationDuration: `${rhythm}s`,
      animationDelay: `-${delay}s`,
    });
    if (corner === "center") {
      node.style.left = `${(W - w) / 2 - bl - underStart}px`;
      node.style.top = `${(H - h) / 2 - bt}px`;
    } else {
      node.style[flipX ? "right" : "left"] = `${flipX ? -br - underEnd : -bl - underStart}px`;
      node.style[flipY ? "bottom" : "top"] = `${flipY ? -bb - underBottom : -bt}px`;
    }
  }
}

// Seconds per glint cycle for the three groups: unrelated lengths, so the
// groups drift apart and the twinkles never line up into a pattern.
const GLINT_RHYTHMS = [7.3, 9.7, 12.1];

const followCtl = new WeakMap();
function followScroll(el, layer, vertical) {
  followCtl.get(el)?.abort();
  const ctl = new AbortController();
  followCtl.set(el, ctl);
  const update = () => layer.style.setProperty(vertical ? "left" : "top", `${vertical ? -el.scrollLeft : el.scrollTop}px`);
  update();
  el.addEventListener("scroll", update, { signal: ctl.signal, passive: true });
}

const SELECTOR = "[data-sd-ornaments], [data-sd-edges], .sd-empty";

// Painting reads an element's size, which would force layout of content the
// browser is skipping (content-visibility, display: none). Paint those when
// they come into view instead.
// Created on first use, so importing this module needs no browser.
let waiting;
const waitFor = (el) =>
  (waiting ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      waiting.unobserve(e.target);
      paintOrnaments(e.target);
    }
  })).observe(el);

function rendered(el) {
  return el.checkVisibility ? el.checkVisibility({ contentVisibilityAuto: true }) : true;
}

function paintAll(root = document) {
  for (const el of root.querySelectorAll(SELECTOR)) {
    if (rendered(el)) paintOrnaments(el);
    else waitFor(el);
  }
}

let listening = false;

// Edge ornaments span the element's width, so repaint when it changes.
let resized;
const resize = (el) =>
  (resized ??= new ResizeObserver((entries) => {
    for (const { target, borderBoxSize, contentBoxSize } of entries) {
      const border = borderBoxSize?.[0];
      const content = contentBoxSize?.[0];
      if (border && content) measured.set(target, { borderInline: border.inlineSize, borderBlock: border.blockSize, contentInline: content.inlineSize, contentBlock: content.blockSize });
      if (!rendered(target)) continue;
      const scroller = target.querySelector(":scope > .sd-glints[data-sticky], :scope > .sd-glints[data-follow]");
      if (scroller || target.matches(".sd-empty") || "sdEdges" in target.dataset || /(top|bottom|center)/.test(target.dataset.sdOrnaments || "")) paintOrnaments(target);
    }
  })).observe(el);

export function initOrnaments(root = document) {
  paintAll(root);
  for (const el of root.querySelectorAll(SELECTOR)) resize(el);
  if (listening) return;
  listening = true;
  // Theme changes swap the variables; repaint once styles apply.
  const repaint = () => requestAnimationFrame(() => paintAll());
  document.addEventListener("sd:theme", repaint);
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", repaint);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", repaint);
}
