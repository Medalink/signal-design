import { createAbilityDrops } from "../../src/js/game/living/index.js";
import { runLiving } from "../game/living-demo.js";

const abilities = [
  { name: "Slash", icon: "slash", seconds: 2.6, ready: 1 },
  { name: "Bolt", icon: "bolt", seconds: 3.8, ready: 1 },
  { name: "Guard", icon: "shield", seconds: 5, ready: 1 },
  { name: "Nova", icon: "star", seconds: 8, ready: 1, ultimate: true },
];
let hover = -1;
let turn = 0;

function use(part, index) {
  if (abilities[index].ready < 1) part.deny(index);
  else abilities[index].ready = 0;
}

const demo = runLiving({
  create: createAbilityDrops,
  step(dt) {
    for (const ability of abilities) ability.ready = Math.min(1, ability.ready + dt / ability.seconds);
    return { abilities, hover };
  },
  play(part) {
    turn += 1;
    const wanted = turn % abilities.length;
    const index = abilities[wanted].ready < 1 ? abilities.findIndex((ability) => ability.ready >= 1) : wanted;
    if (index >= 0) use(part, index);
    return 1.15;
  },
  actions: Object.fromEntries(abilities.map((_, i) => [String(i + 1), (part) => use(part, i)])),
  tap(part, event) {
    const index = part.indexAt(event.clientX, event.clientY);
    if (index >= 0) use(part, index);
  },
  hover(part, event) {
    hover = event ? part.indexAt(event.clientX, event.clientY) : -1;
  },
  describe: () => abilities.map(({ name, ready, seconds }) => `${name} ${ready < 1 ? `ready in ${Math.ceil((1 - ready) * seconds)} seconds` : "ready"}`).join(", "),
});

addEventListener("keydown", (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.("input, textarea, select, [contenteditable], dialog")) return;
  if (abilities[Number(event.key) - 1]) demo.act(event.key);
});
