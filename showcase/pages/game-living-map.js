import { createLivingMap } from "../../src/js/game/living/index.js";
import { runLiving } from "../game/living-demo.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const SPEED = 0.15;
const ARRIVED = 0.13;
const you = { x: 3, y: 2, heading: 0 };
const units = [[0.6, 0.5], [-0.8, 0.3], [0.9, -0.5], [-0.4, -0.55], [0.25, 0.75], [-1.1, -0.2]].map(([x, y], i) => ({
  x: x + you.x,
  y: y + you.y,
  kind: i < 3 ? "enemy" : "friend",
  drift: Math.random() * Math.PI * 2,
}));
let goal = { x: 4, y: 2.5 };
let walking = 0;

const near = (value, center, reach) => (Math.abs(value - center) > reach ? value - Math.sign(value - center) * reach * 1.95 : value);

const arrived = () => Math.hypot(goal.x - you.x, goal.y - you.y) < ARRIVED;

function setGoal(at) {
  const angle = Math.random() * Math.PI * 2;
  goal = at ?? { x: you.x + Math.sin(angle) * 1.05, y: you.y + Math.cos(angle) * 0.68 };
  walking = -0.8;
}

runLiving({
  create: createLivingMap,
  step(dt) {
    const wanted = Math.atan2(goal.x - you.x, goal.y - you.y);
    const off = Math.atan2(Math.sin(wanted - you.heading), Math.cos(wanted - you.heading));
    you.heading += off * (1 - Math.exp(-3 * dt));
    walking += dt;
    if (walking > 0 && !still.matches && !arrived()) {
      you.x += Math.sin(you.heading) * dt * SPEED;
      you.y += Math.cos(you.heading) * dt * SPEED;
    }
    for (const unit of still.matches ? [] : units) {
      unit.drift += (Math.random() - 0.5) * dt * 4;
      unit.x = near(unit.x + Math.sin(unit.drift) * dt * 0.045, you.x, 1.6);
      unit.y = near(unit.y + Math.cos(unit.drift) * dt * 0.045, you.y, 1.1);
    }
    return { ...you, goal, units };
  },
  play() {
    if (arrived()) setGoal();
    return 0.5;
  },
  actions: { goal: () => setGoal() },
  tap: (part, event) => setGoal(part.pointAt(event.clientX, event.clientY)),
  describe() {
    const degrees = Math.round((Math.atan2(goal.x - you.x, goal.y - you.y) * 180) / Math.PI + 360) % 360;
    const direction = ["north", "north east", "east", "south east", "south", "south west", "west", "north west"][Math.round(degrees / 45) % 8];
    if (arrived()) return "You are at your goal.";
    return `Your goal is to the ${direction}. ${units.filter((unit) => unit.kind === "enemy").length} enemies and ${units.filter((unit) => unit.kind === "friend").length} friends are near.`;
  },
});
