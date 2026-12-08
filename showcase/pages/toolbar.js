import { mountLibrary } from "../library.js";

mountLibrary();

const bar = document.getElementById("toolbar-demo");
const buttons = () => [...bar.querySelectorAll("button:not([disabled])")];

function focusButton(button) {
  for (const other of bar.querySelectorAll("button")) other.tabIndex = other === button ? 0 : -1;
  button.focus();
}

bar.addEventListener("click", (event) => {
  const button = event.target.closest("button[aria-pressed]");
  if (!button) return;
  button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
  focusButton(button);
});

bar.addEventListener("keydown", (event) => {
  const all = buttons();
  const at = all.indexOf(document.activeElement);
  const next = { ArrowRight: all[at + 1] ?? all[0], ArrowLeft: all[at - 1] ?? all.at(-1), Home: all[0], End: all.at(-1) }[event.key];
  if (!next || at < 0) return;
  event.preventDefault();
  focusButton(next);
});
