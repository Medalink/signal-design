import { mountLibrary } from "../library.js";

mountLibrary();

const map = document.getElementById("pinmap-map");
const toggle = document.getElementById("pinmap-calibrate");
const help = document.getElementById("pinmap-help");
const selection = document.getElementById("pinmap-selection");
const coordinates = document.getElementById("pinmap-coordinates");

function inspect(spot) {
  const read = (key) => spot.style.getPropertyValue("--" + key).trim();
  const size = read("w") ? " · " + read("w") + " × " + read("h") : "";
  selection.value = spot.getAttribute("aria-label");
  coordinates.value = "X " + read("x") + " · Y " + read("y") + size;
}

toggle.addEventListener("change", () => {
  map.toggleAttribute("data-calibrating", toggle.checked);
  help.hidden = !toggle.checked;
});
map.addEventListener("sd:pinmap-select", (event) => inspect(event.detail.spot));
map.addEventListener("sd:pinmap-move", (event) => inspect(event.detail.spot));
inspect(map.querySelector('[aria-pressed="true"]'));
