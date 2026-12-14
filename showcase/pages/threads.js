import { mountLibrary } from "../library.js";

mountLibrary();

const panel = document.getElementById("demo-thread");
const chips = [...document.querySelectorAll('.sd-thread-chip[aria-controls="demo-thread"]')];
const bodies = [...panel.querySelectorAll(".sd-thread-body")];
const composer = panel.querySelector("form");
const field = composer.querySelector("textarea");
const drafts = new Map();
let selected = chips.findIndex((chip) => chip.getAttribute("aria-expanded") === "true");

function show(index) {
  drafts.set(selected, field.value);
  selected = index;
  panel.hidden = index < 0;
  for (const [i, chip] of chips.entries()) {
    chip.setAttribute("aria-expanded", String(i === index));
    bodies[i].hidden = i !== index;
  }
  field.value = drafts.get(index) ?? "";
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

for (const [index, chip] of chips.entries()) {
  chip.addEventListener("click", () => {
    show(index === selected ? -1 : index);
    if (!panel.hidden) panel.scrollIntoView({ block: "nearest" });
  });
}

panel.querySelector(".sd-thread-head button").addEventListener("click", () => {
  const chip = chips[selected];
  show(-1);
  chip.focus();
});

composer.addEventListener("submit", (event) => {
  event.preventDefault();
  if (selected < 0 || !field.value.trim()) return;
  const replies = bodies[selected].querySelector(".sd-thread-replies");
  const message = replies.firstElementChild.cloneNode(true);
  const now = new Date();
  const time = chips[selected].querySelector("time");
  const author = message.querySelector(".sd-message-author");
  author.textContent = "You";
  message.querySelector(".sd-message-text").replaceChildren(author, field.value.trim());
  message.title = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  replies.append(message);
  chips[selected].querySelector("b").textContent = replies.childElementCount + " replies";
  time.dateTime = now.toISOString();
  time.textContent = message.title;
  field.value = "";
  field.dispatchEvent(new Event("input", { bubbles: true }));
  message.scrollIntoView({ block: "nearest" });
  field.focus();
});
