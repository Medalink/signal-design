/**
 * The one animation frame that every decor mount, talker group and level meter
 * shares. A tick runs the meters first (they feed levels), then the talker
 * groups (they settle who is talking from those levels), then the draws, so a
 * draw reads this tick's state. Each phase is a set of `run(raw)` functions, `raw`
 * being the seconds since the last tick (at most 0.05). The frame is requested
 * only while a set holds something, and a run that throws is dropped.
 */
const MAX_STEP = 0.05;

export const feeders = new Set();
export const talkers = new Set();
export const frames = new Set();

const phases = [feeders, talkers, frames];
let handle = 0;
let last = 0;

const busy = () => phases.some((set) => set.size);

function tick(now) {
  handle = 0;
  if (!busy()) {
    last = 0;
    return;
  }
  const raw = last ? Math.min(MAX_STEP, (now - last) / 1000) : 0;
  last = now;
  for (const set of phases) {
    for (const run of set) {
      try {
        run(raw);
      } catch (error) {
        set.delete(run);
        reportError(error);
      }
    }
  }
  schedule();
}

export function schedule() {
  if (!handle && busy()) handle = requestAnimationFrame(tick);
}

export function stopIfIdle() {
  if (busy() || !handle) return;
  cancelAnimationFrame(handle);
  handle = 0;
  last = 0;
}
