import { createEffectOrbits } from "../../src/js/game/living/index.js";
import { runLiving } from "../game/living-demo.js";

const MOST = 4;
let made = 0;
let effects = [];

function add(kind, share = 1) {
  const same = effects.filter((effect) => effect.kind === kind);
  if (same.length === MOST) effects = effects.filter((effect) => effect !== same[0]);
  made += 1;
  effects.push({ id: made, kind, remaining: share, seconds: 6 + (made % 4) * 1.7 });
}

add("good", 0.9);
add("good", 0.55);
add("bad", 0.8);
add("bad", 0.4);

runLiving({
  create: createEffectOrbits,
  step(dt) {
    for (const effect of effects) effect.remaining -= dt / effect.seconds;
    effects = effects.filter((effect) => effect.remaining > 0);
    return { effects };
  },
  play() {
    const good = effects.filter((effect) => effect.kind === "good").length;
    if (good < 3) add("good");
    else if (effects.length - good < 3) add("bad");
    return 1.4;
  },
  actions: { good: () => add("good"), bad: () => add("bad") },
  describe: () => effects.map(({ kind, remaining, seconds }) => `${kind === "good" ? "Good" : "Bad"} effect, ${Math.ceil(remaining * seconds)} seconds left`).join(". ") || "No effects",
});
