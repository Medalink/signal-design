export function atlasLayer(schedule, reduced) {
  let bitmap, ctx, pass, key, version;
  let width, height, ratio, deadline;
  let used = false;
  function flushDeferredStrokes() {
    ctx.getImageData(0, 0, 1, 1);
  }
  function cancel() {
    pass?.return?.();
    pass = ctx = bitmap = null;
  }
  return {
    begin(w, h, dpr, revision) {
      if (width !== w || height !== h || ratio !== dpr || version !== revision) cancel();
      width = w;
      height = h;
      ratio = dpr;
      version = revision;
      deadline = performance.now() + 8;
      used = false;
    },
    layer(next, draw) {
      used = true;
      if (!bitmap || next !== key) {
        cancel();
        key = next;
        bitmap = document.createElement("canvas");
        bitmap.width = Math.round(width * ratio);
        bitmap.height = Math.round(height * ratio);
        ctx = bitmap.getContext("2d", { willReadFrequently: true });
        ctx.direction = "ltr";
        ctx.scale(ratio, ratio);
        pass = draw(ctx);
      }
      if (pass) {
        let chunks = 0;
        do {
          if (pass.next().done) {
            pass = null;
            break;
          }
          if (++chunks % 8 === 0) flushDeferredStrokes();
        } while (performance.now() < deadline - 1);
        if (pass) schedule();
      }
      return pass && reduced.matches ? null : bitmap;
    },
    end() {
      if (!used && pass) cancel();
    },
    cancel,
  };
}
