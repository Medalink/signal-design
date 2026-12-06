import { getLabel } from "./labels.js";
import { toast } from "./toast.js";

const attempt = (read, fallback) => {
  try {
    return read();
  } catch {
    return fallback;
  }
};

const leaf = (key, type, text, plain) => ({ key, type, text, plain });

function build(value, key, ancestors) {
  switch (typeof value) {
    case "string":
      return leaf(key, "string", JSON.stringify(value), value);
    case "number":
      return leaf(key, "number", String(value), Number.isFinite(value) ? value : null);
    case "boolean":
      return leaf(key, "boolean", String(value), value);
    case "bigint":
      return leaf(key, "number", `${value}n`, `${value}n`);
    case "undefined":
      return leaf(key, "null", "undefined", null);
    case "function":
      return leaf(key, "special", "[Function]", "[Function]");
    case "symbol":
      return leaf(key, "special", String(value), String(value));
  }
  if (value === null) return leaf(key, "null", "null", null);
  if (ancestors.has(value)) return leaf(key, "special", "[Circular]", "[Circular]");
  const json = attempt(() => (typeof value.toJSON === "function" ? value.toJSON() : value), value);
  if (json !== value) return build(json, key, ancestors);
  ancestors.add(value);
  const isArray = Array.isArray(value);
  const keys = attempt(() => (isArray ? [...value.keys()] : Object.keys(value)), []);
  const children = keys.map((name) => {
    const label = isArray ? String(name) : JSON.stringify(name);
    const child = attempt(() => value[name], "[Error]");
    return build(child, label, ancestors);
  });
  ancestors.delete(value);
  return { key, type: isArray ? "array" : "object", children, count: children.length };
}

/** The normalized tree both renderers draw: containers carry `children` and `count`, leaves carry `text`. Never throws. */
export function jsonTree(data) {
  return attempt(() => build(data, undefined, new WeakSet()), leaf(undefined, "special", "[Error]", "[Error]"));
}

function plainOf(node) {
  if (!node.children) return node.plain;
  if (node.type === "array") return node.children.map(plainOf);
  return Object.fromEntries(node.children.map((child) => [JSON.parse(child.key), plainOf(child)]));
}

/** The data as pretty JSON, with circular, function and BigInt values written as the strings the viewer shows. */
export function jsonText(data) {
  return JSON.stringify(plainOf(jsonTree(data)), null, 2) ?? "null";
}

export async function copyJsonText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const visibleSummaries = (body) =>
  [...body.querySelectorAll("summary")].filter((summary) => !summary.parentElement.parentElement.closest("details:not([open])"));

/** Arrow keys walk the visible summaries; Right opens, Left closes or goes to the parent; Home and End jump. */
export function onJsonKeydown(event) {
  const summary = event.target?.closest?.("summary");
  const body = event.currentTarget;
  if (!summary || !body.contains(summary) || event.altKey || event.ctrlKey || event.metaKey) return;
  const node = summary.parentElement;
  const all = visibleSummaries(body);
  const at = all.indexOf(summary);
  let next;
  switch (event.key) {
    case "ArrowDown":
      next = all[at + 1];
      break;
    case "ArrowUp":
      next = all[at - 1];
      break;
    case "Home":
      next = all[0];
      break;
    case "End":
      next = all[all.length - 1];
      break;
    case "ArrowRight":
      if (!node.open) node.open = true;
      else next = node.querySelector(":scope > .sd-json-children > details > summary");
      break;
    case "ArrowLeft": {
      if (node.open) node.open = false;
      else {
        const parent = node.parentElement.closest("details");
        if (parent && body.contains(parent)) next = parent.querySelector(":scope > summary");
      }
      break;
    }
    default:
      return;
  }
  event.preventDefault();
  next?.focus();
}

const part = (className, text) => {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
};

const keyParts = (node) => (node.key === undefined ? [] : [part("sd-json-key", node.key), part("sd-json-punct", ": ")]);

function renderNode(node, depth, expandDepth) {
  if (!node.children || node.count === 0) {
    const row = document.createElement("div");
    row.className = "sd-json-row";
    const value = part("sd-json-val", node.children ? (node.type === "array" ? "[]" : "{}") : node.text);
    value.dataset.type = node.children ? "empty" : node.type;
    row.append(...keyParts(node), value);
    return row;
  }
  const [open, close] = node.type === "array" ? ["[", "]"] : ["{", "}"];
  const details = document.createElement("details");
  details.className = "sd-json-node";
  details.open = depth < expandDepth;
  const summary = document.createElement("summary");
  summary.append(...keyParts(node), part("sd-json-punct", open), part("sd-json-count", String(node.count)), part("sd-json-punct sd-json-count", close));
  const children = document.createElement("div");
  children.className = "sd-json-children";
  for (const child of node.children) children.append(renderNode(child, depth + 1, expandDepth));
  details.append(summary, children);
  return details;
}

/**
 * Draws `data` into `root` as a tree of native <details>. Explicit mount,
 * independent of init(). Presentation only: `set()` replaces the data.
 */
export function mountJson(root, data, { expandDepth = 2, copy = true, label = "JSON" } = {}) {
  let current = data;
  let disposed = false;
  root.classList.add("sd-json");

  const head = document.createElement("div");
  head.className = "sd-json-head";
  const body = document.createElement("div");
  body.className = "sd-json-body";
  body.setAttribute("role", "group");
  body.setAttribute("aria-label", label);

  const button = (text, onClick) => {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "sd-btn sd-btn-sm sd-btn-ghost";
    element.textContent = text;
    element.addEventListener("click", onClick);
    return element;
  };
  const setAll = (open) => {
    if (disposed) return;
    for (const details of body.querySelectorAll("details")) details.open = open;
  };
  const expandAll = () => setAll(true);
  const collapseAll = () => setAll(false);

  head.append(part("sd-json-label", label));
  const actions = [button(getLabel("json.expand"), expandAll), button(getLabel("json.collapse"), collapseAll)];
  if (copy) {
    actions.push(
      button(getLabel("json.copy"), async () => {
        const done = await copyJsonText(jsonText(current));
        toast(getLabel(done ? "copy.done" : "copy.failed"), done ? { tone: "success", timeout: 1400 } : { tone: "danger" });
      }),
    );
  }
  head.append(...actions);

  function render() {
    body.replaceChildren(renderNode(jsonTree(current), 0, expandDepth));
  }

  body.addEventListener("keydown", onJsonKeydown);
  render();
  root.replaceChildren(head, body);

  return {
    set(next) {
      if (disposed) return;
      current = next;
      render();
    },
    expandAll,
    collapseAll,
    dispose() {
      if (disposed) return;
      disposed = true;
      body.removeEventListener("keydown", onJsonKeydown);
      root.replaceChildren();
      root.classList.remove("sd-json");
    },
  };
}
