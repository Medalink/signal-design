/**
 * Arc rings (`signal-design/js` arcs) drawn by React: the span carries the state as `data-*` and ARIA, and
 * `mountArcs()` draws the rings inside it. No init() and no `data-sd-arcs`. The name is `label`, or the
 * `arcs.<state>` label; a `progress` with a `value` is a progressbar, every other state a status.
 */
import { createElement as h, useEffect, useRef } from "react";
import { ARC_STATES, mountArcs } from "../js/arcs.js";
import { getLabel } from "../js/labels.js";
import { cx } from "./util.js";

export function Arcs({ state = "wait", lines, cuts, value, active, paused, tone, size = "md", label, className, style, ...props }) {
  const ref = useRef(null);
  useEffect(() => {
    const mount = mountArcs(ref.current);
    return () => mount.destroy();
  }, []);
  const known = ARC_STATES.includes(state) ? state : "wait";
  const measured = known === "progress" && value != null;
  return h("span", {
    ref,
    className: cx("sd-arcs", size !== "md" && `sd-arcs-${size}`, className),
    style,
    "data-state": state,
    "data-value": value,
    "data-active": active,
    "data-lines": lines,
    "data-cuts": cuts,
    "data-paused": paused ? "" : undefined,
    "data-tone": tone,
    role: measured ? "progressbar" : "status",
    "aria-valuenow": measured ? value : undefined,
    "aria-valuemin": measured ? 0 : undefined,
    "aria-valuemax": measured ? 100 : undefined,
    "aria-label": label ?? getLabel(`arcs.${known}`),
    ...props,
  });
}
