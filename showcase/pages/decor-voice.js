import { decorLevel, decorMeter } from "../../src/js/index.js";
import { decorColor } from "../../src/js/decor.js";
import { mountLibrary } from "../library.js";

mountLibrary();

const byId = (id) => document.getElementById(id);
const grid = byId("decor-voice-grid");
const markup = byId("decor-voice-markup").querySelector("code");
const picker = byId("decor-voice-picker");
const tint = byId("decor-voice-highlight-picker");
const hosts = [...grid.querySelectorAll("[data-sd-decor]")];
const byPerson = [0, 1, 2].map((who) => hosts.filter((host) => host.dataset.who === String(who)));

const DEFAULTS = { direction: "rtl", tempo: "1", density: "1", recede: "0.75", strength: "0.65", talker: "fill", highlight: "match", edge: "off" };
const OPTIONS = ["color", "text", "direction", "tempo", "density", "recede", "strength", "talker", "highlight", "edge"];
const settings = { color: "", text: "", custom: "warning", ...DEFAULTS };
const units = { tempo: " x", density: " x", recede: "", strength: "" };
let shown = "envelope";
let picked = null;

const customColor = () => picked ?? `var(--sd-${settings.custom})`;

function optionsOf() {
  const options = {};
  if (settings.color) options.color = settings.color;
  if (settings.text) options.text = settings.text;
  for (const name of Object.keys(DEFAULTS)) if (settings[name] !== DEFAULTS[name]) options[name] = settings[name];
  return options;
}

function paintMarkup() {
  const attrs = Object.entries(optionsOf()).map(([name, value]) => ` data-sd-decor-${name}="${value}"`).join("");
  const voice = shown === "envelope" ? "" : ` data-sd-decor-voice="${shown}"`;
  const styles = ["--who: var(--sd-accent)"];
  if ((picked || settings.custom !== "warning") && ["custom", "radiance"].includes(decorColor("voice", settings.color))) styles.push(`--sd-decor-color: ${customColor()}`);
  if (settings.highlight === "custom") styles.push(`--sd-decor-highlight: ${tint.value}`);
  markup.textContent = `<ul data-sd-decor-group="call">\n  <li><button class="sd-roster-row" type="button" style="${styles.join("; ")}" data-sd-decor="voice"${voice}${attrs}>…</button></li>\n</ul>`;
}

function write() {
  for (const host of hosts) {
    for (const name of OPTIONS) host.removeAttribute(`data-sd-decor-${name}`);
    for (const [name, value] of Object.entries(optionsOf())) host.setAttribute(`data-sd-decor-${name}`, value);
  }
  grid.style.setProperty("--sd-decor-color", customColor());
  grid.style.setProperty("--sd-decor-highlight", tint.value);
  paintMarkup();
}

const press = (id, value) => {
  for (const button of byId(id).querySelectorAll("button[value]")) button.setAttribute("aria-pressed", String(button.value === value));
};

function choose(id, apply) {
  byId(id).addEventListener("click", (event) => {
    const button = event.target.closest("button[value]");
    if (!button) return;
    apply(button.value);
    write();
  });
}

function useCustom() {
  if (settings.color === "radiance" || settings.color === "") return;
  settings.color = "custom";
  press("decor-voice-color", "custom");
}

choose("decor-voice-color", (value) => (settings.color = value));
choose("decor-voice-custom", (value) => {
  settings.custom = value;
  picked = null;
  useCustom();
});
choose("decor-voice-text", (value) => (settings.text = value));
choose("decor-voice-direction", (value) => (settings.direction = value));
choose("decor-voice-talker", (value) => (settings.talker = value));
choose("decor-voice-highlight", (value) => (settings.highlight = value));
choose("decor-voice-edge", (value) => (settings.edge = value));

picker.addEventListener("input", () => {
  picked = picker.value;
  press("decor-voice-custom", "");
  useCustom();
  write();
});

tint.addEventListener("input", () => {
  settings.highlight = "custom";
  press("decor-voice-highlight", "custom");
  write();
});

for (const name of Object.keys(units)) {
  const input = byId(`decor-voice-${name}`);
  input.addEventListener("input", () => {
    settings[name] = String(Number(input.value));
    byId(`decor-voice-${name}-out`).textContent = `${settings[name]}${units[name]}`;
    write();
  });
}

for (const tile of grid.querySelectorAll("[data-decor-voice]")) {
  tile.addEventListener("click", () => {
    shown = tile.dataset.decorVoice;
    paintMarkup();
  });
}

const rand = (a, b) => a + Math.random() * (b - a);

class Speaker {
  constructor() {
    this.talking = false;
    this.burst = 0;
    this.gain = 1;
    this.env = 0;
    this.pause = 0;
    this.left = 0;
    this.age = 0;
    this.stress = 1;
    this.syl = 0;
    this.len = 0;
    this.peak = 0;
    this.gap = 0;
  }

  speak() {
    this.pause = 0;
    this.left = 0;
    this.gap = 0;
    this.len = 0;
  }

  step(h) {
    let target = 0;
    if (this.burst > 0) this.burst -= h;
    if (this.talking || this.burst > 0) {
      if (this.pause > 0) this.pause -= h;
      else {
        if (this.left <= 0) {
          this.left = rand(1.1, 3.6);
          this.stress = rand(0.75, 1);
          this.age = 0;
          this.len = 0;
        }
        this.left -= h;
        this.age += h;
        if (this.left <= 0) this.pause = rand(0.3, 1.1);
        if (this.gap > 0) this.gap -= h;
        else {
          this.syl += h;
          if (this.syl >= this.len) {
            this.syl = 0;
            this.len = rand(0.09, 0.24);
            const trail = 1 - 0.35 * Math.min(1, this.age / 3);
            this.peak = this.stress * trail * (Math.random() < 0.3 ? rand(0.75, 1) : rand(0.28, 0.7));
            this.gap = Math.random() < 0.16 ? rand(0.1, 0.22) : Math.random() < 0.3 ? rand(0.03, 0.07) : 0;
          }
          if (this.gap <= 0) target = this.peak * Math.pow(Math.sin((Math.PI * this.syl) / this.len), 0.7);
        }
      }
    }
    target *= 0.72 + 0.28 * Math.random();
    this.env += (target - this.env) * (1 - Math.exp(-h / (target > this.env ? 0.008 : 0.07)));
    return Math.max(this.env * this.gain * (this.talking ? 1 : 0.55), 0.003 + 0.004 * Math.random());
  }
}

const speakers = [new Speaker(), new Speaker(), new Speaker()];
let signal = "conversation";
let floor = -1;
let turn = 0;
let lull = 0.2;
let stopMic = null;

const others = (not) => speakers.map((_, who) => who).filter((who) => who !== not && !(signal === "mic" && who === 0));
const pick = (list) => list[(Math.random() * list.length) | 0];

function interject(not) {
  const other = speakers[pick(others(not))];
  if (!other) return;
  other.speak();
  other.burst = rand(0.3, 0.5);
}

function converse(dt) {
  if (lull > 0) {
    lull -= dt;
    if (lull > 0) return;
    floor = pick(others(floor));
    speakers.forEach((speaker, who) => {
      speaker.talking = who === floor;
    });
    speakers[floor].speak();
    turn = rand(2.5, 6);
    return;
  }
  turn -= dt;
  if (Math.random() < dt * 0.18) interject(floor);
  if (turn <= 0) {
    speakers[floor].talking = false;
    lull = rand(0.25, 0.9);
  }
}

function route() {
  speakers.forEach((speaker, who) => {
    speaker.gain = signal === "quiet" ? 0.3 : 1;
    if (signal === "mic" && who === 0) {
      speaker.talking = false;
      speaker.burst = 0;
    }
  });
}

async function startMic() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const audio = new AudioContext();
  const analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  audio.createMediaStreamSource(stream).connect(analyser);
  const stops = byPerson[0].map((host) => decorMeter(host, analyser));
  stopMic = () => {
    for (const stop of stops) stop();
    for (const track of stream.getTracks()) track.stop();
    audio.close();
    stopMic = null;
  };
}

byId("decor-voice-signal").addEventListener("click", async (event) => {
  const button = event.target.closest("button[value]");
  if (!button || button.disabled) return;
  if (button.value === "mic") {
    if (!stopMic) {
      try {
        await startMic();
      } catch {
        button.textContent = "Microphone blocked";
        button.disabled = true;
        press("decor-voice-signal", signal);
        return;
      }
    }
  } else stopMic?.();
  signal = button.value;
  press("decor-voice-signal", signal);
  route();
});

byId("decor-voice-interject").addEventListener("click", () => {
  const talker = grid.querySelector('[data-sd-talker="active"]');
  interject(talker ? Number(talker.dataset.who) : floor);
});

const STEP = 1 / 120;
let clock = 0;
let last = performance.now();

function feed() {
  speakers.forEach((speaker, who) => {
    if (signal === "mic" && who === 0) return;
    const linear = speaker.step(STEP);
    const average = linear * (0.5 + 0.14 * Math.random());
    for (const host of byPerson[who]) decorLevel(host, linear, average);
  });
}

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (signal !== "silent") {
    converse(dt);
    clock += dt;
    while (clock >= STEP) {
      clock -= STEP;
      feed();
    }
  }
  requestAnimationFrame(tick);
}

write();
requestAnimationFrame(tick);
