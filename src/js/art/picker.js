import { icon } from "../icons.js";
import { copyJsonText } from "../json.js";
import { ART_SETS, livingSubject } from "./catalog.js";
import { artDataUri } from "./draw.js";
import { themeOf } from "./mount.js";

const groups = { mascots: "Characters", tech: "Technology", nature: "Nature", custom: "Custom" };
const literal = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

function codeFor({ name, id, tint }) {
  const { label, form } = livingSubject(name);
  const setup = form.definition
    ? `import { defineArt, mountArt } from "signal-design/art";\n\ndefineArt(${literal(name)}, ${literal(form.definition)});`
    : 'import { mountArt } from "signal-design/art";';
  return `${setup}

const host = document.createElement("span");
host.className = "sd-art";
host.setAttribute("role", "img");
host.setAttribute("aria-label", ${literal(label)});
document.body.append(host);
const player = mountArt(host, ${literal(name)}, ${literal(tint ? { id, tint } : { id })});`;
}

export function artPicker(wrapper, names, select, chooseId, read, theme) {
  wrapper.innerHTML = `<div class="sd-art-fields">
    <label class="sd-field"><span class="sd-field-label">Subject</span><select></select></label>
    <label class="sd-field"><span class="sd-field-label">ID</span><input autocomplete="off" spellcheck="false"></label>
    <div class="sd-art-exports">
      <button class="sd-btn sd-btn-sm" type="button" data-next>Next ID</button>
      <button class="sd-btn sd-btn-sm" type="button" data-settings>Copy settings</button>
      <button class="sd-btn sd-btn-sm" type="button" data-code>${icon("copy")}Copy code</button>
      <a class="sd-btn sd-btn-ghost sd-btn-sm" href="#" download>${icon("download")}Download SVG</a>
    </div>
  </div>
  <div role="status" class="sd-art-result"></div>
  <label class="sd-field" hidden><span class="sd-field-label"></span><textarea rows="5" readonly></textarea></label>`;
  const subject = wrapper.querySelector("select");
  const identity = wrapper.querySelector("input");
  const next = wrapper.querySelector("[data-next]");
  const settings = wrapper.querySelector("[data-settings]");
  const status = wrapper.querySelector('[role="status"]');
  const code = wrapper.querySelector("textarea");
  const download = wrapper.querySelector("a");
  let revision = 0;
  for (const [key, choices] of Object.entries(ART_SETS)) {
    const group = document.createElement("optgroup");
    group.label = groups[key];
    for (const name of choices) {
      if (names.includes(name)) group.append(new Option(livingSubject(name).label, name));
    }
    if (group.childElementCount) subject.append(group);
  }
  subject.closest("label").hidden = names.length === 1;

  async function copy(text, label, message) {
    const start = ++revision;
    const copied = await copyJsonText(text);
    if (revision !== start || !wrapper.isConnected) return;
    code.closest("label").hidden = copied;
    status.textContent = copied ? message : "";
    if (!copied) {
      code.previousElementSibling.textContent = label;
      code.value = text;
      code.select();
    }
  }

  identity.addEventListener("input", () => chooseId(identity.value));
  next.addEventListener("click", () => chooseId(crypto.getRandomValues(new Uint32Array(1))[0].toString(36)));
  subject.addEventListener("change", () => select(subject.value));
  download.addEventListener("click", () => {
    const look = read();
    download.href = artDataUri(look.name, { ...look, theme: theme() ?? themeOf(wrapper) });
  });
  wrapper.querySelector("[data-code]").addEventListener("click", () => copy(codeFor(read()), "JavaScript", "Code copied"));
  settings.addEventListener("click", () => copy(settings.dataset.settings, "Settings", "Settings copied"));

  return {
    reflect(look) {
      const { name, id } = look;
      settings.dataset.settings = JSON.stringify(look);
      revision++;
      subject.value = name;
      download.download = name + ".svg";
      if (identity.value !== id) identity.value = id;
      status.textContent = "";
      code.closest("label").hidden = true;
    },
    disable(disabled) {
      subject.disabled = identity.disabled = next.disabled = disabled;
    },
  };
}
