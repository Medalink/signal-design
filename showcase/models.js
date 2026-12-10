import { mountBar, savedScrollbars } from "./viewport.js";
import { init, mountMachine, mountNet, mountRain } from "../src/js/index.js";
import { icon } from "../src/js/icons.js";
import { createChart } from "../src/js/charts/index.js";

mountBar();
for (const el of document.querySelectorAll("[data-icon]")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));

const $ = (id) => document.getElementById(id);
const deck = $("main");
const strip = deck.querySelector(".sd-deck-slides");
const slides = [...deck.querySelectorAll(".sd-slide")];
const titleOf = (slide) => document.getElementById(slide.getAttribute("aria-labelledby")).textContent.trim();
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let paused = false;
const still = () => paused || reducedMotion.matches;

const stops = [];
function every(ms, run) {
  if (still()) return;
  const timer = setInterval(run, ms);
  stops.push(() => clearInterval(timer));
}
function after(ms, run) {
  if (still()) return run();
  const timer = setTimeout(run, ms);
  stops.push(() => clearTimeout(timer));
}
function reveal(count, ms, run) {
  if (still()) return run(count - 1);
  let at = 0;
  run(0);
  every(ms, () => {
    if (at < count - 1) run(++at);
  });
}
const upTo = (data, at) => data.map((value, place) => (place <= at ? value : null));

function mark(row, on, decor) {
  if (on) row.setAttribute("aria-current", "true");
  else row.removeAttribute("aria-current");
  if (on && decor && !still()) row.dataset.sdDecor = decor;
  else delete row.dataset.sdDecor;
}

const outline = $("deck-outline-list");
outline.innerHTML = slides.map((slide, at) => `<a role="menuitem" href="#${slide.id}"><span>${at + 1}</span><span>${titleOf(slide)}</span></a>`).join("");
const outlineLinks = [...outline.children];

const rain = mountRain($("start-rain"), { playing: false, style: "squares" });
const RING = [
  ["think", "Thinking"],
  ["search", "Searching"],
  ["write", "Writing"],
  ["step", "Working through a plan"],
  ["parallel", "Running calls side by side"],
  ["done", "Done"],
];

function pieces(text) {
  const cut = [];
  for (const [word] of text.matchAll(/\s*[\p{L}\p{N}']+|\s*[^\s\p{L}\p{N}']/gu)) {
    const lead = word.match(/^\s*/)[0];
    const body = word.slice(lead.length);
    const size = Math.ceil(body.length / Math.ceil(body.length / 5));
    for (let from = 0; from < body.length; from += size) cut.push((from ? "" : lead) + body.slice(from, from + size));
  }
  return cut;
}
function madeUpId(piece) {
  let hash = 2166136261;
  for (const letter of piece) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
  return (hash >>> 0) % 50000;
}
function token(text, attributes = {}) {
  const span = document.createElement("span");
  span.className = "sd-token";
  span.textContent = text;
  for (const [name, value] of Object.entries(attributes)) span.setAttribute(name, value);
  return span;
}
function tokenize() {
  const text = $("tokens-input").value;
  const cut = pieces(text);
  $("tokens-strip").replaceChildren(...cut.map((piece) => token(piece, { "data-id": madeUpId(piece) })));
  $("tokens-strip").setAttribute("aria-label", `${cut.length} tokens: ${cut.map((piece) => piece.trim()).join(", ")}`);
  $("tokens-chars").textContent = text.length;
  $("tokens-words").textContent = (text.match(/[\p{L}\p{N}']+/gu) ?? []).length;
  $("tokens-count").textContent = cut.length;
}
$("tokens-input").addEventListener("input", tokenize);
tokenize();

const wave = (pace) => Array.from({ length: 16 }, (_, at) => 0.5 + 0.5 * Math.sin(pace * (at + 1) * 1.7));
const near = (base, pace) => base.map((value, at) => Math.min(1, Math.max(0, value + 0.16 * Math.sin(pace * (at + 3)))));
const ANIMAL = wave(1.3);
const VEHICLE = wave(2.9).map((value, at) => 0.75 * value + 0.25 * ANIMAL[at]);
const VECTORS = { cat: near(ANIMAL, 1), dog: near(ANIMAL, 2), car: near(VEHICLE, 3), truck: near(VEHICLE, 4) };
function alike(one, other) {
  const dot = one.reduce((sum, value, at) => sum + value * other[at], 0);
  const length = (list) => Math.hypot(...list);
  return dot / (length(one) * length(other));
}
const centered = (list) => list.map((value) => value - 0.5);
$("embeddings-vectors").innerHTML = Object.entries(VECTORS)
  .map(
    ([word, list]) =>
      `<div class="models-vector"><span class="sd-title">${word}</span><div class="sd-heatmap" style="--cols: 16" role="img" aria-label="The 16 numbers for ${word}">${list.map((value) => `<i style="--v: ${value.toFixed(2)}"></i>`).join("")}</div></div>`,
  )
  .join("");
$("embeddings-near").innerHTML = [
  ["cat", "dog"],
  ["car", "truck"],
  ["cat", "truck"],
]
  .map(([one, other]) => {
    const score = Math.max(0, alike(centered(VECTORS[one]), centered(VECTORS[other])));
    return `<div class="sd-meter-row text-lg"><span>${one} and ${other}</span><div class="sd-meter" role="img" aria-label="${one} and ${other} are ${score.toFixed(2)} alike" style="--value: ${Math.round(score * 100)}"></div><b>${score.toFixed(2)}</b></div>`;
  })
  .join("");

const SENTENCE = ["The", " robot", " could", " not", " lift", " the", " box", " because", " it", " was", " heavy", "."];
const READERS = {
  it: { at: 8, reads: { 6: 1, 1: 0.45, 4: 0.3, 7: 0.15 }, says: '"it" reads mostly from "box", and a little from "robot" and "lift".' },
  heavy: { at: 10, reads: { 6: 0.95, 8: 0.7, 9: 0.4, 4: 0.3 }, says: '"heavy" reads from "box" and "it": the thing that is heavy.' },
  lift: { at: 4, reads: { 1: 0.95, 3: 0.6, 2: 0.4 }, says: '"lift" reads from "robot", "could" and "not". "box" comes later, so "lift" cannot read it.' },
};
let readerHeld = false;
function read(name) {
  const reader = READERS[name];
  $("attention-strip").replaceChildren(
    ...SENTENCE.map((piece, at) => (at === reader.at ? token(piece, { "aria-current": "true" }) : token(piece, { "data-state": "weighted", style: `--w: ${reader.reads[at] ?? (at < reader.at ? 0.04 : 0)}` }))),
  );
  $("attention-strip").setAttribute("aria-label", `${SENTENCE.join("")} ${reader.says}`);
  $("attention-says").textContent = reader.says;
  for (const button of $("attention-pick").children) button.setAttribute("aria-pressed", String(button.dataset.reader === name));
}
$("attention-pick").addEventListener("click", (event) => {
  const button = event.target.closest("[data-reader]");
  if (!button) return;
  readerHeld = true;
  read(button.dataset.reader);
});
read("it");

const net = mountNet($("weights-net"), { layers: [6, 12, 12, 12, 5], seed: 7 });
let passes = 0;
let passHeld = false;
let runs = 0;
const runPass = () => {
  const mine = ++passes;
  return net.pass().then(() => mine === passes);
};
const sayPass = (text) => ($("weights-readout").textContent = text);
$("weights-pass").addEventListener("click", () => {
  passHeld = true;
  for (const stop of stops.splice(0)) stop();
  const run = ++runs;
  const mine = scene;
  passes += 1;
  net.clear();
  sayPass(`Run ${run}: a value goes in on the left`);
  after(450, () =>
    runPass().then((latest) => {
      if (!latest || mine !== scene) return;
      sayPass(`Run ${run} done. The weights did not change.`);
      if (!still()) after(2400, () => net.clear());
    }),
  );
});

const LOSS = Array.from({ length: 25 }, (_, at) => Number((0.6 + 5.4 * Math.exp(-at / 5)).toFixed(2)));
const trainingChart = createChart($("chart-training"), {
  type: "line",
  legend: false,
  labels: LOSS.map((_, at) => (at % 6 === 0 ? `${at / 6 / 4}m steps`.replace("0m", "0") : "")),
  series: [{ label: "Error", data: LOSS }],
  beginAtZero: true,
  yMax: 7,
});
function train() {
  reveal(LOSS.length, 150, (at) => {
    const done = at === LOSS.length - 1;
    const percent = Math.round((100 * at) / (LOSS.length - 1));
    trainingChart.setData({ series: [{ label: "Error", data: upTo(LOSS, at) }] });
    const ring = $("training-ring");
    ring.dataset.state = done ? "done" : "progress";
    ring.dataset.value = percent;
    ring.setAttribute("aria-valuenow", percent);
    $("training-readout").textContent = done ? "Weights frozen and released" : `Training, ${percent}%`;
  });
}

const STEPS = [
  { written: ["The", " sky", " is"], candidates: [[" blue", 62], [" clear", 14], [" falling", 6], [" the", 5], [" dark", 4], ["other", 9]] },
  { written: ["The", " sky", " is", " blue"], candidates: [[" today", 31], [".", 27], [" and", 18], [",", 9], [" because", 6], ["other", 9]] },
  { written: ["The", " sky", " is", " blue", " today"], candidates: [[".", 71], [",", 12], [" and", 8], ["!", 3], [" but", 2], ["other", 4]] },
];
const shown = (piece) => (piece === "other" ? "every other token" : `"${piece.trim() || piece}"`);
const stepRows = STEPS[0].candidates.map(() => {
  const row = document.createElement("li");
  row.innerHTML = '<div class="sd-meter-row text-lg"><span></span><div class="sd-meter" role="img"></div><b></b></div>';
  return row;
});
$("step-rows").append(...stepRows);
let step = 0;
let picked = false;
let stepHeld = false;
function showStep() {
  const { written, candidates } = STEPS[step];
  const [next] = candidates[0];
  $("step-strip").replaceChildren(...written.map((piece) => token(piece)), picked ? token(next) : token(" ?", { "data-state": "next" }));
  $("step-strip").setAttribute("aria-label", picked ? `${written.join("")}${next}` : `${written.join("")}, and the next token is not picked yet`);
  stepRows.forEach((row, at) => {
    const [piece, chance] = candidates[at];
    const [name, meter, reading] = row.firstElementChild.children;
    name.textContent = shown(piece);
    meter.style.setProperty("--value", chance);
    meter.setAttribute("aria-label", `${shown(piece)} ${chance}%`);
    reading.textContent = `${chance}%`;
    mark(row, picked && at === 0, "sparkles");
  });
  $("step-go").firstChild.textContent = picked ? "Run the model again" : "Write the next token";
}
function advance() {
  if (picked) step = (step + 1) % STEPS.length;
  picked = !picked;
  showStep();
}
$("step-go").addEventListener("click", () => {
  stepHeld = true;
  advance();
});
showStep();

const AFTER_SKY = [
  [" blue", 0.62],
  [" clear", 0.14],
  [" falling", 0.06],
  [" grey", 0.05],
  [" the", 0.05],
  [" dark", 0.04],
  [" wide", 0.04],
];
const DRAWS = [0.42, 0.91, 0.07, 0.68, 0.33, 0.97, 0.55, 0.19, 0.81, 0.74];
const temperatureChart = createChart($("chart-temperature"), {
  type: "hbar",
  unit: "%",
  legend: false,
  labels: AFTER_SKY.map(([piece]) => piece.trim()),
  series: [{ label: "Chance", data: [] }],
});
let temperatureHeld = false;
function setTemperature(value) {
  const input = $("temperature-input");
  input.value = value;
  const temperature = Number(input.value);
  const raised = AFTER_SKY.map(([, chance]) => chance ** (1 / temperature));
  const total = raised.reduce((sum, part) => sum + part, 0);
  const chances = raised.map((part) => part / total);
  temperatureChart.setData({ series: [{ label: "Chance", data: chances.map((chance) => Math.round(chance * 100)) }] });
  const picks = DRAWS.map((draw) => {
    let reached = 0;
    return AFTER_SKY[chances.findIndex((chance) => (reached += chance) >= draw)]?.[0] ?? AFTER_SKY[0][0];
  });
  $("temperature-picks").replaceChildren(...picks.map((piece) => token(piece.trim())));
  $("temperature-picks").setAttribute("aria-label", `Ten picks: ${picks.map((piece) => piece.trim()).join(", ")}`);
  $("temperature-out").textContent = temperature.toFixed(1);
}
$("temperature-input").addEventListener("input", (event) => {
  temperatureHeld = true;
  setTemperature(event.target.value);
});
setTemperature(1);

const WINDOW_SHARES = [6, 3, 24, 32, 15];
const WINDOW_KINDS = WINDOW_SHARES.flatMap((squares, at) => Array(squares).fill(at + 1));
$("window-waffle").innerHTML = "<i></i>".repeat(100);
const windowSquares = [...$("window-waffle").children];
function fillWindow(through) {
  windowSquares.forEach((square, at) => {
    if (at <= through && WINDOW_KINDS[at]) square.dataset.s = WINDOW_KINDS[at];
    else delete square.dataset.s;
  });
}

const TURNS = [1, 5, 10, 15, 20, 25, 30, 35, 40];
const GROWTH = {
  "System prompt and tools": [12, 12, 12, 12, 12, 12, 12, 12, 12],
  "Project instructions": [6, 6, 6, 6, 6, 6, 6, 6, 6],
  "Files read": [0, 9, 18, 24, 30, 36, 41, 45, 48],
  "Tool output": [0, 6, 14, 24, 35, 46, 58, 70, 84],
  Conversation: [2, 5, 9, 13, 17, 21, 26, 31, 36],
};
const totalAt = TURNS.map((_, at) => Object.values(GROWTH).reduce((sum, series) => sum + series[at], 0));
const growthSeries = (at) => Object.entries(GROWTH).map(([label, data]) => ({ label, data: upTo(data, at) }));
const growthChart = createChart($("chart-growth"), {
  type: "area",
  stacked: true,
  unit: "k",
  labels: TURNS.map((turn) => `Turn ${turn}`),
  series: growthSeries(TURNS.length - 1),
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

createChart($("chart-position"), {
  type: "line",
  unit: "%",
  legend: false,
  points: true,
  labels: ["Start", "10%", "20%", "30%", "40%", "50%", "60%", "70%", "80%", "90%", "End"],
  series: [{ label: "Detail used", data: [96, 88, 77, 68, 62, 60, 61, 66, 75, 87, 95] }],
  beginAtZero: true,
  yMax: 100,
});

function setCache(edited) {
  const cached = edited ? 2 : 92;
  const [fromCache, fullPrice] = $("cache-bar").children;
  fromCache.style.setProperty("--weight", cached);
  fullPrice.style.setProperty("--weight", 100 - cached);
  $("cache-bar").setAttribute("aria-label", `Of 100 thousand tokens, ${cached} thousand come from the cache and ${100 - cached} thousand are read at full price`);
  $("cache-state").textContent = edited ? "One early line edited" : "Start unchanged since last turn";
  $("cache-share").textContent = `${cached}% read from the cache`;
  $("cache-edit").setAttribute("aria-pressed", String(edited));
}
let cacheHeld = false;
$("cache-edit").addEventListener("click", () => {
  cacheHeld = true;
  setCache($("cache-edit").getAttribute("aria-pressed") !== "true");
});

const COMPACTION = {
  full: { ring: "wait", state: "Window nearly full", used: 184, busy: false },
  summarizing: { ring: "write", state: "Summarizing the session", used: 184, busy: true },
  compacted: { ring: "done", state: "A new window with the summary", used: 22, busy: false },
};
function setCompaction(name) {
  const { ring, state, used, busy } = COMPACTION[name];
  $("compaction-ring").dataset.state = ring;
  $("compaction-ring").setAttribute("aria-label", state);
  $("compaction-state").textContent = state;
  $("compaction-used").textContent = `${used}k of 200k tokens`;
  $("compaction-card").setAttribute("aria-busy", String(busy));
  const [taken, free] = $("compaction-bar").children;
  taken.style.setProperty("--weight", used);
  free.style.setProperty("--weight", 200 - used);
  $("compaction-bar").setAttribute("aria-label", `${used} thousand of 200 thousand tokens used`);
}
function compact() {
  setCompaction("full");
  after(1400, () => setCompaction("summarizing"));
  after(3800, () => setCompaction("compacted"));
}

const DROPS = [
  { text: "Goal: customers can refund an order from the billing page" },
  { text: "Changed so far: the refund form and its API route" },
  { text: "Left to do: the confirmation email" },
  { text: "Amounts are stored in cents, not dollars", pick: "Cents", bug: "It writes the email with the stored number as dollars. A 42 dollar refund is shown as 4,200 dollars." },
  { text: "A money formatter already exists in the shared folder", pick: "Formatter", bug: "It writes a second money formatter. The two round differently, so the page and the email disagree by a cent." },
  { text: "Retrying the payment call was tried and rejected: it refunds twice", pick: "Retry", bug: "A refund times out, and it adds the retry that was rejected. Some customers are refunded twice." },
  { text: "The nightly export reads the refunds table too", pick: "Export", bug: "It renames a column to suit the email. The nightly export fails the next morning." },
];
const dropRows = DROPS.map(({ text }) => {
  const row = document.createElement("li");
  row.innerHTML = '<span class="sd-lead"></span>';
  row.firstElementChild.textContent = text;
  return row;
});
$("drop-rows").append(...dropRows);
const lostDrops = DROPS.flatMap(({ bug }, at) => (bug ? [at] : []));
$("drop-pick").innerHTML = lostDrops.map((at) => `<button type="button" data-drop="${at}" aria-pressed="false">${DROPS[at].pick}</button>`).join("");
let dropHeld = false;
$("drop-pick").addEventListener("click", (event) => {
  const button = event.target.closest("[data-drop]");
  if (!button) return;
  dropHeld = true;
  setDrops("after", Number(button.dataset.drop));
});
const DROP_PHASES = {
  before: { ring: "wait", state: "Before compaction", count: `${DROPS.length} details in the window`, busy: false },
  summarizing: { ring: "write", state: "Summarizing the session", count: `${DROPS.length} details in the window`, busy: true },
  after: { ring: "done", state: "A new window with the summary", count: `In this example, ${DROPS.length - lostDrops.length} of ${DROPS.length} details survive`, busy: false },
};
function setDrops(phase, shown = -1) {
  const { ring, state, count, busy } = DROP_PHASES[phase];
  const compacted = phase === "after";
  $("drop-ring").dataset.state = ring;
  $("drop-ring").setAttribute("aria-label", state);
  $("drop-state").textContent = state;
  $("drop-count").textContent = count;
  $("drop-card").setAttribute("aria-busy", String(busy));
  dropRows.forEach((row, at) => {
    const lost = compacted && Boolean(DROPS[at].bug);
    row.toggleAttribute("data-lost", lost);
    row.querySelector(".sd-badge")?.remove();
    if (compacted) row.insertAdjacentHTML("beforeend", `<span class="sd-badge" data-tone="${lost ? "danger" : "success"}">${lost ? "Dropped" : "Kept"}</span>`);
    mark(row, at === shown, "march");
  });
  $("drop-pick").hidden = !compacted;
  for (const button of $("drop-pick").children) button.setAttribute("aria-pressed", String(Number(button.dataset.drop) === shown));
  const bug = DROPS[shown]?.bug;
  if (bug) $("drop-bug").dataset.tone = "danger";
  else delete $("drop-bug").dataset.tone;
  $("drop-bug-title").textContent = bug ? "Bug that follows" : "What the agent does next";
  $("drop-bug-text").textContent = bug ?? (compacted ? "It carries on with what the summary kept." : "Every detail is still in the window.");
}
function dropDetails() {
  dropHeld = false;
  if (still()) return setDrops("after", lostDrops[0]);
  setDrops("before");
  after(1600, () => setDrops("summarizing"));
  after(3800, () => setDrops("after"));
  lostDrops.forEach((at, turn) => after(5200 + turn * 3200, () => dropHeld || setDrops("after", at)));
}

const DEPENDS_ON = [1, 5, 10, 20, 40, 80];
const DROP_CHANCE = DEPENDS_ON.map((details) => Math.round(100 * (1 - 0.97 ** details)));
const dropsChart = createChart($("chart-drops"), {
  type: "line",
  unit: "%",
  legend: false,
  points: true,
  labels: DEPENDS_ON.map((details) => (details === 1 ? "1 detail" : `${details} details`)),
  series: [{ label: "At least one dropped", data: DROP_CHANCE }],
  beginAtZero: true,
  yMax: 100,
});

const LOOP = ["think", "search", "write", "step"];
const loopRows = [...$("loop-rows").children];
const LOOP_FULL = 160;
function setLoop(at, pass, used) {
  const full = used >= LOOP_FULL && at === LOOP.length - 1;
  $("loop-ring").dataset.state = full ? "wait" : LOOP[at];
  loopRows.forEach((row, place) => mark(row, place === at, "march"));
  $("loop-used").textContent = used;
  $("loop-pass").textContent = full ? `Pass ${pass}. The window is nearly full.` : `Pass ${pass}`;
  const tile = $("loop-window");
  tile.style.setProperty("--glow-progress", (used / 200).toFixed(2));
  if (used >= 150) tile.dataset.tone = "warning";
  else delete tile.dataset.tone;
}

createChart($("chart-subagents"), {
  type: "hbar",
  unit: "k",
  legend: false,
  labels: ["The lead reads the files", "A subagent reports back"],
  series: [{ label: "Tokens added", data: [120, 3] }],
});

const PSTACK = {
  seed: 11,
  size: [57, 12],
  nodes: [
    { id: "asks", kind: "source", at: [1, 2], size: [5, 7], agents: 2, every: [3, 5], to: "restate", label: "requests", labelSide: "top-start" },
    { id: "restate", kind: "press", at: [9, 3], size: [6, 5], hold: [0.8, 1.4], label: "restate", meta: "the lead", out: "build" },
    { id: "build", kind: "box", at: [19, 2], size: [7, 7], capacity: 3, hold: [3, 5], label: "build", meta: "fresh windows", out: "verify" },
    {
      id: "verify", kind: "box", at: [30, 3], size: [7, 5], capacity: 2, hold: [2, 3.5], label: "verify", meta: "real app, second model",
      out: { pass: { to: "ship", weight: 4 }, fail: { to: "build", weight: 1, status: "failed" } },
    },
    { id: "ship", kind: "press", at: [41, 3], size: [5, 5], hold: [0.5, 1], label: "ship", meta: "gates", out: "main" },
    { id: "main", kind: "line", at: [49, 4.5], size: [7, 2], label: "main", labelSide: "top-start", note: "", notes: { done: "shipped" } },
  ],
  wires: [
    { from: "asks", to: "restate" },
    { from: "restate", to: "build" },
    { from: "build", to: "verify" },
    { from: "verify", to: "ship" },
    { from: "ship", to: "main" },
    { from: "verify", to: "build", start: [33.5, 8], via: [[33.5, 10.5], [22.5, 10.5]], end: [22.5, 9], dashed: true },
  ],
};
const deckScale = () => Number(getComputedStyle(strip).getPropertyValue("--deck-scale")) || 1;
let machineScale = deckScale();
const machine = mountMachine($("pstack-machine"), { ...PSTACK, cell: 20 * machineScale });
new ResizeObserver(() => {
  const scale = deckScale();
  if (Math.abs(scale - machineScale) < 0.05) return;
  machineScale = scale;
  machine.load({ ...PSTACK, cell: 20 * scale });
}).observe(deck);

const SAWTOOTH = [14, 38, 66, 97, 128, 156, 170, 24, 52, 84, 119, 150, 170, 26, 60, 95, 131, 162, 170, 25, 49, 78, 104, 127, 146];
const sawtoothChart = createChart($("chart-sawtooth"), {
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

const SCENES = {
  start() {
    let at = 0;
    const turn = () => {
      const [state, label] = RING[at++ % RING.length];
      $("start-ring").dataset.state = state;
      $("start-ring-label").textContent = label;
    };
    turn();
    every(2400, turn);
    if (still()) return;
    rain.play();
    stops.push(() => rain.pause());
  },
  attention() {
    if (readerHeld) return;
    const names = Object.keys(READERS);
    let at = 0;
    every(2600, () => {
      if (!readerHeld) read(names[++at % names.length]);
    });
  },
  weights() {
    if (passHeld) {
      passes += 1;
      net.clear();
      return void sayPass("");
    }
    if (paused) return;
    if (still()) return void runPass();
    const mine = scene;
    const run = () => runPass().then((latest) => latest && mine === scene && after(1200, () => net.clear()));
    after(500, run);
    every(4200, run);
  },
  training: train,
  inference() {
    if (stepHeld) return;
    step = 0;
    picked = false;
    showStep();
    every(1700, () => stepHeld || advance());
  },
  temperature() {
    if (temperatureHeld || still()) return;
    const sweep = [1, 0.7, 0.4, 0.2, 0.2, 0.5, 0.9, 1.3, 1.7, 2, 2, 1.6, 1.2, 1];
    reveal(sweep.length, 380, (at) => {
      if (!temperatureHeld) setTemperature(sweep[at]);
    });
  },
  window() {
    reveal(100, 16, fillWindow);
  },
  growth() {
    reveal(TURNS.length, 240, (at) => growthChart.setData({ series: growthSeries(at) }));
  },
  cache() {
    if (cacheHeld) return;
    setCache(false);
    if (still()) return;
    after(1800, () => cacheHeld || setCache(true));
    after(4200, () => cacheHeld || setCache(false));
  },
  compaction: compact,
  "compaction-bugs": dropDetails,
  "compaction-scale"() {
    reveal(DEPENDS_ON.length, 320, (at) => dropsChart.setData({ series: [{ label: "At least one dropped", data: upTo(DROP_CHANCE, at) }] }));
  },
  "agent-loop"() {
    let at = 0;
    let pass = 1;
    let used = 24;
    setLoop(at, pass, used);
    every(900, () => {
      if (used >= LOOP_FULL && at === LOOP.length - 1) return;
      at = (at + 1) % LOOP.length;
      if (at === 0) pass += 1;
      if (at === 2) used += 17;
      setLoop(at, pass, used);
    });
  },
  "auto-compaction"() {
    reveal(SAWTOOTH.length, 110, (at) => sawtoothChart.setData({ series: [{ label: "Tokens in the window", data: upTo(SAWTOOTH, at) }] }));
  },
};
let scene = 0;
function play(slide) {
  scene += 1;
  for (const stop of stops.splice(0)) stop();
  SCENES[slide.id]?.();
}
function replay() {
  const index = slides.findIndex((slide) => slide.getAttribute("aria-current") === "true");
  if (index < 0) return;
  outlineLinks.forEach((link, at) => mark(link, at === index, "embers"));
  play(slides[index]);
}
function setPaused(on) {
  paused = on;
  deck.toggleAttribute("data-paused", on);
  $("deck-pause").setAttribute("aria-pressed", String(on));
  if (on) {
    machine.pause();
    for (const marked of deck.querySelectorAll("[data-sd-decor]")) delete marked.dataset.sdDecor;
  }
  if (!on && !reducedMotion.matches) machine.play();
  replay();
}
$("deck-pause").addEventListener("click", () => setPaused(!paused));
reducedMotion.addEventListener("change", replay);
$("training-go").addEventListener("click", () => play($("training")));
$("compaction-go").addEventListener("click", () => play($("compaction")));
$("drop-go").addEventListener("click", () => play($("compaction-bugs")));

deck.addEventListener("sd:deck", (event) => {
  const { slide, index } = event.detail;
  $("deck-here").textContent = titleOf(slide);
  outlineLinks.forEach((link, at) => mark(link, at === index, "embers"));
  play(slide);
});

fillWindow(99);
init({ scrollbars: savedScrollbars() });
