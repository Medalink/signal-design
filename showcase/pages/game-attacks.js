import { attackCovers, createAttackShapes } from "../../src/js/game/living/index.js";
import { ease, runLiving } from "../game/living-demo.js";

const SHAPES = ["cone", "ring", "lines"];
const WARNING_SECONDS = 2.5;
const DODGE_AT = 0.42;
const ROOM = 0.09;
const player = { x: 0, y: -0.2, hurt: 0 };
let goal = { x: 0, y: -0.2 };
let attack = null;
let turn = 0;
let moved = false;
let part = null;

function start() {
  attack = { shape: SHAPES[turn % SHAPES.length], progress: 0, angle: (Math.random() - 0.5) * 0.7 };
  if (attack.shape === "lines") attack.angle /= 2;
  turn += 1;
  moved = false;
}

function safeSpot() {
  const spots = Array.from({ length: 160 }, () => ({ x: Math.random() * 2.4 - 1.2, y: Math.random() * 1.3 - 0.75 }))
    .filter(({ x, y }) => !attackCovers(attack, x, y, ROOM))
    .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
  return spots[0] ?? goal;
}

runLiving({
  create: createAttackShapes,
  ready: (made) => { part = made; },
  step(dt, playing) {
    player.x = ease(player.x, goal.x, 7, dt);
    player.y = ease(player.y, goal.y, 7, dt);
    player.hurt = Math.max(0, player.hurt - dt * 0.5);
    if (attack) {
      attack.progress += dt / WARNING_SECONDS;
      if (playing && !moved && attack.progress > DODGE_AT) {
        moved = true;
        if (attackCovers(attack, player.x, player.y, ROOM)) goal = safeSpot();
      }
      if (attack.progress >= 1) {
        part.land();
        if (attackCovers(attack, player.x, player.y)) player.hurt = 1;
        attack = null;
      }
    }
    return { attack, player };
  },
  play() {
    if (!attack) start();
    return WARNING_SECONDS + 0.9;
  },
  actions: {
    next() {
      start();
      moved = true;
    },
    dodge() {
      if (attack) goal = safeSpot();
    },
  },
  tap(made, event) {
    goal = made.unitsAt(event.clientX, event.clientY);
    moved = true;
  },
  describe() {
    if (!attack) return player.hurt > 0.5 ? "You were hit" : "No attack";
    const seconds = Math.ceil((1 - attack.progress) * WARNING_SECONDS);
    return `An attack lands in ${seconds} seconds. You are ${attackCovers(attack, player.x, player.y) ? "inside" : "outside"} it.`;
  },
});
