import { createElement as h, useImperativeHandle, useRef, useSyncExternalStore } from "react";
import { artRects, artSubject, isLiving } from "../js/art/catalog.js";
import { artSVG, drawing } from "../js/art/draw.js";
import { svgDataUri } from "../js/art/svg.js";
import { artAvatarMark, drawingUri } from "../js/art/images.js";
import { mountPlayer } from "../js/art/mount.js";
import { styleKey } from "../js/art/style.js";
import { mountArtEditor } from "../js/art/editor.js";
import { cx, useIsomorphicLayoutEffect } from "./util.js";

const subscribe = () => () => {};
const client = () => true;
const server = () => false;

const detail = { sm: "small", md: "medium", lg: "medium", xl: "large" };

function useLivingArt(host, id, options, ref, reaction) {
  const { size, mode, theme, presence, tint, robot, form, mood, motion, follow, paused = false } = options;
  const player = useRef(null);
  const appearance = styleKey(tint?.style);
  useImperativeHandle(ref, () => ({
    setMood: (mood, emoji) => player.current?.setMood(mood, emoji),
    react: (emoji) => player.current?.react(emoji),
  }), []);
  useIsomorphicLayoutEffect(() => {
    const mounted = mountPlayer(host.current, id, options);
    player.current = mounted;
    return () => {
      mounted.destroy();
      player.current = null;
    };
  }, [id, size, mode, theme, presence, tint?.hue, tint?.tone, appearance, robot, form, motion, follow]);
  useIsomorphicLayoutEffect(() => player.current?.setRestingMood(mood ?? null), [mood]);
  useIsomorphicLayoutEffect(() => player.current?.setPaused(paused), [paused]);
  useIsomorphicLayoutEffect(() => {
    if (reaction) player.current?.setMood(reaction.mood, reaction.emoji);
  }, [reaction]);
}

function LivingArt({ artId, options, reaction, playerRef, ref, ...props }) {
  const host = useRef(null);
  useImperativeHandle(ref, () => host.current, []);
  useLivingArt(host, artId, options, playerRef, reaction);
  return h("span", { ...props, ref: host });
}

export function Art({
  name, artId, tone, muted, flip, label, className, style, theme, tint, mode, presence, mood, motion, size,
  avatarSize, robot, follow, paused, reaction, playerRef, ...props
}) {
  const live = useSyncExternalStore(subscribe, client, server);
  const subject = artSubject(name);
  if (!subject) throw new RangeError(`Unknown art piece "${name}"`);
  const avatar = avatarSize && isLiving(subject);
  const attrs = {
    className: cx(avatar ? `sd-avatar sd-avatar-${avatarSize}` : "sd-art", className),
    ...(avatar && artAvatarMark),
    "data-tone": tone,
    "data-muted": muted ? "" : undefined,
    "data-flip": flip ? "" : undefined,
    role: label ? "img" : undefined,
    "aria-label": label,
    "aria-hidden": label ? undefined : true,
    style,
    ...props,
  };
  if (!isLiving(subject)) {
    if (subject.body) return h("span", attrs, h("img", { alt: "", src: svgDataUri(artSVG(subject, { mood })) }));
    return h("span", { ...attrs, style: { "--sd-art-rows": subject.h, ...style } }, grid(artRects(subject)));
  }
  const [id, options] = drawing(subject, {
    id: artId, theme, tint, mode, presence, motion, follow, paused, size: size ?? detail[avatarSize], mood, robot,
  });
  if (!live) return h("span", attrs, h("img", { alt: "", src: drawingUri(id, options) }));
  return h(LivingArt, { ...attrs, artId: id, options, reaction, playerRef });
}

export function ArtEditor({ name, artId, tint, subjects, load, onChange, onSave, theme, motion, paused, status, labels, ref, ...props }) {
  const host = useRef(null);
  const editor = useRef(null);
  const group = subjects?.join(",");
  const fixedName = artId === undefined ? undefined : name;
  const appearance = styleKey(tint?.style);
  const options = { load, onChange, onSave, theme, motion, paused, status, labels };
  useImperativeHandle(ref, () => host.current, []);
  useIsomorphicLayoutEffect(() => {
    const mounted = mountArtEditor(host.current, { ...options, name, subjects, id: artId, tint });
    editor.current = mounted;
    return () => {
      mounted.destroy();
      editor.current = null;
    };
  }, [group, artId, fixedName]);
  useIsomorphicLayoutEffect(() => {
    if (artId !== undefined) editor.current.update({ tint });
  }, [artId, tint?.hue, tint?.tone, appearance]);
  useIsomorphicLayoutEffect(() => editor.current.update(options));
  useIsomorphicLayoutEffect(() => {
    if (name && artId === undefined) editor.current.select(name);
  }, [name, artId]);
  return h("div", { ...props, ref: host });
}

function grid(art) {
  return h(
    "svg",
    { viewBox: `0 0 ${art.w} ${art.h}`, width: art.w, height: art.h, fill: "currentColor", shapeRendering: "crispEdges", "aria-hidden": true, focusable: false },
    art.layers.map(({ layer, rects }) =>
      h(
        "g",
        { key: layer, className: `sd-art-${layer}` },
        rects.map(({ x, y, width, signal, opacity }) =>
          h("rect", { key: `${x},${y}`, x, y, width, height: 1, className: signal ? "sd-art-signal" : undefined, fillOpacity: !signal && opacity < 1 ? opacity : undefined }),
        ),
      ),
    ),
  );
}
