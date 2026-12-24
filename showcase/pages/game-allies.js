import { createGroupPools } from "../../src/js/game/living/index.js";
import { percent, pick, placeOver, runLiving } from "../game/living-demo.js";

const HEAL_SECONDS = 1.7;
const members = [0.9, 0.55, 1, 0.8, 0.35].map((health) => ({ health, healing: false, healFor: 0 }));
const spots = [...document.querySelectorAll(".living-spot")];
let nextHurt = 1;

const heal = (member) => { member.healFor = HEAL_SECONDS; };
const weakest = () => members.reduce((low, member) => (member.health < low.health ? member : low));

const demo = runLiving({
  create: createGroupPools,
  ready(part) {
    part.render({ members }, 0);
    placeOver(part, spots);
  },
  step(dt) {
    nextHurt -= dt;
    if (nextHurt <= 0) {
      nextHurt = 1.1 + Math.random();
      const member = pick(members);
      if (!member.healing) member.health = Math.max(0.08, member.health - 0.18 - Math.random() * 0.2);
    }
    for (const member of members) {
      member.healFor = Math.max(0, member.healFor - dt);
      member.healing = member.healFor > 0;
      if (member.healing) member.health = Math.min(1, member.health + dt * 0.46);
    }
    return { health: 1, members };
  },
  play() {
    heal(weakest());
    return 2.6;
  },
  actions: {
    heal: () => heal(weakest()),
    ...Object.fromEntries(members.map((member, i) => [`heal-${i}`, () => heal(member)])),
  },
  tap(part, event) {
    const index = part.indexAt(event.clientX, event.clientY);
    if (index >= 0) heal(members[index]);
  },
  describe: () => members.map(({ health, healing }, i) => `Friend ${i + 1} ${percent(health)}${healing ? ", being healed" : ""}`).join(", "),
});

spots.forEach((spot, i) => spot.addEventListener("click", () => demo.act(`heal-${i}`)));
