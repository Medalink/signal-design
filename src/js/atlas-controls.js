import { icon } from "./icons.js";

export function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function isolated(text) {
  return "\u2068" + text + "\u2069";
}

export function passageLabel(text) {
  const label = document.createElement("bdi");
  label.textContent = text;
  return label;
}

export function setPassageText(node, unit, text, status) {
  const dir = status ? null : unit.dir;
  if (node.textContent === text && node.getAttribute("dir") === dir && node.getAttribute("data-status") === status) return false;
  if (status) node.dataset.status = status;
  else node.removeAttribute("data-status");
  if (status === "host") node.title = text;
  else node.removeAttribute("title");
  if (dir) node.dir = dir;
  else node.removeAttribute("dir");
  node.textContent = text;
  return true;
}

function button(action, className = "sd-btn sd-btn-sm") {
  const node = element("button", className);
  node.type = "button";
  node.onclick = action;
  return node;
}

function iconButton(name, label, action) {
  const node = button(action, "sd-btn sd-btn-icon sd-btn-sm");
  node.innerHTML = icon(name);
  node.title = label;
  node.setAttribute("aria-label", label);
  return node;
}

function field(label, control) {
  const node = element("label", "sd-field");
  node.append(element("span", "sd-field-label", label), control);
  return node;
}

function setOptions(select, options) {
  select.replaceChildren(...options);
  if ("HTMLSelectedContentElement" in window) {
    const value = element("button", "sd-atlas-value");
    value.type = "button";
    value.append(document.createElement("selectedcontent"));
    select.prepend(value);
  }
}

function label(text) {
  const node = element("span", "sd-atlas-label", text);
  node.title = text;
  return node;
}

function swatch(tone) {
  const node = element("i", "sd-atlas-swatch");
  if (tone) node.style.backgroundColor = "var(--sd-" + tone + ")";
  return node;
}

export function atlasControls(root, views, actions) {
  const { t, number } = actions;
  const picker = element("select", "sd-atlas-picker");
  picker.onchange = () => actions.setView(picker.value);
  const preset = element("select", "sd-atlas-preset");
  preset.onchange = () => actions.applyPreset(preset.value);
  const presetField = field("", preset);
  const search = element("input", "sd-atlas-search");
  search.type = "search";
  search.oninput = () => actions.setSearch(search.value);
  search.onkeydown = event => {
    if (event.key === "Enter") actions.openResult();
  };
  const status = element("span", "sd-atlas-status");
  const result = element("span", "sd-sr-only");
  result.setAttribute("role", "status");
  const searchField = element("div", "sd-atlas-search-field");
  const searchLabel = field("", search);
  searchField.append(searchLabel, status, result);
  const tools = element("div", "sd-atlas-tools");
  const zoomButtons = new Map();
  function zoomControls() {
    const controls = element("div", "sd-atlas-zoom");
    function add(icon, key, action) {
      const control = iconButton(icon, "", action);
      zoomButtons.set(control, key);
      controls.append(control);
    }
    add("minus", "zoomOut", () => actions.zoomBy(1 / 1.6));
    add("plus", "zoomIn", () => actions.zoomBy(1.6));
    add("expand", "fit", actions.reset);
    return controls;
  }
  const zoom = zoomControls(), narrowZoom = zoomControls();
  const viewField = field("", picker);
  if (views.length > 1) tools.append(viewField);
  tools.append(presetField, searchField, zoom);

  const canvas = element("canvas", "sd-atlas-canvas");
  canvas.setAttribute("role", "application");
  canvas.tabIndex = 0;
  const stage = element("div", "sd-atlas-stage");
  const body = element("div", "sd-atlas-body");
  const inspector = element("div", "sd-atlas-inspector");
  inspector.setAttribute("role", "region");
  const read = button(actions.read);
  const groups = element("div", "sd-atlas-groups");
  const groupKeys = new Map();
  const legend = element("div", "sd-atlas-legend");
  const links = button(actions.toggleLinks);
  const linkCount = element("span", "sd-atlas-count");
  const sweep = button(actions.sweep);
  const toggles = new Map();
  stage.append(canvas);
  const announcement = element("span", "sd-sr-only");
  announcement.setAttribute("aria-live", "polite");
  body.append(stage, narrowZoom, inspector);
  root.classList.add("sd-atlas");
  root.replaceChildren(tools, body, groups, legend, announcement);

  function translate(index) {
    setOptions(picker, views.map(({ id }) => new Option(t(id), id, false, id === picker.value)));
    viewField.firstChild.textContent = t("view");
    presetField.firstChild.textContent = t("preset");
    searchLabel.firstChild.textContent = t("search");
    for (const [control, key] of zoomButtons) {
      control.title = t(key);
      control.setAttribute("aria-label", control.title);
    }
    inspector.setAttribute("aria-label", t("selectedPassage"));
    read.replaceChildren(label(t("read")));
    sweep.replaceChildren(label(t("sweep")));
    links.replaceChildren(label(t("links")), linkCount);
    linkCount.textContent = number(index.links.count);
    for (const layer of index.layers) {
      toggles.get(layer.id).lastChild.dataset.total = number(layer.hits.length + layer.spans.length);
    }
    index.emptySections.forEach((section, i) => {
      groups.children[index.groups.length + i].replaceChildren(label(t("emptySection", isolated(section.title))));
    });
  }

  function populate(index, presets) {
    setOptions(preset, presets.map(item => new Option(item.label, item.id)));
    presetField.hidden = !presets.length;
    groups.replaceChildren();
    groupKeys.clear();
    for (const group of index.groups) {
      const entry = element("span", "sd-atlas-group");
      const key = swatch();
      groupKeys.set(group.id, key);
      entry.append(key, label(group.label));
      groups.append(entry);
    }
    for (let i = 0; i < index.emptySections.length; i++) groups.append(element("span", "sd-atlas-group"));
    toggles.clear();
    for (const layer of index.layers) {
      const toggle = button(() => actions.toggleLayer(layer.id));
      toggle.append(swatch(layer.tone ?? "chart-" + layer.slot), label(layer.label), element("span", "sd-atlas-count"));
      toggles.set(layer.id, toggle);
    }
    legend.replaceChildren();
    if (index.links.count) legend.append(links);
    translate(index);
  }

  function searchCount({ query, found }, partial) {
    const text = !query ? "" : partial ? t(partial, found.size) : found.size ? t("matches", found.size) : t("noMatches");
    if (status.textContent !== text) {
      status.textContent = text;
      status.title = text;
    }
    const message = partial === "searching" ? "" : text;
    status.setAttribute("aria-hidden", String(!!message));
    if (result.textContent !== message) result.textContent = message;
  }

  function filters(state, series) {
    preset.value = state.preset ?? "";
    preset.title = preset.selectedOptions[0]?.text ?? "";
    if (search.value !== state.search) search.value = state.search;
    links.setAttribute("aria-pressed", String(state.showLinks));
    const buttons = series.map(layer => {
      const toggle = toggles.get(layer.id);
      toggle.setAttribute("aria-pressed", String(state.activeLayers.includes(layer.id)));
      return toggle;
    });
    sweep.disabled = !state.marks.length;
    if (!sweep.disabled || root.hasAttribute("data-fill")) buttons.push(sweep);
    if (links.parentNode) buttons.push(links);
    const current = document.activeElement;
    legend.replaceChildren(...buttons);
    if (buttons.includes(current)) current.focus({ preventScroll: true });
  }

  function counts(state) {
    for (const [id, toggle] of toggles) {
      const value = state.counts.get(id) ?? 0;
      const count = toggle.lastChild;
      const text = number(value);
      if (count.textContent !== text) count.textContent = text;
    }
  }

  function setLabel(label) {
    picker.title = picker.selectedOptions[0].text;
    canvas.setAttribute("aria-label", t("canvas", isolated(label), picker.title));
  }

  function activate(view, instance, pane) {
    picker.value = view.id;
    canvas.toggleAttribute("data-camera", !!instance.camera);
    zoom.hidden = narrowZoom.hidden = !instance.camera;
    read.hidden = !instance.readable;
    stage.replaceChildren(canvas, pane);
  }

  const texts = new Map();
  function selectionTitle({ sections, links, units }, { selection, anchor, units: selected }) {
    const title = sections.get(anchor.sectionId).title;
    const ref = unit => passageLabel(actions.reference(unit));
    if (selection.type === "section") return [passageLabel(title)];
    if (selection.type === "block") {
      const whole = selected.length === sections.get(anchor.sectionId).count;
      return [passageLabel(whole ? title : title + " " + anchor.chapter)];
    }
    if (selection.type === "span") {
      if (selection.label != null) return [passageLabel(selection.label)];
      return [ref(anchor), " – ", ref(selected.at(-1))];
    }
    if (selection.type === "link") return [ref(anchor), root.matches(":dir(rtl)") ? " ← " : " → ", ref(units[links.to[selection.linkIndex]])];
    return [ref(anchor)];
  }

  function inspect(index, focus, translating = false) {
    const limit = translating ? Math.max(8, texts.size - 1) : 8;
    const scrollTop = translating ? inspector.scrollTop : 0;
    texts.clear();
    inspector.replaceChildren();
    inspector.hidden = !focus;
    if (!focus) {
      announcement.textContent = "";
      return;
    }
    function passage(unit, preserveFailure) {
      const text = element("span", "sd-atlas-excerpt");
      function render(content) {
        const status = actions.statusOf(unit);
        setPassageText(text, unit, content, status);
        if (unit !== focus.anchor) return;
        const name = status === "host" ? isolated(actions.reference(unit)) + ", " + content : spokenTitle;
        const message = t("announcement", name, total);
        if (announcement.textContent !== message) announcement.textContent = message;
      }
      render(actions.textOf(unit, preserveFailure));
      texts.set(unit, render);
      return text;
    }
    const heading = element("div", "sd-atlas-heading");
    const title = element("strong", "sd-atlas-title");
    const parts = selectionTitle(index, focus);
    const spokenTitle = parts.map(part => typeof part === "string" ? part : isolated(part.textContent)).join("");
    title.append(...parts);
    title.title = spokenTitle;
    const total = focus.neighbors.length;
    heading.append(title, read, iconButton("close", t("close"), actions.clear));
    inspector.append(heading, passage(focus.anchor, translating));
    if (!total) return;
    const list = element("div", "sd-atlas-relations");
    inspector.append(element("strong", "sd-atlas-total", t("linkedPassages", total)), list);
    let offset = 0;
    const more = button(() => {
      const first = list.childElementCount;
      append();
      list.children[first]?.focus();
    });
    more.append(label(t("showMore")));
    inspector.append(more);
    function append(count = 8, preserveFailure = false) {
      const end = Math.min(offset + count, total);
      for (; offset < end; offset++) {
        const { unit, linkIndex, weight } = focus.neighbors[offset];
        const row = button(() => actions.follow(unit), "sd-atlas-relation");
        const ref = element("span", "sd-atlas-reference");
        ref.append(passageLabel(actions.reference(unit)));
        const label = index.links.predicateOf(linkIndex) ?? index.links.labelOf(linkIndex);
        if (label) ref.append(" · ", element("span", "sd-atlas-predicate", label));
        const score = element("span", "sd-atlas-weight", number(weight));
        score.title = t("weight");
        ref.append(element("span", "sd-sr-only", ", " + score.title + " "), score);
        row.append(ref, passage(unit, preserveFailure));
        list.append(row);
      }
      more.hidden = offset === total;
    }
    append(limit, translating);
    inspector.scrollTop = scrollTop;
  }
  function groupColors(colors) {
    for (const [id, key] of groupKeys) key.style.backgroundColor = colors.get(id).css;
  }
  function focusLink() {
    inspector.querySelector(".sd-atlas-relation")?.focus();
  }
  return { canvas, populate, translate, filters, searchCount, counts, activate, setLabel, inspect, texts, groupColors, focusLink };
}
