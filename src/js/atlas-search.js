const batchLimit = 192;
const sliceMs = 4;
const timeoutMs = 5000;

export function readForSearch(index, start, read, finish) {
  const waiting = new Set();
  let cursor = start, left = index.units.length;
  let timer, frame, deadline, paused;

  function advance() {
    while (left && performance.now() < deadline) {
      const block = index.unitBlock[cursor];
      do {
        const unit = index.units[cursor];
        cursor = (cursor + 1) % index.units.length;
        left--;
        if (read(unit)) waiting.add(unit);
      } while (left && index.unitBlock[cursor] === block && waiting.size < batchLimit && performance.now() < deadline);
      if (waiting.size) {
        paused = performance.now();
        timer = setTimeout(() => {
          waiting.clear();
          resume();
        }, timeoutMs);
        return;
      }
    }
    if (left) frame = requestAnimationFrame(begin);
    else finish();
  }

  function begin() {
    deadline = performance.now() + sliceMs;
    advance();
  }

  function resume() {
    if (performance.now() - paused >= sliceMs) begin();
    else advance();
  }

  frame = requestAnimationFrame(begin);
  return {
    answered(unit) {
      if (waiting.delete(unit) && !waiting.size) {
        clearTimeout(timer);
        resume();
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    },
  };
}
