import { createPoolMenu } from "../../src/js/game/living/index.js";
import { placeOver, runLiving } from "../game/living-demo.js";

const tags = [...document.querySelectorAll(".living-tag")];
let selected = 0;
let hovered = null;
let focused = null;
let opened = "";
let turn = 0;

function open(part, index) {
  selected = index;
  opened = tags[index].textContent;
  part.press(index);
}

const demo = runLiving({
  create: createPoolMenu,
  ready(part) {
    part.render({ count: tags.length, selected }, 0);
    placeOver(part, tags);
  },
  step() {
    return { count: tags.length, selected: hovered ?? focused ?? selected };
  },
  play(part) {
    turn += 1;
    selected = (selected + [1, 2, 1, 3][turn % 4]) % tags.length;
    if (turn % 2) part.press(selected);
    return 1.3;
  },
  actions: Object.fromEntries(tags.map((_, i) => [`open-${i}`, (part) => open(part, i)])),
  tap(part, event) {
    const index = part.indexAt(event.clientX, event.clientY);
    if (index >= 0) open(part, index);
  },
  hover(part, event) {
    const index = event ? part.indexAt(event.clientX, event.clientY) : -1;
    hovered = index >= 0 ? index : null;
  },
  describe: () => (opened ? `${opened} is open` : "Nothing is open"),
});

tags.forEach((tag, i) => {
  tag.addEventListener("click", () => demo.act(`open-${i}`));
  tag.addEventListener("focus", () => {
    focused = i;
    hovered = null;
  });
  tag.addEventListener("blur", () => { focused = null; });
});
