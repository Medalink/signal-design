import { flashGlow, toast } from "../../src/js/index.js";
import { mountLibrary } from "../library.js";

mountLibrary();

const glowOf = (part) => part.querySelector(":scope > .sd-glow");


const tiles = document.getElementById("glow-tiles");
tiles?.addEventListener("click", (event) => {
  const tile = event.target.closest(".demo-glow-tile");
  if (!tile || tile.getAttribute("aria-pressed") === "true") return;
  for (const other of tiles.querySelectorAll(".demo-glow-tile")) {
    const selected = other === tile;
    other.setAttribute("aria-pressed", String(selected));
    glowOf(other).setAttribute("data-sd-glow", selected ? "press" : "follow press");
  }
});


const custom = document.getElementById("glow-custom");
const picker = document.getElementById("glow-color");
const paint = () => custom?.style.setProperty("--glow", picker.value);
picker?.addEventListener("input", paint);
if (picker) paint();


for (const [id, tone] of [["glow-run-ok", "success"], ["glow-run-fail", "danger"]]) {
  const button = document.getElementById(id);
  button?.addEventListener("click", () => {
    if (button.getAttribute("aria-busy") === "true") return;
    button.removeAttribute("data-tone");
    button.setAttribute("aria-busy", "true");
    setTimeout(() => {
      button.removeAttribute("aria-busy");
      button.setAttribute("data-tone", tone);
      flashGlow(button);
    }, 3200);
  });
}

const busyCard = document.getElementById("glow-busy-card");
const busyToggle = document.getElementById("glow-run-card-toggle");
busyCard?.setAttribute("aria-busy", "true");
busyToggle?.addEventListener("click", () => {
  const busy = busyCard.getAttribute("aria-busy") === "true";
  if (busy) busyCard.removeAttribute("aria-busy");
  else busyCard.setAttribute("aria-busy", "true");
  busyToggle.setAttribute("aria-pressed", String(!busy));
});
busyToggle?.setAttribute("aria-pressed", "true");

const progress = document.getElementById("glow-progress");
const progressCard = document.getElementById("glow-progress-card");
const progressValue = document.getElementById("glow-progress-value");
const setProgress = () => {
  progressCard.style.setProperty("--glow-progress", String(progress.value / 100));
  progressValue.textContent = `${progress.value}%`;
};
progress?.addEventListener("input", setProgress);
if (progress) setProgress();


for (const id of ["glow-key-approve", "glow-key-reject"]) {
  document.getElementById(id)?.addEventListener("click", (event) => toast(`${event.currentTarget.textContent.trim().split(" ")[0]} pressed`));
}


const live = document.getElementById("glow-live");
document.getElementById("glow-live-modes")?.addEventListener("change", () => {
  const modes = [...document.querySelectorAll("#glow-live-modes input:checked")].map((input) => input.dataset.mode);
  glowOf(live).setAttribute("data-sd-glow", modes.join(" "));
});
