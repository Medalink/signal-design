import { icon } from "../src/js/icons.js";

const stamp = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export function mountVoicePreview(note) {
  const play = note.querySelector(".sd-voice-play");
  const wave = note.querySelector(".sd-voice-wave");
  const time = note.querySelector(".sd-voice-time");
  const speed = note.querySelector(".sd-voice-speed");
  const duration = Number(wave.getAttribute("aria-valuemax"));
  let position = Number(wave.getAttribute("aria-valuenow"));
  let rate = parseFloat(speed.textContent);
  let tick;
  let last;

  const draw = () => {
    const seconds = Math.floor(position);
    wave.style.setProperty("--progress", position / duration);
    wave.setAttribute("aria-valuenow", seconds);
    wave.setAttribute("aria-valuetext", `${stamp(seconds)} of ${stamp(duration)}`);
    const shown = !tick && position === 0 ? duration : seconds;
    time.textContent = stamp(shown);
    time.dateTime = `PT${shown}S`;
  };
  const playing = (on) => {
    clearInterval(tick);
    tick = null;
    if (on) {
      if (position === duration) position = 0;
      last = performance.now();
      tick = setInterval(() => {
        const now = performance.now();
        position = Math.min(duration, position + (now - last) * rate / 1000);
        last = now;
        if (position === duration) playing(false);
        else draw();
      }, 200);
    }
    play.setAttribute("aria-label", on ? "Pause" : "Play");
    play.innerHTML = icon(on ? "pause" : "play");
    note.toggleAttribute("data-playing", on);
    draw();
  };
  const seek = (offset) => {
    position = Math.min(duration, Math.max(0, Math.round(offset)));
    last = performance.now();
    draw();
  };
  const scrub = (event) => {
    const box = wave.getBoundingClientRect();
    seek(duration * (event.clientX - box.left) / box.width);
  };
  wave.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    wave.setPointerCapture(event.pointerId);
    scrub(event);
  });
  wave.addEventListener("pointermove", (event) => {
    if (wave.hasPointerCapture(event.pointerId)) scrub(event);
  });
  wave.addEventListener("keydown", (event) => {
    const next = { Home: 0, End: duration, ArrowLeft: position - 1, ArrowDown: position - 1, ArrowRight: position + 1, ArrowUp: position + 1 };
    if (!Object.hasOwn(next, event.key)) return;
    event.preventDefault();
    seek(next[event.key]);
  });
  play.addEventListener("click", () => playing(!tick));
  speed.addEventListener("click", () => {
    rate = rate === 2 ? 1 : rate + 0.5;
    speed.textContent = `${rate}×`;
    speed.setAttribute("aria-label", `Playback speed ${rate}×`);
  });
  new IntersectionObserver((entries) => {
    if (tick && !entries.at(-1).isIntersecting) playing(false);
  }).observe(note);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && tick) playing(false);
  });
  playing(false);
}
