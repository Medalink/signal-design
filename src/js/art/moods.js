import { bodyCentreY, colours, fitScale, renderSvg, svgDataUri, idleFace, oklch } from "./svg.js";
import { round1 } from "./traits.js";
import { TEMPO } from "./style.js";
const REACTIONS = {
  laughing: ["😂", "🤣", "😆", "💀", "😹", "😅"],
  love: ["❤️", "😍", "🥰", "💜", "💕", "💖", "😘", "🫶", "💗", "💙", "💚", "🧡", "💛"],
  surprised: ["😮", "😲", "🤯", "👀", "😱", "😳", "🫢"],
  sad: ["😢", "😭", "🥺", "😞", "😔", "💔", "😿", "☹️", "🙁"],
  celebrate: ["🎉", "🥳", "🔥", "🚀", "🎊", "🙌", "👏", "🏆"],
  approve: ["👍", "✅", "🙏", "💯", "👌", "🤝", "✔️"],
  annoyed: ["😡", "😤", "🙄", "🤬", "😠", "😒"],
  happy: ["😊", "🙂", "😄", "😁", "😀", "☺️", "😌", "🤗", "✨"],
};
export const plain = (emoji) => emoji.replaceAll("️", "");
export const REACTION_MOODS = new Map(Object.entries(REACTIONS).flatMap(([mood, emojis]) => emojis.map((e) => [plain(e), mood])));
export function moodForReaction(emoji) {
  return REACTION_MOODS.get(plain(emoji)) ?? "happy";
}
export const drawsMoods = (size) => size !== "small";
const p = (o = {}) => ({ dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, ...o });
const MOODS = {
  greet: { ms: 1450, hue: 0, face: "greet", pivotDy: 0, body: [] },
  calm: { ms: 1450, face: "calm", pivotDy: 0, body: [p(), p({ dy: 1.2, sy: .97 }), p()] },
  focused: { ms: 1200, face: "focused", pivotDy: 0, body: [p(), p({ dy: 1, sx: .98 }), p()] },
  curious: { ms: 1450, face: "curious", pivotDy: 0, body: [p(), p({ rot: -8, dy: -1 }), p()] },
  typing: {
    ms: 1550,
    hue: 0,
    face: "typing",
    pivotDy: 3,
    body: [p(), p({ rot: -5, dy: 1.5 }), p({ rot: -3 }), p({ rot: -5, dy: 1.5 }), p()],
  },
  happy: { ms: 1200, hue: 95, face: "happy", pivotDy: 0, body: [p(), p({ dy: -3 }), p()] },
  laughing: {
    ms: 1700,
    hue: 75,
    face: "laughing",
    pivotDy: 0,
    fx: "burst",
    body: [0, -2.5, 0, -2.5, 0, -2.5, 0, -2, 0].map((dy, i) => p({ dy, rot: i % 2 ? (i % 4 === 1 ? 6 : -6) : 0 })),
  },
  love: {
    ms: 2000,
    hue: 350,
    face: "love",
    pivotDy: 0,
    fx: "hearts",
    body: [p(), p({ sx: 1.08, sy: 1.08, dy: -3 }), p({ dy: -2 }), p({ sx: 1.08, sy: 1.08, dy: -3 }), p()],
  },
  surprised: {
    ms: 1300,
    hue: 200,
    face: "surprised",
    pivotDy: 0,
    fx: "ring",
    body: [p(), p({ sx: 0.94, sy: 1.1, dy: -8 }), p({ sx: 1.04, sy: 0.96, dy: 1 }), p()],
  },
  sad: {
    ms: 2400,
    hue: 255,
    face: "sad",
    pivotDy: 0,
    fx: "tear",
    body: [p(), p({ sx: 1.02, sy: 0.94, dy: 3 }), p({ sx: 1.02, sy: 0.94, dy: 3 }), p()],
  },
  celebrate: {
    ms: 1600,
    hue: 55,
    face: "celebrate",
    pivotDy: 0,
    fx: "confetti",
    body: [p(), p({ dy: -7 }), p({ rot: 180, dy: -9 }), p({ rot: 360, dy: -4 }), p({ rot: 360 })],
  },
  approve: { ms: 1100, hue: 150, face: "approve", pivotDy: 8, body: [p(), p({ rot: 9 }), p(), p({ rot: 9 }), p()] },
  annoyed: {
    ms: 1100,
    hue: 25,
    tone: 2,
    face: "annoyed",
    pivotDy: 0,
    fx: "steam",
    body: [0, -2.5, 2.5, -2.5, 2.5, -2, 2, 0].map((dx) => p({ dx })),
  },
};
const GREETINGS = {
  mellow: [p(), p({ rot: -4, dy: -1 }), p({ rot: 4, dy: -3 }), p()],
  playful: [p(), p({ sy: 0.9, sx: 1.08, dy: 2 }), p({ dy: -5, rot: -8 }), p({ sy: 0.94, dy: 1 }), p({ dy: -4, rot: 8 }), p()],
  shy: [p(), p({ dx: 3, dy: 3, rot: 8, sx: 0.9, sy: 0.9 }), p({ dx: 3, dy: 3, rot: 8, sx: 0.9, sy: 0.9 }), p({ dx: -1, rot: -3 }), p()],
  curious: [p(), p({ dx: -3, rot: -12 }), p({ dx: -3, rot: -12 }), p({ dx: 3, rot: 9, dy: -2 }), p()],
  cheeky: [p(), p({ dx: -2, rot: -9 }), p({ dx: 3, dy: -3, rot: 13 }), p({ rot: -6 }), p()],
};
export const isExpression = (mood) => Object.hasOwn(MOODS, mood);
export function moodContext(traits, theme, size, presence, hue, tone, mood) {
  const g = traits.silhouette;
  const h = hue ?? traits.hue;
  const c = colours(theme, h, false, tone);
  const ink = theme === "ink";
  const d = {
    traits,
    portrait: g.form?.portrait,
    theme,
    size,
    presence,
    hue: h,
    tone,
    ink,
    ex: [round1(32 - g.w * 0.42), round1(32 + g.w * 0.42)],
    ey: round1(g.cy + 1),
    my: round1(g.cy + 10),
    cy: round1(g.cy),
    top: round1(g.top),
    oy: bodyCentreY(g, fitScale(g, size)),
    face: c.face,
    line: c.line,
    star: c.star,
    blush: ink ? oklch(0.75, 0.13, 10) : oklch(0.68, 0.14, 10),
    heart: ink ? oklch(0.72, 0.2, 5) : oklch(0.6, 0.22, 5),
    rest: "",
  };
  if (presence !== "awake") d.rest = moodFace(presence, d);
  else if (isExpression(mood) && traits.style.energy !== 2) d.rest = stillMoodFace(mood, d);
  else d.rest = idleFace(g, traits, c, size, true);
  return d;
}
function moodFace(mood, d) {
  const [lx, rx] = d.ex;
  const { ey, my, face: f } = d;
  const stroke = (path, w = 1.8) =>
    `<path d="${path}" stroke="${f}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dot = (x, y, r) => `<circle cx="${round1(x)}" cy="${round1(y)}" r="${round1(r)}" fill="${f}"/>`;
  const arcUp = (x) =>
    stroke(`M ${round1(x - 2.8)} ${round1(ey + 1)} Q ${round1(x)} ${round1(ey - 2.8)} ${round1(x + 2.8)} ${round1(ey + 1)}`);
  const arcDown = (x) =>
    stroke(`M ${round1(x - 2.8)} ${round1(ey - 0.6)} Q ${round1(x)} ${round1(ey + 2.6)} ${round1(x + 2.8)} ${round1(ey - 0.6)}`);
  const flat = (x) => stroke(`M ${round1(x - 2.6)} ${round1(ey)} L ${round1(x + 2.6)} ${round1(ey)}`);
  const blush = d.traits.style.cheeks
    ? ""
    : `<ellipse cx="${round1(lx - 2.5)}" cy="${round1(ey + 5.5)}" rx="2.6" ry="1.5" fill="${d.blush}" opacity=".6"/><ellipse cx="${round1(rx + 2.5)}" cy="${round1(ey + 5.5)}" rx="2.6" ry="1.5" fill="${d.blush}" opacity=".6"/>`;
  const star = (x) =>
    `<path d="M ${round1(x)} ${round1(ey - 4.4)} L ${round1(x + 1.3)} ${round1(ey - 1.3)} L ${round1(x + 3.6)} ${round1(ey)} L ${round1(x + 1.3)} ${round1(ey + 1.3)} L ${round1(x)} ${round1(ey + 4.4)} L ${round1(x - 1.3)} ${round1(ey + 1.3)} L ${round1(x - 3.6)} ${round1(ey)} L ${round1(x - 1.3)} ${round1(ey - 1.3)} Z" fill="${f}"/>`;
  const heart = (x) =>
    `<path d="M ${round1(x)} ${round1(ey + 2.6)} C ${round1(x - 4.4)} ${round1(ey - 0.4)} ${round1(x - 2.6)} ${round1(ey - 4)} ${round1(x)} ${round1(ey - 1.6)} C ${round1(x + 2.6)} ${round1(ey - 4)} ${round1(x + 4.4)} ${round1(ey - 0.4)} ${round1(x)} ${round1(ey + 2.6)} Z" fill="${d.heart}"/>`;
  const smile = (w = 4, h = 3.4) => stroke(`M ${32 - w} ${round1(my - 0.6)} Q 32 ${round1(my + h)} ${32 + w} ${round1(my - 0.6)}`);
  switch (mood) {
    case "calm":
      return arcDown(lx) + arcDown(rx) + smile(3, 2);
    case "curious":
      return dot(lx, ey, 2) + dot(rx, ey - 1, 3.5) + dot(32, my, 1.9);
    case "focused":
      return dot(lx, ey, 2.4) + dot(rx, ey, 2.4) + stroke(`M29 ${my}h6M${lx - 2.5} ${ey - 5}l4 1.5M${rx + 2.5} ${ey - 5}l-4 1.5`);
    case "typing":
      return dot(lx - 1, ey + 1.4, 2.5) + dot(rx - 1, ey + 1.4, 2.5) + [29, 32, 35].map((x) => dot(x, my, 0.95)).join("");
    case "greet":
      switch (d.traits.persona) {
        case "mellow":
          return arcDown(lx) + arcDown(rx) + smile(3);
        case "playful":
          return star(lx) + star(rx) + smile(4, 5);
        case "shy":
          return arcUp(lx) + arcUp(rx) + smile(2, 1.8) + blush;
        case "curious":
          return dot(lx, ey, 2) + dot(rx, ey - 1, 3.5) + dot(32, my, 1.9);
        default:
          return dot(lx, ey, 2.8) + arcUp(rx) + stroke(`M28 ${my} q5 3 8-2`);
      }
    case "happy":
      return arcUp(lx) + arcUp(rx) + smile();
    case "laughing":
      return (
        stroke(
          `M ${round1(lx - 2.6)} ${round1(ey - 2.2)} L ${round1(lx + 1.6)} ${round1(ey)} L ${round1(lx - 2.6)} ${round1(ey + 2.2)}`,
          1.9,
        ) +
        stroke(
          `M ${round1(rx + 2.6)} ${round1(ey - 2.2)} L ${round1(rx - 1.6)} ${round1(ey)} L ${round1(rx + 2.6)} ${round1(ey + 2.2)}`,
          1.9,
        ) +
        `<path d="M 27.2 ${round1(my - 1.4)} Q 32 ${round1(my + 7)} 36.8 ${round1(my - 1.4)} Z" fill="${f}"/>` +
        blush
      );
    case "approve":
      return (
        arcUp(lx) +
        dot(rx, ey, 2.9) +
        stroke(`M 28.4 ${round1(my + 0.4)} Q 32.4 ${round1(my + 3.2)} 36.2 ${round1(my - 1.8)}`) +
        stroke(
          `M ${round1(rx + 1.2)} ${round1(my + 1.2)} L ${round1(rx + 2.8)} ${round1(my + 2.8)} L ${round1(rx + 5.6)} ${round1(my - 1.2)}`,
          1.7,
        )
      );
    case "love":
      return heart(lx) + heart(rx) + smile(3, 2.6) + blush;
    case "surprised":
      return (
        [lx, rx]
          .map(
            (x) => `<circle cx="${round1(x)}" cy="${round1(ey)}" r="3.6" fill="none" stroke="${f}" stroke-width="1.4"/>` + dot(x, ey, 1.4),
          )
          .join("") + `<ellipse cx="32" cy="${round1(my + 0.6)}" rx="2.2" ry="3" fill="${f}"/>`
      );
    case "sad":
      return (
        arcDown(lx) +
        arcDown(rx) +
        stroke(`M ${round1(lx - 2.4)} ${round1(ey - 3.4)} L ${round1(lx + 2)} ${round1(ey - 5)}`, 1.4) +
        stroke(`M ${round1(rx + 2.4)} ${round1(ey - 3.4)} L ${round1(rx - 2)} ${round1(ey - 5)}`, 1.4) +
        stroke(`M 28.5 ${round1(my + 2)} Q 32 ${round1(my - 1.6)} 35.5 ${round1(my + 2)}`)
      );
    case "celebrate":
      return (
        star(lx) + star(rx) + `<path d="M 27.6 ${round1(my - 1)} Q 32 ${round1(my + 6)} 36.4 ${round1(my - 1)} Z" fill="${f}"/>` + blush
      );
    case "annoyed":
      return (
        flat(lx) +
        flat(rx) +
        stroke(`M ${round1(lx - 2.4)} ${round1(ey - 4.6)} L ${round1(lx + 2.2)} ${round1(ey - 3)}`, 1.5) +
        stroke(`M ${round1(rx + 2.4)} ${round1(ey - 4.6)} L ${round1(rx - 2.2)} ${round1(ey - 3)}`, 1.5) +
        stroke(`M 28.5 ${round1(my)} q 1.2 -1.4 2.4 0 t 2.4 0 t 2.4 0`, 1.6)
      );
    case "sleepy":
      return arcDown(lx) + arcDown(rx) + `<ellipse cx="32" cy="${round1(my + 0.5)}" rx="1.4" ry="1.7" fill="${f}"/>`;
    case "offline":
      return flat(lx) + flat(rx) + stroke(`M 30 ${round1(my + 0.4)} L 34 ${round1(my + 0.4)}`, 1.5);
  }
}
function stillMoodFace(mood, d) {
  const face = moodFace(mood, d);
  if (d.size !== "small") return face;
  const y = round1(d.ey + 4);
  return `<g transform="translate(32 ${y}) scale(1.3) translate(-32 ${-y})">${face}</g>`;
}
const frame = (at, o, pose) => ({ ...p(pose), o, at });
const dotShape = (r, fill) => `<circle cx="0" cy="0" r="${r}" fill="${fill}"/>`;
function particles(fx, d, rand) {
  const out = [];
  const add = (markup, frames, ms, delay = 0, pivot = [0, 0]) => out.push({ markup, frames, ms, delay, pivot });
  switch (fx) {
    case "burst":
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const r0 = 20;
        const r = 31 + rand() * 6;
        add(
          dotShape(1.1, d.star),
          [
            frame(0, 1, { dx: 32 + Math.cos(a) * r0, dy: d.cy + Math.sin(a) * r0 }),
            frame(1, 0, { dx: 32 + Math.cos(a) * r, dy: d.cy + Math.sin(a) * r }),
          ],
          700,
          (i % 3) * 180,
        );
      }
      break;
    case "hearts":
      for (let i = 0; i < 4; i += 1) {
        const x = 22 + i * 7 + (rand() - 0.5) * 3;
        add(
          `<path d="M 0 1.6 C -2.6 -0.4 -1.6 -2.6 0 -1.2 C 1.6 -2.6 2.6 -0.4 0 1.6 Z" fill="${d.blush}"/>`,
          [
            frame(0, 0, { dx: x, dy: d.top + 4, sx: 0.6, sy: 0.6 }),
            frame(0.3, 1, { dx: x, dy: d.top - 2, sx: 1.2, sy: 1.2 }),
            frame(1, 0, { dx: x + (i % 2 ? 3 : -3), dy: d.top - 14 }),
          ],
          1500,
          i * 220,
        );
      }
      break;
    case "ring":
      add(
        `<circle cx="32" cy="${round1(d.cy + 6)}" r="20" fill="none" stroke="${d.line}" stroke-width="1.2"/>`,
        [frame(0, 0.9, {}), frame(1, 0, { sx: 1.45, sy: 1.45 })],
        800,
        0,
        [32, 0],
      );
      for (let i = 0; i < 3; i += 1) {
        const lift = i === 1 ? 3 : 0;
        add(
          dotShape(1.1, d.star),
          [
            frame(0, 0, { dx: 28 + i * 4, dy: d.top - 1 }),
            frame(0.4, 1, { dx: 26 + i * 6, dy: d.top - 8 - lift }),
            frame(1, 0, { dx: 26 + i * 6, dy: d.top - 10 - lift }),
          ],
          1000,
          60,
        );
      }
      break;
    case "tear": {
      const eye = d.ex[1] + 1.5;
      const x = d.portrait ? d.portrait.point([eye, d.ey])[0] : eye;
      add(
        `<path d="M 0 -1.6 Q 1.3 0.4 0 1.4 Q -1.3 0.4 0 -1.6 Z" fill="${d.line}"/>`,
        [frame(0, 0, { dx: x, dy: d.ey + 2 }), frame(0.2, 1, { dx: x, dy: d.ey + 3 }), frame(1, 0, { dx: x, dy: d.ey + 14 })],
        1600,
        300,
      );
      break;
    }
    case "confetti":
      for (let i = 0; i < 16; i += 1) {
        const a = -Math.PI / 2 + (rand() - 0.5) * 2.6;
        const r = 18 + rand() * 16;
        const hue = (d.hue + i * 47) % 360;
        const x = 32 + Math.cos(a) * r;
        const y = d.cy + Math.sin(a) * r;
        add(
          `<rect x="-0.9" y="-0.5" width="1.8" height="1" fill="${oklch(d.ink ? 0.8 : 0.6, 0.17, hue)}"/>`,
          [
            frame(0, 1, { dx: 32, dy: d.cy }),
            frame(0.6, 1, { dx: x, dy: y, rot: 200 + i * 30 }),
            frame(1, 0, { dx: x, dy: y + 8, rot: 360 + i * 40 }),
          ],
          1300,
          250,
        );
      }
      break;
    case "steam":
      for (const s of [-1, 1]) {
        for (let i = 0; i < 2; i += 1) {
          add(
            dotShape(1, d.star),
            [
              frame(0, 0, { dx: 32 + s * 12, dy: d.top + 2 }),
              frame(0.4, 1, { dx: 32 + s * 15, dy: d.top - 4 }),
              frame(1, 0, { dx: 32 + s * 19, dy: d.top - 9 }),
            ],
            700,
            i * 250,
          );
        }
      }
      break;
  }
  return out;
}
const TINT_IN_MS = 200;
const TINT_FADE_MS = 1400;
function personalMotion(mood, persona) {
  if (mood === "greet") return GREETINGS[persona];
  const body = MOODS[mood].body;
  if (mood === "celebrate" && persona !== "playful" && persona !== "cheeky") return GREETINGS[persona];
  return body.map((q, i) => {
    if (i === 0 || i === body.length - 1 || Math.abs(q.rot) >= 180) return q;
    switch (persona) {
      case "mellow":
        return { ...q, dy: q.dy * 0.48, rot: q.rot * 0.5, dx: q.dx * 0.55 };
      case "playful":
        return { ...q, sy: q.sy * (i % 2 ? 1.04 : 0.96), dy: Math.max(-7, q.dy - (i % 2 ? 1.5 : 0)) };
      case "shy":
        return { ...q, dx: q.dx + 1, rot: 5 + q.rot * 0.4, dy: 1 + q.dy * 0.4, sx: q.sx * 0.95, sy: q.sy * 0.95 };
      case "curious":
        return { ...q, rot: q.rot + (i % 2 ? -8 : 3), dx: q.dx - 1 };
      case "cheeky":
        return { ...q, rot: q.rot + (i % 2 ? 7 : -7), dx: q.dx + (i % 2 ? 1.6 : -1.6) };
    }
  });
}
export function planMood(mood, d, detail, rand = Math.random) {
  const spec = MOODS[mood];
  const full = detail === "full";
  const list = full && spec.fx ? particles(spec.fx, d, rand) : [];
  const ms = Math.round(spec.ms * TEMPO[d.traits.persona]);
  const tintEndMs = ms + TINT_FADE_MS;
  return {
    ms,
    tint: spec.hue == null || mood === "greet" || mood === "typing" || !full ? d.line : colours(d.theme, spec.hue, false, spec.tone).line,
    tintInMs: TINT_IN_MS,
    tintEndMs,
    face: moodFace(spec.face, d),
    pivot: [32, d.oy + spec.pivotDy],
    body: full ? personalMotion(mood, d.traits.persona) : [],
    particles: list,
    endMs: Math.max(tintEndMs, ...list.map((q) => q.delay + q.ms)),
  };
}
const BODY_EASE = [0.42, 0, 0.58, 1];
export const FX_EASE = [0.2, 0.7, 0.3, 1];
const bez = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
function timeAt(progress, [x1, y1, x2, y2]) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i += 1) {
    const mid = (lo + hi) / 2;
    if (bez(mid, y1, y2) < progress) lo = mid;
    else hi = mid;
  }
  return bez((lo + hi) / 2, x1, x2);
}
const r3 = (v) => Math.round(v * 1000) / 1000;
function smilNest(content, frames, pivot, ms, delay, ease) {
  const [px, py] = pivot;
  const first = frames[0];
  const timing = `keyTimes="${frames.map((f) => r3(timeAt(f.at, ease))).join(";")}" dur="${ms / 1000}s" begin="${delay / 1000}s" fill="freeze" calcMode="linear"`;
  const anim = (type, values) => `<animateTransform attributeName="transform" type="${type}" values="${values}" ${timing}/>`;
  let out = `<g transform="translate(${-px} ${-py})">${content}</g>`;
  if (frames.some((f) => f.sx !== 1 || f.sy !== 1)) {
    out = `<g transform="scale(${first.sx} ${first.sy})">${anim("scale", frames.map((f) => `${f.sx} ${f.sy}`).join(";"))}${out}</g>`;
  }
  if (frames.some((f) => f.rot !== 0)) {
    out = `<g transform="rotate(${first.rot})">${anim("rotate", frames.map((f) => f.rot).join(";"))}${out}</g>`;
  }
  out = `<g transform="translate(${px} ${py})">${out}</g>`;
  if (frames.some((f) => f.dx !== 0 || f.dy !== 0)) {
    out = `<g transform="translate(${first.dx} ${first.dy})">${anim("translate", frames.map((f) => `${f.dx} ${f.dy}`).join(";"))}${out}</g>`;
  }
  if (frames.every((f) => f.o !== undefined)) {
    out = `<g opacity="${first.o}"><animate attributeName="opacity" values="${frames.map((f) => f.o).join(";")}" ${timing}/>${out}</g>`;
  }
  return out;
}
function moodOverlay(play, d, rest, elapsed) {
  const back = (play.ms - elapsed) / 1000;
  const face = `<g>${play.face}<set attributeName="display" to="none" begin="${back}s" fill="freeze"/></g><g display="none"><set attributeName="display" to="inline" begin="${back}s" fill="freeze"/>${rest}</g>`;
  const n = play.body.length;
  const body = play.body.map((pose, i) => ({ ...pose, at: i / (n - 1) }));
  const at = (ms) => r3(ms / play.tintEndMs);
  const flush = (attr) =>
    `<animate attributeName="${attr}" values="${d.line};${play.tint};${play.tint};${d.line}" keyTimes="0;${at(play.tintInMs)};${at(play.ms)};1" begin="${-elapsed / 1000}s" dur="${play.tintEndMs / 1000}s" fill="freeze"/>`;
  return {
    face,
    skin: play.tint === d.line ? undefined : flush("stroke") + flush("fill"),
    fx: play.particles.map((q) => smilNest(q.markup, q.frames, q.pivot, q.ms, q.delay - elapsed, FX_EASE)).join(""),
    outer: n > 1 ? (markup) => smilNest(markup, body, play.pivot, play.ms * 0.8, -elapsed, BODY_EASE) : undefined,
  };
}
let playId = 0;
export function moodImage(d, mood, motion) {
  const { traits, theme, size, hue } = d;
  const play = planMood(mood, d, motion === "full" ? "full" : "face");
  const start = performance.now();
  return {
    ms: play.endMs + 100,
    frame(rest = d.rest) {
      const overlay = moodOverlay(play, d, rest, Math.round(performance.now() - start));
      const svg = renderSvg(traits, { theme, size, hue, tone: d.tone, overlay });
      return svgDataUri(svg.replace("</svg>", `<!--${++playId}--></svg>`));
    },
  };
}
