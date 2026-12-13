import { createElement as h } from "react";
import { Art } from "./art.js";

export function Ghost({ ghostId, size = "xl", ref, ...props }) {
  return h(Art, { ...props, name: "ghost", artId: ghostId, avatarSize: size, playerRef: ref });
}
