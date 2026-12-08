/**
 * A row decorator (`signal-design/js` decor) drawn by React: `<Decor>` renders only the canvas, as a child of
 * the element it decorates, and `mountDecor()` draws into it from an effect, on that parent. No init() and no
 * `data-sd-decor` on the element. The props are the engine's options (`kind`, `color`, `text`, `direction`,
 * `tempo`, `density`, `avoid`, `pile`); `data-text` is rendered from `text` or the kind's own. The custom color is
 * `--sd-decor-color`, passed through `style`. The canvas takes no `width` or `height`: the engine sizes it.
 */
import { createElement as h, useEffect, useRef } from "react";
import { decorText, mountDecor } from "../js/decor.js";
import { cx } from "./util.js";

export function Decor({ kind, color, text, direction, tempo, density, avoid, pile, className, style, ...props }) {
  const ref = useRef(null);
  const mount = useRef(null);
  const options = { kind, color, text, direction, tempo, density, avoid, pile };
  useEffect(() => {
    const canvas = ref.current;
    mount.current = mountDecor(canvas.parentElement, { ...options, canvas });
    return () => {
      mount.current.destroy();
      mount.current = null;
    };
  }, []);
  useEffect(() => {
    mount.current?.update(options);
  }, [kind, color, text, direction, tempo, density, avoid, pile]);
  return h("canvas", { ref, className: cx("sd-decor", className), style, "aria-hidden": "true", "data-text": decorText(kind, text), ...props });
}
