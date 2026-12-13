import { createElement as h } from "react";
import { ArtEditor } from "./art.js";

export function GhostEditor({ ghostId, onChange, onSave, ...props }) {
  return h(ArtEditor, {
    ...props, name: "ghost", artId: ghostId,
    onChange: onChange && (({ tint }) => onChange(tint)),
    onSave: onSave && (({ tint }) => onSave(tint)),
  });
}
