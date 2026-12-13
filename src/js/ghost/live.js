import { DEFAULT_FEET } from "./feet.js";
import { animateFeet } from "./foot-motion.js";
import { reactionFor } from "./reaction-art.js";
import { playReaction, REACTION_MS } from "./reaction-motion.js";
import { FX_EASE, planMood } from "./moods.js";
import { TEMPO } from "./style.js";
const pose = (cx, cy, deg = 0, sx = 1, sy = 1, dx = 0, dy = 0) =>
  `translate(${cx + dx}px, ${cy + dy}px) rotate(${deg}deg) scale(${sx}, ${sy}) translate(${-cx}px, ${-cy}px)`;
const BEATS = {
  wander: {
    ms: 3600,
    frames: (x, y) => [
      pose(x, y),
      pose(x, y, -4, 1, 1, -6, -1.5),
      pose(x, y, 0, 1, 1, -6, 0),
      pose(x, y, 4, 1, 1, 6, -2),
      pose(x, y, 0, 1, 1, 6, 0),
      pose(x, y),
    ],
  },
  loop: {
    ms: 1600,
    frames: (x, y) =>
      [0, 90, 180, 270, 360]
        .map((deg) => pose(x, y, deg * 0.04, 1, 1, Math.sin((deg * Math.PI) / 180) * 6, -Math.sin((deg * Math.PI) / 360) * 6))
        .concat(pose(x, y)),
  },
  hop: {
    ms: 1300,
    frames: (x, y) => [
      pose(x, y),
      pose(x, y, 0, 1.03, 0.96, 0, 1),
      pose(x, y, 0, 0.97, 1.04, 0, -6),
      pose(x, y, 0, 1.02, 0.98, 0, 0.5),
      pose(x, y),
    ],
  },
  drift: {
    ms: 2800,
    frames: (x, y) => [pose(x, y), pose(x, y, 0, 1, 1, 0, -3), pose(x, y)],
  },
  peek: {
    ms: 2200,
    frames: (x, y) => [
      pose(x, y),
      pose(x, y, 7, 0.96, 0.92, 2, 3),
      pose(x, y, 7, 0.96, 0.92, 2, 3),
      pose(x, y, -3, 1, 1, -1, -1),
      pose(x, y),
    ],
  },
  tilt: {
    ms: 1700,
    frames: (x, y) => [pose(x, y), pose(x, y, -11, 1.02, 1.02, -2, -1), pose(x, y, -11, 1.02, 1.02, -2, -1), pose(x, y)],
  },
};
const HABITS = {
  mellow: ["drift", "wander", "drift"],
  playful: ["hop", "loop", "hop"],
  shy: ["peek", "drift", "peek"],
  curious: ["look", "tilt", "wander"],
  cheeky: ["tilt", "loop", "peek"],
};
const NO_BLINK = new Set(["sleepy", "offline", "happy", "love", "laughing", "celebrate"]);
const FLOURISHES = [
  [],
  ["rotate(-18deg)", "rotate(12deg)", "rotate(-6deg)"],
  ["translateY(-3px) rotate(6deg)", "translateY(1px) rotate(-5deg)"],
  ["scale(1.09, .8)", "scale(.98, 1.13)", "scale(1.03, .94)"],
  ["rotate(-12deg)", "rotate(80deg)", "rotate(65deg)"],
  ["translateY(-3px) rotate(-8deg)", "translateY(0) rotate(4deg)"],
  ["rotate(-16deg) scale(1.14)", "rotate(12deg)", "rotate(-5deg)"],
  ["translateY(1.2px)", "translateY(-1.5px)", "translateY(1.2px)", "translateY(-1px)"],
];
const part = (svg, name) => svg.querySelector(`.${name}`);
const SVG_NS = "http://www.w3.org/2000/svg";
function nodesOf(markup) {
  const doc = new DOMParser().parseFromString(`<svg xmlns="${SVG_NS}">${markup}</svg>`, "image/svg+xml");
  return Array.from(doc.documentElement.childNodes, (node) => document.importNode(node, true));
}
export function startLiveGhost(svg, opts) {
  const stage = part(svg, "g-play");
  const bodyEl = part(svg, "g-body");
  const face = part(svg, "g-face");
  const look = part(svg, "g-look");
  const accessory = part(svg, "g-accessory");
  const timers = new Set();
  const state = { mood: "idle", alive: true };
  const after = (ms, fn) => {
    const id = setTimeout(() => {
      timers.delete(id);
      if (state.alive) fn();
    }, ms);
    timers.add(id);
    return id;
  };
  for (const el of [stage, bodyEl, face, look]) if (el) el.style.transformOrigin = "0 0";
  const cy = Number(bodyEl?.dataset.cy ?? 33);
  const ey = Number(bodyEl?.dataset.ey ?? 33);
  const full = opts.motion === "full";
  const persona = opts.context?.traits.persona ?? "curious";
  const tempo = TEMPO[persona];
  const cleanups = [];
  let stopReaction;
  function flourish() {
    const choice = opts.context?.traits.style.accessory;
    if (!full || !accessory || !choice || !FLOURISHES[choice]) return;
    accessory.getAnimations().forEach((animation) => animation.cancel());
    accessory.style.transformBox = "fill-box";
    accessory.style.transformOrigin = choice === 1 || choice === 3 ? "50% 100%" : "center";
    accessory.animate(
      { transform: ["none", ...FLOURISHES[choice], "none"] },
      {
        duration: 720 * tempo,
        easing: "ease-in-out",
      },
    );
  }
  if (full && stage && face) {
    const lookAround = () => {
      face.animate(
        [
          { transform: "translate(0,0)" },
          { transform: "translate(-2.4px,0)" },
          { transform: "translate(-2.4px,0)" },
          { transform: "translate(2.4px,-0.6px)" },
          { transform: "translate(2.4px,-0.6px)" },
          { transform: "translate(0,0)" },
        ],
        { duration: 2200, easing: "ease-in-out" },
      );
    };
    const beat = () => {
      if (document.hidden || state.mood !== "idle") return;
      flourish();
      const pool = HABITS[persona];
      const habit = pool[Math.floor(Math.random() * pool.length)];
      if (habit === "look") {
        lookAround();
        return;
      }
      const b = BEATS[habit];
      stage.animate(
        b.frames(32, cy).map((transform) => ({ transform })),
        { duration: b.ms * tempo, easing: "ease-in-out" },
      );
    };
    const beatLoop = () => {
      beat();
      after((14000 + Math.random() * 14000) * tempo, beatLoop);
    };
    after((4800 + Math.random() * 6200) * tempo, beatLoop);
    const blink = () => {
      if (document.hidden || stopReaction || NO_BLINK.has(state.mood) || state.mood === "greet" || face.getAnimations().length > 0) return;
      face.animate(
        [{ transform: "none" }, { transform: `translate(0, ${ey}px) scale(1, .12) translate(0, ${-ey}px)` }, { transform: "none" }],
        { duration: 160 },
      );
    };
    const blinkLoop = () => {
      blink();
      after((7000 + Math.random() * 6000) * tempo, blinkLoop);
    };
    after(Math.random() * 4000, blinkLoop);
  }
  if (full && opts.follow && look) {
    let rest;
    let raf;
    let clientX = 0;
    let clientY = 0;
    let lastSide = 0;
    let strokedAt = 0;
    let passes = 0;
    const reach = { mellow: 1.2, playful: 2, shy: -1.6, curious: 2.7, cheeky: 2.2 }[persona];
    const turnEyes = (x, y) => {
      look.style.transform = x || y ? `translate(${x}px, ${y}px)` : "";
    };
    const follow = () => {
      raf = undefined;
      if (document.hidden || state.mood !== "idle") return;
      const box = svg.getBoundingClientRect();
      const dx = clientX - (box.left + box.width / 2);
      const dy = clientY - (box.top + box.height / 2);
      if (box.width >= 96 && Math.abs(dx) <= 0.33 * box.width && dy >= -0.38 * box.height && dy <= 0) {
        const side = Math.sign(dx);
        if (Math.abs(dx) > box.width * 0.09 && side !== lastSide) {
          const now = performance.now();
          passes = now - strokedAt < 700 && lastSide ? passes + 1 : 0;
          strokedAt = now;
          lastSide = side;
          if (passes >= 2) {
            lastSide = 0;
            setMood("love");
            return;
          }
        }
      } else {
        lastSide = 0;
      }
      const distance = Math.hypot(dx, dy);
      const factor = distance > Math.max(240, box.width * 2) ? 0 : reach / Math.max(1, box.width * 0.42, distance);
      turnEyes(Math.round(dx * factor * 5) / 5, Math.round(dy * factor * 3.5) / 5);
      clearTimeout(rest);
      if (factor) rest = setTimeout(() => turnEyes(0, 0), 2200);
    };
    const onMove = (e) => {
      clientX = e.clientX;
      clientY = e.clientY;
      raf ??= requestAnimationFrame(follow);
    };
    const onLeave = (e) => {
      if (e.relatedTarget) return;
      if (raf !== undefined) cancelAnimationFrame(raf);
      raf = undefined;
      clearTimeout(rest);
      turnEyes(0, 0);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onLeave, { passive: true });
    cleanups.push(() => {
      if (raf !== undefined) cancelAnimationFrame(raf);
      clearTimeout(rest);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onLeave);
    });
  }
  const fxLayer = part(svg, "g-fx");
  const skin = svg.querySelector(".g-skin");
  const ctx = opts.context;
  const contour = ctx?.traits.silhouette.body;
  if (full && ctx && contour && skin) {
    const stop = animateFeet(skin, contour, ctx.traits.style.feet ?? DEFAULT_FEET);
    if (stop) cleanups.push(stop);
    const breath = part(svg, "g-breathe");
    if (breath) {
      breath.style.transformOrigin = "32px 40px";
      const breathing = breath.animate(
        { transform: ["none", "scale(1.016, .979)", "none"] },
        {
          duration: 4150 * tempo,
          iterations: Infinity,
          easing: "ease-in-out",
        },
      );
      cleanups.push(() => breathing.cancel());
    }
  }
  let back;
  function returnToRest() {
    state.mood = "idle";
    face.replaceChildren(...nodesOf(ctx.rest));
  }

  function setMood(mood, emoji) {
    if (!state.alive || !ctx || !face || opts.motion === "still" || document.hidden) return;
    if (mood === "typing" && state.mood !== "idle") return;
    for (const element of [stage, face]) element?.getAnimations().forEach((a) => a.cancel());
    if (look) look.style.transform = "";
    if (back !== undefined) {
      clearTimeout(back);
      timers.delete(back);
    }
    stopReaction?.();
    stopReaction = undefined;
    state.mood = mood;
    const reaction = full && contour ? reactionFor(emoji) : undefined;
    if (reaction) {
      for (const el of [bodyEl, skin, accessory]) el?.getAnimations().forEach((a) => a.cancel());
      face.replaceChildren(...nodesOf(ctx.rest));
      stopReaction = playReaction(svg, ctx, reaction);
      if (stopReaction) {
        back = after(REACTION_MS, () => {
          stopReaction?.();
          stopReaction = undefined;
          returnToRest();
        });
        return;
      }
    }
    const play = planMood(mood, ctx, full ? "full" : "face");
    face.replaceChildren(...nodesOf(play.face));
    if (full && bodyEl) {
      if (mood !== "typing") flourish();
      bodyEl.getAnimations().forEach((a) => a.cancel());
      bodyEl.animate(
        play.body.map((q) => ({ transform: pose(play.pivot[0], play.pivot[1], q.rot, q.sx, q.sy, q.dx, q.dy) })),
        { duration: play.ms * 0.8, easing: "ease-in-out" },
      );
    }
    skin?.getAnimations().forEach((a) => a.cancel());
    if (skin && play.tint !== ctx.line) {
      const own = skin.getAttribute("stroke") ?? "";
      const end = play.tintEndMs;
      skin.animate(
        [
          { stroke: own, fill: own },
          { stroke: play.tint, fill: play.tint, offset: play.tintInMs / end },
          { stroke: play.tint, fill: play.tint, offset: play.ms / end },
          { stroke: own, fill: own },
        ],
        { duration: end, easing: "ease-in-out" },
      );
    }
    if (fxLayer) {
      fxLayer.replaceChildren();
      for (const q of play.particles) {
        const node = nodesOf(q.markup)[0];
        node.style.transformOrigin = "0 0";
        fxLayer.append(node);
        const keyframes = q.frames.map((f) => ({
          transform: pose(q.pivot[0], q.pivot[1], f.rot, f.sx, f.sy, f.dx, f.dy),
          opacity: f.o,
          offset: f.at,
        }));
        const run = node.animate(keyframes, { duration: q.ms, delay: q.delay, easing: `cubic-bezier(${FX_EASE.join(",")})`, fill: "both" });
        run.finished.then(
          () => node.remove(),
          () => node.remove(),
        );
      }
    }
    back = after(play.ms, returnToRest);
  }
  return {
    setRest(faceMarkup) {
      ctx.rest = faceMarkup;
      if (state.mood === "idle") returnToRest();
    },
    setMood,
    destroy() {
      state.alive = false;
      stopReaction?.();
      clearTimeout(back);
      fxLayer?.replaceChildren();
      timers.forEach(clearTimeout);
      timers.clear();
      cleanups.forEach((fn) => fn());
      for (const el of [stage, bodyEl, face, look, skin, accessory]) el?.getAnimations().forEach((a) => a.cancel());
    },
  };
}
