import { mountLibrary } from "../library.js";

mountLibrary();

const map = document.getElementById("pinmap-map");
const toggle = document.getElementById("pinmap-calibrate");
const help = document.getElementById("pinmap-help");
const selection = document.getElementById("pinmap-selection");
const coordinates = document.getElementById("pinmap-coordinates");

const scale = document.getElementById("pinmap-scale");
const detail = document.getElementById("pinmap-detail");

function inspect(spot) {
  const tip = document.getElementById(spot.dataset.sdTipFor);
  detail.textContent = (tip.content ?? tip).querySelector(".sd-tip-body").textContent;
  const read = (key) => spot.style.getPropertyValue("--" + key).trim();
  const size = read("w") ? " · " + read("w") + " × " + read("h") : "";
  selection.value = spot.getAttribute("aria-label");
  coordinates.value = "X " + read("x") + " · Y " + read("y") + size;
}

toggle.addEventListener("change", () => {
  map.toggleAttribute("data-calibrating", toggle.checked);
  help.hidden = !toggle.checked;
});
map.addEventListener("sd:pinmap-zoom", (event) => {
  scale.value = Math.round(event.detail.scale * 100) + "%";
});
map.addEventListener("sd:pinmap-select", (event) => inspect(event.detail.spot));
map.addEventListener("sd:pinmap-move", (event) => inspect(event.detail.spot));
inspect(map.querySelector('[aria-pressed="true"]'));
