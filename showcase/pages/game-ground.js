import { mountLibrary } from "../library.js";
import { createLivingGround } from "../../src/js/game/ground.js";
import { renderBar } from "../../src/js/game/bar.js";

mountLibrary();

const byId = (id) => document.getElementById(id);
const view = byId("ground-view");
const canvas = byId("ground-canvas");
const glow = byId("ground-glow").getContext("2d");
const fallbackBar = byId("ground-fallback-bar");
const meter = byId("ground-meter");
const caption = byId("ground-caption");
const playButton = byId("ground-play");
const healthInput = byId("ground-hp");
const healthReadout = byId("ground-hp-readout");
const dangerButtons = [...document.querySelectorAll("[data-ground-danger]")];
const stateButtons = [...document.querySelectorAll("[data-ground-state]")];

const MAX_CHARGES = 3;
const LOWEST_HEALTH = 0.04;
const CLICK_DAMAGE = 0.18;
const STATE_SECONDS = 5;
const SLOW_FRAME_MS = 22;
const SLOW_FOR_MS = 2200;
const RESOLUTIONS = [1536, 1024, 768];

const STATES = {
  healthy: { health: 1, says: "The blue pool is your health. It beats like a heart." },
  hurt: { from: 0.8, health: 0.8, every: 1.6, act: () => takeHit(0.5, 0.15), floor: 0.42, says: "Each hit dents the pool from the side it came from. Red takes the space.", calm: "Each hit bites into the pool from the side it came from." },
  critical: { from: 0.3, health: 0.12, says: "The pool is almost gone. Its edge turns pink and the heart races." },
  heal: { from: 0.3, health: 0.3, every: 1.5, act: () => heal(0.3), says: "One big beat pushes the red back.", calm: "One big beat and the pool grows back." },
  shield: { health: 0.62, shield: 0.75, every: 1.6, act: () => takeHit(-0.7, 0.14), says: "The outer line is your shield. Hits remove it first." },
  spend: { health: 0.85, every: 1.3, act: spend, says: "The gold marks are your casts. Each one you use goes dark, then fills again." },
};
const TOUR = Object.keys(STATES);

const reducedQuery = matchMedia("(prefers-reduced-motion: reduce)");
const player = { health: 1, shown: 1, shield: 0, charges: MAX_CHARGES };
const threats = [{ x: 0, y: 5, weight: 2 }, { x: -4, y: 3 }, { x: 4, y: 3 }, { x: 5, y: -1 }];

let ground = null;
let started = false;
let visible = false;
let touring = !reducedQuery.matches;
let danger = 1;
let current = "healthy";
let clock = 0;
let nextAct = Infinity;
let tourEnds = STATE_SECONDS;
let frame = 0;
let lastFrameAt = 0;
let slowFor = 0;
let resolution = 0;

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

function takeHit(angle, damage) {
  const absorbed = Math.min(player.shield, damage);
  player.shield -= absorbed;
  player.health = Math.max(LOWEST_HEALTH, player.health - damage + absorbed);
  ground?.hit({ angle, amount: damage });
}

function heal(amount) {
  player.health = Math.min(1, player.health + amount);
  ground?.heal({ amount });
}

function spend() {
  if (player.charges < 1) return;
  player.charges -= 1;
  ground?.spend({ angle: 0 });
}

function sync() {
  const percent = Math.round(player.health * 100);
  const shieldPercent = Math.round(player.shield * 100);
  const shown = `${percent}/${shieldPercent}/${current}/${touring}/${danger}`;
  if (sync.shown === shown) return;
  sync.shown = shown;
  meter.setAttribute("aria-valuenow", String(percent));
  if (document.activeElement !== healthInput) healthInput.value = String(percent);
  healthReadout.textContent = `${percent}%`;
  playButton.setAttribute("aria-pressed", String(touring));
  for (const button of stateButtons) button.setAttribute("aria-pressed", String(button.dataset.groundState === current));
  for (const button of dangerButtons) button.setAttribute("aria-pressed", String(Number(button.dataset.groundDanger) === danger));
  caption.setAttribute("aria-live", touring ? "off" : "polite");
  const state = STATES[current];
  caption.textContent = (danger ? state?.says : state?.calm ?? state?.says) ?? "Click the pool to be hit from that side.";
  if (started && !ground) renderBar(fallbackBar, { now: percent, max: 100, absorb: shieldPercent }, { format: (n) => `${n}%` });
}

function redraw() {
  if (ground && !frame) draw(1 / 60);
  sync();
}

function showState(name) {
  const { from, health, shield = 0, act } = STATES[name];
  const still = reducedQuery.matches || !ground;
  current = name;
  player.health = health;
  if (from) player.shown = from;
  player.shield = shield;
  player.charges = MAX_CHARGES;
  if (still && act) act();
  nextAct = act && !still ? clock + 0.7 : Infinity;
  tourEnds = clock + STATE_SECONDS;
}

function chooseState(name) {
  touring = false;
  showState(name);
  redraw();
}

function takeControl() {
  touring = false;
  current = null;
  nextAct = Infinity;
}

function actOnTime() {
  if (touring && clock >= tourEnds) showState(TOUR[(TOUR.indexOf(current) + 1) % TOUR.length]);
  if (clock < nextAct) return;
  const { act, every, health, shield, floor = LOWEST_HEALTH } = STATES[current];
  const spent = current === "spend" ? player.charges < 1 : current === "shield" ? player.shield <= 0 : current === "heal" ? player.health >= 1 : player.health <= floor;
  if (spent) {
    player.health = health;
    player.shield = shield ?? 0;
    nextAct = clock + every;
    return;
  }
  act();
  nextAct = clock + every;
}

function draw(dt) {
  clock += dt;
  actOnTime();
  player.shown = reducedQuery.matches ? player.health : player.shown + (player.health - player.shown) * (1 - Math.exp(-dt * 7));
  player.charges = Math.min(MAX_CHARGES, player.charges + dt * 0.3);
  if (!reducedQuery.matches) {
    threats.forEach((threat, i) => {
      const angle = clock * 0.09 + i * 1.7;
      threat.x = Math.sin(angle) * 5;
      threat.y = Math.cos(angle) * 5;
    });
  }
  ground.render({ health: player.shown, shield: player.shield, energy: player.charges / MAX_CHARGES, charges: player.charges, maxCharges: MAX_CHARGES, threats, danger }, clock);
  glow.globalCompositeOperation = "copy";
  glow.drawImage(canvas, 0, 0, glow.canvas.width, glow.canvas.height);
  sync();
}

function easeLoad(intervalMs) {
  slowFor = intervalMs > SLOW_FRAME_MS ? slowFor + Math.min(50, intervalMs) : 0;
  if (slowFor < SLOW_FOR_MS || resolution === RESOLUTIONS.length - 1) return;
  slowFor = 0;
  resolution += 1;
  ground.resize(RESOLUTIONS[resolution]);
}

function loop(now) {
  const intervalMs = lastFrameAt ? now - lastFrameAt : 16;
  lastFrameAt = now;
  frame = requestAnimationFrame(loop);
  easeLoad(intervalMs);
  draw(Math.min(0.05, intervalMs / 1000));
}

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  lastFrameAt = 0;
}

function start() {
  started = true;
  resolution = view.clientWidth * devicePixelRatio > 1000 ? 0 : 1;
  ground = createLivingGround(canvas, { pixelSize: RESOLUTIONS[resolution] });
  if (!ground) {
    touring = false;
    playButton.disabled = true;
    byId("ground-plane").hidden = true;
    byId("ground-fallback").hidden = false;
    meter.hidden = true;
  }
  playButton.disabled ||= reducedQuery.matches;
  showState(current);
  redraw();
}

function runWhileVisible() {
  if (visible && !started) start();
  const run = Boolean(ground) && visible && !document.hidden;
  if (run && !frame) frame = requestAnimationFrame(loop);
  if (!run) stop();
}

playButton.addEventListener("click", () => {
  touring = !touring;
  if (touring) showState(current ?? TOUR[0]);
  redraw();
});

for (const button of stateButtons) button.addEventListener("click", () => chooseState(button.dataset.groundState));

for (const button of dangerButtons) {
  button.addEventListener("click", () => {
    danger = Number(button.dataset.groundDanger);
    redraw();
  });
}

canvas.addEventListener("click", ({ offsetX, offsetY }) => {
  takeControl();
  takeHit(Math.atan2(offsetX - canvas.offsetWidth / 2, canvas.offsetHeight / 2 - offsetY), CLICK_DAMAGE);
  redraw();
});

healthInput.addEventListener("input", () => {
  const next = clamp(Number(healthInput.value) / 100, LOWEST_HEALTH);
  const change = next - player.health;
  takeControl();
  player.health = next;
  if (change > 0.02) ground?.heal({ amount: 0 });
  redraw();
});

reducedQuery.addEventListener("change", () => {
  if (reducedQuery.matches) touring = false;
  playButton.disabled = reducedQuery.matches || !ground;
  redraw();
});

new IntersectionObserver((entries) => {
  visible = entries.at(-1).isIntersecting;
  runWhileVisible();
}, { rootMargin: "100px 0px" }).observe(view);
document.addEventListener("visibilitychange", runWhileVisible);
addEventListener("pageshow", runWhileVisible);
addEventListener("pagehide", ({ persisted }) => {
  stop();
  if (!persisted) ground?.destroy();
});

window.__groundDemo = {
  show: chooseState,
  getState: () => ({ ...player, danger, current, touring, ready: Boolean(ground), running: Boolean(frame), resolution: RESOLUTIONS[resolution] }),
};
