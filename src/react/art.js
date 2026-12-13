import { createElement as h, useImperativeHandle, useRef, useSyncExternalStore } from "react";
import { artRects, artSubject, isLiving } from "../js/art/catalog.js";
import { artDataUri, artPose, artSVG } from "../js/art/draw.js";
import { svgDataUri } from "../js/ghost/draw.js";
import { mountArtEditor } from "../js/art/editor.js";
import { useLivingGhost } from "./ghost.js";
import { cx, useIsomorphicLayoutEffect } from "./util.js";

const subscribe = () => () => {};
const client = () => true;
const server = () => false;

function LivingArt({ artId, options, reaction, playerRef, ref, ...props }) {
  const host = useRef(null);
  useImperativeHandle(ref, () => host.current, []);
  useLivingGhost(host, artId, options, playerRef, reaction);
  return h("span", { ...props, ref: host });
}

export function Art({
  name, artId, tone, muted, flip, label, className, style, theme, tint, mode, presence, mood, motion, size,
  follow, paused, reaction, playerRef, ...props
}) {
  const live = useSyncExternalStore(subscribe, client, server);
  const subject = artSubject(name);
  if (!subject) throw new RangeError(`Unknown art piece "${name}"`);
  const attrs = {
    className: cx("sd-art", className),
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
  const id = artId ?? subject.id;
  const options = { theme, tint, mode, presence, motion, follow, paused, size, ...artPose(mood), form: subject.form };
  if (!live) return h("span", attrs, h("img", { alt: "", src: artDataUri(name, { ...options, id }) }));
  return h(LivingArt, { ...attrs, artId: id, options, reaction, playerRef });
}

export function ArtEditor({ name, subjects, load, onChange, onSave, theme, motion, paused, status, labels, ref, ...props }) {
  const host = useRef(null);
  const editor = useRef(null);
  const group = subjects?.join(",");
  const options = { load, onChange, onSave, theme, motion, paused, status, labels };
  useImperativeHandle(ref, () => host.current, []);
  useIsomorphicLayoutEffect(() => {
    const mounted = mountArtEditor(host.current, { ...options, name, subjects });
    editor.current = mounted;
    return () => {
      mounted.destroy();
      editor.current = null;
    };
  }, [group]);
  useIsomorphicLayoutEffect(() => editor.current.update(options));
  useIsomorphicLayoutEffect(() => {
    if (name) editor.current.select(name);
  }, [name]);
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
