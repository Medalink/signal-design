import { createExperienceRings } from "../../src/js/game/living/index.js";
import { percent, runLiving } from "../game/living-demo.js";

const EARN = 0.22;
const TOP_LEVEL = 8;
const number = document.getElementById("living-number");
const bar = document.getElementById("living-meter");
let level = 4;
let progress = 0.2;

function earn() {
  progress += EARN;
  if (progress < 1) return;
  progress -= 1;
  level = level === TOP_LEVEL ? 1 : level + 1;
}

runLiving({
  create: createExperienceRings,
  step() {
    if (number.textContent !== String(level)) number.textContent = String(level);
    bar.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
    return { level, progress };
  },
  play() {
    earn();
    return 1;
  },
  actions: { earn },
  describe: () => `Level ${level}, ${percent(progress)} of the way to the next`,
});
