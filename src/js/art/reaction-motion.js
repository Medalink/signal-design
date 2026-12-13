import { DEFAULT_FEET } from "./feet.js";
import { morphBody } from "./morph.js";
import { drawReaction, reactionArt } from "./reaction-art.js";
const PRESS = 115;
const ENTER = 360;
const HOLD = 780;
const LEAVE = 490;
const RETURN = PRESS + ENTER + HOLD + LEAVE;
export const REACTION_MS = RETURN + 330;
const clamp = (v) => Math.max(0, Math.min(1, v));
const bell = (v) => Math.sin(Math.PI * clamp(v));
const power = { mellow: 0.74, playful: 1.14, shy: 0.82, curious: 1, cheeky: 0.98 };
function movement(time, reaction, persona, centre) {
  const prep = bell(time / PRESS);
  const kick = bell((time - PRESS) / ENTER);
  const back = bell((time - RETURN + LEAVE) / LEAVE);
  const progress = clamp((time - PRESS - ENTER) / HOLD);
  const settle = clamp((time - RETURN) / (REACTION_MS - RETURN));
  const rebound = Math.sin(settle * Math.PI * 2.3) * (1 - settle) ** 1.4;
  const active = bell(progress);
  const swing = Math.sin(progress * Math.PI * 2);
  const tap = Math.sin(progress * Math.PI * 4);
  const strength = power[persona];
  const lift = kick - 0.49 * back;
  const tuck = 0.91 * prep + 0.29 * back + 0.73 * rebound;
  let x = 0;
  let y = strength * (1.63 * tuck - 2.76 * lift - 0.36 * back);
  let sx = 1 + strength * (0.067 * tuck - 0.045 * lift);
  let sy = 1 + strength * (-0.092 * tuck + 0.071 * lift);
  let rotation = strength * (1.43 * prep - 2.55 * kick + 2.73 * back - 1.87 * rebound);
  switch (reaction) {
    case "❤":
    case "😍": {
      const pulse = 0.082 * (bell(progress / 0.39) ** 4 + 0.72 * bell((progress - 0.39) / 0.52) ** 4) * strength;
      sx += pulse;
      sy += pulse;
      y -= 0.87 * active;
      rotation += 1.4 * swing;
      break;
    }
    case "😂": {
      const bounce = Math.sin(progress * Math.PI * 3) ** 2 * strength;
      y -= 2.3 * bounce;
      sy += 0.055 * bounce;
      sx -= 0.026 * bounce;
      rotation += 5.7 * swing * strength;
      break;
    }
    case "😮":
      y -= 1.5 * active;
      rotation += 4.3 * active;
      sy += 0.045 * active;
      break;
    case "😢":
      y += 2.1 * active;
      rotation -= 4.2 * active;
      sy -= 0.043 * active;
      sx += 0.033 * active;
      break;
    case "🔥":
      sy += 0.035 * tap;
      sx -= 0.025 * tap;
      rotation += 3.7 * swing;
      break;
    case "⭐":
      rotation += 9 * swing + 6 * lift;
      sx += 0.042 * active;
      sy += 0.042 * active;
      break;
    case "💀":
      rotation -= 7 * active + 3.9 * swing;
      y += 0.96 * active;
      break;
    case "😡":
      x += 0.91 * Math.sin(progress * Math.PI * 10) * active;
      rotation += 1.93 * tap;
      break;
    case "👍":
      y -= 2 * active;
      rotation += -6.2 * active + 4.1 * tap;
  }
  switch (persona) {
    case "mellow":
      y += 0.93 * prep - 1.24 * kick + 0.37 * rebound;
      rotation += -2.1 * kick + 2.7 * back;
      break;
    case "playful":
      y -= 2.65 * kick + 2.46 * rebound;
      rotation += -4.4 * kick + 3.3 * rebound;
      sy += 0.083 * kick - 0.064 * back;
      sx += -0.038 * kick + 0.06 * back;
      break;
    case "shy":
      sx -= 0.128 * prep + 0.06 * back;
      x -= 1.36 * kick;
      y += 2.1 * prep + 1.19 * back;
      rotation += 4.8 * prep - 4.15 * back + 2.68 * rebound;
      break;
    case "curious":
      rotation += 6.55 * kick - 7 * back + 4.9 * rebound;
      x += 1.18 * kick;
      sy += 0.05 * kick;
      break;
    case "cheeky":
      rotation += -10.1 * prep + 13.2 * kick - 10.4 * back + 7.05 * rebound;
      x += 1.12 * kick - 1.09 * back;
  }
  return { transform: `translate(${32 + x}px, ${centre + y}px) rotate(${rotation}deg) scale(${sx},${sy}) translate(-32px,${-centre}px)` };
}
export function playReaction(svg, ctx, reaction) {
  const contour = ctx.traits.silhouette.body;
  const skin = svg.querySelector(".g-skin");
  const body = svg.querySelector(".g-body");
  const face = svg.querySelector(".g-face");
  const look = svg.querySelector(".g-look");
  const fx = svg.querySelector(".g-fx");
  if (!contour || !skin || !body || !face || !look || !fx) return;
  const { outline, tint } = reactionArt(reaction, ctx);
  fx.replaceChildren();
  const restore = morphBody(skin, contour, ctx.traits.style.feet ?? DEFAULT_FEET, outline, RETURN);
  const hasFace = drawReaction(reaction, ctx, face, fx, tint, RETURN);
  const runs = [
    body.animate(
      Array.from({ length: 65 }, (_, i) => movement((REACTION_MS * i) / 64, reaction, ctx.traits.persona, ctx.oy)),
      REACTION_MS,
    ),
    skin.animate(
      { stroke: [ctx.line, tint, tint, ctx.line], fill: [ctx.line, tint, tint, ctx.line], offset: [0.06, 0.26, 0.72, 1] },
      RETURN,
    ),
    look.animate(
      {
        transform: hasFace
          ? ["none", "none", "none", "none"]
          : [
              "none",
              "translate(32px, 32px) scale(.12) translate(-32px, -32px)",
              "translate(32px, 32px) scale(.12) translate(-32px, -32px)",
              "none",
            ],
        opacity: [1, 0, 0, 1],
        offset: hasFace ? [0.058, 0.12, 0.91, 1] : [0.08, 0.24, 0.75, 0.98],
      },
      RETURN,
    ),
  ];
  for (const item of svg.querySelectorAll(".g-accessory, .g-sheen, .g-trim")) {
    const choice = ctx.traits.style.accessory;
    const twist = choice === 4 ? 80 : choice === 5 ? -15 : choice === 7 ? -6 : 20;
    item.style.transformBox = "fill-box";
    item.style.transformOrigin = "50% 100%";
    const fold = `translateY(5px) rotate(${twist}deg) scale(.38, .12)`;
    runs.push(
      item.animate(
        [
          { transform: "none", opacity: 1, offset: 0.056, easing: "ease-in-out" },
          { transform: fold, opacity: 0, offset: 0.204 },
          { transform: fold, opacity: 0, offset: 0.8, easing: "ease-in-out" },
          { transform: "scale(1.04, 1.1)", opacity: 1, offset: 0.956 },
          { transform: "none", opacity: 1 },
        ],
        RETURN,
      ),
    );
  }
  svg.dataset.reaction = reaction;
  return () => {
    delete svg.dataset.reaction;
    restore();
    for (const run of runs) run.cancel();
    fx.replaceChildren();
  };
}
