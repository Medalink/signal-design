import { mountLibrary } from "../library.js";

async function replayFrames(video) {
  const sheet = new Image();
  sheet.src = new URL("../device-img/route-frames.webp", import.meta.url).href;
  try {
    await sheet.decode();
  } catch {
    const link = document.createElement("a");
    link.textContent = "Download recording";
    link.href = video.querySelector('source[type^="video/mp4"]').src;
    link.download = "network-atlas.mp4";
    video.closest(".sd-device")?.after(link);
    return;
  }
  if (!video.isConnected || video.readyState >= video.HAVE_CURRENT_DATA) return;

  const template = document.querySelector("#devices-replay").content;
  const canvas = template.querySelector("canvas");
  const button = template.querySelector("button");
  const seek = template.querySelector("input");
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  const columns = sheet.naturalWidth / width;
  const count = columns * sheet.naturalHeight / height;
  const fps = 8;
  seek.max = count - 1;
  let timer;
  function draw() {
    const frame = seek.valueAsNumber;
    ctx.drawImage(sheet, (frame % columns) * width, Math.floor(frame / columns) * height, width, height, 0, 0, width, height);
    seek.setAttribute("aria-valuetext", `${(frame / fps).toFixed(1)} of ${count / fps} seconds`);
  }
  function setPlaying(on) {
    clearInterval(timer);
    button.textContent = on ? "Pause" : "Play";
    if (!on) {
      timer = undefined;
      return;
    }
    if (seek.valueAsNumber === count - 1) seek.value = 0;
    draw();
    timer = setInterval(() => {
      if (document.hidden || !canvas.getClientRects().length) return setPlaying(false);
      seek.stepUp();
      draw();
      if (seek.valueAsNumber === count - 1) setPlaying(false);
    }, 1000 / fps);
  }
  seek.addEventListener("input", draw);
  button.addEventListener("click", () => setPlaying(!timer));
  const playing = !video.paused;
  const focused = document.activeElement === video;
  video.pause();
  video.closest(".sd-device").after(template.querySelector("div"));
  video.replaceWith(canvas);
  if (focused) button.focus({ preventScroll: true });
  if (playing) setPlaying(true);
  else draw();
}

function showRecording() {
  const recording = document.querySelector("#devices-laptop template");
  const video = recording.content.querySelector("video");
  let recovery;
  const fallback = () => recovery ??= replayFrames(video);
  video.lastElementChild.addEventListener("error", fallback, { once: true });
  video.addEventListener("error", fallback, { once: true });
  video.addEventListener("waiting", () => setTimeout(() => {
    if (!video.paused && video.readyState < video.HAVE_CURRENT_DATA) fallback();
  }, 2000));
  recording.replaceWith(recording.content);
  mountLibrary();
}

if (document.readyState === "complete") showRecording();
else window.addEventListener("load", showRecording, { once: true });
