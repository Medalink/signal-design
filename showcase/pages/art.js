import { ART, allowedMotion, artDataUri, defineArt, initArt, mountArt, mountArtEditor, parseArtTint } from "../../src/js/art/index.js";
import { setMood, setMascot, toast } from "../../src/js/index.js";
import { mountLibrary } from "../library.js";

mountLibrary();

const cabin = document.querySelector("#art-custom");
defineArt("cabin", JSON.parse(cabin.querySelector("script[type='application/json']").textContent));
initArt(cabin);

const root = document.querySelector("#living-art");
const gallery = [...document.querySelectorAll("[data-gallery] [data-sd-art]")];
const subject = new URLSearchParams(location.search).get("subject");
const saved = new Map();
const key = (name) => "sd-art:" + name;
const record = (name, id) => "sd-art-id:" + JSON.stringify([name, id]);

function load(name, id) {
  try {
    const look = JSON.parse(localStorage.getItem(id === undefined ? key(name) : record(name, id)));
    if (typeof look?.id === "string") return { id: look.id, tint: parseArtTint(look.tint) };
    if (name === "ghost") {
      const seed = id ?? "studio";
      const tint = parseArtTint(localStorage.getItem("sd:ghost:" + seed));
      if (tint) return { id: seed, tint };
    }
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
    const previous = saved.get(look.name);
    if (previous && previous.id !== look.id) {
      localStorage.setItem(record(look.name, previous.id), JSON.stringify(previous));
    }
    const json = JSON.stringify(look);
    localStorage.setItem(record(look.name, look.id), json);
    localStorage.setItem(key(look.name), json);
  } catch {
    throw new Error("This browser couldn’t save the look. Use Copy settings to keep your changes.");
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

const host = document.querySelector("#art-player");
const mood = document.querySelector("#art-mood");
const motion = document.querySelector("#art-motion");
const greet = document.querySelector("#greet-art");
const reactions = document.querySelectorAll("#art-reactions button");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let motionRequested = motion.checked;
let player;
let still;

function syncMotion() {
  motion.disabled = reduced.matches || still;
  motion.checked = motionRequested && !motion.disabled;
  player.setPaused(!motion.checked);
  for (const button of [greet, ...reactions]) button.disabled = !motion.checked;
}

function showDraft({ name, id, tint }) {
  host.setAttribute("aria-label", ART[name].label);
  player = mountArt(host, name, { id, size: "large", tint, mood: mood.value || null, paused: !motion.checked });
  still = allowedMotion("full", tint?.style) === "still";
  syncMotion();
  const options = { id, mode: "image", motion: "still", size: "large", tint };
  for (const presence of ["awake", "sleepy", "offline"]) {
    mountArt(document.querySelector("#art-" + presence), name, { ...options, presence });
  }
  mountArt(document.querySelector("#art-robot"), name, { ...options, robot: true });
}

function showSeeds(name) {
  for (const theme of ["ink", "paper"]) {
    const row = document.querySelector("#art-" + theme);
    row.replaceChildren();
    for (const id of ["cove", "fern", "fig", "nova"]) {
      const img = new Image(64, 64);
      img.alt = id;
      img.src = artDataUri(name, { id, theme });
      row.append(img);
    }
  }
}

mood.addEventListener("change", () => player.setRestingMood(mood.value || null));
greet.addEventListener("click", () => player.setMood("greet"));
for (const button of reactions) button.addEventListener("click", () => player.react(button.textContent));
motion.addEventListener("change", () => {
  motionRequested = motion.checked;
  syncMotion();
});
reduced.addEventListener("change", syncMotion);

function linkTo(name) {
  const url = new URL(location.href);
  url.searchParams.set("subject", name);
  url.hash = "art-editor";
  if (url.href !== location.href) history.replaceState(history.state, "", url);
}

let selected;
const editor = mountArtEditor(root, {
  name: gallery.some((el) => el.dataset.sdArt === subject) ? subject : "squirrel",
  load,
  onSave: save,
  onChange(look) {
    showDraft(look);
    const { name } = look;
    if (selected === name) return;
    showSeeds(name);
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
  const name = ART[stage.dataset.sdMascot].label;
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
  const description = scene.getAttribute("aria-label").slice(ART[original].label.length);
  return { scene, el, original, description };
});
pick("scene-pick", (name) => {
  for (const { scene, el, original, description } of scenes) {
    const mascot = name || original;
    el.dataset.sdMascot = mascot;
    scene.setAttribute("aria-label", ART[mascot].label + description);
    showLook(el);
  }
});
