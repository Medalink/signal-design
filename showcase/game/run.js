import { createEncounter } from "./sim.js";
import { encounterSpec } from "./encounter.js";

const DEFAULT_SEED = 42;
const MAX_DT = 0.08;

function resolveSeed(seed) {
  if (seed !== undefined && seed !== null && seed !== "") return seed;
  if (typeof location === "undefined") return DEFAULT_SEED;
  const raw = new URLSearchParams(location.search).get("seed");
  if (raw === null || raw === "") return DEFAULT_SEED;
  const num = Number(raw);
  return Number.isFinite(num) ? num : DEFAULT_SEED;
}

export function runEncounter({ seed, onFrame } = {}) {
  const encounter = createEncounter(encounterSpec, { seed: resolveSeed(seed) });
  let paused = false;
  let destroyed = false;
  let rafId = 0;
  let lastWall = performance.now();

  function tick(wallNow) {
    rafId = 0;
    if (destroyed || paused || document.hidden) return;
    const dt = Math.min(MAX_DT, Math.max(0, (wallNow - lastWall) / 1000));
    lastWall = wallNow;
    encounter.step(dt);
    onFrame?.(encounter.state, encounter.state.time, dt);
    schedule();
  }

  function schedule() {
    if (destroyed || paused || document.hidden || rafId) return;
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function onVisibilityChange() {
    if (document.hidden) {
      stop();
      return;
    }
    lastWall = performance.now();
    schedule();
  }

  document.addEventListener("visibilitychange", onVisibilityChange);
  schedule();

  return {
    encounter,
    pause() {
      if (paused || destroyed) return;
      paused = true;
      stop();
    },
    resume() {
      if (!paused || destroyed) return;
      paused = false;
      lastWall = performance.now();
      schedule();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    },
  };
}
