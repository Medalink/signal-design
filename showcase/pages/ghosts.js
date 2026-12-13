import { ghostDataUri, mountGhost } from "../../src/js/ghost/index.js";
import { mountLibrary } from "../library.js";

mountLibrary();

const host = document.querySelector("#living-ghost");
const id = document.querySelector("#ghost-id");
const mood = document.querySelector("#ghost-mood");
const motion = document.querySelector("#ghost-motion");
const greet = document.querySelector("#greet-ghost");
const reactions = document.querySelectorAll("#ghost-reactions button");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let motionRequested = motion.checked;
const samples = ["studio", "cove", "pebble", "fig", "basil", "fern", "nova", "tide", "luna"];
const draw = () => mountGhost(host, id.value, { mood: mood.value || null, paused: !motion.checked });
let ghost = draw();

id.addEventListener("input", () => { ghost = draw(); });
mood.addEventListener("change", () => ghost.setRestingMood(mood.value || null));
document.querySelector("#next-ghost").addEventListener("click", () => {
  id.value = samples[(samples.indexOf(id.value) + 1) % samples.length];
  ghost = draw();
});
greet.addEventListener("click", () => ghost.setMood("greet"));
for (const button of reactions) button.addEventListener("click", () => ghost.react(button.textContent));

function syncMotion() {
  motion.disabled = reduced.matches;
  motion.checked = motionRequested && !reduced.matches;
  ghost.setPaused(!motion.checked);
  for (const button of [greet, ...reactions]) button.disabled = !motion.checked;
}
motion.addEventListener("change", () => {
  motionRequested = motion.checked;
  syncMotion();
});
reduced.addEventListener("change", syncMotion);
syncMotion();

const options = { mode: "image", motion: "still" };
for (const presence of ["awake", "sleepy", "offline"]) {
  mountGhost(document.querySelector("#ghost-" + presence), "moon", { ...options, presence });
}
mountGhost(document.querySelector("#ghost-robot"), "moon", { ...options, robot: true });

for (const theme of ["ink", "paper"]) {
  const row = document.querySelector("#ghost-" + theme);
  for (const id of ["cove", "fern", "fig", "nova"]) {
    const img = new Image(64, 64);
    img.alt = id;
    img.src = ghostDataUri(id, { theme });
    row.append(img);
  }
}
