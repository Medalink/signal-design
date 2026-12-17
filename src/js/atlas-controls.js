import { icon } from "./icons.js";

export function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function button(label, action, className = "sd-btn sd-btn-sm") {
  const node = element("button", className, label);
  node.type = "button";
  node.onclick = action;
  return node;
}

function iconButton(name, label, action) {
  const node = button("", action, "sd-btn sd-btn-icon sd-btn-sm");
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

function swatch(tone) {
  const node = element("i", "sd-atlas-swatch");
  if (tone) node.style.backgroundColor = "var(--sd-" + tone + ")";
  return node;
}

export function atlasControls(root, views, actions) {
  const picker = element("select", "sd-atlas-picker");
  picker.onchange = () => actions.setView(picker.value);
  for (const view of views) picker.add(new Option(view.label, view.id));
  const preset = element("select", "sd-atlas-preset");
  preset.onchange = () => actions.applyPreset(preset.value);
  const presetField = field("Preset", preset);
  const search = element("input", "sd-atlas-search");
  search.type = "search";
  search.oninput = () => actions.setSearch(search.value);
  search.onkeydown = event => {
    if (event.key === "Enter") actions.openResult();
  };
  const status = element("span", "sd-atlas-status sd-sr-only");
  status.setAttribute("role", "status");
  const searchField = element("div", "sd-atlas-search-field");
  searchField.append(field("Search", search), status);
  const tools = element("div", "sd-atlas-tools");
  function zoomControls() {
    const controls = element("div", "sd-atlas-zoom");
    controls.append(iconButton("minus", "Zoom out", () => actions.zoomBy(1 / 1.6)),
      iconButton("plus", "Zoom in", () => actions.zoomBy(1.6)), iconButton("expand", "Fit all", actions.reset));
    return controls;
  }
  const zoom = zoomControls(), narrowZoom = zoomControls();
  if (views.length > 1) tools.append(field("View", picker));
  tools.append(presetField, searchField, zoom);

  const canvas = element("canvas", "sd-atlas-canvas");
  canvas.setAttribute("role", "application");
  canvas.tabIndex = 0;
  const stage = element("div", "sd-atlas-stage");
  const body = element("div", "sd-atlas-body");
  const inspector = element("div", "sd-atlas-inspector");
  inspector.setAttribute("role", "region");
  inspector.setAttribute("aria-label", "Selected passage");
  const read = button("Read", actions.read);
  const groups = element("div", "sd-atlas-groups");
  const groupKeys = new Map();
  const legend = element("div", "sd-atlas-legend");
  const links = button("Links", actions.toggleLinks);
  const linkCount = element("span", "sd-atlas-count");
  links.append(linkCount);
  const sweep = button("Sweep", actions.sweep);
  const toggles = new Map();
  stage.append(canvas);
  const announcement = element("span", "sd-sr-only");
  announcement.setAttribute("aria-live", "polite");
  body.append(stage, narrowZoom, inspector);
  root.classList.add("sd-atlas");
  root.replaceChildren(tools, body, groups, legend, announcement);

  function populate(index, presets) {
    preset.replaceChildren(...presets.map(item => new Option(item.label, item.id)));
    presetField.hidden = !presets.length;
    groups.replaceChildren();
    groupKeys.clear();
    for (const group of index.groups) {
      const entry = element("span", "sd-atlas-group", group.label);
      const key = swatch();
      groupKeys.set(group.id, key);
      entry.prepend(key);
      groups.append(entry);
    }
    for (const section of index.emptySections) {
      groups.append(element("span", "sd-atlas-group", section.title + " (empty)"));
    }
    toggles.clear();
    for (const layer of index.layers) {
      const toggle = button(layer.label, () => actions.toggleLayer(layer.id));
      toggle.prepend(swatch(layer.tone ?? "chart-" + layer.slot));
      toggle.append(element("span", "sd-atlas-count"));
      toggles.set(layer.id, toggle);
    }
    legend.replaceChildren();
    if (index.links.count) {
      linkCount.textContent = index.links.count.toLocaleString();
      legend.append(links);
    }
  }

  function filters(state, series) {
    preset.value = state.preset ?? "";
    if (search.value !== state.search) search.value = state.search;
    status.textContent = state.search ? state.found.size.toLocaleString() + (state.found.size === 1 ? " match" : " matches") : "";
    links.setAttribute("aria-pressed", String(state.showLinks));
    const buttons = series.map(layer => {
      const toggle = toggles.get(layer.id);
      toggle.setAttribute("aria-pressed", String(state.activeLayers.includes(layer.id)));
      return toggle;
    });
    if (state.marks.length) buttons.push(sweep);
    if (links.parentNode) buttons.push(links);
    const current = document.activeElement;
    legend.replaceChildren(...buttons);
    if (buttons.includes(current)) current.focus({ preventScroll: true });
  }

  function counts(state) {
    for (const [id, toggle] of toggles) {
      const value = state.counts.get(id) ?? 0;
      const count = toggle.lastChild;
      const text = value.toLocaleString();
      if (count.textContent !== text) count.textContent = text;
    }
  }

  function setLabel(label) {
    canvas.setAttribute("aria-label", label + " · " + picker.selectedOptions[0].text);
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
    const first = actions.reference(anchor);
    if (selection.type === "section") return title;
    if (selection.type === "block") return selected.length === sections.get(anchor.sectionId).count ? title : title + " " + anchor.chapter;
    if (selection.type === "span") return selection.label ?? first + " – " + actions.reference(selected.at(-1));
    if (selection.type === "link") {
      const i = selection.linkIndex;
      return first + " → " + actions.reference(units[links.to[i]]);
    }
    return first;
  }

  function inspect(index, focus) {
    texts.clear();
    inspector.replaceChildren();
    inspector.hidden = !focus;
    if (!focus) {
      announcement.textContent = "";
      return;
    }
    function passage(unit) {
      const text = element("span", "sd-atlas-excerpt", actions.textOf(unit));
      texts.set(unit, text);
      return text;
    }
    const heading = element("div", "sd-atlas-heading");
    const title = element("strong", "sd-atlas-title", selectionTitle(index, focus));
    const total = focus.neighbors.length;
    const message = title.textContent + ", " + total.toLocaleString() + (total === 1 ? " linked passage" : " linked passages");
    if (announcement.textContent !== message) announcement.textContent = message;
    heading.append(title, read, iconButton("close", "Clear selection", actions.clear));
    inspector.append(heading, passage(focus.anchor));
    if (!total) return;
    const list = element("div", "sd-atlas-relations");
    inspector.append(element("strong", "sd-atlas-total", "Linked passages (" + total.toLocaleString() + ")"), list);
    let offset = 0;
    const more = button("Show more", () => {
      const first = list.childElementCount;
      append();
      list.children[first]?.focus();
    });
    inspector.append(more);
    function append() {
      const end = Math.min(offset + 8, total);
      for (; offset < end; offset++) {
        const { unit, linkIndex, weight } = focus.neighbors[offset];
        const row = button("", () => actions.follow(unit), "sd-atlas-relation");
        const ref = element("span", "sd-atlas-reference", actions.reference(unit));
        const label = index.links.predicateOf(linkIndex) ?? index.links.labelOf(linkIndex);
        if (label) ref.append(" · ", element("span", "sd-atlas-predicate", label));
        const score = element("span", "sd-atlas-weight", weight.toLocaleString());
        score.title = "Link weight";
        ref.append(element("span", "sd-sr-only", ", weight "), score);
        row.append(ref, passage(unit));
        list.append(row);
      }
      more.hidden = offset === total;
    }
    append();
    inspector.scrollTop = 0;
  }
  function groupColors(colors) {
    for (const [id, key] of groupKeys) key.style.backgroundColor = colors.get(id).css;
  }
  return { canvas, populate, filters, counts, activate, setLabel, inspect, texts, groupColors };
}
