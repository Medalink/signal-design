import { createItemCrystals } from "../../src/js/game/living/index.js";
import { placeOver, runLiving } from "../game/living-demo.js";

const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
const RETURN_SECONDS = 2.9;
const ORDER = [4, 1, 3, 0, 2];
const slots = RARITIES.map((rarity) => ({ rarity, awayFor: 0 }));
const spots = [...document.querySelectorAll(".living-spot")];
let hover = -1;
let focused = -1;
let turn = 0;

const take = (index) => {
  if (slots[index].awayFor <= 0) slots[index].awayFor = RETURN_SECONDS;
};
const takeNext = () => {
  take(ORDER[turn % ORDER.length]);
  turn += 1;
};

const items = () => slots.map(({ rarity, awayFor }) => (awayFor > 0 ? null : { rarity }));

const demo = runLiving({
  create: createItemCrystals,
  ready(part) {
    part.render({ items: items() }, 0);
    placeOver(part, spots);
  },
  step(dt) {
    slots.forEach((slot, i) => {
      slot.awayFor -= dt;
      const away = String(slot.awayFor > 0);
      if (spots[i].ariaDisabled !== away) spots[i].ariaDisabled = away;
    });
    return { items: items(), hover: hover < 0 ? focused : hover };
  },
  play() {
    takeNext();
    return 1.9;
  },
  actions: { take: takeNext, ...Object.fromEntries(slots.map((_, i) => [`take-${i}`, () => take(i)])) },
  tap(part, event) {
    const index = part.indexAt(event.clientX, event.clientY);
    if (index >= 0) take(index);
  },
  hover(part, event) {
    hover = event ? part.indexAt(event.clientX, event.clientY) : -1;
  },
  describe: () => `On the ground: ${slots.filter(({ awayFor }) => awayFor <= 0).map(({ rarity }) => rarity).join(", ") || "nothing"}`,
});

spots.forEach((spot, i) => {
  spot.addEventListener("click", () => demo.act(`take-${i}`));
  spot.addEventListener("focus", () => {
    focused = i;
    hover = -1;
  });
  spot.addEventListener("blur", () => { focused = -1; });
});
