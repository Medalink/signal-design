import { createEnemyFire } from "../../src/js/game/living/index.js";
import { percent, runLiving } from "../game/living-demo.js";

const DAMAGE = 0.13;
const RETURN_SECONDS = 1.8;
const meter = document.getElementById("living-meter");
let health = 1;
let returnsIn = 0;

function hit(part, angle = Math.random() * Math.PI * 2) {
  if (health === 0) return;
  part.hit({ angle, amount: DAMAGE });
  health = health - DAMAGE < 0.03 ? 0 : health - DAMAGE;
  if (health === 0) returnsIn = RETURN_SECONDS;
}

runLiving({
  create: createEnemyFire,
  step(dt) {
    if (health === 0) {
      returnsIn -= dt;
      if (returnsIn <= 0) health = 1;
    }
    meter.setAttribute("aria-valuenow", String(Math.round(health * 100)));
    return { health };
  },
  play(part) {
    hit(part);
    return 1.25;
  },
  actions: { hit: (part) => hit(part) },
  tap: (part, event) => hit(part, part.angleAt(event.clientX, event.clientY)),
  describe: () => (health ? `Enemy health ${percent(health)}` : "The enemy is dead"),
});
