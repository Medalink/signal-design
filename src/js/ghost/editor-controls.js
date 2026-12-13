import { features, feetRanges } from "./editor-tint.js";
import { FEET } from "./feet.js";
import { ghostDataUri, ghostFeaturePreview, ghostFeetPreview, ghostLineColour } from "./images.js";
import { LOBES } from "./traits.js";

const parts = ["face", "body", "color", "persona"];
const swatches = [7, 50, 99, 155, 187, 238, 296, 339];
let nextId = 0;

export function element(tag, className, ...children) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...children);
  return el;
}

export function button(className, label, action) {
  const el = element("button", className, label);
  el.type = "button";
  el.addEventListener("click", action);
  return el;
}

export function group(className, name, ...children) {
  const el = element("div", className, ...children);
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", name);
  return el;
}

function sampleImage(id, field, value, look, theme, animate, form) {
  const style = { ...look.style, [field]: value };
  if (field === "feet") style.feet = { ...look.style.feet, shape: value };
  if (field === "persona") style.energy = 0;
  const options = { theme, tint: { ...look, style }, form };
  if (field === "feet") return ghostFeetPreview(id, { ...options, animate });
  if (field === "persona") return ghostDataUri(id, { ...options, mood: "greet" });
  if (field === "accessory") return ghostDataUri(id, options);
  return ghostFeaturePreview(id, field, options);
}

export function editorControls(id, labels, change, view, form) {
  let look;
  let theme;
  let animate;
  const updates = [];
  const formats = [];
  const tabs = group("sd-seg sd-seg-wrap", labels.title);
  const panel = element("div", "sd-ghost-panel");
  const root = element("div", "sd-ghost-controls", tabs, panel);

  function style(patch) {
    change({ ...look, style: { ...look.style, ...patch } }, "persona" in patch || "energy" in patch);
  }

  function feet(patch) {
    style({ feet: { ...look.style.feet, ...patch } });
  }

  function samples(field, action) {
    const names = features[field];
    const first = ["cheeks", "accessory", "feet"].includes(field) ? 0 : 1;
    const row = group("sd-ghost-options", labels[field]);
    row.dataset.feature = field;
    const valueLabel = element("span", "sd-ghost-value");
    if (field !== "persona") row.append(element("div", "sd-ghost-heading", labels[field], action ?? valueLabel));
    const grid = element("div", "sd-ghost-samples");
    row.append(grid);
    const choices = names.map((key, index) => {
      const value = index + first;
      const img = element("img");
      img.alt = "";
      img.draggable = false;
      const choice = button("sd-option sd-ghost-sample", img, () => field === "feet" ? feet({ shape: value }) : style({ [field]: value }));
      choice.title = labels[key];
      choice.setAttribute("aria-label", labels[key]);
      if (field === "persona" || field === "feet") choice.append(element("span", "", labels[key]));
      grid.append(choice);
      return { choice, img, value };
    });
    updates.push(() => {
      const selected = field === "feet" ? look.style.feet.shape : look.style[field];
      valueLabel.textContent = labels[names[selected - first]];
      for (const { choice, img, value } of choices) {
        choice.setAttribute("aria-pressed", String(selected === value));
        const src = sampleImage(id, field, value, look, theme, animate, form);
        if (img.getAttribute("src") !== src) img.src = src;
      }
    });
    return row;
  }

  function segments(label, names, current, select, describe) {
    const choices = group("sd-seg sd-seg-wrap", label);
    names.forEach((name, index) => {
      const choice = button("", name, () => select(index));
      if (describe) formats.push(() => choice.setAttribute("aria-label", describe(index)));
      choices.append(choice);
      updates.push(() => choice.setAttribute("aria-pressed", String(current() === index)));
    });
    return element("div", "sd-ghost-row", element("span", "sd-ghost-heading", label), choices);
  }

  function slider(label, min, max, step, current, format, set, options = {}) {
    const input = element("input");
    Object.assign(input, { id: `sd-ghost-range-${++nextId}`, type: "range", min, max, step });
    input.addEventListener("input", () => set(input.valueAsNumber));
    const name = element("label", "sd-field-label", label);
    name.htmlFor = input.id;
    const output = element("span", "sd-ghost-value");
    updates.push(() => {
      const value = current();
      if (input.valueAsNumber !== value) input.valueAsNumber = value;
      options.update?.(input);
    });
    formats.push(() => {
      const text = labels[format](current());
      if (output.textContent === text) return;
      output.textContent = text;
      input.setAttribute("aria-valuetext", text);
    });
    return element("div", "sd-field", element("div", "sd-ghost-heading", name, output), input);
  }

  function body() {
    const extra = element("div", "sd-ghost-adjust");
    extra.id = `sd-ghost-adjust-${++nextId}`;
    extra.hidden = !view.adjust;
    const adjust = button("sd-btn sd-btn-ghost sd-btn-sm", labels.adjust, () => {
      extra.hidden = !extra.hidden;
      view.adjust = !extra.hidden;
      adjust.setAttribute("aria-expanded", String(!extra.hidden));
      depth.hidden = extra.hidden && look.style.feet.shape === FEET.waves;
    });
    adjust.setAttribute("aria-expanded", String(!extra.hidden));
    const depth = slider(labels.depth, ...feetRanges.depth, () => look.style.feet.depth, "percent", (depth) => feet({ depth }));
    depth.id = `sd-ghost-depth-${++nextId}`;
    extra.append(
      slider(labels.sway, ...feetRanges.sway, () => look.style.feet.sway, "percent", (sway) => feet({ sway })),
      slider(labels.cycle, ...feetRanges.cycleMs, () => look.style.feet.cycleMs, "cycleMs", (cycleMs) => feet({ cycleMs }), {
        update: (input) => { input.disabled = look.style.feet.sway === 0; },
      }),
    );
    const waves = segments(labels.hem, Array.from({ length: LOBES.count }, (_, i) => String(LOBES.min + i)),
      () => look.style.hem - 1, (i) => style({ hem: i + 1 }), (i) => labels.waves(LOBES.min + i));
    updates.push(() => {
      waves.hidden = look.style.feet.shape !== FEET.waves;
      depth.hidden = extra.hidden && !waves.hidden;
      adjust.setAttribute("aria-controls", waves.hidden ? extra.id : `${depth.id} ${extra.id}`);
    });
    panel.append(samples("feet", adjust), depth, extra, waves,
      segments(labels.arms, [labels.smooth, labels.withArms], () => look.style.arms - 1, (i) => style({ arms: i + 1 })),
      samples("accessory"));
  }

  function color() {
    const palette = group("sd-ghost-swatches", labels.palette);
    const setHue = (hue) => change({ ...look, hue });
    for (const hue of swatches) {
      const swatch = button("sd-option sd-ghost-swatch", element("span"), () => setHue(hue));
      formats.push(() => {
        swatch.title = labels.hueValue(hue);
        swatch.setAttribute("aria-label", swatch.title);
      });
      updates.push(() => {
        swatch.style.setProperty("--who", ghostLineColour(theme, hue, look.tone));
        swatch.setAttribute("aria-pressed", String(look.hue === hue));
      });
      palette.append(swatch);
    }
    const sliderHue = slider(labels.hue, 0, 359, 1, () => look.hue, "hueValue", setHue, {
      update(input) {
        const stops = Array.from({ length: 13 }, (_, i) => ghostLineColour(theme, i * 30, look.tone));
        input.className = "sd-ghost-hue";
        input.style.setProperty("--sd-ghost-hues", `linear-gradient(to right, ${stops.join(", ")})`);
      },
    });
    panel.append(palette, sliderHue,
      segments(labels.tone, [labels.soft, labels.mid, labels.deep], () => look.tone, (tone) => change({ ...look, tone })));
  }

  function persona() {
    const description = element("p", "sd-ghost-hint");
    description.setAttribute("aria-live", "polite");
    updates.push(() => {
      const hint = labels[features.persona[look.style.persona - 1] + "Hint"];
      if (description.textContent !== hint) description.textContent = hint;
    });
    panel.append(samples("persona"), description,
      segments(labels.movement, [labels.lively, labels.gentle, labels.still], () => look.style.energy, (energy) => style({ energy })));
  }

  function refresh() {
    for (const update of updates) update();
    for (const format of formats) format();
  }

  function choose(part) {
    if (view.part === part && panel.childElementCount) return;
    view.part = part;
    parts.forEach((key, i) => tabs.children[i].setAttribute("aria-pressed", String(key === part)));
    panel.replaceChildren();
    updates.length = 0;
    formats.length = 0;
    if (part === "face") panel.append(samples("eyes"), samples("mouth"), samples("cheeks"));
    if (part === "body") body();
    if (part === "color") color();
    if (part === "persona") persona();
    if (look) refresh();
  }

  for (const key of parts) tabs.append(button("", labels[key], () => choose(key)));
  choose(view.part ?? "face");
  return {
    root,
    reformat(words) {
      labels = words;
      for (const format of formats) format();
    },
    update(nextLook, nextTheme, nextAnimate) {
      if (look === nextLook && theme === nextTheme && animate === nextAnimate) return;
      look = nextLook;
      theme = nextTheme;
      animate = nextAnimate;
      refresh();
    },
  };
}
