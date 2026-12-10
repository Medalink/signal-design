import { mountLibrary } from "../library.js";

mountLibrary();

document.addEventListener("click", (event) => {
  const part = event.target.closest("[data-demo-pick]");
  if (!part) return;
  const group = part.closest("[data-demo-one]");
  if (group) {
    for (const other of group.querySelectorAll("[data-demo-pick]")) {
      other.setAttribute("aria-pressed", String(other === part));
    }
    return;
  }
  part.setAttribute("aria-pressed", String(part.getAttribute("aria-pressed") !== "true"));
});

const size = document.getElementById("cut-size");
const gap = document.getElementById("cut-gap");
const resize = () => {
  for (const tile of document.querySelectorAll(".demo-cutout-corner")) {
    tile.style.setProperty("--cutout-size", `${size.value}px`);
    tile.style.setProperty("--cutout-gap", `${gap.value}px`);
  }
};
size?.addEventListener("input", resize);
gap?.addEventListener("input", resize);
if (size && gap) resize();
