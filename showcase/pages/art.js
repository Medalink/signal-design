import { mountArtEditor } from "../../src/js/art/index.js";
import { readTint } from "../../src/js/ghost/editor-tint.js";
import { setMood, setMascot, toast, MASCOTS } from "../../src/js/index.js";
import { mountLibrary } from "../library.js";

mountLibrary();

const root = document.querySelector("#living-art");
const gallery = [...document.querySelectorAll("[data-gallery] [data-sd-art]")];
const subject = new URLSearchParams(location.search).get("subject");
const saved = new Map();
const key = (name) => "sd-art:" + name;

function load(name) {
  try {
    const look = JSON.parse(localStorage.getItem(key(name)));
    if (typeof look?.id === "string") return { id: look.id, tint: readTint(look.tint) };
  } catch {}
}

function showLook(el) {
  const look = saved.get(el.dataset.sdMascot ?? el.dataset.sdArt);
  if (look) el.dataset.sdArtId = look.id;
  else delete el.dataset.sdArtId;
  if (look?.tint) el.dataset.sdArtTint = JSON.stringify(look.tint);
  else delete el.dataset.sdArtTint;
}

function save(look) {
  try {
    localStorage.setItem(key(look.name), JSON.stringify(look));
  } catch {
    throw new Error("This browser couldn’t save the look. Use Copy code to keep your changes.");
  }
  saved.set(look.name, look);
  for (const el of document.querySelectorAll("[data-sd-mascot], [data-sd-art]")) {
    if ((el.dataset.sdMascot ?? el.dataset.sdArt) === look.name) showLook(el);
  }
}

for (const el of gallery) {
  const name = el.dataset.sdArt;
  const look = load(name);
  if (look) saved.set(name, look);
}
for (const el of document.querySelectorAll("[data-sd-mascot], [data-sd-art]")) showLook(el);

function linkTo(name) {
  const url = new URL(location.href);
  url.searchParams.set("subject", name);
  url.hash = "art-editor";
  if (url.href !== location.href) history.replaceState(history.state, "", url);
}

let selected;
const editor = mountArtEditor(root, {
  name: gallery.some((el) => el.dataset.sdArt === subject) ? subject : "squirrel",
  load: (name) => saved.get(name),
  onSave: save,
  onChange({ name }) {
    if (selected === name) return;
    if (selected) linkTo(name);
    selected = name;
    for (const el of gallery) {
      if (el.dataset.sdArt === name) el.parentElement.setAttribute("aria-current", "true");
      else el.parentElement.removeAttribute("aria-current");
    }
  },
});

for (const el of gallery) {
  el.parentElement.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    editor.select(el.dataset.sdArt);
    if (editor.value.name !== el.dataset.sdArt) return;
    linkTo(el.dataset.sdArt);
    root.querySelector("select").focus({ preventScroll: true });
    document.getElementById("art-editor").scrollIntoView({ block: "start" });
  });
}

const stage = document.getElementById("mascot-demo");
function showStatus() {
  const name = MASCOTS[stage.dataset.sdMascot].label;
  const mood = stage.getAttribute("aria-busy") === "true" ? "working" : stage.dataset.mood;
  stage.setAttribute("aria-label", `${name}, ${mood}. Press to say hello.`);
}
stage.addEventListener("sd:mascot", (event) => {
  if (event.detail.reason !== "press") showStatus();
});
const pick = (id, fn) =>
  document.getElementById(id)?.addEventListener("click", (event) => {
    const button = event.target.closest("button[value]");
    if (button) fn(button.value);
  });

pick("mascot-pick", (name) => {
  setMascot(stage, name);
  showLook(stage);
  for (const el of document.querySelectorAll("#mood-grid [data-sd-mascot]")) {
    el.dataset.sdMascot = name;
    showLook(el);
  }
});
pick("mascot-moods", (mood) => setMood(stage, mood));
pick("mascot-tones", (tone) => {
  if (tone) stage.dataset.tone = tone;
  else delete stage.dataset.tone;
});

document.getElementById("mascot-busy")?.addEventListener("click", (event) => {
  const button = event.currentTarget;
  if (stage.getAttribute("aria-busy") === "true") return;
  button.setAttribute("aria-pressed", "true");
  stage.setAttribute("aria-busy", "true");
  setMood(stage, "focused");
  setTimeout(() => {
    stage.removeAttribute("aria-busy");
    button.setAttribute("aria-pressed", "false");
    const selected = document.querySelector('#mascot-moods [aria-pressed="true"]');
    setMood(stage, selected.value);
    toast("Done", { tone: "success" });
  }, 5000);
});

const scenes = [...document.querySelectorAll("#scenes .sd-art-scene")].map((scene) => {
  const el = scene.querySelector("[data-sd-mascot]");
  const original = el.dataset.sdMascot;
  const description = scene.getAttribute("aria-label").slice(MASCOTS[original].label.length);
  return { scene, el, original, description };
});
pick("scene-pick", (name) => {
  for (const { scene, el, original, description } of scenes) {
    const mascot = name || original;
    el.dataset.sdMascot = mascot;
    scene.setAttribute("aria-label", MASCOTS[mascot].label + description);
    showLook(el);
  }
});
