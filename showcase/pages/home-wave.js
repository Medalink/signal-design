import { icon } from "../../src/js/icons.js";

function sampleLine(line, depth, width) {
  const points = line.points;
  const dots = [];
  let distance = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    for (; distance < length; distance += 6) {
      const x = a.x + (b.x - a.x) * distance / length;
      const y = a.y + (b.y - a.y) * distance / length;
      const angle = Math.PI * x / width;
      dots.push({ x, y, weight: Math.sin(angle), phase: depth * 2 - angle * 2 });
    }
    distance -= length;
  }
  return { dots, depth, opacity: Number(line.getAttribute("opacity")) };
}

export function mountWave() {
  const wave = document.querySelector(".home-wave");
  const still = wave.querySelector("svg");
  const toggle = wave.querySelector("button");
  const canvas = wave.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const quiet = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  const { width, height } = still.viewBox.baseVal;
  const lines = [...still.querySelectorAll("polyline")];
  let rows;
  let visible = false;
  let paused = false;
  let frame = 0;
  let last = 0;
  let elapsed = 0;
  ctx.scale(canvas.width / width, canvas.height / height);

  function draw() {
    const angle = elapsed * 2 * Math.PI / 12000;
    const strength = Math.min(1, elapsed / 1000);
    ctx.clearRect(0, 0, width, height);
    for (const { dots, depth, opacity } of rows) {
      ctx.globalAlpha = opacity;
      ctx.beginPath();
      for (const dot of dots) {
        const phase = angle + dot.phase;
        const shift = 18 * Math.sin(phase) + 5 * Math.cos(phase * 2 + depth * 2);
        ctx.rect(dot.x, dot.y + strength * dot.weight * shift - 1, 2, 2);
      }
      ctx.fill();
    }
  }

  function tick(now) {
    if (last) elapsed += Math.min(50, now - last);
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    toggle.hidden = canvas.hidden = quiet.matches;
    still.toggleAttribute("hidden", !quiet.matches);
    if (quiet.matches || !visible || document.hidden) return;
    ctx.fillStyle = getComputedStyle(wave).color;
    rows ??= lines.map((line, i) => sampleLine(line, i / (lines.length - 1), width));
    draw();
    if (!paused) frame = requestAnimationFrame(tick);
  }

  toggle.addEventListener("click", () => {
    paused = !paused;
    toggle.setAttribute("aria-label", paused ? "Resume wave" : "Pause wave");
    toggle.innerHTML = icon(paused ? "play" : "pause");
    sync();
  });
  quiet.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  document.addEventListener("sd:theme", sync);
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", sync);
  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    sync();
  }).observe(wave);
}
