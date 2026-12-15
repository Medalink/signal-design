import { mountParticles } from "../src/js/particles.js";
import { particleMotions, particleRanges } from "../src/js/particles/settings.js";

export function mountParticleControls(update, reset) {
  const byId = (id) => document.getElementById(`particle-${id}`);
  document.querySelector(".particle-controls").innerHTML = `
    <div class="sd-field">
      <span class="sd-field-label" id="particle-motion-label">Motion</span>
      <div class="sd-seg sd-seg-wrap" data-sd-seg role="group" aria-labelledby="particle-motion-label" id="particle-motion">
        ${particleMotions.map((name, index) =>
          `<button type="button" value="${name}" aria-pressed="${!index}">${name[0].toUpperCase() + name.slice(1)}</button>`).join("")}
      </div>
    </div>
    <div class="sd-field">
      <label class="sd-field-label" for="particle-color">Color</label>
      <div class="particle-color">
        <select id="particle-color">
          <option value="pending">Gold</option>
          <option value="accent">Accent</option>
          <option value="fg">Monochrome</option>
          <option value="success">Success</option>
          <option value="extra">Extra</option>
          <option value="danger">Danger</option>
          <option value="warning">Warning</option>
          <option value="custom">Custom</option>
        </select>
        <input id="particle-picker" type="color" aria-label="Custom color">
      </div>
    </div>
    <div id="particle-group" class="sd-seg" data-sd-seg role="group" aria-label="Particle settings">
      <button type="button" value="appearance" aria-pressed="true">Appearance</button>
      <button type="button" value="light" aria-pressed="false">Light</button>
      <button type="button" value="interaction" aria-pressed="false">Interaction</button>
    </div>
    <div id="particle-sliders">
      <div data-settings="light" inert>
        <div class="sd-field">
          <label class="sd-field-label" for="particle-lighting">Lighting</label>
          <select id="particle-lighting">
            <option value="steady">Steady</option>
            <option value="flare">Traveling flare</option>
            <option value="loose">Loose sparks</option>
            <option value="off">Off</option>
            <option value="custom" disabled>Custom</option>
          </select>
        </div>
      </div>
      <div data-settings="interaction" inert></div>
      <div data-settings="appearance">
        <div class="sd-field">
          <label class="sd-field-label" for="particle-seed">Seed</label>
          <div class="particle-seed">
            <button type="button" class="sd-btn sd-btn-icon" id="particle-prev" aria-label="Previous seed">−</button>
            <input type="number" min="0" max="65535" step="1" value="1" id="particle-seed">
            <button type="button" class="sd-btn sd-btn-icon" id="particle-next" aria-label="Next seed">+</button>
            <button type="button" class="sd-btn" id="particle-random">Random</button>
          </div>
        </div>
      </div>
    </div>`;
  const controls = [
    ["speed", "Speed", 0.1, "×"],
    ["density", "Density", 0.1, "×"],
    ["spread", "Spread", 1, " px"],
    ["size", "Particle size", 0.1, " px"],
    ["opacity", "Opacity", 1, "%"],
    ["glow", "Glow intensity", 0.01, "×", "light"],
    ["halo", "Halo radius", 1, " px", "light"],
    ["aura", "Aura", 0.05, "×", "light"],
    ["pulse", "Pulse strength", 0.05, "×", "light"],
    ["sparks", "Sparks", 0.05, "×", "light"],
    ["radius", "Pointer radius", 1, " px", "interaction"],
    ["repulsion", "Repulsion", 0.05, "×", "interaction"],
    ["attraction", "Attraction", 0.05, "×", "interaction"],
    ["trail", "Trail length", 1, "%", "interaction"],
    ["lifetime", "Lifetime", 50, " ms", "interaction"],
    ["reassembly", "Reassembly time", 20, " ms", "interaction"],
  ];
  const lights = controls.filter((entry) => entry[4] === "light").map(([name]) => name);
  const lighting = byId("lighting");
  const presets = {
    steady: lights.map((name) => particleRanges[name][2]),
    flare: [1, 28, 1.3, 1.6, 1.3],
    loose: [0.74, 12, 0.8, 1, 2.95],
    off: [0, 0, 0, 0, 0],
  };
  const panels = byId("sliders").children;
  for (const [name, label, step, unit, group = "appearance"] of controls) {
    const [min, max, value] = particleRanges[name].map((v) => unit === "%" ? v * 100 : v);
    const panel = byId("sliders").querySelector(`[data-settings="${group}"]`);
    const field = document.createElement("div");
    field.className = "sd-field";
    field.innerHTML = `
      <div class="sd-field-label">
        <label for="particle-${name}">${label}</label>
        <output id="particle-${name}-value" for="particle-${name}"></output>
      </div>
      <input type="range" id="particle-${name}" min="${min}" max="${max}" step="${step}" value="${value}">`;
    if (group === "appearance") panel.lastElementChild.before(field);
    else panel.append(field);
  }
  const seed = byId("seed");
  const choose = byId("motion");
  const tone = byId("color");
  const picker = byId("picker");
  const output = byId("options");
  if (picker.type !== "color") {
    picker.type = "text";
    picker.maxLength = 7;
    picker.pattern = "#[a-fA-F0-9]{6}";
    picker.required = true;
    picker.setAttribute("aria-label", "Custom hex color");
  }
  let swatch;

  function apply() {
    const options = { motion: choose.querySelector('[aria-pressed="true"]').value };
    for (const [name, , , unit] of controls) {
      const slider = byId(name);
      const value = slider.valueAsNumber;
      options[name] = unit === "%" ? value / 100 : value;
      byId(`${name}-value`).value = value + unit;
      slider.setAttribute("aria-valuetext", value + unit);
    }
    options.seed = Math.min(65535, Math.max(0, Math.round(seed.valueAsNumber || 0)));
    lighting.value = Object.keys(presets).find((key) => lights.every((name, i) => options[name] === presets[key][i])) ?? "custom";
    options.color = tone.value === "custom" ? swatch : `var(--sd-${tone.value})`;
    update(options);
    output.textContent = JSON.stringify(options).replaceAll('":', '": ').replaceAll(',"', ', "');
  }

  function changeSeed(value) {
    seed.value = (value + 65536) % 65536;
    apply();
  }

  function syncPicker() {
    if (tone.value === "custom") return;
    const value = getComputedStyle(tone).getPropertyValue(`--sd-${tone.value}`).trim();
    picker.value = value.length === 4 ? value.replace(/[0-9a-f]/gi, "$&$&") : value;
    swatch = picker.value;
  }

  function panel() {
    const value = byId("group").querySelector('[aria-pressed="true"]').value;
    for (const group of panels) group.inert = group.dataset.settings !== value;
  }
  byId("group").addEventListener("change", panel);
  panel();
  byId("sliders").addEventListener("input", (event) => {
    if (event.target.type === "range") apply();
  });
  lighting.addEventListener("change", () => {
    lights.forEach((name, i) => { byId(name).value = presets[lighting.value][i]; });
    apply();
  });
  choose.addEventListener("change", apply);
  document.addEventListener("sd:theme", syncPicker);
  tone.addEventListener("change", syncPicker);
  tone.addEventListener("change", apply);
  picker.addEventListener("input", () => {
    if (!picker.validity.valid) return;
    swatch = picker.value;
    tone.value = "custom";
    apply();
  });
  picker.addEventListener("blur", () => {
    if (!picker.validity.valid) picker.value = swatch;
  });
  seed.addEventListener("change", () => changeSeed(Math.round(Math.min(65535, Math.max(0, seed.valueAsNumber || 0)))));
  byId("prev").addEventListener("click", () => changeSeed(Number(seed.value) - 1));
  byId("next").addEventListener("click", () => changeSeed(Number(seed.value) + 1));
  byId("random").addEventListener("click", () => changeSeed(Math.floor(Math.random() * 65536)));
  byId("current").addEventListener("click", () => {
    for (const [name] of controls) byId(name).value = byId(name).defaultValue;
    seed.value = seed.defaultValue;
    tone.selectedIndex = 0;
    syncPicker();
    reset();
    choose.querySelector("button").click();
  });
  const copy = byId("copy");
  let copied;
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(output.textContent);
      copy.textContent = "Copied";
    } catch {
      const details = output.closest("details");
      if (details) details.open = true;
      output.focus();
      getSelection().selectAllChildren(output);
      copy.textContent = "Selected";
    }
    clearTimeout(copied);
    copied = setTimeout(() => (copy.textContent = "Copy options"), 1600);
  });
  syncPicker();
  apply();
}

export function mountParticleStudio() {
  const byId = (id) => document.getElementById(`particle-${id}`);
  const studio = document.querySelector(".particle-studio");
  const instrument = studio.querySelector(".particle-instrument");
  const arc = instrument.querySelector(".sd-arcs");
  const paths = [...instrument.querySelectorAll("path")];
  const parts = [...instrument.children].map((node) => mountParticles(node));
  const layers = (selector) => [...document.querySelectorAll(selector)].map((node) => mountParticles(node));
  const actions = layers(".particle-stage button, .particle-transfer [data-sd-particles]");
  const buttons = layers(".particle-hover [data-sd-particles]");
  const states = layers(".particle-jobs [data-sd-particles]");
  const pause = byId("pause");
  const shapes = [
    paths.map((path) => path.getAttribute("d")),
    ["M0 90 H30 Q58 90 80 38 T126 90 T172 90 T218 90 T264 90 Q280 90 320 90",
      "M0 90 H42 C64 90 81 120 104 120 S125 36 153 36 S196 120 215 120 S247 90 285 90 H320"],
    ["M0 90 H52 L77 90 99 56 120 125 142 25 163 151 187 54 213 90 H320",
      "M0 90 H58 L84 90 106 47 128 148 150 24 172 132 195 70 218 90 H320"],
  ];
  let shape = 0;

  mountParticleControls((options) => {
    studio.style.setProperty("--sd-particles-color", options.color);
    for (const part of [...parts, ...actions]) part.update(options);
    const { motion, color, ...appearance } = options;
    for (const state of states) state.update(appearance);
    for (const button of buttons) button.update({ color, ...appearance });
  }, () => {
    hold(false);
    reshape(0);
  });

  function reshape(index) {
    shape = index;
    paths.forEach((path, i) => path.setAttribute("d", shapes[index][i]));
    arc.dataset.cuts = [2, 3, 4][index];
    arc.dataset.state = ["wait", "think", "work"][index];
  }

  function hold(paused) {
    pause.setAttribute("aria-pressed", String(paused));
    arc.toggleAttribute("data-paused", paused);
    for (const part of parts) part.update({ paused });
  }

  byId("shape").addEventListener("click", () => {
    hold(false);
    reshape((shape + 1) % shapes.length);
  });
  byId("burst").addEventListener("click", () => {
    hold(false);
    for (const part of parts) part.burst();
  });
  pause.addEventListener("click", () => hold(pause.getAttribute("aria-pressed") !== "true"));
}
