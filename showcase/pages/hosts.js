import { mountLibrary } from "../library.js";

mountLibrary();

const facts = document.getElementById("host-facts");
const tiles = document.querySelectorAll('[aria-controls="host-facts"]');
for (const tile of tiles) {
  tile.addEventListener("click", () => {
    const open = tile.getAttribute("aria-expanded") !== "true";
    for (const other of tiles) other.setAttribute("aria-expanded", String(open && other === tile));
    facts.hidden = !open;
    facts.textContent = open ? tile.dataset.facts : "";
  });
}

const breakout = document.querySelector("#hosts-breakout .sd-breakouts");
const choices = breakout.querySelectorAll(".sd-seg button");
const heron = document.querySelector("#hosts-tiles [data-alert]");
const modes = {
  open: "Takes new work",
  yield: "Finishes current work before pausing",
  rest: "Paused until reopened",
};

for (const choice of choices) {
  choice.addEventListener("click", () => {
    const mode = choice.textContent;
    for (const other of choices) other.setAttribute("aria-pressed", String(other === choice));
    breakout.querySelector(".sd-badge").textContent = mode;
    heron.querySelector(".sd-badge").textContent = mode;
    breakout.querySelector(".sd-breakout-facts dd").textContent = modes[mode];
  });
}

const show = document.querySelector("[data-open-host]");
const close = breakout.querySelector(".sd-breakout-head button");
close.addEventListener("click", () => {
  breakout.hidden = true;
  show.hidden = false;
  show.focus();
});
show.addEventListener("click", () => {
  show.hidden = true;
  breakout.hidden = false;
  close.focus();
});
breakout.querySelector("[data-show-host]").addEventListener("click", () => {
  if (heron.getAttribute("aria-expanded") !== "true") heron.click();
  heron.focus();
});
