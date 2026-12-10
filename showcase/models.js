import { mountBar, savedScrollbars } from "./viewport.js";
import { init, mountNet } from "../src/js/index.js";
import { icon } from "../src/js/icons.js";
import { createChart } from "../src/js/charts/index.js";

mountBar();
for (const el of document.querySelectorAll("[data-icon]")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));

const $ = (id) => document.getElementById(id);
const deck = $("main");
const slides = [...deck.querySelectorAll(".sd-slide")];
const titleOf = (slide) => document.getElementById(slide.getAttribute("aria-labelledby")).textContent.trim();

$("deck-outline-list").innerHTML = slides.map((slide, at) => `<a role="menuitem" href="#${slide.id}">${at + 1}. ${titleOf(slide)}</a>`).join("");
deck.addEventListener("sd:deck", (event) => {
  $("deck-here").textContent = titleOf(event.detail.slide);
});

const WINDOW_SHARES = [6, 3, 24, 32, 15];
$("window-waffle").innerHTML = WINDOW_SHARES.map((squares, at) => `<i data-s="${at + 1}"></i>`.repeat(squares)).join("") + "<i></i>".repeat(100 - WINDOW_SHARES.reduce((sum, squares) => sum + squares, 0));

const net = mountNet($("weights-net"), { layers: [4, 6, 6, 3], seed: 7 });
$("weights-pass").addEventListener("click", () => net.pass());

const STEPS = [
  { written: ["The", " sky", " is"], candidates: [[" blue", 62], [" clear", 14], [" falling", 6], [" the", 5], [" dark", 4], ["other", 9]] },
  { written: ["The", " sky", " is", " blue"], candidates: [[" today", 31], [".", 27], [" and", 18], [",", 9], [" because", 6], ["other", 9]] },
  { written: ["The", " sky", " is", " blue", " today"], candidates: [[".", 71], [",", 12], [" and", 8], ["!", 3], [" but", 2], ["other", 4]] },
];
const shown = (token) => (token === "other" ? "every other token" : `"${token}"`);
const nextChart = createChart($("chart-next"), { type: "hbar", unit: "%", labels: [], series: [{ label: "Chance", data: [] }] });
let step = 0;
function showStep() {
  const { written, candidates } = STEPS[step];
  const strip = $("step-strip");
  strip.replaceChildren(
    ...[...written, candidates[0][0]].map((token, at) => {
      const span = document.createElement("span");
      span.className = "sd-token";
      span.textContent = token;
      if (at === written.length) span.dataset.state = "next";
      return span;
    }),
  );
  nextChart.setData({ labels: candidates.map(([token]) => shown(token)), series: [{ label: "Chance", data: candidates.map(([, chance]) => chance) }] });
  $("step-go").textContent = step === STEPS.length - 1 ? "Start over" : "Write the next token";
}
$("step-go").addEventListener("click", () => {
  step = (step + 1) % STEPS.length;
  showStep();
});
showStep();

const TURNS = [1, 5, 10, 15, 20, 25, 30, 35, 40];
const GROWTH = {
  "System prompt and tools": [12, 12, 12, 12, 12, 12, 12, 12, 12],
  "Project instructions": [6, 6, 6, 6, 6, 6, 6, 6, 6],
  "Files read": [0, 9, 18, 24, 30, 36, 41, 45, 48],
  "Tool output": [0, 6, 14, 24, 35, 46, 58, 70, 84],
  Conversation: [2, 5, 9, 13, 17, 21, 26, 31, 36],
};
const totalAt = TURNS.map((_, at) => Object.values(GROWTH).reduce((sum, series) => sum + series[at], 0));
createChart($("chart-growth"), {
  type: "area",
  stacked: true,
  unit: "k",
  labels: TURNS.map((turn) => `Turn ${turn}`),
  series: Object.entries(GROWTH).map(([label, data]) => ({ label, data })),
  markers: [{ axis: "y", value: 200, label: "Window limit", tone: "critical" }],
  yMax: 220,
});

createChart($("chart-quality"), {
  type: "line",
  unit: "%",
  legend: false,
  points: true,
  labels: ["Empty", "10%", "20%", "30%", "40%", "50%", "60%", "70%", "80%", "90%", "Full"],
  series: [{ label: "Early instructions followed", data: [99, 99, 98, 97, 95, 92, 88, 82, 74, 65, 55] }],
  beginAtZero: true,
  yMax: 100,
});

createChart($("chart-cost"), {
  type: "bar",
  unit: "k",
  legend: false,
  labels: TURNS.map((turn) => `Turn ${turn}`),
  series: [{ label: "Tokens read", data: totalAt }],
});

createChart($("chart-subagents"), {
  type: "hbar",
  unit: "k",
  legend: false,
  labels: ["The lead reads the files", "A subagent reports back"],
  series: [{ label: "Tokens added", data: [120, 3] }],
});

const SAWTOOTH = [14, 38, 66, 97, 128, 156, 170, 24, 52, 84, 119, 150, 170, 26, 60, 95, 131, 162, 170, 25, 49, 78, 104, 127, 146];
createChart($("chart-sawtooth"), {
  type: "area",
  unit: "k",
  legend: false,
  labels: SAWTOOTH.map((_, at) => (at % 4 === 0 ? `${at / 4}h` : "")),
  series: [{ label: "Tokens in the window", data: SAWTOOTH }],
  markers: [
    { axis: "y", value: 200, label: "Window limit", tone: "critical" },
    { axis: "y", value: 170, label: "Compaction starts", tone: "warning" },
  ],
  yMax: 220,
});

init({ scrollbars: savedScrollbars() });
