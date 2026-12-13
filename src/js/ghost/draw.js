import { cheeks, headpiece, sheen } from "./details.js";
import { footFrames, ghostContour, smoothLoop } from "./feet.js";
import { round1 } from "./traits.js";
export const svgDataUri = (svg) =>
  `data:image/svg+xml;charset=utf-8,${svg.replaceAll('"', "'").replace(/[%#<>]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
export const oklch = (l, c, h) => `oklch(${l} ${c} ${Math.round(((h % 360) + 360) % 360)})`;
const LINE_TONES = {
  ink: [
    [0.86, 0.065],
    [0.8, 0.13],
    [0.68, 0.15],
  ],
  paper: [
    [0.6, 0.08],
    [0.5, 0.15],
    [0.38, 0.14],
  ],
};
export function colours(theme, hue, grey = false, tone = 1) {
  const ink = theme === "ink";
  const [l, c] = LINE_TONES[theme][tone] ?? LINE_TONES[theme][1];
  return {
    star: ink ? "#eef0f4" : "#26272c",
    line: oklch(l, grey ? 0 : c, hue),
    face: ink ? "#eef0f4" : "#26272c",
  };
}
const circle = (x, y, r, fill, opacity = 1) =>
  `<circle cx="${round1(x)}" cy="${round1(y)}" r="${round1(r)}" fill="${fill}"${opacity < 1 ? ` opacity="${round1(opacity)}"` : ""}/>`;
const dot = (x, y, r, fill) => circle(x, y, r, fill);
const stroked = (d, face, width, join) =>
  `<path d="${d}" stroke="${face}" stroke-width="${width}" fill="none" stroke-linecap="round"${join ? ' stroke-linejoin="round"' : ""}/>`;
const roundEye = (x, ey, s, face) => dot(x, ey, 2.4 * s, face);
const tallEye = (x, ey, s, face) =>
  `<ellipse cx="${round1(x)}" cy="${round1(ey)}" rx="${round1(1.8 * s)}" ry="${round1(3.1 * s)}" fill="${face}"/>`;
const EYE_SHAPES = {
  round: { idle: roundEye, small: roundEye },
  tall: { idle: tallEye, small: tallEye },
  sleepy: {
    idle: (x, ey, _s, face) =>
      stroked(
        `M ${round1(x - 2.8)} ${round1(ey - 0.6)} Q ${round1(x)} ${round1(ey + 2.6)} ${round1(x + 2.8)} ${round1(ey - 0.6)}`,
        face,
        1.8,
        true,
      ),
    small: (x, ey, s, face) =>
      stroked(
        `M ${round1(x - 2.6 * s)} ${round1(ey)} Q ${round1(x)} ${round1(ey + 2.6 * s)} ${round1(x + 2.6 * s)} ${round1(ey)}`,
        face,
        round1(1.5 * s),
        false,
      ),
  },
  content: {
    idle: (x, ey, _s, face) =>
      stroked(
        `M ${round1(x - 2.8)} ${round1(ey + 1)} Q ${round1(x)} ${round1(ey - 2.8)} ${round1(x + 2.8)} ${round1(ey + 1)}`,
        face,
        1.8,
        true,
      ),
    small: (x, ey, s, face) =>
      stroked(
        `M ${round1(x - 2.6 * s)} ${round1(ey + 1)} Q ${round1(x)} ${round1(ey - 2.4 * s)} ${round1(x + 2.6 * s)} ${round1(ey + 1)}`,
        face,
        round1(1.5 * s),
        false,
      ),
  },
  curious: {
    idle: (x, ey, s, face, side) => dot(x, ey, (side ? 2.9 : 2.1) * s, face),
    small: (x, ey, s, face, side) => dot(x, ey, (side ? 2.9 : 2.1) * s, face),
  },
  wide: {
    idle: (x, ey, s, face) =>
      `<circle cx="${round1(x)}" cy="${round1(ey)}" r="${round1(3 * s)}" fill="none" stroke="${face}" stroke-width="1.3"/>` +
      dot(x, ey + 0.4, 1.3 * s, face),
    small: (x, ey, s, face) =>
      `<circle cx="${round1(x)}" cy="${round1(ey)}" r="${round1(3 * s)}" fill="none" stroke="${face}" stroke-width="${round1(1.1 * s)}"/>` +
      `<circle cx="${round1(x)}" cy="${round1(ey + 0.4)}" r="${round1(1.2 * s)}" fill="${face}"/>`,
  },
};
function idleMouth(my, mouth, face) {
  const m = (dy) => round1(my + dy);
  switch (mouth) {
    case 0:
      return stroked(`M 28 ${m(-0.6)} Q 32 ${m(3)} 36 ${m(-0.6)}`, face, 1.8, true);
    case 1:
      return `<ellipse cx="32" cy="${m(0)}" rx="1.8" ry="2.2" fill="${face}"/>`;
    case 2:
      return stroked(`M 29 ${m(0.4)} L 35 ${m(0.4)}`, face, 1.8, true);
    case 3:
      return stroked(`M 28.5 ${m(0.6)} Q 32.5 ${m(3)} 36.2 ${m(-1.6)}`, face, 1.8, true);
    case 4:
      return stroked(`M 27.6 ${m(-0.6)} Q 29.8 ${m(3)} 32 ${m(-0.1)} Q 34.2 ${m(3)} 36.4 ${m(-0.6)}`, face, 1.8, true);
    case 5:
      return `<path d="M 28 ${m(-0.8)} L 36 ${m(-0.8)} Q 35.4 ${m(4.6)} 32 ${m(4.6)} Q 28.6 ${m(4.6)} 28 ${m(-0.8)} Z" stroke="${face}" stroke-width="1" fill="${face}" stroke-linejoin="round"/>`;
  }
}
const SMALL_MOUTH_POINTS = {
  0: [
    [-4, -0.5],
    [-2, 1.5],
    [0, 2.2],
    [2, 1.5],
    [4, -0.5],
  ],
  1: [
    [-2, 0],
    [0, -1.6],
    [2, 0],
    [0, 1.8],
  ],
  2: [
    [-3, 0.6],
    [-1, 0.6],
    [1, 0.6],
    [3, 0.6],
  ],
  3: [
    [-3.2, 1.2],
    [-1, 1.8],
    [1.4, 1.2],
    [3.4, -0.9],
  ],
  4: [
    [-4, -0.3],
    [-2, 1.7],
    [0, 0],
    [2, 1.7],
    [4, -0.3],
  ],
  5: [
    [-4.4, -0.9],
    [4.4, -0.9],
    [3, 1.8],
    [0, 3.2],
    [-3, 1.8],
  ],
};
function smallMouth(my, mouth, face) {
  const pts = SMALL_MOUTH_POINTS[mouth].map(([dx, dy]) => `${round1(32 + dx)} ${round1(my + dy)}`).join(" L ");
  const closed = mouth === 1 || mouth === 5;
  return `<path d="M ${pts}${closed ? " Z" : ""}" stroke="${face}" stroke-width="1.8" fill="${mouth === 5 ? face : "none"}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
export function idleFace(g, traits, c, size, live = false) {
  const small = size === "small";
  const s = small ? 1.35 : 1.25;
  const ey = small ? g.cy + 1 : round1(g.cy + 1);
  const my = small ? g.cy + 10 : round1(g.cy + 10);
  const eye = EYE_SHAPES[traits.eye][small ? "small" : "idle"];
  const eyes = [0, 1]
    .map((i) => {
      const x = 32 + (i ? 1 : -1) * g.w * 0.42;
      return eye(small ? x : round1(x), ey, s, c.face, i);
    })
    .join("");
  const blink = live && traits.eye !== "sleepy" && traits.eye !== "content";
  const mouth = small ? smallMouth : idleMouth;
  return (blink ? `<g class="g-eyes" style="transform-origin:32px ${round1(ey)}px">${eyes}</g>` : eyes) + mouth(my, traits.mouth, c.face);
}
export function featurePreview(traits, theme, hue, tone, field) {
  const c = colours(theme, hue, false, tone);
  const { cy } = traits.silhouette;
  const [width, top, art] =
    field === "eyes"
      ? [32, -16, [0, 1].map((i) => EYE_SHAPES[traits.eye].idle(i ? 40 : 24, 0, 1.25, c.face, i)).join("")]
      : field === "mouth"
        ? [22, -10, idleMouth(0, traits.mouth, c.face)]
        : [42, cy - 16, cheeks(traits, c) + idleFace(traits.silhouette, traits, c)];
  return previewUri(32 - width / 2, round1(top), width, width, art);
}
export function feetPreview(body, feet, color, animate) {
  const wave =
    animate && feet.sway
      ? `<animate attributeName="d" values="${footFrames(body, feet)}" dur="${feet.cycleMs}ms" repeatCount="indefinite"/>`
      : "";
  const path = smoothLoop(ghostContour(body, feet));
  const art = `<path d="${path}" stroke="${color}" fill="${color}" fill-opacity=".2" stroke-width="1.5" stroke-linejoin="round">${wave}</path>`;
  return previewUri((body.footArc?.x ?? 32) - 25, round1(body.bottom - 12), 50, 23, art);
}
function previewUri(x, y, w, h, art) {
  return svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}">${art}</svg>`);
}
export function drawingFor(px) {
  if (px <= 22) return "small";
  if (px <= 39) return "medium";
  return "large";
}
const REACH = { small: 2.6, medium: 8, large: 10 };
export function fitScale(g, size) {
  let extent = 0;
  for (const [x, y] of g.pts) extent = Math.max(extent, Math.abs(x - 32), Math.abs(y - 33));
  const top = Math.min(g.top, g.form?.head?.center?.[1] ?? g.top);
  const headroom = g.headpiece ? 32 / (33 - top + (size === "small" ? 11 : 14)) : 1;
  return Math.floor(Math.min(size === "small" ? 1 : 0.92, 32 / (extent + REACH[size]), headroom) * 1000) / 1000;
}
export function bodyCentreY(g, scale) {
  return 33 + (g.cy + 6 - 33) * scale;
}
function robotParts(robot, line, width) {
  const ears = robot.ears.map(
    (e) =>
      `<rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" rx="1" fill="${line}" fill-opacity=".2" stroke="${line}" stroke-width="${width}"/>`,
  );
  const antennas = robot.antennas.map(
    (a) => stroked(`M ${a.base[0]} ${a.base[1]} L ${a.tip[0]} ${a.tip[1]}`, line, width, false) + dot(a.tip[0], a.tip[1], 2.2, line),
  );
  return ears.join("") + antennas.join("");
}
let liveClips = 0;
const GHOST_BOX = 64;
const FX_SPILL_SIDE = 6;
const FX_SPILL_TOP = 10;
const LIVE_CLIP_RECT = `x="${-FX_SPILL_SIDE}" y="${-FX_SPILL_TOP}" width="${GHOST_BOX + 2 * FX_SPILL_SIDE}" height="${GHOST_BOX + FX_SPILL_TOP}"`;
export function ghostSvg(traits, opts) {
  const hue = opts.hue ?? traits.hue;
  const presence = opts.presence ?? "awake";
  const offline = presence === "offline";
  const c = colours(opts.theme, hue, offline, opts.tone);
  const g = traits.silhouette;
  const live = opts.live === true;
  const outline = g.robot?.outline ?? smoothLoop(g.pts);
  const face = opts.overlay?.face ?? idleFace(g, traits, c, opts.size);
  const width = { small: 1.8, medium: 2, large: 1.5 }[opts.size];
  const trim = g.form?.draw(g.body, c, width, traits.style);
  const marks = cheeks(traits, c) + (trim?.marks ?? "");
  let faceLayer = live ? `<g class="g-look">${marks}<g class="g-face">${face}</g></g>` : marks + face;
  const portrait = g.form?.portrait;
  if (portrait) faceLayer = `<g transform="${portrait.transform}">${faceLayer}</g>`;
  const skin = opts.overlay?.skin;
  const art = headpiece(traits, c, opts.size);
  const accessory = live && art ? `<g class="g-accessory">${art}</g>` : art;
  const shine = opts.size === "large" && !g.robot && !trim ? sheen(traits, c) : "";
  const layer = (part) => part && live ? `<g class="g-trim">${part}</g>` : part ?? "";
  const details = g.robot ? robotParts(g.robot, c.line, width) : (live && shine ? `<g class="g-sheen">${shine}</g>` : shine) + accessory;
  let inner =
    layer(trim?.back) +
    `<path${live ? ' class="g-skin"' : ""} d="${outline}" fill="${c.line}" fill-opacity=".2" stroke="${c.line}" stroke-width="${width}" stroke-linejoin="round"${skin ? `>${skin}</path>` : "/>"}` +
    layer(trim?.front) +
    details +
    faceLayer;
  if (offline) inner = `<g opacity=".45">${inner}</g>`;
  const scale = fitScale(g, opts.size);
  const fx = live || opts.overlay?.fx ? `<g class="g-fx">${opts.overlay?.fx ?? ""}</g>` : "";
  let body = `<g transform="translate(32 33) scale(${scale}) translate(-32 -33)">${inner}${fx}</g>`;
  if (opts.overlay?.outer) body = opts.overlay.outer(body);
  if (!live) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`;
  }
  const clip = `ghost-clip-${(liveClips += 1)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" overflow="visible"><defs><clipPath id="${clip}"><rect ${LIVE_CLIP_RECT}/></clipPath></defs><g clip-path="url(#${clip})"><g class="g-play"><g class="g-breathe"><g class="g-body" data-cy="${round1(bodyCentreY(g, scale))}">${body}</g></g></g></g></svg>`;
}
