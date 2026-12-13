const rock = { ms: 2600, frames: [{ rotate: "0deg" }, { rotate: "-4deg" }, { rotate: "3deg" }, { rotate: "0deg" }] };
const sway = { ms: 3800, frames: [{ rotate: "0deg" }, { rotate: "3deg" }, { rotate: "-2deg" }, { rotate: "0deg" }] };
const tilt = (deg) => ({
  ms: 2400,
  frames: [{ rotate: "0deg" }, { rotate: `${deg}deg`, offset: 0.25 }, { rotate: `${deg}deg`, offset: 0.7 }, { rotate: "0deg" }],
});
const startle = {
  ms: 700,
  frames: [{ scale: "1 1" }, { scale: ".94 1.08", offset: 0.18 }, { scale: "1.03 .97", offset: 0.45 }, { scale: "1 1" }],
};
const bounce = { ms: 900, frames: [{ scale: "1 1" }, { scale: "1.05 .94" }, { scale: ".97 1.04" }, { scale: "1 1" }] };
const stretch = {
  ms: 1500,
  frames: [{ scale: "1 1" }, { scale: ".95 1.07", offset: 0.4 }, { scale: ".95 1.07", offset: 0.6 }, { scale: "1 1" }],
};
const HABITS = {
  mellow: [sway, sway, rock],
  shy: [tilt(4), sway, stretch],
  curious: [tilt(7), tilt(-7), rock],
  cheeky: [startle, tilt(-9), rock],
  playful: [bounce, bounce, startle],
};
const ghosts = new Map();
let timer;
function tick() {
  timer = undefined;
  if (ghosts.size === 0) return;
  if (!document.hidden) {
    const pool = [...ghosts.values()];
    const ghost = pool[Math.floor(Math.random() * pool.length)];
    const el = ghost.target();
    const habits = HABITS[ghost.persona];
    const idle = habits[Math.floor(Math.random() * habits.length)];
    if (el && el.getAnimations().every((a) => a instanceof CSSAnimation)) {
      ghost.animation = el.animate(idle.frames, { duration: idle.ms, easing: "ease-in-out" });
    }
  }
  timer = setTimeout(tick, 5000 + Math.random() * 4000);
}
export function addIdleGhost(box, ghost) {
  ghosts.set(box, ghost);
  timer ??= setTimeout(tick, 1500 + Math.random() * 3000);
  return () => {
    ghost.animation?.cancel();
    if (ghosts.get(box) === ghost) ghosts.delete(box);
    if (ghosts.size === 0) {
      clearTimeout(timer);
      timer = undefined;
    }
  };
}
