import { colours } from "./draw.js";
import { morphFeature, pathNode } from "./morph.js";
const outlines = {
  heart: "M32 18 C25 5 8 10 8 24 C8 35 22 44 30.6 51 Q32 52.1 33.4 51 C42 44 56 35 56 24 C56 10 39 5 32 18Z",
  flame: "M31 6 C43 12 51 19 48 31 Q52 29 53 23 C62 40 48 57 32 57 C16 57 6 44 12 29 Q15 23 21 19 Q19 28 23 30 C33 22 33 14 31 6Z",
  star: "M32 7 Q33 7 34 9 L40 21 L54 23 Q57 23.5 55 26 L45 36 47 51 Q47 54 44 52 L32 45 20 52 Q17 54 17 51 L19 36 9 26 Q7 23.5 10 23 L24 21 30 9 Q31 7 32 7Z",
  skull: "M32 9 C45 9 54 18 54 30 C54 38 50 42 44 43 L44 49 Q44 53 40 53 H24 Q20 53 20 49 L20 43 C14 42 10 38 10 30 C10 18 19 9 32 9Z",
  thumb:
    "M31 8 Q32 6 35 8 Q42 12 38 25 L51 25 C57 25 58 32 53 34 C57 36 56 42 52 42 Q54 48 49 49 Q49 55 43 55 H15 Q10 55 10 50 L10 32 Q10 28 15 28 H22 Q29 22 31 8Z",
  orb: "M32 10 A22 22 0 0 1 54 32 A22 22 0 0 1 32 54 A22 22 0 0 1 10 32 A22 22 0 0 1 32 10Z",
};
const shapes = {
  "❤": ["heart", 8],
  "😂": ["orb", 82],
  "😍": ["orb", 76],
  "😮": ["orb", 79],
  "😢": ["orb", 235],
  "🔥": ["flame", 49],
  "⭐": ["star", 93],
  "💀": ["skull", 252],
  "😡": ["orb", 27],
  "👍": ["thumb", 87],
};
export function reactionFor(emoji) {
  const key = emoji?.replace(/[\uFE0F\p{Emoji_Modifier}]/gu, "");
  return key && Object.hasOwn(shapes, key) ? key : undefined;
}
export function reactionArt(reaction, ctx) {
  const [shape, hue] = shapes[reaction];
  const tint = shape === "skull" ? colours(ctx.theme, hue, true).line : colours(ctx.theme, hue).line;
  return { outline: outlines[shape], tint };
}
const ellipse = (x, y, rx, ry) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0`;
const heart = (x, y) => `M${x} ${y}c-4-6-11 1 0 8c11-7 4-14 0-8Z`;
const smile = "M23.5 34 Q32 36 40.5 34 C39 48 25 48 23.5 34Z";
const frown = "M25 41 Q32 32 39 41 Q39.4 43.3 37.5 42.5 Q32 36 26.5 42.5 Q24.6 43.3 25 41Z";
const laughing = (x) => `M${x} 28.5q5-6.5 10 0q.5 2.6-1.8 1.4q-3.2-4-6.4 0q-2.3 1.2-1.8-1.4Z`;
const faces = {
  "😂": [laughing(18), laughing(36), smile],
  "😍": [heart(23, 25), heart(41, 25), smile],
  "😮": [ellipse(24, 26, 2.65, 3.25), ellipse(40, 26, 2.65, 3.25), ellipse(32, 38, 4.15, 5.25)],
  "😢": [ellipse(24, 29, 2.1, 3), ellipse(40, 29, 2.1, 3), frown],
  "😡": [ellipse(25, 30, 2.2, 2.2), ellipse(39, 30, 2.2, 2.2), frown],
  "💀": [ellipse(23.3, 31, 5.3, 5.5), ellipse(40.7, 31, 5.3, 5.5), "M32 36 Q37 43 32 41 Q27 43 32 36Z"],
};
export function drawReaction(reaction, ctx, face, fx, tint, ms) {
  const water = colours(ctx.theme, 234).line;
  const pink = ctx.heart;
  const features = faces[reaction];
  const source = Array.from(face.querySelectorAll("*")).filter((child) => child instanceof SVGGeometryElement);
  if (features) {
    const eyes = source.length === 5 ? [source[0], source[2], source[4]] : source;
    features.forEach((goal, i) => {
      const from = eyes[i];
      if (!from) return;
      const path = morphFeature(from, goal, ctx.face, fx, ms, ctx.portrait?.point);
      path.animate({ opacity: [0, 0, 1, 1, 0], offset: [0, 0.058, 0.12, 0.91, 1] }, { duration: ms, fill: "both" });
      if (reaction === "😍" && i < 2) {
        path.animate({ fill: [ctx.face, pink, pink, ctx.face], offset: [0.06, 0.24, 0.73, 1] }, { duration: ms });
      }
    });
  }
  function detail(d, fill, stroke, width = 1.7) {
    const path = pathNode(d, fill);
    if (stroke) {
      path.setAttribute("stroke", stroke);
      path.setAttribute("stroke-width", String(width));
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
    }
    fx.append(path);
    path.animate({ opacity: [0, 0, 1, 1, 0, 0], offset: [0, 0.16, 0.26, 0.72, 0.82, 1] }, { duration: ms, fill: "both" });
    return path;
  }
  const draw = (d, stroke = ctx.face) => detail(d, "none", stroke);
  const float = (node, transform, delay = 0) => {
    node.animate({ transform }, { delay: ms * 0.13 + delay, duration: ms * 0.7, easing: "ease-in-out", fill: "both" });
  };
  const drop = "M0 -4 C-1.5 -1.2 -3.2 .2 -3.1 2 C-3 6 3.2 6 3.1 2 Q3 .3 0 -4Z";
  switch (reaction) {
    case "😍":
    case "❤":
      for (const [i, x] of [55, 8, 46].entries()) {
        float(
          detail(heart(0, -3), i === 1 ? tint : pink),
          [
            `translate(${x}px, 25px) scale(0)`,
            `translate(${x - 1}px, 14px) rotate(-9deg) scale(.56)`,
            `translate(${x + 3}px, 2px) rotate(11deg) scale(0)`,
          ],
          i * 90,
        );
      }
      break;
    case "😂":
      for (const s of [-1, 1]) {
        const at = (y) => `translate(${32 + s * 15}px, ${y}px) rotate(${-s * 38}deg)`;
        float(detail(drop, water), [at(30), at(35), at(33), at(35), at(31)]);
      }
      detail("M25.5 35.4 Q32 36.7 38.5 35.4", "none", ctx.ink ? "#3e3935" : "#fff7eb", 1.1);
      break;
    case "😢":
      draw("M37.5 21 Q40 24 44 23 M20 23 Q24 24 26.5 21");
      float(detail(drop, water), ["translate(40px, 32px) scale(.4)", "translate(40px, 37px)", "translate(40px, 45px) scale(.8)"]);
      break;
    case "😡":
      draw("M35 28 L45 23 M19 23 L29 28");
      float(draw("M14 16q-2-2 0-4t0-3M50 16q2-2 0-4t0-3", tint), ["none", "translateY(-3px)", "none", "translateY(-2px)"]);
      break;
    case "😮":
    case "👍":
      if (reaction === "👍") draw("M21 29 V53 M47 34 H53 M46 42 H52 M44 49 H49", tint);
      float(draw("M39 9l1-4M45 12l3-4M51 17l4-3"), ["translate(-3px, 4px)", "none", "translate(2px,-2px)"]);
      break;
    case "🔥": {
      const glow = colours(ctx.theme, 88).line;
      const flame = detail("M32 55 C23 55 20 45 25 39 Q25 44 29 44 C27 38 33 36 32 30 C45 40 45 55 32 55Z", glow, glow, 1.45);
      flame.setAttribute("fill-opacity", ".5");
      flame.style.transformOrigin = "32px 54px";
      float(flame, ["scaleY(.7)", "skewX(-5deg)", "scaleY(.9)", "skewX(6deg)", "scaleY(.8)"]);
      for (const [i, x] of [16, 49, 22].entries()) {
        float(detail(ellipse(x, 21, 1.1, 1.6), tint), ["translateY(4px)", "translateY(-16px)"], 85 * i);
      }
      break;
    }
    case "⭐":
      for (const [i, x] of [12, 52, 17, 47].entries()) {
        const pos = `translate(${x}px, ${i < 2 ? 13 : 55}px)`;
        float(
          detail("M0 -4L1 -1 3 0 1 1 0 4 -1 1 -3 0 -1 -1Z", i % 2 ? ctx.star : tint),
          [`${pos} scale(0)`, `${pos} scale(1.1)`, `${pos} rotate(60deg) scale(0)`],
          i * 50,
        );
      }
      break;
    case "💀":
      draw("M27 52v-4 M32 52v-4 M37 52v-4", tint);
  }
  return !!features;
}
