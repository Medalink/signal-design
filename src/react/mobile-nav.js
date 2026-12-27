/**
 * Mobile navigation bar, chapter/section stepper bar, and grid picker.
 * React owns ARIA state (`aria-current`, `aria-pressed`) with no `init()`.
 */
import { createElement as h } from "react";
import { cx } from "./util.js";

/** Primary bottom navigation bar for phones. */
export function BottomNav({ label, className, ...props }) {
  return h("nav", { "aria-label": label, className: cx("sd-bottom-nav", className), ...props });
}

/** A destination link or action button inside `BottomNav`. */
export function BottomNavItem({ current, pressed, href, type, className, ...props }) {
  const ariaCurrent = current === true ? "page" : current || undefined;
  return h(href ? "a" : "button", {
    href,
    type: href ? undefined : (type ?? "button"),
    "aria-current": ariaCurrent,
    "aria-pressed": pressed,
    className: cx("sd-bottom-nav-item", className),
    ...props,
  });
}

/** Compact previous / current / next bar for chapters, scenes or sections. */
export function StepBar({ label, position = "top", className, ...props }) {
  return h("nav", {
    "aria-label": label,
    className: cx("sd-stepper", position === "bottom" && "sd-stepper-bottom", className),
    ...props,
  });
}

/** Previous or next square button inside `StepBar`. */
export function StepButton({ label, type = "button", className, ...props }) {
  return h("button", {
    type,
    "aria-label": label,
    className: cx("sd-stepper-btn", className),
    ...props,
  });
}

/** Center trigger button inside `StepBar` that opens a picker or drawer. */
export function StepTrigger({ meta, type = "button", className, children, ...props }) {
  return h(
    "button",
    {
      type,
      className: cx("sd-stepper-trigger", className),
      ...props,
    },
    meta !== undefined
      ? h(
          "span",
          { className: "sd-stepper-label" },
          h("span", { className: "sd-stepper-title" }, children),
          h("span", { className: "sd-stepper-meta" }, meta),
        )
      : children,
  );
}

/** Responsive grid of numbered chapter, section or page choices. */
export function PickerGrid({ label, className, ...props }) {
  return h("div", {
    role: "group",
    "aria-label": label,
    className: cx("sd-picker-grid", className),
    ...props,
  });
}

/** One selectable cell inside `PickerGrid`. */
export function PickerCell({ current, pressed, href, type, className, ...props }) {
  return h(href ? "a" : "button", {
    href,
    type: href ? undefined : (type ?? "button"),
    "aria-current": current ? "true" : undefined,
    "aria-pressed": pressed,
    className: cx("sd-picker-cell", className),
    ...props,
  });
}
