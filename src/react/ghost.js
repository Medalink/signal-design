import { createElement as h, useImperativeHandle, useRef } from "react";
import { mountGhost } from "../js/ghost/mount.js";
import { styleKey } from "../js/ghost/style.js";
import { cx, useIsomorphicLayoutEffect } from "./util.js";

const detail = { sm: "small", md: "medium", lg: "medium", xl: "large" };

export function Ghost({
  ghostId, label, size = "xl", mode, theme, presence, tint, robot, mood, motion, follow, paused = false,
  reaction, ref, className, ...props
}) {
  const host = useRef(null);
  const player = useRef(null);
  const appearance = styleKey(tint?.style);
  useImperativeHandle(ref, () => ({
    setMood: (mood, emoji) => player.current?.setMood(mood, emoji),
    react: (emoji) => player.current?.react(emoji),
  }), []);
  useIsomorphicLayoutEffect(() => {
    const mounted = mountGhost(host.current, ghostId, { size: detail[size], mode, theme, presence, tint, robot, mood, motion, follow, paused });
    player.current = mounted;
    return () => {
      mounted.destroy();
      player.current = null;
    };
  }, [ghostId, size, mode, theme, presence, tint?.hue, tint?.tone, appearance, robot, motion, follow]);
  useIsomorphicLayoutEffect(() => player.current?.setRestingMood(mood ?? null), [mood]);
  useIsomorphicLayoutEffect(() => player.current?.setPaused(paused), [paused]);
  useIsomorphicLayoutEffect(() => {
    if (reaction) player.current?.setMood(reaction.mood, reaction.emoji);
  }, [reaction]);
  return h("span", {
    ref: host,
    role: "img",
    "aria-label": label,
    className: cx("sd-avatar", `sd-avatar-${size}`, className),
    ...props,
  });
}
