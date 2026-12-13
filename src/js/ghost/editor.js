import { button, editorControls, element, group } from "./editor-controls.js";
import { editorLabels } from "./editor-labels.js";
import { compactTint, editorLook, shuffleLook } from "./editor-tint.js";
import { ghostDefaults } from "./images.js";
import { clearGhost, mountGhost, reducedMotion, themeOf, unwatchGhost, watchGhost } from "./mount.js";
import { allowedMotion, readTint, sameTint } from "./style.js";

const reactions = [
  ["❤️", "heart"], ["😂", "laugh"], ["😍", "love"], ["😮", "surprise"], ["😢", "tear"], ["👋", "greet"],
  ["🔥", "fire"], ["⭐", "star"], ["💀", "skull"], ["😡", "angry"], ["👍", "thumb"], ["🎉", "celebrate"],
];

export function mountGhostEditor(el, id, options = {}) {
  let defaults = ghostDefaults(id);
  clearGhost(el);
  const originalId = options.resetId ?? id;
  let baselineId = id;
  const normalize = (tint, base = defaults) => compactTint(base, editorLook(base, readTint(tint)));
  let baseline = normalize(options.tint);
  let draft = baseline;
  let look = editorLook(defaults, draft);
  let labels = { ...editorLabels, ...options.labels };
  let visible = typeof IntersectionObserver === "undefined";
  const view = options.view ?? {};
  let saving = false;
  let saved = false;
  let error = "";
  let destroyed = false;
  let player;
  let drawing;
  let controls;
  const dirty = () => id !== baselineId || !sameTint(draft, baseline);
  const root = element("div", "sd-ghost-editor");
  const fieldset = element("fieldset", "sd-ghost-studio");
  const preview = element("span");
  preview.setAttribute("aria-hidden", "true");
  const greet = button("sd-ghost-greet", preview, () => player.setMood("greet"));
  const emojis = group("sd-ghost-reactions", labels.reactions);
  const size = button("sd-btn sd-btn-ghost sd-btn-sm", "", () => {
    view.small = !view.small;
    sync();
  });
  const pause = button("sd-btn sd-btn-ghost sd-btn-sm", "", () => {
    view.paused = !view.paused;
    sync();
  });
  const limited = element("span", "sd-ghost-value");
  const tools = element("div", "sd-ghost-tools", emojis, element("div", "sd-ghost-buttons", size, pause), limited);
  const stage = element("div", "sd-ghost-stage", greet, tools);
  const shuffle = button("sd-btn sd-btn-sm", "", () => change(shuffleLook(look)));
  const reset = button("sd-btn sd-btn-ghost sd-btn-sm", "", () => edit(null, originalId));
  const undo = button("sd-btn sd-btn-ghost sd-btn-sm", "", () => edit(baseline, baselineId));
  const submit = button("sd-btn sd-btn-primary sd-btn-sm", "", save);
  const status = element("span", "sd-ghost-value");
  status.setAttribute("role", "status");
  const alert = element("div", "sd-ghost-error");
  alert.setAttribute("role", "alert");
  const actions = element("div", "sd-ghost-actions", shuffle, reset, status, undo, submit);
  fieldset.append(stage);
  root.append(fieldset, actions, alert);
  el.replaceChildren(root);

  function build() {
    fieldset.setAttribute("aria-label", labels.title);
    greet.setAttribute("aria-label", labels.preview);
    emojis.setAttribute("aria-label", labels.reactions);
    emojis.replaceChildren(...reactions.map(([emoji, key]) => {
      const choice = button("sd-btn sd-btn-ghost sd-ghost-reaction", emoji, () => {
        if (key === "greet") player.setMood("greet");
        else player.react(emoji);
      });
      choice.title = labels[key];
      choice.setAttribute("aria-label", labels[key]);
      return choice;
    }));
    limited.textContent = labels.limitedMotion;
    shuffle.textContent = labels.shuffle;
    reset.textContent = labels.reset;
    undo.textContent = labels.undo;
    controls?.root.remove();
    controls = editorControls(id, labels, change, view, options.form);
    fieldset.append(controls.root);
  }

  function sync(onScreen = visible) {
    visible = onScreen;
    const { small = false, paused = false } = view;
    const theme = themeOf(el, options.theme);
    const tier = reducedMotion() ? "still" : options.motion ?? "full";
    const motion = allowedMotion(tier, look.style);
    const quiet = paused || !!options.paused;
    const still = motion === "still";
    if (!drawing || drawing.look !== look || drawing.theme !== theme || drawing.small !== small || drawing.tier !== tier) {
      preview.className = small ? "sd-avatar sd-avatar-md" : "sd-avatar sd-avatar-xl";
      player = mountGhost(preview, id, {
        tint: draft, theme, motion: tier, paused: quiet, follow: !small, size: small ? "medium" : "large", form: options.form,
      });
      drawing = { look, theme, small, tier };
    } else {
      player.setPaused(quiet);
    }
    greet.disabled = still || quiet;
    emojis.hidden = still;
    for (const reaction of emojis.children) reaction.disabled = quiet;
    size.textContent = small ? labels.fullSize : labels.chatSize;
    pause.hidden = still;
    pause.textContent = paused ? labels.play : labels.pause;
    limited.hidden = tier !== "still";
    controls.update(look, theme, motion === "full" && !quiet && visible && !document.hidden);
    actionsState();
  }

  function actionsState() {
    fieldset.disabled = saving;
    shuffle.disabled = saving;
    reset.disabled = saving || (id === originalId && !draft);
    undo.disabled = saving || !dirty();
    submit.hidden = !options.onSave;
    submit.disabled = saving || !dirty();
    submit.setAttribute("aria-busy", String(saving));
    submit.textContent = saving ? labels.saving : labels.save;
    const message = saved ? labels.saved : options.status ?? "";
    if (status.textContent !== message) status.textContent = message;
    if (alert.textContent !== error) alert.textContent = error;
  }

  function change(next, greetOnChange = false) {
    edit(compactTint(defaults, next));
    if (greetOnChange && !destroyed) player.setMood("greet");
  }

  function edit(tint, nextId = id) {
    if (saving || destroyed || (id === nextId && sameTint(tint, draft))) return;
    if (nextId !== id) {
      defaults = ghostDefaults(nextId);
      id = nextId;
      build();
    }
    error = "";
    saved = false;
    draft = tint;
    look = editorLook(defaults, draft);
    sync();
    options.onChange?.(structuredClone(draft));
  }

  async function save() {
    if (!options.onSave || destroyed || saving || !dirty()) return;
    const previous = baseline;
    saving = true;
    error = "";
    actionsState();
    try {
      await options.onSave(structuredClone(draft));
      if (destroyed || (baseline !== previous && dirty())) return;
      baselineId = id;
      baseline = draft;
      saved = true;
    } catch (reason) {
      error = reason instanceof Error && reason.message ? reason.message : labels.couldNotSave;
    } finally {
      saving = false;
      if (!destroyed) actionsState();
    }
  }

  function update(patch) {
    if (destroyed) return;
    const next = { ...options, ...patch };
    const received = "tint" in patch ? normalize(patch.tint, baselineId === id ? defaults : ghostDefaults(baselineId)) : baseline;
    if (!sameTint(received, baseline)) {
      const follow = !dirty();
      baseline = received;
      if (follow) {
        draft = baseline;
        look = editorLook(defaults, draft);
      }
      saved = false;
      error = "";
    }
    if (next.labels !== options.labels) {
      const words = { ...editorLabels, ...next.labels };
      const changes = Object.keys(editorLabels).filter((key) => labels[key] !== words[key]);
      if (changes.length) {
        labels = words;
        if (changes.some((key) => typeof editorLabels[key] !== "function")) build();
        else controls.reformat(labels);
      }
    }
    options = next;
    sync();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    unwatchGhost(el);
    player.destroy();
    root.remove();
  }

  build();
  watchGhost(el, { sync, destroy });
  return {
    get id() { return id; },
    setIdentity(nextId, tint = null) {
      edit(tint && normalize(tint, nextId === id ? defaults : ghostDefaults(nextId)), nextId);
    },
    get tint() { return structuredClone(draft); },
    get dirty() { return dirty(); },
    update,
    destroy,
  };
}
