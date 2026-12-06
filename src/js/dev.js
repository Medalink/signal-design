/**
 * Design inspector for development. Not part of init() or the main entry:
 * import it from "signal-design/dev" and only dev builds pay for it.
 *
 *   const inspector = mountInspector({ open: true });
 *   inspector.scan();     // findings of Signal's page rules, highlighted in place
 *   inspector.dispose();
 */
import { overflow, primaryRule, labelRule, sweep, targetRule, typeRule, TARGET_MIN } from "../../bin/rules.mjs";
import { isKey } from "./hotkeys.js";
import { getFont, setFont, FONTS } from "./font.js";
import { getTheme, setTheme, THEMES } from "./theme.js";

const HIT = "data-sd-inspector-hit";
const IGNORE = "corners shadows type color nav-color primary label hover overflow shift target";
const LIST_LIMIT = 100;

const STYLE = `
.sd-inspector {
  position: fixed;
  right: var(--sd-space-item);
  bottom: var(--sd-space-item);
  z-index: 2147483000;
  display: grid;
  gap: var(--sd-space-item);
  inline-size: min(26rem, calc(100vw - 2 * var(--sd-space-item)));
  max-block-size: calc(100vh - 2 * var(--sd-space-item));
  padding: var(--sd-space-item);
  overflow: auto;
  background: var(--sd-overlay);
  color: var(--sd-fg);
  box-shadow: var(--sd-shadow-3);
  font: 400 14px/1.4 var(--sd-font-sans);
}
.sd-inspector[hidden] { display: none; }
.sd-inspector header, .sd-inspector [role="group"] { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.sd-inspector header { justify-content: space-between; font-weight: 600; }
.sd-inspector [role="group"] > span { flex: 0 0 4rem; color: var(--sd-fg-muted); }
.sd-inspector button {
  min-block-size: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--sd-radius-control);
  background: var(--sd-field-fill);
  box-shadow: var(--sd-shadow-control);
  color: inherit;
  font: 500 14px/1 var(--sd-font-sans);
  cursor: pointer;
}
.sd-inspector button[aria-pressed="true"] { outline: 2px solid var(--sd-fg); outline-offset: -2px; }
.sd-inspector button:focus-visible { outline: 2px solid var(--sd-fg); outline-offset: 2px; }
.sd-inspector [data-inspector-close] { min-inline-size: 28px; padding: 0; font-size: 18px; }
.sd-inspector output { color: var(--sd-fg-muted); }
.sd-inspector ul { display: grid; gap: 4px; max-block-size: 40vh; margin: 0; padding: 0; overflow: auto; list-style: none; }
.sd-inspector li button { inline-size: 100%; block-size: auto; padding: 6px 10px; text-align: start; font: 400 14px/1.4 var(--sd-font-mono); overflow-wrap: anywhere; }
.sd-inspector li b { color: var(--sd-danger); font-weight: 600; }
[${HIT}] { outline: 2px solid var(--sd-danger) !important; outline-offset: -2px; }
`;

let current = null;

const inside = (el, panel) => panel.contains(el);

function label(el) {
  return el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "");
}

function group(name, items) {
  const wrap = document.createElement("div");
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", name);
  const title = document.createElement("span");
  title.textContent = name;
  title.setAttribute("aria-hidden", "true");
  wrap.append(title);
  for (const [key, text, attribute] of items) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute(attribute, key);
    button.textContent = text;
    wrap.append(button);
  }
  return wrap;
}

function button(text, attribute, name) {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute(attribute, "");
  el.textContent = text;
  if (name) el.setAttribute("aria-label", name);
  return el;
}

function build() {
  const style = document.createElement("style");
  style.setAttribute("data-sd-inspector-style", "");
  style.textContent = STYLE;

  const panel = document.createElement("div");
  panel.className = "sd-inspector";
  panel.setAttribute("role", "region");
  panel.setAttribute("aria-label", "Signal inspector");
  panel.setAttribute("data-sd-check-ignore", IGNORE);
  panel.hidden = true;

  const head = document.createElement("header");
  const title = document.createElement("span");
  title.textContent = "Inspector";
  head.append(title, button("×", "data-inspector-close", "Close inspector"));

  const actions = document.createElement("div");
  actions.setAttribute("role", "group");
  actions.setAttribute("aria-label", "Rules");
  actions.append(button("Scan", "data-inspector-scan"), button("Clear", "data-inspector-clear"));

  const summary = document.createElement("output");
  summary.setAttribute("aria-live", "polite");
  const list = document.createElement("ul");
  list.setAttribute("aria-label", "Findings");
  list.hidden = true;

  panel.append(
    head,
    group("Theme", THEMES.map((name) => [name, name, "data-inspector-theme"])),
    group("Font", FONTS.map((name) => [name, name, "data-inspector-font"])),
    actions,
    summary,
    list,
  );
  return { style, panel, summary, list };
}

function collect(panel) {
  const found = [];
  const add = (message, target) => {
    const rule = message.slice(0, message.indexOf(":"));
    for (const element of [].concat(target)) {
      if (element && !inside(element, panel) && element.isConnected) found.push({ rule, message, element });
    }
  };
  const run = (rule) => {
    const pairs = [];
    rule(pairs);
    for (const [message, target] of pairs) add(message, target);
  };
  run(sweep);
  run((elements) => typeRule(undefined, elements));
  run(primaryRule);
  run(labelRule);
  run((elements) => targetRule(TARGET_MIN, elements));
  const nodes = [];
  const over = overflow(nodes);
  for (const node of nodes) add(`overflow: ${label(node)}: sticks out past the window (the page is ${over.px}px wider)`, node);
  return found;
}

/**
 * Mounts the inspector panel, closed unless `open` is set, and returns its
 * handle. Calling it again returns the same handle instead of a second panel.
 */
export function mountInspector({ shortcut = "alt+shift+i", open = false } = {}) {
  if (current) {
    if (open) current.open();
    return current;
  }

  const { style, panel, summary, list } = build();
  document.head.append(style);
  document.body.append(panel);
  let findings = [];
  let opener = null;

  const syncTheme = () => {
    for (const el of panel.querySelectorAll("[data-inspector-theme]")) el.setAttribute("aria-pressed", String(el.dataset.inspectorTheme === getTheme()));
  };
  const syncFont = () => {
    for (const el of panel.querySelectorAll("[data-inspector-font]")) el.setAttribute("aria-pressed", String(el.dataset.inspectorFont === getFont()));
  };

  const clear = () => {
    for (const el of document.querySelectorAll(`[${HIT}]`)) el.removeAttribute(HIT);
    findings = [];
    summary.textContent = "";
    list.replaceChildren();
    list.hidden = true;
  };

  const scan = () => {
    clear();
    const prevPointerEvents = panel.style.pointerEvents;
    panel.style.pointerEvents = "none";
    try {
      findings = collect(panel);
    } finally {
      panel.style.pointerEvents = prevPointerEvents;
    }
    for (const { element } of findings) element.setAttribute(HIT, "");
    const counts = new Map();
    for (const { rule } of findings) counts.set(rule, (counts.get(rule) ?? 0) + 1);
    summary.textContent = findings.length
      ? `${findings.length} ${findings.length === 1 ? "finding" : "findings"}: ${[...counts].map(([rule, n]) => `${rule} ${n}`).join(", ")}`
      : "No findings";
    list.replaceChildren(
      ...findings.slice(0, LIST_LIMIT).map(({ rule, message, element }) => {
        const item = document.createElement("li");
        const go = document.createElement("button");
        go.type = "button";
        const strong = document.createElement("b");
        strong.textContent = rule;
        go.append(strong, ` ${message.slice(rule.length + 1).trim()}`);
        go.addEventListener("click", () => element.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }));
        item.append(go);
        return item;
      }),
    );
    list.hidden = !findings.length;
    return findings.map((finding) => ({ ...finding }));
  };

  const openPanel = () => {
    panel.hidden = false;
    syncTheme();
    syncFont();
  };
  const closePanel = () => {
    panel.hidden = true;
    clear();
  };

  const onClick = (event) => {
    const target = event.target.closest("button");
    if (!target || !panel.contains(target)) return;
    if (target.hasAttribute("data-inspector-theme")) setTheme(target.dataset.inspectorTheme);
    else if (target.hasAttribute("data-inspector-font")) setFont(target.dataset.inspectorFont);
    else if (target.hasAttribute("data-inspector-scan")) scan();
    else if (target.hasAttribute("data-inspector-clear")) clear();
    else if (target.hasAttribute("data-inspector-close")) closePanel();
  };
  const onKey = (event) => {
    if (event.key === "Escape" && !panel.hidden && panel.contains(event.target)) {
      closePanel();
      opener?.focus?.();
      opener = null;
    } else if (isKey(event, shortcut)) {
      event.preventDefault();
      if (panel.hidden) {
        opener = document.activeElement;
        openPanel();
        panel.querySelector("[data-inspector-scan]").focus();
      } else closePanel();
    }
  };

  panel.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  document.addEventListener("sd:theme", syncTheme);
  document.addEventListener("sd:font", syncFont);
  syncTheme();
  syncFont();
  if (open) openPanel();

  const handle = {
    open: openPanel,
    close: closePanel,
    toggle: () => (panel.hidden ? openPanel() : closePanel()),
    scan,
    clear,
    dispose() {
      clear();
      panel.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("sd:theme", syncTheme);
      document.removeEventListener("sd:font", syncFont);
      panel.remove();
      style.remove();
      if (current === handle) current = null;
    },
  };
  current = handle;
  return handle;
}
