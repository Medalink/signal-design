import { mountLibrary } from "../library.js";

mountLibrary();

const canvas = document.getElementById("reading-canvas");
const bar = document.querySelector("#manuscript-statusbar .sd-statusbar");
bar.querySelector("[aria-controls]").addEventListener("click", () => {
  canvas.querySelector("article").focus({ preventScroll: true });
  canvas.scrollTop = canvas.scrollHeight;
  canvas.scrollIntoView({ block: "center" });
});

const focus = bar.querySelector("[aria-pressed]");
focus.addEventListener("click", () => {
  const active = focus.getAttribute("aria-pressed") !== "true";
  focus.setAttribute("aria-pressed", String(active));
  for (const fact of bar.querySelectorAll(":scope > span")) fact.hidden = active;
});
