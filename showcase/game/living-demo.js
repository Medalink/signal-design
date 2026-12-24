import { mountLibrary } from "../library.js";

const HANDS_OFF_SECONDS = 6;
const byId = (id) => document.getElementById(id);

/**
 * Runs one living part on its example page.
 *   create(canvas)  makes the part, or null without WebGL2 on a graphics card
 *   step(dt, playing)  advances the demo and returns the state to draw
 *   play(part)      does the next thing on its own, returns the seconds to wait
 *   actions         name -> fn(part), one per [data-living-action] button
 *   tap, hover      fn(part, event) for the pointer; hover(part, null) on leave
 *   describe()      the state in words, for screen readers
 */
export function runLiving({ create, step, play, actions = {}, tap, hover, describe, ready }) {
  mountLibrary();
  const view = byId("living-view");
  const canvas = byId("living-canvas");
  const playButton = byId("living-play");
  const words = byId("living-words");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  let part = null;
  let started = false;
  let visible = false;
  let playing = !reduced.matches;
  let clock = 0;
  let nextPlay = 0.8;
  let nextWords = 0;
  let frame = 0;
  let lastAt = 0;

  function draw(dt) {
    clock += dt;
    if (playing && clock >= nextPlay) nextPlay = clock + play(part);
    part.render(step(dt, playing), clock);
    if (clock < nextWords) return;
    nextWords = clock + 1;
    words.textContent = describe();
  }

  function loop(now) {
    frame = requestAnimationFrame(loop);
    draw(lastAt ? Math.min(0.05, (now - lastAt) / 1000) : 1 / 60);
    lastAt = now;
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastAt = 0;
  }

  function start() {
    started = true;
    part = create(canvas);
    if (part) {
      ready?.(part);
      return;
    }
    canvas.hidden = true;
    byId("living-fallback").hidden = false;
    for (const overlay of document.querySelectorAll(".living-number")) overlay.hidden = true;
    for (const button of document.querySelectorAll("[data-living-action], .living-view button")) button.disabled = true;
    setPlaying(false);
  }

  function runWhileVisible() {
    if (visible && !started) start();
    const run = Boolean(part) && visible && !document.hidden;
    if (run && !frame) frame = requestAnimationFrame(loop);
    if (!run) stop();
  }

  function act(name) {
    if (!part) return;
    nextPlay = Math.max(nextPlay, clock + HANDS_OFF_SECONDS);
    actions[name](part);
  }

  function setPlaying(on) {
    playing = on && !reduced.matches;
    if (playing) nextPlay = clock;
    playButton.setAttribute("aria-pressed", String(playing));
    playButton.disabled = reduced.matches || (started && !part);
  }

  playButton.addEventListener("click", () => setPlaying(!playing));
  reduced.addEventListener("change", () => setPlaying(playing));
  setPlaying(playing);

  for (const button of document.querySelectorAll("[data-living-action]")) {
    button.addEventListener("click", () => act(button.dataset.livingAction));
  }
  if (tap) {
    canvas.addEventListener("click", (event) => {
      if (!part) return;
      nextPlay = Math.max(nextPlay, clock + HANDS_OFF_SECONDS);
      tap(part, event);
    });
  }
  if (hover) {
    view.addEventListener("pointermove", (event) => {
      if (part && event.pointerType !== "touch") hover(part, event);
    });
    view.addEventListener("pointerleave", () => part && hover(part, null));
  }

  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    runWhileVisible();
  }, { rootMargin: "100px 0px" }).observe(view);
  document.addEventListener("visibilitychange", runWhileVisible);
  addEventListener("pageshow", runWhileVisible);
  addEventListener("pagehide", ({ persisted }) => {
    stop();
    if (!persisted) part?.destroy();
  });

  window.__livingDemo = { act, isRunning: () => Boolean(frame), isReady: () => Boolean(part), isPlaying: () => playing };
  return { act };
}

/** Keeps one button over each entry of a part that has been rendered once. */
export function placeOver(part, buttons) {
  new ResizeObserver(() => buttons.forEach((button, i) => {
    const { x, y } = part.place(i);
    button.style.left = `${x * 100}%`;
    button.style.top = `${y * 100}%`;
  })).observe(byId("living-view"));
}

export const percent = (value) => `${Math.round(value * 100)}%`;
export const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function ease(from, to, rate, dt) {
  return to + (from - to) * Math.exp(-rate * dt);
}
