import { mountLibrary } from "../library.js";

mountLibrary();

const byId = (id) => document.getElementById(id);

const play = byId("arcs-play");
const attribute = (name, value) => (value === null ? play.removeAttribute(name) : play.setAttribute(name, value));
const pick = (id, apply) =>
  byId(id).addEventListener("click", (event) => {
    const button = event.target.closest("button[value]");
    if (button) apply(button.value);
  });

pick("arcs-state", (state) => attribute("data-state", state));
pick("arcs-tone", (tone) => attribute("data-tone", tone || null));
pick("arcs-style", (line) => attribute("data-line", line));
pick("arcs-sweep-mode", (mode) => attribute("data-sweep", mode));

const PAINTS = {
  none: { colors: "", sweep: "" },
  nth: { colors: "var(--sd-accent), var(--sd-extra), var(--sd-success)", sweep: "" },
  sweep: { colors: "", sweep: "var(--sd-accent), var(--sd-extra), var(--sd-danger)" },
};
pick("arcs-paint", (name) => {
  for (const [property, value] of Object.entries(PAINTS[name])) {
    if (value) play.style.setProperty(`--sd-arcs-${property}`, value);
    else play.style.removeProperty(`--sd-arcs-${property}`);
  }
});

const measured = byId("arcs-measured");
const sliders = {
  lines: () => attribute("data-lines", byId("arcs-lines").value),
  cuts: () => attribute("data-cuts", byId("arcs-cuts").value),
  value: () => attribute("data-value", measured.checked ? byId("arcs-value").value : null),
  active: () => attribute("data-active", byId("arcs-active").value),
};
for (const [name, write] of Object.entries(sliders)) {
  byId(`arcs-${name}`).addEventListener("input", () => {
    byId(`arcs-${name}-out`).textContent = byId(`arcs-${name}`).value;
    if (name === "lines") {
      const active = byId("arcs-active");
      active.max = byId("arcs-lines").value;
      byId("arcs-active-out").textContent = active.value;
      sliders.active();
    }
    write();
  });
}
measured.addEventListener("change", sliders.value);
byId("arcs-paused").addEventListener("change", (event) => attribute("data-paused", event.target.checked ? "" : null));
byId("arcs-particles").addEventListener("change", (event) => play.toggleAttribute("data-sd-particles", event.target.checked));

const host = byId("arcs-run-host");
const text = byId("arcs-run-step");
const button = byId("arcs-run-button");
const steps = [
  { state: "think", label: "Reading the failing test" },
  { state: "search", label: "Searching the repository" },
  { state: "write", label: "Writing the fix" },
  { state: "done", label: "Done", tone: "success" },
];

function show({ state, label, tone }) {
  host.dataset.state = state;
  host.removeAttribute("data-paused");
  if (tone) host.dataset.tone = tone;
  else delete host.dataset.tone;
  host.setAttribute("aria-label", label);
  text.textContent = label;
}

button.addEventListener("click", () => {
  button.disabled = true;
  steps.forEach((step, i) => setTimeout(() => show(step), i * 2400));
  setTimeout(() => (button.disabled = false), (steps.length - 1) * 2400);
});
