import { mountSpace, SPACE_DEFAULTS } from "../../src/js/space/index.js";
import { openDialog } from "../../src/js/dialog.js";
import { mountLibrary } from "../library.js";

mountLibrary();

const host = document.getElementById("night");
const player = mountSpace(host);
const region = document.getElementById("sky-region");
const motion = document.getElementById("sky-motion");
const full = document.getElementById("sky-full");
const viewport = document.getElementById("sky-viewport");
const sky = host.querySelector(".sd-space");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const controls = document.getElementById("space-controls");
const sliders = document.getElementById("sky-layers");
const labels = {
  glow: "Glow", rays: "Rays", twinkle: "Twinkle", drift: "Sky drift",
  stars: "Bright stars", faint: "Faint stars", dust: "Dust", galaxies: "Galaxies",
};
let playing = true;

for (const [key, label] of Object.entries(labels)) {
  const field = document.createElement("div");
  field.innerHTML = `<div class="flex justify-between items-center">
    <label class="sd-field-label" for="sky-${key}">${label}</label>
    <output class="sd-meta tabular-nums" for="sky-${key}"></output>
  </div>
  <input class="w-full" type="range" id="sky-${key}" name="${key}" min="0" max="100">`;
  sliders.append(field);
  const input = field.querySelector("input");
  const output = field.querySelector("output");
  input.addEventListener("input", () => {
    output.value = input.value + "%";
    player.update({ [key]: input.valueAsNumber });
  });
}

function syncMotion() {
  motion.disabled = reduced.matches;
  motion.setAttribute("aria-pressed", String(playing && !reduced.matches));
  for (const key of ["twinkle", "drift"]) document.getElementById("sky-" + key).disabled = reduced.matches;
}

function showRegion() {
  const [ra, dec] = region.value.split(",").map(Number);
  player.update({ ra, dec });
  const galaxies = document.getElementById("sky-galaxies");
  galaxies.disabled = !sky.querySelector('[data-layer="galaxies"] ellipse');
  sliders.querySelector('output[for="sky-galaxies"]').value = galaxies.disabled ? "Out of view" : galaxies.value + "%";
}

function reset() {
  region.selectedIndex = 0;
  playing = true;
  for (const input of sliders.querySelectorAll("input")) {
    input.value = SPACE_DEFAULTS[input.name];
    sliders.querySelector(`output[for="${input.id}"]`).value = input.value + "%";
  }
  player.update(SPACE_DEFAULTS);
  showRegion();
  syncMotion();
}

function fillViewport() {
  viewport.prepend(sky);
  openDialog(viewport);
}

region.addEventListener("change", showRegion);
motion.addEventListener("click", () => {
  playing = !playing;
  player.update({ playing });
  syncMotion();
});
reduced.addEventListener("change", syncMotion);
document.getElementById("sky-reset").addEventListener("click", reset);
viewport.addEventListener("close", () => host.prepend(sky));
full.addEventListener("click", async () => {
  if (!document.fullscreenEnabled) return fillViewport();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    await host.requestFullscreen();
  } catch {
    fillViewport();
  }
});
host.addEventListener("click", () => {
  if (document.fullscreenElement === host) document.exitFullscreen();
});
document.getElementById("space-background").append(controls);
reset();
