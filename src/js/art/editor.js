import { mountGhostEditor } from "../ghost/editor.js";
import { themeOf } from "../ghost/mount.js";
import { icon } from "../icons.js";
import { copyJsonText } from "../json.js";
import { ART_SETS, livingSubject } from "./catalog.js";
import { artDataUri } from "./draw.js";

const editors = new WeakMap();
const groups = { Characters: [...ART_SETS.mascots, "ghost"], Technology: ART_SETS.tech, Nature: ART_SETS.nature };

function insertSubjects(select, subjects) {
  for (const [label, names] of Object.entries(groups)) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const name of names) {
      if (!subjects || subjects.includes(name)) group.append(new Option(livingSubject(name).label, name));
    }
    if (group.childElementCount) select.append(group);
  }
}

function codeFor({ name, id, tint }) {
  const options = JSON.stringify(tint ? { id, tint } : { id }).replaceAll("<", "\\u003c");
  return `import { mountArt } from "signal-design/art";

const host = document.createElement("span");
host.className = "sd-art";
host.setAttribute("role", "img");
host.setAttribute("aria-label", "${livingSubject(name).label}");
document.body.append(host);
const player = mountArt(host, "${name}", ${options});`;
}

export function mountArtEditor(root, options = {}) {
  const wrapper = document.createElement("div");
  wrapper.className = "sd-art-editor";
  wrapper.innerHTML = `<div class="sd-art-fields">
    <label class="sd-field"><span class="sd-field-label">Subject</span><select data-subject></select></label>
    <label class="sd-field"><span class="sd-field-label">ID</span><input data-identity autocomplete="off" spellcheck="false"></label>
    <div class="sd-art-exports">
      <button class="sd-btn sd-btn-sm" type="button">${icon("copy")}Copy code</button>
      <a class="sd-btn sd-btn-ghost sd-btn-sm" href="#" download>${icon("download")}Download SVG</a>
    </div>
  </div>
  <div role="status" class="sd-art-result"></div>
  <label class="sd-field" hidden><span class="sd-field-label">JavaScript</span><textarea rows="5" readonly></textarea></label>`;
  const studio = document.createElement("div");
  wrapper.append(studio);
  const select = wrapper.querySelector("select");
  const identity = wrapper.querySelector("input");
  const status = wrapper.querySelector('[role="status"]');
  const code = wrapper.querySelector("textarea");
  const download = wrapper.querySelector("a");
  insertSubjects(select, options.subjects);
  const choices = Array.from(select.options, (option) => option.value);
  const initial = options.name ?? choices[0];
  if (!choices.includes(initial)) throw new RangeError("Choose a subject in the art editor’s list");
  select.closest("label").hidden = choices.length === 1;
  editors.get(root)?.destroy();
  root.replaceChildren(wrapper);

  const looks = new Map();
  const view = {};
  let current;
  let controls;
  let revision = 0;
  let saving = false;

  function read() {
    return { name: current.name, id: controls.id, tint: controls.tint };
  }

  function reflect() {
    revision++;
    if (identity.value !== controls.id) identity.value = controls.id;
    status.textContent = "";
    code.closest("label").hidden = true;
    options.onChange?.(read());
  }

  async function save() {
    const look = read();
    select.disabled = identity.disabled = saving = true;
    try {
      await options.onSave(structuredClone(look));
      current.saved = look;
    } finally {
      select.disabled = identity.disabled = saving = false;
    }
  }

  function settings() {
    const label = livingSubject(current.name).label;
    const { theme, motion, paused, status, labels, onSave } = options;
    return {
      theme, motion, paused, status,
      labels: {
        title: label, preview: `Greet ${label}`, save: "Save", saved: "Saved", couldNotSave: "Couldn’t save this look.",
        ...labels,
      },
      onSave: onSave ? save : undefined,
    };
  }

  function selectSubject(name) {
    if (!choices.includes(name)) throw new RangeError(`Unknown art editor subject "${name}"`);
    if (saving || editors.get(root) !== editor || current?.name === name) return;
    const subject = livingSubject(name);
    if (!looks.has(name)) {
      const loaded = options.load?.(name);
      looks.set(name, { name, saved: { id: String(loaded?.id ?? subject.id), tint: loaded?.tint ?? null } });
    }
    if (current) current.draft = controls.dirty ? read() : null;
    current = looks.get(name);
    select.value = name;
    download.download = name + ".svg";
    controls = mountGhostEditor(studio, current.saved.id, {
      ...settings(), view, form: subject.form, resetId: subject.id, tint: current.saved.tint, onChange: reflect,
    });
    if (current.draft) controls.setIdentity(current.draft.id, current.draft.tint);
    else reflect();
  }

  identity.addEventListener("input", () => controls.setIdentity(identity.value));
  select.addEventListener("change", () => selectSubject(select.value));
  download.addEventListener("click", () => {
    download.href = artDataUri(current.name, { ...read(), theme: options.theme ?? themeOf(root) });
  });
  wrapper.querySelector("button").addEventListener("click", async () => {
    const start = revision;
    const text = codeFor(read());
    const copied = await copyJsonText(text);
    if (revision !== start || editors.get(root) !== editor) return;
    if (copied) status.textContent = "Code copied";
    else {
      code.closest("label").hidden = false;
      code.value = text;
      code.select();
    }
  });

  const editor = {
    get value() { return read(); },
    select: selectSubject,
    update(patch) {
      if (editors.get(root) !== editor) return;
      options = { ...options, ...patch };
      controls.update(settings());
    },
    destroy() {
      if (editors.get(root) !== editor) return;
      controls.destroy();
      wrapper.remove();
      editors.delete(root);
    },
  };
  editors.set(root, editor);
  selectSubject(initial);
  return editor;
}
