/**
 * Hidden-character hint for text fields.
 *
 *   <input data-sd-input-hint="whitespace">
 *
 * Under the field, a warning names the leading or trailing spaces, tabs,
 * line breaks and invisible characters in its value, with a Clean button.
 */
import { getLabel } from "./labels.js";

export const WHITESPACE_RULES = Object.freeze([
  { id: "nbsp", pattern: /[\u00A0\u1680\u2000-\u200A\u2007\u202F\u205F\u3000]/g, replace: " " },
  { id: "zero-width", pattern: /[\u200B\u2060\uFEFF]|^[\u200C\u200D]+|[\u200C\u200D]+$/g, replace: "" },
  { id: "separator", pattern: /[\u2028\u2029]/g, replace: " " },
  { id: "tab", pattern: /\t/g, replace: " ", singleLine: true },
  { id: "newline", pattern: /[\r\n\v\f]/g, replace: " ", singleLine: true },
  { id: "leading", pattern: /^ +/, replace: "" },
  { id: "trailing", pattern: / +$/, replace: "" },
]);

const rulesFor = (multiline) => WHITESPACE_RULES.filter((rule) => !(multiline && rule.singleLine));
const matches = (rule, value) => value.search(rule.pattern) >= 0;

export function findWhitespaceIssues(value, { multiline = false } = {}) {
  const text = String(value ?? "");
  return rulesFor(multiline)
    .filter((rule) => matches(rule, text))
    .map(({ id }) => ({ id, label: getLabel(`inputhint.${id}`) }));
}

export function cleanWhitespace(value, { multiline = false } = {}) {
  const rules = rulesFor(multiline);
  let text = String(value ?? "");
  for (let i = 0; i < 4; i++) {
    const next = rules.reduce((cur, rule) => cur.replace(rule.pattern, rule.replace), text);
    if (next === text) break;
    text = next;
  }
  return text;
}

const SELECTOR = "input[data-sd-input-hint], textarea[data-sd-input-hint]";
const TEXT_TYPES = new Set(["text", "search", "url", "tel", "email", "password"]);
const hints = new WeakMap();
const owners = new WeakMap();
let serial = 0;

function fieldOf(target) {
  const input = target?.closest?.(SELECTOR);
  if (!input) return null;
  const mode = input.getAttribute("data-sd-input-hint");
  if (mode !== "" && mode !== "whitespace") return null;
  if (input.tagName === "INPUT" && !TEXT_TYPES.has(input.type)) return null;
  if (input.disabled || input.readOnly) return null;
  return input;
}

const optionsOf = (input) => ({ multiline: input.tagName === "TEXTAREA" });

function describedBy(input) {
  return (input.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
}

function setDescribed(input, id, on) {
  const ids = describedBy(input).filter((token) => token !== id);
  if (on) ids.push(id);
  if (ids.length) input.setAttribute("aria-describedby", ids.join(" "));
  else input.removeAttribute("aria-describedby");
}

function buildHint(input) {
  const hint = document.createElement("div");
  hint.className = "sd-input-hint";
  hint.id = `sd-input-hint-${++serial}`;
  hint.setAttribute("role", "status");
  hint.dataset.tone = "warning";
  const text = document.createElement("span");
  text.className = "sd-input-hint-text";
  const fix = document.createElement("button");
  fix.type = "button";
  fix.className = "sd-btn sd-btn-ghost sd-btn-sm sd-input-hint-fix";
  fix.textContent = getLabel("inputhint.fix");
  hint.append(text, fix);
  const anchor = input.parentElement?.classList.contains("sd-input-group") ? input.parentElement : input;
  anchor.after(hint);
  hints.set(input, hint);
  owners.set(hint, input);
  return hint;
}

function removeHint(input) {
  const hint = hints.get(input);
  if (!hint) return;
  setDescribed(input, hint.id, false);
  hint.remove();
  hints.delete(input);
  owners.delete(hint);
}

function sync(input) {
  if (input.disabled || input.readOnly) return removeHint(input);
  const issues = findWhitespaceIssues(input.value, optionsOf(input));
  if (!issues.length) return removeHint(input);
  const existing = hints.get(input);
  if (existing && !existing.isConnected) removeHint(input);
  const hint = hints.get(input) ?? buildHint(input);
  hint.querySelector(".sd-input-hint-text").textContent = getLabel("inputhint.text", { issues: issues.map((issue) => issue.label).join(", ") });
  hint.querySelector(".sd-input-hint-fix").textContent = getLabel("inputhint.fix");
  setDescribed(input, hint.id, true);
}

export function onInputHintInput(event) {
  const input = fieldOf(event.target);
  if (input) sync(input);
}

export function onInputHintReset(event) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  setTimeout(() => {
    for (const input of form.querySelectorAll(SELECTOR)) {
      if (fieldOf(input)) sync(input);
      else removeHint(input);
    }
  }, 0);
}

export function onInputHintClick(event) {
  const fix = event.target.closest?.(".sd-input-hint-fix");
  const input = fix && owners.get(fix.closest(".sd-input-hint"));
  if (!input || input.disabled || input.readOnly) return;
  input.value = cleanWhitespace(input.value, optionsOf(input));
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  sync(input);
  input.focus();
}

export function initInputHints(root = document) {
  for (const input of root.querySelectorAll(SELECTOR)) if (fieldOf(input)) sync(input);
}
