/**
 * The Signal icon set: line icons with round caps and soft corners, drawn
 * on the 24 grid inside the 4-unit inset that `.sd-icon` expects, so each one
 * spans the cap height of the text beside it. Straight lines that meet in a
 * small curve; a few use a diagonal. Each value of `ICONS` is the `d` of one
 * path, stroked in `currentColor` at 1.5px on screen at any size.
 * `ICON_FILLS` holds the shapes that take a 16% fill under the lines.
 *
 * To add an icon, draw it in `LINES` with straight lines only (M, L, H, V,
 * Z) on the half grid, centered on 12 and mirrored where the shape is
 * symmetric. Its corners are curved for it.
 *
 *   import { icon } from "signal-design/js/icons";
 *   button.innerHTML = icon("undo");
 *
 * React apps use `<Icon name="undo" />` from `signal-design/react`.
 */
const LINES = {
  account: "M4.5 4.5h15v15h-15zM9.5 7h5v5h-5zM7 19.5V16h10v3.5",
  "align-center": "M4 6h16M7 10h10M4 14h16M7 18h10",
  "align-justify": "M4 6h16M4 10h16M4 14h16M4 18h16",
  "align-left": "M4 6h16M4 10h10M4 14h16M4 18h10",
  "align-right": "M4 6h16M10 10h10M4 14h16M10 18h10",
  archive: "M4.5 4.5h15v4h-15zM6.5 8.5v11h11v-11M10 12.5h4",
  "arrow-right": "M4 12h16M14 6l6 6-6 6",
  bag: "M5.5 8.5h13l1 11h-15zM9 10.5v-6h6v6",
  beaker: "M9.5 4.5h5M10.5 4.5V10l-5 9.5h13l-5-9.5V4.5M8 15h8",
  bell: "M7 17v-6.5L9.5 6h5l2.5 4.5V17M4.5 17h15M10.5 17v2.5h3V17M12 4.5v1.5",
  "bell-off": "M7 17v-6.5L9.5 6h5l2.5 4.5V17M4.5 17h15M10.5 17v2.5h3V17M12 4.5v1.5M5 5l14 14",
  block: "M9 4h6l5 5v6l-5 5H9l-5-5V9zM6.5 6.5l11 11",
  bold: "M8 4.5h6.5v7H8zM8 11.5h8v8H8z",
  bolt: "M13 4L7 13h4v7l6-9h-4z",
  book: "M4 5.5l8 2 8-2v11l-8 2-8-2zM12 7.5v11",
  bookmark: "M7 4h10v16l-5-4-5 4z",
  building: "M6 19.5v-15h8v15M14 9.5h4v10M4 19.5h16M8.5 8.5h3M8.5 12h3M8.5 15.5h3",
  bulb: "M9 4.5h6l3 3v4l-3 3v2H9v-2l-3-3v-4zM10 19.5h4",
  calendar: "M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4.5v3M15.5 4.5v3M8.5 15v.01M12 15v.01M15.5 15v.01",
  chart: "M4.5 4.5v15h15M9 16v-4M13 16v-6M17 16V6",
  check: "M4 11l6 6L20 7",
  "check-double": "M4 10.5l5 5 7-7M12 14.5l1 1 7-7",
  "chevron-down": "M6 9l6 6 6-6",
  "chevron-left": "M15 6l-6 6 6 6",
  "chevron-right": "M9 6l6 6-6 6",
  "chevron-up": "M6 15l6-6 6 6",
  "chevrons-left": "M11 6l-6 6 6 6M19 6l-6 6 6 6",
  "chevrons-right": "M5 6l6 6-6 6M13 6l6 6-6 6",
  clock: "M9 4h6l5 5v6l-5 5H9l-5-5V9zM12 8v4h2.5",
  close: "M6 6l12 12M18 6L6 18",
  comment: "M4 5h16v10h-8l-4 4v-4H4z",
  container: "M4 7h16v10H4zM8 7v10M12 7v10M16 7v10",
  contract: "M20 10h-6V4M14 10l6-6M4 14h6v6M10 14l-6 6",
  copy: "M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4",
  database: "M5.5 5h13v4h-13zM5.5 10h13v4h-13zM5.5 15h13v4h-13z",
  delete: "M5 7h14M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5.5M14 11v5.5",
  desktop: "M4 5h16v10H4zM12 15v4M8 19h8",
  download: "M12 4v11M8 11l4 4 4-4M4 14v6h16v-6",
  edit: "M16 4.5l3.5 3.5L8 19.5H4.5V16zM13.5 7l3.5 3.5",
  expand: "M14 4h6v6M20 4l-6 6M10 20H4v-6M4 20l6-6",
  external: "M13.5 4.5h6v6M19.5 4.5L11 13M17.5 14.5v5h-13v-13h5",
  file: "M7 4h7l3 3v13H7zM14 4v3h3",
  fire: "M12 4.5l5 5 1 3.5v2.5l-3 4H9l-3-4v-3l2.5-3.5 2 2.5zM10.5 19.5v-2.5l1.5-2 1.5 2v2.5",
  flag: "M5.5 19.5v-15M5.5 5h13l-2.5 4 2.5 4h-13",
  forward: "M14 4.5L19.5 10l-5.5 5.5M19.5 10h-15v9.5",
  gift: "M4.5 9h15v3.5h-15zM6 12.5v7h12v-7M12 9v10.5M12 8.5L8.5 5.5v-1H11l1 2M12 8.5l3.5-3v-1H13l-1 2",
  globe: "M9 4h6l5 5v6l-5 5H9l-5-5V9zM4 12h16M12 4L8 12l4 8M12 4l4 8-4 8",
  hash: "M9 4.5v15M15 4.5v15M4.5 9h15M4.5 15h15",
  headphones: "M6 13.5V10l3-5h6l3 5v3.5M4.5 13.5h4v6h-4zM15.5 13.5h4v6h-4z",
  "headphones-off": "M6 13.5V10l3-5h6l3 5v3.5M4.5 13.5h4v6h-4zM15.5 13.5h4v6h-4zM5 5l14 14",
  help: "M4.5 4.5h15v15h-15zM9.5 10V8h5v3.5H12v2M12 16.5v.01",
  history: "M4.5 4.5h15v15h-15zM12 8v4l2.5 2.5",
  home: "M4.5 11.5L12 4.5l7.5 7M6.5 10v9.5h11V10M10 19.5v-5h4v5",
  image: "M4.5 4.5h15v15h-15zM4.5 16L9 11.5l4 4 2.5-2.5 4 3.5M15 7.5h2v2h-2z",
  info: "M4.5 4.5h15v15h-15zM12 11.5v5M12 8v.01",
  italic: "M10 4.5h8M6 19.5h8M15 4.5L9 19.5",
  join: "M4.5 12h10M10.5 8l4 4-4 4M16 4.5h3.5v15H16",
  key: "M4 9h6v6H4zM10 12h10M16 12v3M20 12v2",
  leave: "M19.5 12h-10M13.5 8l-4 4 4 4M8 4.5H4.5v15H8",
  link: "M10 7H4v10h6M14 7h6v10h-6M8 12h8",
  "list-bullet": "M4 5.5h1v1H4zM8 6h12M4 11.5h1v1H4zM8 12h12M4 17.5h1v1H4zM8 18h12",
  "list-number": "M4.5 5.5L6 4v3M4 10.5h3v1.5H4v1.5h3M4 17h3v3H4M5.5 18.5H7M10 5.5h10M10 12h10M10 18.5h10",
  lock: "M5.5 11.5h13v8h-13zM8 11.5v-7h8v7M12 14.5v2",
  logs: "M7 4h7l3 3v13H7zM14 4v3h3M9.5 11.5h5M9.5 15.5h5",
  maximize: "M5.5 5.5h13v13h-13z",
  megaphone: "M5.5 10h4l9-4.5v13l-9-4.5h-4zM9.5 14l1.5 4h2.5",
  menu: "M4 6h16M4 12h16M4 18h16",
  mic: "M9.5 4.5h5v9h-5zM7 10.5v6h10v-6M12 16.5v3M9 19.5h6",
  "mic-off": "M9.5 4.5h5v9h-5zM7 10.5v6h10v-6M12 16.5v3M9 19.5h6M5 5l14 14",
  minimize: "M6 17.5h12",
  minus: "M5 12h14",
  more: "M5 11.5h1v1H5zM11.5 11.5h1v1h-1zM18 11.5h1v1h-1z",
  music: "M9.5 17V5.5l9-1.5v11.5M5.5 15h4v4h-4zM14.5 13.5h4v4h-4z",
  object: "M12 4l7.5 4v8L12 20l-7.5-4V8zM4.5 8L12 12l7.5-4M12 12v8",
  pause: "M9 5v14M15 5v14",
  people: "M5 4.5h5v5H5zM14 4.5h5v5h-5zM4.5 19.5v-5h15v5",
  person: "M9 4.5h6v6H9zM5 19.5v-4h14v4",
  "person-remove": "M7 4.5h5v5H7zM4.5 19.5v-4h10v4M16 11h3.5",
  phone: "M4.5 4.5h5l1 3.5l-2 1l6.5 6.5l1 -2l3.5 1v5h-5.5l-9.5 -9.5z",
  "phone-down": "M3.5 16V12.5L6.5 8H17.5L20.5 12.5V16H15.5V13H8.5V16Z",
  "phone-off": "M4.5 4.5h5l1 3.5l-2 1l6.5 6.5l1 -2l3.5 1v5h-5.5l-9.5 -9.5zM14.5 4.5l5 5M19.5 4.5l-5 5",
  pin: "M8 4.5h8M9.5 4.5v6L6.5 14h11l-3-3.5v-6M12 14v5.5",
  place: "M5.5 4.5h13V11L12 19.5 5.5 11zM11 7h2v2h-2z",
  play: "M8 5v14l12-7z",
  plus: "M12 5v14M5 12h14",
  publish: "M12 15V4M8 8l4-4 4 4M4 14v6h16v-6",
  puzzle: "M4.5 8h3.5V4.5h4V8h3.5v3.5h4v4h-4v4h-11V16h3v-4h-3z",
  rain: "M7 4.5v4M7 12v3.5M12 7v4M12 15v4.5M17 4.5v3M17 11v4",
  redo: "M13 5.5L17.5 10 13 14.5M17.5 10h-11v8.5H13",
  reply: "M10 4.5L4.5 10l5.5 5.5M4.5 10h15v9.5",
  restore: "M5.5 9.5h9v9h-9zM9.5 9.5v-4h9v9h-4",
  rocket: "M12 4.5l3.5 3.5v8.5h-7V8zM8.5 12l-3 3.5v4l3-2M15.5 12l3 3.5v4l-3-2M11 9h2v2h-2z",
  save: "M4.5 4.5h11.5l3.5 3.5v11.5h-15zM7.5 4.5v4.5h6v-4.5M7.5 19.5v-6h9v6",
  search: "M4.5 4.5h10v10h-10zM14.5 14.5l5 5",
  select: "M4.5 4.5h15v15h-15zM8 11.5l3 3 5-5",
  send: "M4.5 4.5L19.5 12 4.5 19.5 7 12zM7 12h7",
  settings: "M10.5 4.5h3v2l2-1 3 3-1 2h2v3h-2l1 2-3 3-2-1v2h-3v-2l-2 1-3-3 1-2h-2v-3h2l-1-2 3-3 2 1zM10.5 10.5h3v3h-3z",
  "shield-alert": "M5 6.5L8.5 6 12 4.5 15.5 6 19 6.5V11.5L18 15 15.5 17.5 12 19.5 8.5 17.5 6 15 5 11.5zM12 8.5v4M12 15.5v.01",
  "shield-check": "M5 6.5L8.5 6 12 4.5 15.5 6 19 6.5V11.5L18 15 15.5 17.5 12 19.5 8.5 17.5 6 15 5 11.5zM8.5 11.5l2.5 2.5 4.5-5",
  sliders: "M4.5 8h4M12.5 8h7M8.5 5.5h4v5h-4zM4.5 16h8M16.5 16h3M12.5 13.5h4v5h-4z",
  smile: "M4.5 4.5h15v15h-15zM9 9v2M15 9v2M8 14l2 2.5h4l2-2.5",
  sparkle: "M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  speaker: "M4.5 9.5h4l4-4v13l-4-4h-4zM16 9.5v5M19.5 7v10",
  "speaker-off": "M4.5 9.5h4l4-4v13l-4-4h-4zM15.5 10l4 4M19.5 10l-4 4",
  strike: "M16.5 6.5H9V12M15 12v5.5H7.5M4.5 12h15",
  sync: "M4.5 8h14M14.5 4l4 4-4 4M19.5 16h-14M9.5 12l-4 4 4 4",
  tag: "M4.5 4.5H12l7.5 7.5-7.5 7.5L4.5 12zM7.5 7.5h2v2h-2z",
  terminal: "M4 5.5h16v13H4zM8 9.5l3 2.5-3 2.5M13 14.5h4",
  theme: "M4.5 4.5h15v15h-15zM4.5 19.5l15-15M16 13v3.5h-3.5",
  timer: "M9.5 4.5h5M12 4.5v2M5.5 6.5h13v13h-13zM12 11v4",
  trophy: "M7.5 4.5h9V10L13.5 13h-3L7.5 10zM7.5 6.5h-3V9l3 2M16.5 6.5h3V9l-3 2M12 13v6.5M8 19.5h8",
  underline: "M7 4.5v8.5h10V4.5M5 19.5h14",
  undo: "M11 5.5L6.5 10 11 14.5M6.5 10h11v8.5H11",
  unlink: "M10 7H4v10h6M14 7h6v10h-6M4.5 4.5l15 15",
  unlock: "M5.5 11.5h13v8h-13zM8 11.5v-7h8v3M12 14.5v2",
  video: "M4 7h11v10H4zM15 10.5l5-3v9l-5-3",
  "video-off": "M4 7h11v10H4zM15 10.5l5-3v9l-5-3M5 5l14 14",
  view: "M4 12l4-5h8l4 5-4 5H8zM10.5 10.5h3v3h-3z",
  "view-off": "M4 12l4-5h8l4 5-4 5H8zM5 5l14 14",
  warning: "M12 5l8 14H4zM12 10v4M12 16.5v.01",
  wrench: "M4.5 17.5L6.5 19.5 12.5 13.5 14 15 19.5 9.5 18 8 15.5 10.5H13.5V8.5L16 6 14.5 4.5 9 10 10.5 11.5z",
  write: "M10.5 5.5h-6v14h14v-6M16.5 4.5l3 3-8 8h-3v-3z",
};

const CORNER = 1.3;

const fixed = (n) => +n.toFixed(2);
const at = ([x, y]) => `${fixed(x)} ${fixed(y)}`;

function subpaths(d) {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) ?? [];
  const list = [];
  let current = null;
  let x = 0;
  let y = 0;
  let command = "";
  let i = 0;
  const next = () => parseFloat(tokens[i++]);
  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    const kind = command.toUpperCase();
    if (kind === "Z") {
      current.closed = true;
      [x, y] = current.points[0];
      continue;
    }
    if (kind === "M") {
      const nx = next();
      const ny = next();
      x = relative ? x + nx : nx;
      y = relative ? y + ny : ny;
      current = { points: [[x, y]], closed: false };
      list.push(current);
      command = relative ? "l" : "L";
      continue;
    }
    if (kind === "L") {
      const nx = next();
      const ny = next();
      x = relative ? x + nx : nx;
      y = relative ? y + ny : ny;
    } else if (kind === "H") {
      const nx = next();
      x = relative ? x + nx : nx;
    } else if (kind === "V") {
      const ny = next();
      y = relative ? y + ny : ny;
    } else {
      throw new Error(`icon paths are drawn with M, L, H, V and Z, not "${command}"`);
    }
    current.points.push([x, y]);
  }
  return list;
}

function soften(d) {
  let out = "";
  for (const sub of subpaths(d)) {
    const points = sub.points.filter((q, k) => k === 0 || q[0] !== sub.points[k - 1][0] || q[1] !== sub.points[k - 1][1]);
    if (sub.closed && points.length > 1 && points[0][0] === points.at(-1)[0] && points[0][1] === points.at(-1)[1]) points.pop();
    const count = points.length;
    if (count < 3) {
      out += `M${points.map(at).join("L")}${sub.closed ? "Z" : ""}`;
      continue;
    }
    const corner = (k) => {
      const before = points[(k - 1 + count) % count];
      const here = points[k];
      const after = points[(k + 1) % count];
      const v1 = [before[0] - here[0], before[1] - here[1]];
      const v2 = [after[0] - here[0], after[1] - here[1]];
      const l1 = Math.hypot(...v1);
      const l2 = Math.hypot(...v2);
      const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (l1 * l2);
      const reach = Math.min(CORNER, l1 / 2.2, l2 / 2.2);
      if (Math.abs(cos) > 0.99 || reach < 0.5) return null;
      return { from: [here[0] + (v1[0] / l1) * reach, here[1] + (v1[1] / l1) * reach], here, to: [here[0] + (v2[0] / l2) * reach, here[1] + (v2[1] / l2) * reach] };
    };
    const corners = points.map((_, k) => ((k === 0 || k === count - 1) && !sub.closed ? null : corner(k)));
    out += `M${at(corners[0] ? corners[0].to : points[0])}`;
    for (let k = 1; k <= count; k++) {
      if (k === count && !sub.closed) break;
      const c = corners[k % count];
      out += c ? `L${at(c.from)}Q${at(c.here)} ${at(c.to)}` : `L${at(points[k % count])}`;
    }
    if (sub.closed) out += "Z";
  }
  return out;
}

export const ICONS = Object.fromEntries(Object.entries(LINES).map(([name, d]) => [name, soften(d)]));


export const ICON_NAMES = Object.keys(ICONS);

const TONE_SHAPES = {
  beaker: "M7.9 15h8.2l2.4 4.5h-13z",
  bell: "M7 17v-6.5L9.5 6h5l2.5 4.5V17z",
  "bell-off": "M7 17v-6.5L9.5 6h5l2.5 4.5V17z",
  building: "M6 19.5v-15h8v5h4v10z",
  delete: "M6.5 7l1 12.5h9l1-12.5z",
  flag: "M5.5 5h13l-2.5 4 2.5 4h-13z",
  gift: "M4.5 9h15v3.5h-15zM6 12.5v7h12v-7z",
  home: "M6.5 9.7v9.8h11V9.7L12 4.5z",
  pin: "M9.5 4.5v6L6.5 14h11l-3-3.5v-6z",
  theme: "M19.5 4.5v15h-15z",
};

const closedShapes = (d) => (d.match(/M[^M]*/g) ?? []).filter((part) => /z\s*$/i.test(part)).join("");

/**
 * The `d` of the shapes in each icon that carry its tone fill, a 16% wash of
 * the icon's color: its closed shapes, or the body of a drawing whose outline
 * is left open. An icon made of lines only has an empty string.
 */
export const ICON_FILLS = Object.fromEntries(ICON_NAMES.map((name) => [name, TONE_SHAPES[name] ? soften(TONE_SHAPES[name]) : closedShapes(ICONS[name])]));

/**
 * The markup of one icon, ready for `innerHTML`. Without `label` it is
 * decorative (`aria-hidden`); with one it is an image with that name.
 *
 * @param {keyof typeof ICONS} name
 * @param {string} [label]
 */
export function icon(name, label) {
  const d = ICONS[name];
  if (d === undefined) throw new RangeError(`Unknown icon "${name}"`);
  const a11y = label === undefined ? 'aria-hidden="true"' : `role="img" aria-label="${label.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`;
  const fill = ICON_FILLS[name];
  const tone = fill ? `<path class="sd-icon-tone" d="${fill}" fill="currentColor" fill-opacity="0.16" stroke="none"/>` : "";
  return `<svg class="sd-icon" data-icon="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${tone}<path d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
}
