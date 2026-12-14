import { decorColor } from "../../src/js/decor.js";
import { mountLibrary } from "../library.js";
import { mountTreeDemo } from "../tree-demo.js";

mountLibrary();

const byId = (id) => document.getElementById(id);
const grid = byId("decor-grid");
const markup = byId("decor-markup").querySelector("code");
const picker = byId("decor-picker");

const settings = { color: "", custom: "warning", text: "", direction: "ltr", tempo: "1", density: "1", avoid: "1", pile: "1" };
const units = { tempo: " x", density: " x", avoid: "", pile: "" };
let shown = "embers";
let picked = null;

function attributesOf(kind) {
  const attrs = { "data-sd-decor": kind };
  if (settings.color) attrs["data-sd-decor-color"] = settings.color;
  if (settings.text) attrs["data-sd-decor-text"] = settings.text;
  if (settings.direction !== "ltr") attrs["data-sd-decor-direction"] = settings.direction;
  if (settings.tempo !== "1") attrs["data-sd-decor-tempo"] = settings.tempo;
  if (settings.density !== "1") attrs["data-sd-decor-density"] = settings.density;
  if (settings.avoid !== "1") attrs["data-sd-decor-avoid"] = settings.avoid;
  if (settings.pile !== "1") attrs["data-sd-decor-pile"] = settings.pile;
  return attrs;
}

const customColor = () => picked ?? `var(--sd-${settings.custom})`;

function paintMarkup() {
  const attrs = Object.entries(attributesOf(shown)).map(([name, value]) => ` ${name}="${value}"`).join("");
  const changed = picked || settings.custom !== "warning";
  const style = changed && ["custom", "radiance"].includes(decorColor(shown, settings.color)) ? ` style="--sd-decor-color: ${customColor()}"` : "";
  markup.textContent = `<a class="sd-sidebar-link" href="#incidents" aria-current="page"${attrs}${style}>incidents</a>`;
}

function write() {
  for (const host of grid.querySelectorAll("[data-sd-decor]")) {
    const kind = host.closest("[data-decor-kind]").dataset.decorKind;
    for (const name of host.getAttributeNames()) if (name.startsWith("data-sd-decor-")) host.removeAttribute(name);
    for (const [name, value] of Object.entries(attributesOf(kind))) host.setAttribute(name, value);
  }
  grid.style.setProperty("--sd-decor-color", customColor());
  paintMarkup();
}

const press = (id, value) => {
  for (const button of byId(id).querySelectorAll("button[value]")) button.setAttribute("aria-pressed", String(button.value === value));
};

function choose(id, apply) {
  byId(id).addEventListener("click", (event) => {
    const button = event.target.closest("button[value]");
    if (!button) return;
    apply(button.value);
    write();
  });
}

function useCustom() {
  if (settings.color === "radiance" || settings.color === "") return;
  settings.color = "custom";
  press("decor-color", "custom");
}

choose("decor-color", (value) => (settings.color = value));
choose("decor-custom", (value) => {
  settings.custom = value;
  picked = null;
  useCustom();
});
choose("decor-text", (value) => (settings.text = value));
choose("decor-direction", (value) => (settings.direction = value));

picker.addEventListener("input", () => {
  picked = picker.value;
  press("decor-custom", "");
  useCustom();
  write();
});

for (const name of ["tempo", "density", "avoid", "pile"]) {
  const input = byId(`decor-${name}`);
  input.addEventListener("input", () => {
    settings[name] = String(Number(input.value));
    byId(`decor-${name}-out`).textContent = `${settings[name]}${units[name]}`;
    write();
  });
}

function carry(from, to) {
  for (const name of from.getAttributeNames()) {
    if (!name.startsWith("data-sd-decor")) continue;
    to.setAttribute(name, from.getAttribute(name));
    from.removeAttribute(name);
  }
}

function follow(root, hostSelector, { inner = null, value = "page" } = {}) {
  const marked = (host) => (inner ? host.querySelector(inner) : host);
  root.addEventListener("click", (event) => {
    const host = event.target.closest(hostSelector);
    if (!host || !root.contains(host)) return;
    event.preventDefault();
    const from = root.querySelector("[data-sd-decor]");
    if (!from || from === host) return;
    for (const other of root.querySelectorAll(hostSelector)) marked(other).removeAttribute("aria-current");
    marked(host).setAttribute("aria-current", value);
    carry(from, host);
  });
}

for (const nav of [...grid.querySelectorAll("[data-decor-kind]"), ...byId("decor-text-grid").querySelectorAll("nav"), byId("decor-count-nav")]) follow(nav, ".sd-sidebar-link");
for (const tile of grid.querySelectorAll("[data-decor-kind]")) {
  tile.addEventListener("click", () => {
    shown = tile.dataset.decorKind;
    paintMarkup();
  });
}
follow(byId("decor-items"), ".sd-item", { value: "true" });
follow(byId("decor-item-rows"), ".sd-item-row", { inner: ".sd-item", value: "true" });
follow(byId("decor-sidenav"), "li > a");

const exitRow = byId("decor-exit-row");
const exitToggle = byId("decor-exit-toggle");
exitToggle.addEventListener("click", () => {
  const on = exitRow.toggleAttribute("data-sd-decor");
  exitToggle.setAttribute("aria-pressed", String(on));
  exitToggle.textContent = on ? "Embers on" : "Embers off";
});

const tree = byId("decor-tree");
mountTreeDemo(tree);
new MutationObserver(() => {
  const selected = tree.querySelector('[role="treeitem"][aria-selected="true"] > .sd-tree-row');
  const current = tree.querySelector("[data-sd-decor]");
  if (selected && current && selected !== current) carry(current, selected);
}).observe(tree, { attributes: true, attributeFilter: ["aria-selected"], subtree: true });

write();
