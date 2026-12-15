import { init, mountParticles } from "../src/js/index.js";
import { mountBar, savedScrollbars } from "./viewport.js";
import { mountParticleControls } from "./particle-studio.js";
import { mountParticleExport } from "./particle-export.js";
import "./particles.css";

mountBar();
init({ scrollbars: savedScrollbars() });

const byId = (id) => document.getElementById(`particle-${id}`);
const art = document.querySelector(".particle-art");
const previews = [...art.querySelectorAll("[data-preview]")];
const layers = (selector) => [...document.querySelectorAll(selector)].map((host) => mountParticles(host));
const subjects = layers(".particle-art [data-sd-particles]");
const actions = layers(".particle-tools [data-sd-particles], .particle-transfer [data-sd-particles]");
const states = layers(".particle-jobs [data-sd-particles]");
const target = byId("target");
const line = byId("line").querySelector("polyline");
const average = byId("average");
const meanLine = average.querySelector("polyline");
const compare = byId("average-toggle");
const comparison = mountParticles(average);
const symbol = byId("symbol").querySelector("path");
const words = ["Signal", "Trail", "Hello", "175"];
const poses = ["wait", "think", "work", "search", "write", "step", "parallel"];
const steps = { line: 0, arc: 0, shape: 0, text: 0 };
const names = { line: "New data", arc: "Next state", shape: "Next shape", text: "Next word" };
const pause = byId("pause");
const image = byId("cutout");
const picker = byId("file-picker");
const letters = byId("letters").querySelector("span");
const typeMeasure = document.createElement("canvas").getContext("2d");
const usage = document.querySelector(".particle-usage");
let kind = "line";
let uploaded = false;
let currentOptions;

function smoothPoints(values) {
  const step = 800 / (values.length - 1);
  const slope = values.map((y, i) => {
    const a = y - values[i - 1], b = values[i + 1] - y;
    return a * b > 0 ? 2 * a * b / (a + b) : 0;
  });
  const points = [];
  for (let i = 0; i < values.length - 1; i++) {
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      const u = 1 - t;
      const y = (1 + 2 * t) * u * u * values[i] + (1 + 2 * u) * t * t * values[i + 1]
        + t * u * (u * slope[i] - t * slope[i + 1]);
      points.push(`${+((i + t) * step).toFixed(1)},${+y.toFixed(1)}`);
    }
  }
  points.push(`800,${values.at(-1)}`);
  return points.join(" ");
}

function plot(index) {
  const phase = 2.4 * index;
  const samples = Array.from({ length: 30 }, (_, i) => {
    const u = (i - 5) / 24;
    return Math.round(162 - (u - 0.5) * 136 * Math.cos(phase)
      - 24 * Math.sin(16 * u + phase) + 17 * Math.sin(25 * u - phase)
      + 10 * Math.cos(52 * u + phase) - 6 * Math.sin(65 * u + phase));
  });
  const points = samples.slice(5);
  const mean = points.map((_, i) => Math.round(samples.slice(i, i + 6).reduce((a, b) => a + b) / 6));
  line.setAttribute("points", smoothPoints(points));
  meanLine.setAttribute("points", smoothPoints(mean));
}

function symbolPath(index) {
  const curves = [
    (t) => 85 + 23 * Math.cos(5 * t),
    (t) => 97 + 11 * Math.sin(12 * t),
    (t) => 77 / (0.72 + Math.abs(Math.sin(2 * t))),
    (t) => 83 + 25 * Math.sin(3 * t),
  ];
  const radius = curves[index % curves.length];
  const points = [];
  for (let i = 0; i < 240; i++) {
    const t = Math.PI * i / 120;
    const r = radius(t);
    points.push([120 + r * Math.sin(t), 120 - r * Math.cos(t)].map((n) => n.toFixed(2)).join(" "));
  }
  return "M" + points.join("L") + "Z";
}

function setWord(text) {
  const word = text.trim() || "Signal";
  letters.textContent = word;
  letters.dir = "auto";
  typeMeasure.font = "600 100px " + getComputedStyle(letters).fontFamily;
  const width = typeMeasure.measureText(word).width;
  byId("letters").style.setProperty("--word-width", Math.min(34, 9100 / width) + "cqi");
  byId("letters").style.setProperty("--word-min", Math.min(38, 1700 / Math.sqrt(width)) + "px");
  example();
}

function show() {
  let visible = kind;
  if (kind === "shape" && steps.shape % 5 === 1) visible = "mark";
  if (kind === "shape" && uploaded) visible = "image";
  for (const view of previews) view.hidden = view.dataset.preview !== visible;
  byId("compare").hidden = kind !== "line";
  average.hidden = !compare.checked;
  byId("type").hidden = kind !== "text";
  byId("import").hidden = kind !== "shape";
  byId("next-label").textContent = names[kind];
  example();
}

function hold(paused) {
  if (pause.getAttribute("aria-pressed") === String(paused)) return;
  pause.setAttribute("aria-pressed", String(paused));
  pause.querySelector("path").setAttribute("d", paused ? "M6 4l10 6-10 6z" : "M7 3v14m6-14v14");
  byId("paused").hidden = !paused;
  document.querySelector(".particle-stage-bar .sd-fps").hidden = paused;
  byId("arc").toggleAttribute("data-paused", paused);
  for (const subject of subjects) subject.update({ paused });
}

function burst() {
  hold(false);
  const view = previews.find((el) => !el.hidden);
  const sources = view.matches("[data-sd-particles]") ? [view] : view.querySelectorAll("[data-sd-particles]:not([hidden])");
  for (const source of sources) mountParticles(source).burst();
}

function averageOptions({ density, size, glow, seed, ...options }) {
  return {
    ...options, motion: "assemble", color: "var(--sd-fg-faint)", seed: (seed + 1) % 65536,
    density: Math.max(0.1, +(density * 0.7).toFixed(2)), size: Math.max(0.5, +(size * 0.8).toFixed(2)),
    glow: +(glow * 0.55).toFixed(3),
  };
}

function update(options) {
  const { motion, color, ...appearance } = options;
  art.style.setProperty("--sd-particles-color", color);
  for (const part of [...subjects, ...actions]) part.update(part === comparison ? averageOptions(options) : options);
  for (const state of states) state.update(appearance);
  currentOptions = options;
  example();
}

function attributes({ color, ...values }) {
  const attrs = Object.entries(values).map(([key, value]) => `  data-sd-particles-${key}="${value}"`);
  const paint = `--sd-particles-color: ${color}; --sd-particles-bleed: 20px`;
  return { attrs, paint, color };
}

function lineExample(path, options, behind) {
  const { attrs, paint, color } = attributes(options);
  const box = path.ownerSVGElement.getAttribute("viewBox");
  const paired = kind === "line" && compare.checked;
  const style = `${paired ? "grid-area: 1 / 1; " : ""}${paint}; color: ${color}${behind ? "; pointer-events: none" : ""}`;
  return ['<div data-sd-particles data-sd-particles-path="svg" aria-hidden="true"', ...attrs,
    `  style="${style}">`, `  <svg style="display: block" width="100%" viewBox="${box}" fill="none" stroke="currentColor" stroke-width="${behind ? 1.5 : 2}">`,
    `    ${path.outerHTML}`, "  </svg>", "</div>"];
}

function example() {
  if (!usage.open || !currentOptions) return;
  const { attrs, paint, color } = attributes(currentOptions);
  byId("snippet").textContent = [
    '<button type="button" class="sd-btn" data-sd-particles="hover"',
    ...attrs,
    `  style="${paint}">`,
    "  Sync", "</button>",
  ].join("\n");
  const selected = previews.find((el) => !el.hidden).dataset.preview;
  const labels = { line: "SVG line", arc: "Arc rings", text: "Text", shape: "SVG shape", mark: "CSS silhouette", image: "Image silhouette" };
  byId("example-label").textContent = labels[selected];
  let code;
  if (selected === "arc") {
    code = [`<span class="sd-arcs sd-arcs-lg" data-sd-arcs data-state="${byId("arc").dataset.state}" data-cuts="2"`,
      '  data-sd-particles role="status" aria-label="Loading"', ...attrs,
      `  style="${paint}; --sd-arcs-colors: ${color}, color-mix(in oklab, ${color} 64%, var(--sd-fg)), var(--sd-fg)"></span>`];
  } else if (selected === "text") {
    code = ['<span class="sd-display" data-sd-particles data-sd-particles-path="text"', ...attrs,
      `  style="display: inline-block; ${paint}" dir="auto">${letters.innerHTML}</span>`];
  } else if (selected === "image") {
    const source = document.createElement("img");
    source.setAttribute("src", byId("image-status").textContent);
    code = [source.outerHTML.slice(0, -1) + ' alt="" data-sd-particles data-sd-particles-path="silhouette"', ...attrs,
      `  style="width: 16rem; ${paint}">`];
  } else if (selected === "mark") {
    const clip = getComputedStyle(byId("mark")).clipPath;
    code = ['<div data-sd-particles data-sd-particles-path="silhouette" aria-hidden="true"', ...attrs,
      `  style="${paint}; width: 16rem; aspect-ratio: 1; background: ${color}; clip-path: ${clip}"></div>`];
  } else if (selected === "line" && compare.checked) {
    byId("example-label").textContent = "SVG line and moving average";
    const layers = [...lineExample(meanLine, averageOptions(currentOptions), true), ...lineExample(line, currentOptions)];
    code = ['<div style="display: grid">', ...layers.map((line) => "  " + line), "</div>"];
  } else {
    code = lineExample(selected === "shape" ? symbol : line, currentOptions);
  }
  byId("example").textContent = code.join("\n");
}

function reset() {
  hold(false);
  for (const key of Object.keys(steps)) steps[key] = 0;
  compare.checked = true;
  plot(0);
  symbol.setAttribute("d", symbolPath(0));
  byId("arc").dataset.state = poses[0];
  byId("word").value = words[0];
  setWord(words[0]);
  uploaded = false;
  image.removeAttribute("src");
  byId("image-status").textContent = "Use a transparent PNG or WebP";
  show();
}

usage.addEventListener("toggle", example);
compare.addEventListener("change", show);
target.addEventListener("change", (event) => {
  if (event.detail.value === kind) return;
  kind = event.detail.value;
  show();
  burst();
});
byId("burst").addEventListener("click", burst);
pause.addEventListener("click", () => hold(pause.getAttribute("aria-pressed") !== "true"));
byId("word").addEventListener("input", (event) => {
  hold(false);
  setWord(event.target.value);
});
byId("shape").addEventListener("click", () => {
  hold(false);
  const step = ++steps[kind];
  if (kind === "line") plot(step);
  if (kind === "arc") {
    byId("arc").dataset.state = poses[step % poses.length];
    burst();
  }
  if (kind === "text") {
    byId("word").value = words[step % words.length];
    setWord(byId("word").value);
  }
  if (kind === "shape") {
    uploaded = false;
    image.removeAttribute("src");
    byId("image-status").textContent = "Use a transparent PNG or WebP";
    symbol.setAttribute("d", symbolPath(Math.max(0, step % 5 - 1)));
    show();
    if (step % 5 === 1 || step % 5 === 2) burst();
  }
  example();
});
picker.addEventListener("change", async () => {
  const file = picker.files[0];
  if (!file) return;
  picker.value = "";
  const url = URL.createObjectURL(file);
  image.src = url;
  try {
    await image.decode();
    if (image.src !== url) return;
    uploaded = true;
    byId("image-status").textContent = file.name;
    show();
    if (kind === "shape") burst();
  } catch {
    if (image.src !== url) return;
    uploaded = false;
    byId("image-status").textContent = "Couldn’t read the image. Choose a PNG or WebP.";
    show();
  } finally {
    URL.revokeObjectURL(url);
  }
});

reset();
mountParticleControls(update, reset);
mountParticleExport();
