/**
 * A row decorator (`signal-design/js` decor) drawn by React: `<Decor>` renders only the canvas, as a child of
 * the element it decorates, and `mountDecor()` draws into it from an effect, on that parent. No init() and no
 * `data-sd-decor` on the element. The props are the engine's options (`kind`, `color`, `text`, `direction`,
 * `tempo`, `density`, `avoid`, `pile`, and for the voice kind `voice`, `group`, `talker`, `highlight`, `strength`,
 * `edge`, `recede`, and `paused`, which holds the last frame and stops drawing); `data-text` is rendered from `text` or the kind's own. The custom color is
 * `--sd-decor-color`, passed through `style`. The canvas takes no `width` or `height`: the engine sizes it.
 * A voice row is fed through the `ref`: `ref.current.level(peak, average)` writes into the row's level history
 * without rendering, so a reading per frame costs React nothing, and `ref.current.quality(quality, fate)` tells it
 * about the link the same way. React never renders `data-sd-talker`: the
 * engine writes it on the row.
 */
import { createElement as h, useEffect, useImperativeHandle, useRef } from "react";
import { decorLevel, decorQuality, decorText, mountDecor } from "../js/decor.js";
import { cx } from "./util.js";

export function Decor({ ref: handle, kind, color, text, direction, tempo, density, avoid, pile, voice, group, talker, highlight, strength, edge, recede, paused, className, style, ...props }) {
  const ref = useRef(null);
  const mount = useRef(null);
  const options = { kind, color, text, direction, tempo, density, avoid, pile, voice, group, talker, highlight, strength, edge, recede, paused };
  useImperativeHandle(
    handle,
    () => ({
      level(peak, average) {
        if (ref.current) decorLevel(ref.current.parentElement, peak, average);
      },
      quality(quality, fate) {
        if (ref.current) decorQuality(ref.current.parentElement, quality, fate);
      },
    }),
    [],
  );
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
  }, [kind, color, text, direction, tempo, density, avoid, pile, voice, group, talker, highlight, strength, edge, recede, paused]);
  return h("canvas", { ref, className: cx("sd-decor", className), style, "aria-hidden": "true", "data-text": decorText(kind, text), ...props });
}
