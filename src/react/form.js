/**
 * Fields and controls. `Field` owns the label, hint and error and hands the id
 * and ARIA wiring to the control inside it through context, so the control
 * can be any component that renders one of these.
 */
import { createContext, createElement as h, Fragment, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { cleanWhitespace, findWhitespaceIssues } from "../js/input-hint.js";
import { getLabel } from "../js/labels.js";
import { buttonClass } from "./button.js";
import { autofocus, cx, drawn, mergeRefs } from "./util.js";

const FieldContext = createContext(null);

export function Field({ label, hint, error, aside, required, id, className, children, ...props }) {
  const generated = useId();
  const controlId = id ?? generated;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const wiring = useMemo(
    () => ({ id: controlId, describedBy: errorId ?? hintId, invalid: Boolean(error), required }),
    [controlId, errorId, hintId, error, required],
  );
  return h(
    FieldContext.Provider,
    { value: wiring },
    h(
      "div",
      { className: cx("sd-field", className), "data-invalid": error ? "" : undefined, ...props },
      label && h("label", { className: "sd-field-label", htmlFor: controlId }, label, aside && h("span", { className: "sd-field-aside" }, aside)),
      children,
      hint && h("p", { id: hintId, className: "sd-field-hint" }, hint),
      error && h("p", { id: errorId, className: "sd-field-error" }, error),
    ),
  );
}

/** What a control takes from its Field: an id, the description it points at, invalid and required. */
export function useControl(props) {
  const field = useContext(FieldContext);
  const focus = autofocus(props);
  if (!field) return focus ? { ...props, ...focus } : props;
  const describedBy = cx(props["aria-describedby"], field.describedBy) || undefined;
  return {
    ...props,
    ...focus,
    id: props.id ?? field.id,
    "aria-describedby": describedBy,
    "aria-invalid": props["aria-invalid"] ?? (field.invalid || undefined),
    required: props.required ?? (field.required || undefined),
  };
}

function HintedControl({ tag, control }) {
  const node = useRef(null);
  const hintId = useId();
  const [typed, setTyped] = useState(String(control.value ?? control.defaultValue ?? ""));
  const value = control.value === undefined ? typed : String(control.value);
  const options = { multiline: tag === "textarea" };
  const active = !control.disabled && !control.readOnly;
  const issues = active ? findWhitespaceIssues(value, options) : [];
  useEffect(() => {
    const form = node.current?.form;
    if (!form || control.value !== undefined) return undefined;
    const onReset = () => setTimeout(() => setTyped(node.current?.value ?? ""), 0);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [control.value]);
  const clean = () => {
    const el = node.current;
    if (!el || el.disabled || el.readOnly) return;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, cleanWhitespace(el.value, options));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.focus();
  };
  const setRef = useMemo(() => mergeRefs(node, control.ref), [control.ref]);
  return h(
    Fragment,
    null,
    h(tag, {
      ...control,
      ref: setRef,
      "aria-describedby": cx(control["aria-describedby"], issues.length > 0 && hintId) || undefined,
      onChange: (event) => {
        setTyped(event.target.value);
        control.onChange?.(event);
      },
    }),
    issues.length > 0 &&
      h(
        "div",
        { id: hintId, className: "sd-input-hint", role: "status", "data-tone": "warning" },
        h("span", { className: "sd-input-hint-text" }, getLabel("inputhint.text", { issues: issues.map((issue) => issue.label).join(", ") })),
        h("button", { type: "button", className: buttonClass({ variant: "ghost", size: "sm", className: "sd-input-hint-fix" }), onClick: clean }, getLabel("inputhint.fix")),
      ),
  );
}

function hinted(tag, { whitespaceHint, ...props }) {
  const control = useControl(props);
  return whitespaceHint ? h(HintedControl, { tag, control }) : h(tag, control);
}

export function Input(props) {
  return hinted("input", props);
}

export function Textarea(props) {
  return hinted("textarea", props);
}

export function Select(props) {
  return h("select", useControl(props));
}

function Check({ role, label, description, className, ...props }) {
  const text = drawn(label) || drawn(description);
  return h(
    "label",
    { className: cx("sd-check", !text && "sd-check-bare", className) },
    h("input", { type: "checkbox", role, ...autofocus(props), ...props }),
    text && h("span", { className: "sd-check-text" }, label, drawn(description) && h("span", { className: "sd-check-desc" }, description)),
  );
}

/** A checkbox with its label and optional description, or with just an `aria-label` or `aria-labelledby` and no text. `ref` reaches the input. */
export function Checkbox(props) {
  return h(Check, props);
}

/** A checkbox rendered as a switch (`role="switch"`). */
export function Switch(props) {
  return h(Check, { ...props, role: "switch" });
}

/** A field that names the phrase to type. `onMatchChange` reports whether the value equals `expected` exactly; lock the action on that. */
export function ConfirmInput({ expected, label, value, onValueChange, onMatchChange, id, placeholder, className, onChange, ...props }) {
  const generated = useId();
  const controlId = id ?? generated;
  const [inner, setInner] = useState("");
  const current = value ?? inner;
  const matched = expected !== "" && current === expected;
  const onMatchRef = useRef(onMatchChange);
  onMatchRef.current = onMatchChange;
  useEffect(() => {
    onMatchRef.current?.(matched);
  }, [matched]);
  return h(
    "div",
    { className: cx("sd-field", className) },
    h("label", { className: "sd-field-label", htmlFor: controlId }, label ?? "Type ", h("code", { className: "sd-confirm-phrase" }, expected), label ? null : " to confirm"),
    h("input", {
      autoComplete: "off",
      spellCheck: false,
      ...props,
      id: controlId,
      placeholder,
      value: current,
      onChange: (event) => {
        if (value === undefined) setInner(event.target.value);
        onValueChange?.(event.target.value);
        onChange?.(event);
      },
    }),
  );
}
