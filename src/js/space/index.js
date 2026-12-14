import { gradients, sky } from "./sky.js";

export const SPACE_DEFAULTS = Object.freeze({
  ra: 18, dec: 46, width: 72,
  stars: 100, faint: 85, dust: 38, galaxies: 18, twinkle: 65, drift: 55,
  playing: true,
});

const mounts = new WeakMap();
let sequence = 0;

function settings(current, patch) {
  const next = { ...current };
  for (const key of Object.keys(SPACE_DEFAULTS)) {
    const value = patch[key];
    if (key === "playing") {
      if (typeof value === "boolean") next.playing = value;
    } else if (Number.isFinite(value)) {
      if (key === "ra") next.ra = ((value % 360) + 360) % 360;
      else if (key === "dec") next.dec = Math.max(-90, Math.min(90, value));
      else if (key === "width") next.width = Math.max(40, Math.min(100, value));
      else next[key] = Math.max(0, Math.min(100, value));
    }
  }
  return next;
}

export function mountSpace(host, options = {}) {
  mounts.get(host)?.destroy();
  const id = "sd-sky-" + ++sequence;
  const root = document.createElement("div");
  root.className = "sd-space";
  root.dataset.theme = "ink";
  root.setAttribute("aria-hidden", "true");
  host.prepend(root);
  let state;
  let visible = false;

  function sync() {
    root.dataset.playing = String(state.playing && visible && !document.hidden);
  }

  function update(patch) {
    const next = settings(state ?? SPACE_DEFAULTS, patch);
    if (!state || next.ra !== state.ra || next.dec !== state.dec || next.width !== state.width) {
      const { dust, ...layers } = sky(next, id);
      const view = 'viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice"';
      const map = Object.entries(layers).map(([key, marks]) =>
        `<g data-layer="${key}">${marks}</g>`).join("");
      root.innerHTML = `<svg ${view}>${gradients(id)}${map}</svg><svg ${view} data-layer="dust">${dust}</svg>`;
    }
    state = next;
    for (const layer of root.querySelectorAll("[data-layer]")) {
      const key = layer.dataset.layer;
      const level = key === "twinkle" ? state.stars * state.twinkle / 100 : state[key];
      if (key === "twinkle") layer.style.fillOpacity = .35 * level / 100;
      else layer.style.opacity = level / 100;
      layer.style.display = level === 0 ? "none" : "";
    }
    root.style.setProperty("--sd-space-drift", String(state.drift / 100));
    sync();
  }

  update(options);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(root);
  document.addEventListener("visibilitychange", sync);
  const player = {
    update,
    play: () => update({ playing: true }),
    pause: () => update({ playing: false }),
    destroy() {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      root.remove();
      if (mounts.get(host) === player) mounts.delete(host);
    },
  };
  mounts.set(host, player);
  return player;
}
