import { createElement as h, useImperativeHandle, useRef } from "react";
import { mountGhostEditor } from "../js/ghost/editor.js";
import { styleKey } from "../js/ghost/style.js";
import { useIsomorphicLayoutEffect } from "./util.js";

export function GhostEditor({ ghostId, tint, theme, motion, paused, labels, status, onChange, onSave, ref, ...props }) {
  const host = useRef(null);
  const editor = useRef(null);
  useImperativeHandle(ref, () => host.current, []);
  const appearance = styleKey(tint?.style);
  const options = { theme, motion, paused, labels, status, onChange, onSave };
  useIsomorphicLayoutEffect(() => {
    const mounted = mountGhostEditor(host.current, ghostId, { ...options, tint });
    editor.current = mounted;
    return () => {
      mounted.destroy();
      editor.current = null;
    };
  }, [ghostId]);
  useIsomorphicLayoutEffect(() => editor.current.update({ tint }), [tint?.hue, tint?.tone, appearance]);
  useIsomorphicLayoutEffect(() => editor.current.update(options));
  return h("div", { ...props, ref: host });
}
