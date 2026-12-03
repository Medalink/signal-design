/**
 * How long the transitions now running on `el` still take, in milliseconds;
 * 0 with none (reduced motion, an engine without the API). Loops and other
 * keyframe animations are not counted, so one that never ends holds nothing up.
 *
 * @param {Element | null | undefined} el
 */
export function exitTime(el) {
  if (typeof el?.getAnimations !== "function" || typeof CSSTransition === "undefined") return 0;
  const ends = el.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => Number(a.effect?.getComputedTiming().endTime) - Number(a.currentTime ?? 0));
  return Math.max(0, ...ends.filter(Number.isFinite));
}

/**
 * Plays the exit of a layer the page removes itself (toast, tooltip, hover
 * card): sets `data-leaving`, which the CSS answers with its exit transition,
 * and calls `done` (default: remove the element) once that has had its time.
 * With no transition to wait for it calls `done` at once.
 *
 * @param {HTMLElement} el
 * @param {() => void} [done]
 */
export function leave(el, done = () => el.remove()) {
  el.dataset.leaving = "";
  const wait = exitTime(el);
  if (wait) setTimeout(done, wait);
  else done();
}
