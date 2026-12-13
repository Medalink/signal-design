import { ART_SETS, livingSubject } from "./catalog.js";
import { clearArt, unwatchArt, watchArt } from "./mount.js";
import { mountStudio } from "./studio.js";
import { artIdText } from "./traits.js";
import { artPicker } from "./picker.js";

export function mountArtEditor(root, options = {}) {
  const fixed = options.id !== undefined;
  const names = fixed ? [options.name] : (options.subjects ?? Object.values(ART_SETS).flat());
  const initial = options.name ?? names[0];
  if (!names.length || !names.includes(initial)) throw new RangeError("Choose a subject in the art editor’s list");
  for (const name of names) livingSubject(name);
  const fixedId = fixed ? artIdText(options.id) : undefined;
  const wrapper = document.createElement("div");
  wrapper.className = "sd-art-editor";
  const studio = document.createElement("div");
  const looks = new Map();
  const view = {};
  let current;
  let controls;
  let saving = false;
  let destroyed = false;

  function read() {
    return { name: current.name, id: controls.id, tint: controls.tint };
  }

  function reflect() {
    const look = read();
    picker?.reflect(look);
    options.onChange?.(look);
  }

  async function save() {
    const look = read();
    saving = true;
    picker?.disable(true);
    try {
      await options.onSave(structuredClone(look));
      current.saved = look;
    } finally {
      saving = false;
      picker?.disable(false);
    }
  }

  function settings() {
    const { theme, motion, paused, status, labels, onSave } = options;
    const { label } = livingSubject(current.name);
    return {
      theme, motion, paused, status,
      labels: { title: label, preview: `Greet ${label}`, ...labels },
      onSave: onSave ? save : undefined,
    };
  }

  function select(name) {
    if (destroyed || saving || current?.name === name) return;
    if (!names.includes(name)) throw new RangeError(`Unknown art editor subject "${name}"`);
    const subject = livingSubject(name);
    if (!looks.has(name)) {
      const loaded = fixed ? options : options.load?.(name);
      const id = fixedId ?? artIdText(loaded?.id ?? subject.id);
      looks.set(name, { name, saved: { id, tint: loaded?.tint ?? null } });
    }
    if (current) current.draft = controls.dirty ? read() : null;
    current = looks.get(name);
    controls = mountStudio(studio, current.saved.id, {
      ...settings(), view, form: subject.form, tint: current.saved.tint, onChange: reflect,
    });
    if (current.draft) controls.setIdentity(current.draft.id, current.draft.tint);
    else if (!fixed) reflect();
  }

  function chooseId(id) {
    if (destroyed || saving || fixed) return;
    const loaded = id === current.saved.id ? current.saved : options.load?.(current.name, id);
    const matches = loaded?.id === undefined || artIdText(loaded.id) === id;
    controls.setIdentity(id, matches ? loaded?.tint : null);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    controls?.destroy();
    wrapper.remove();
    unwatchArt(root);
  }

  const picker = fixed ? null : artPicker(wrapper, names, select, chooseId, read, () => options.theme);
  wrapper.append(studio);
  clearArt(root);
  root.replaceChildren(wrapper);
  watchArt(root, { destroy });
  try {
    select(initial);
  } catch (error) {
    destroy();
    throw error;
  }
  return {
    get value() { return read(); },
    get dirty() { return controls.dirty; },
    select,
    update(patch) {
      if (destroyed) return;
      options = { ...options, ...patch };
      const changes = settings();
      if (fixed && "tint" in patch) changes.tint = patch.tint;
      controls.update(changes);
    },
    destroy,
  };
}
