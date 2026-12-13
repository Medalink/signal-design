import { allowedMotion, ghostDataUri, mountGhost, mountGhostEditor } from "../../src/js/ghost/index.js";
import { readTint } from "../../src/js/ghost/editor-tint.js";
import { mountLibrary } from "../library.js";

mountLibrary();

const host = document.querySelector("#living-ghost");
const id = document.querySelector("#ghost-id");
const editorHost = document.querySelector("#customize-ghost");
const copy = document.querySelector("#copy-ghost");
const download = document.querySelector("#download-ghost");
const mood = document.querySelector("#ghost-mood");
const motion = document.querySelector("#ghost-motion");
const greet = document.querySelector("#greet-ghost");
const reactions = document.querySelectorAll("#ghost-reactions button");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let motionRequested = motion.checked;
const samples = ["studio", "cove", "pebble", "fig", "basil", "fern", "nova", "tide", "luna"];
let editor;
let ghost;
let still;

function show(tint) {
  copy.dataset.sdCopy = JSON.stringify({ id: id.value, tint });
  ghost = mountGhost(host, id.value, { size: "large", tint, mood: mood.value || null, paused: !motion.checked });
  still = allowedMotion("full", tint?.style) === "still";
  syncMotion();
  const options = { mode: "image", motion: "still", size: "large", tint };
  for (const presence of ["awake", "sleepy", "offline"]) {
    mountGhost(document.querySelector("#ghost-" + presence), id.value, { ...options, presence });
  }
  mountGhost(document.querySelector("#ghost-robot"), id.value, { ...options, robot: true });
}

function edit() {
  const key = "sd:ghost:" + id.value;
  let tint;
  try {
    tint = readTint(localStorage.getItem(key));
  } catch {
    tint = null;
  }
  editor = mountGhostEditor(editorHost, id.value, {
    tint,
    labels: { saved: "Saved in this browser" },
    onChange: show,
    onSave(next) {
      try {
        if (next) localStorage.setItem(key, JSON.stringify(next));
        else localStorage.removeItem(key);
      } catch {
        throw new Error("This browser couldn’t save the ghost. Use Copy settings to keep your changes.");
      }
    },
  });
  show(editor.tint);
}

download.addEventListener("click", () => {
  const theme = getComputedStyle(editorHost).colorScheme === "light" ? "paper" : "ink";
  download.href = ghostDataUri(id.value, { theme, tint: editor.tint });
});
id.addEventListener("input", edit);
mood.addEventListener("change", () => ghost.setRestingMood(mood.value || null));
document.querySelector("#next-ghost").addEventListener("click", () => {
  id.value = samples[(samples.indexOf(id.value) + 1) % samples.length];
  edit();
});
greet.addEventListener("click", () => ghost.setMood("greet"));
for (const button of reactions) button.addEventListener("click", () => ghost.react(button.textContent));

function syncMotion() {
  motion.disabled = reduced.matches || still;
  motion.checked = motionRequested && !motion.disabled;
  ghost.setPaused(!motion.checked);
  for (const button of [greet, ...reactions]) button.disabled = !motion.checked;
}
motion.addEventListener("change", () => {
  motionRequested = motion.checked;
  syncMotion();
});
reduced.addEventListener("change", syncMotion);
edit();

for (const theme of ["ink", "paper"]) {
  const row = document.querySelector("#ghost-" + theme);
  for (const id of ["cove", "fern", "fig", "nova"]) {
    const img = new Image(64, 64);
    img.alt = id;
    img.src = ghostDataUri(id, { theme });
    row.append(img);
  }
}
