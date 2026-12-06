/** A read-only JSON tree on native <details>. State is the data; there is no data-sd-json attribute, so init() never touches it. */
import { createElement as h, useId, useMemo, useState } from "react";
import { copyJsonText, jsonText, jsonTree, onJsonKeydown } from "../js/json.js";
import { cx } from "./util.js";

const keyParts = (node) => (node.key === undefined ? [] : [h("span", { key: "k", className: "sd-json-key" }, node.key), h("span", { key: "c", className: "sd-json-punct" }, ": ")]);

function Node({ node, depth, isOpen }) {
  if (!node.children || node.count === 0) {
    const empty = Boolean(node.children);
    return h(
      "div",
      { className: "sd-json-row" },
      ...keyParts(node),
      h("span", { className: "sd-json-val", "data-type": empty ? "empty" : node.type }, empty ? (node.type === "array" ? "[]" : "{}") : node.text),
    );
  }
  const [open, close] = node.type === "array" ? ["[", "]"] : ["{", "}"];
  return h(
    "details",
    { className: "sd-json-node", open: isOpen(depth) },
    h(
      "summary",
      null,
      ...keyParts(node),
      h("span", { key: "o", className: "sd-json-punct" }, open),
      h("span", { key: "n", className: "sd-json-count" }, node.count),
      h("span", { key: "x", className: "sd-json-punct sd-json-count" }, close),
    ),
    h(
      "div",
      { className: "sd-json-children" },
      node.children.map((child, index) => h(Node, { key: index, node: child, depth: depth + 1, isOpen })),
    ),
  );
}

/**
 * `expandDepth` levels start open (the root is 0). Expand all and Collapse all
 * remount the tree open or closed. `copy` adds the Copy JSON button, which
 * writes the data to the clipboard and calls `onCopied(copied)`.
 */
export function JsonView({
  data,
  expandDepth = 2,
  label = "JSON",
  copy = true,
  expandLabel = "Expand all",
  collapseLabel = "Collapse all",
  copyLabel = "Copy JSON",
  onCopied,
  className,
  ...props
}) {
  const [mode, setMode] = useState({ open: "depth", run: 0 });
  const tree = useMemo(() => jsonTree(data), [data]);
  const labelId = useId();
  const isOpen = (depth) => (mode.open === "depth" ? depth < expandDepth : mode.open === "all");
  const button = (text, onClick) => h("button", { type: "button", className: "sd-btn sd-btn-sm sd-btn-ghost", onClick }, text);
  return h(
    "div",
    { className: cx("sd-json", className), ...props },
    h(
      "div",
      { className: "sd-json-head" },
      h("span", { id: labelId, className: "sd-json-label" }, label),
      button(expandLabel, () => setMode((previous) => ({ open: "all", run: previous.run + 1 }))),
      button(collapseLabel, () => setMode((previous) => ({ open: "none", run: previous.run + 1 }))),
      copy && button(copyLabel, async () => onCopied?.(await copyJsonText(jsonText(data)))),
    ),
    h("div", { className: "sd-json-body", role: "group", "aria-labelledby": labelId, onKeyDown: onJsonKeydown }, h(Node, { key: mode.run, node: tree, depth: 0, isOpen })),
  );
}
