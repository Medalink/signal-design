import { mountLibrary } from "../library.js";
import { flashGlow } from "../../src/js/glow.js";
import { gameIcon } from "../../src/js/game/icon.js";
import { renderBar, triggerBarHit } from "../../src/js/game/bar.js";
import { renderSlot } from "../../src/js/game/slot.js";
import { initWindows } from "../../src/js/game/window.js";

mountLibrary();
initWindows();

const SWATCH_GROUPS = [
  { label: "Resource", attr: "data-resource", items: ["health", "mana", "energy", "rage", "focus", "aether", "absorb"] },
  { label: "Reaction", attr: "data-reaction", items: ["friendly", "neutral", "hostile"] },
  { label: "Rarity", attr: "data-rarity", items: ["common", "uncommon", "rare", "epic", "legendary", "mythic"] },
  { label: "School", attr: "data-school", items: ["physical", "fire", "frost", "nature", "shadow", "holy", "blood"] },
];

const swatchHost = document.getElementById("rule-swatches");
const swatchEls = [];

for (const group of SWATCH_GROUPS) {
  const row = document.createElement("div");
  row.className = "grid gap-1.5";
  const label = document.createElement("span");
  label.className = "text-2xs font-medium text-fg-subtle";
  label.textContent = group.label;
  const list = document.createElement("div");
  list.className = "flex flex-wrap gap-2";
  for (const name of group.items) {
    const chip = document.createElement("span");
    chip.className = "inline-flex items-center gap-2 px-2.5 py-1.5 bg-tone-3 text-2xs text-fg";
    chip.setAttribute(group.attr, name);
    const dot = document.createElement("span");
    dot.className = "sd-dot sd-dot-lg";
    dot.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.textContent = name;
    chip.append(dot, text);
    list.append(chip);
    swatchEls.push({ name, chip });
  }
  row.append(label, list);
  swatchHost.append(row);
}

const TOKEN_MAP = [
  ["--sd-game-health", "--sd-success"],
  ["--sd-game-mana", "--sd-accent"],
  ["--sd-game-energy", "--sd-pending"],
  ["--sd-game-rage", "--sd-danger"],
  ["--sd-game-focus", "--sd-warning"],
  ["--sd-game-aether", "--sd-extra"],
  ["--sd-game-plate", "tone-0 at 88%"],
  ["--sd-game-motion-hit", "160ms"],
  ["--sd-game-motion-trail-hold", "240ms"],
  ["--sd-game-motion-trail", "620ms"],
  ["--sd-game-motion-pop", "260ms"],
  ["--sd-game-motion-float", "1100ms"],
  ["--sd-game-motion-pulse", "1000ms"],
  ["--sd-game-motion-travel", "360ms"],
];

const tokenRows = document.getElementById("rule-token-rows");
function paintTokenTable() {
  const styles = getComputedStyle(document.documentElement);
  tokenRows.replaceChildren();
  for (const [token, role] of TOKEN_MAP) {
    const tr = document.createElement("tr");
    const c1 = document.createElement("td");
    c1.className = "whitespace-nowrap";
    const code = document.createElement("code");
    code.textContent = token;
    c1.append(code);
    const c2 = document.createElement("td");
    c2.textContent = role;
    const c3 = document.createElement("td");
    c3.className = "font-data text-2xs text-fg-muted";
    c3.textContent = styles.getPropertyValue(token).trim();
    tr.append(c1, c2, c3);
    tokenRows.append(tr);
  }
}
paintTokenTable();
new MutationObserver(paintTokenTable).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

document.getElementById("rule-radius-slot").prepend(
  Object.assign(document.createElement("template"), { innerHTML: gameIcon(202, "frost") }).content.firstElementChild,
);

const popSlot = document.getElementById("rule-pop-slot");
popSlot.prepend(Object.assign(document.createElement("template"), { innerHTML: gameIcon(505, "holy") }).content.firstElementChild);

const scaleTarget = document.getElementById("rule-scale-target");
const scaleBar = document.getElementById("rule-scale-bar");
document.getElementById("rule-scale-group").addEventListener("change", (e) => {
  if (e.target.name === "rule-scale") {
    scaleTarget.style.setProperty("--sd-game-scale", e.target.value);
  }
});

const motionBar = document.getElementById("rule-motion-bar");
const floatLayer = document.getElementById("rule-float-layer");
const dummy = { now: 9920, max: 12400 };

document.getElementById("btn-rule-hit").addEventListener("click", () => {
  triggerBarHit(motionBar);
});

document.getElementById("btn-rule-trail").addEventListener("click", () => {
  dummy.now = dummy.now > 4200 ? dummy.now - 3100 : 12400;
  renderBar(motionBar, dummy, { hit: dummy.now < 12400 });
});

document.getElementById("btn-rule-pop").addEventListener("click", () => {
  const icon = popSlot.querySelector(".sd-game-icon");
  if (!icon) return;
  const style = getComputedStyle(popSlot);
  const duration = parseFloat(style.getPropertyValue("--sd-game-motion-pop")) || 260;
  const easing = style.getPropertyValue("--sd-game-ease-pop").trim() || "cubic-bezier(0.34, 1.56, 0.64, 1)";
  for (const a of icon.getAnimations()) a.cancel();
  icon.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)", offset: 0.45 }, { transform: "scale(1)" }], { duration, easing });
});

document.getElementById("btn-rule-float").addEventListener("click", () => {
  const node = document.createElement("span");
  node.className = "rule-float-num";
  node.textContent = "-1,482";
  node.addEventListener("animationend", () => node.remove(), { once: true });
  floatLayer.append(node);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) setTimeout(() => node.remove(), 400);
});

const pulseBtn = document.getElementById("btn-rule-pulse");
pulseBtn.addEventListener("click", () => {
  const on = pulseBtn.getAttribute("aria-pressed") === "true";
  pulseBtn.setAttribute("aria-pressed", String(!on));
  dummy.now = on ? 9920 : 1860;
  renderBar(motionBar, dummy, { hit: false });
});

const stateAbility = { id: "rule-st", name: "Cinder Lance", icon: 101, school: "fire", key: "1", cost: { kind: "mana", amount: 240 }, castTime: 1.6, cooldown: 6, charges: 1, gcd: true, range: 30, text: "Sample ability driven only by attributes and custom properties." };
const stateSlot = document.getElementById("rule-state-slot");
const stateAttrs = document.getElementById("rule-state-attrs");
let sCool = false;
let sProc = false;
let sPress = false;
function syncStateSlot() {
  renderSlot(stateSlot, {
    ability: stateAbility,
    cooldown: sCool ? { start: 0, end: 6 } : null,
    gcd: null,
    charges: 1,
    usable: "yes",
    proc: sProc,
    active: sPress,
  }, sCool ? 2.4 : 0);
  stateAttrs.textContent = `data-school="${stateSlot.dataset.school}" data-state="${stateSlot.dataset.state}"${sProc ? " data-proc" : ""} aria-pressed="${stateSlot.getAttribute("aria-pressed")}" --cooldown: ${stateSlot.style.getPropertyValue("--cooldown")}`;
}
document.getElementById("btn-state-cool").addEventListener("click", () => { sCool = !sCool; syncStateSlot(); });
document.getElementById("btn-state-proc").addEventListener("click", () => { sProc = !sProc; syncStateSlot(); });
document.getElementById("btn-state-press").addEventListener("click", () => { sPress = !sPress; syncStateSlot(); });
syncStateSlot();

const writerBar = document.getElementById("rule-writer-bar");
const writerCounts = document.getElementById("rule-writer-counts");
let calls = 0;
let domWrites = 0;
let writerVal = 60;
const obs = new MutationObserver((records) => {
  domWrites += records.length;
  writerCounts.textContent = `calls: ${calls} · dom writes: ${domWrites}`;
});
obs.observe(writerBar, { attributes: true, subtree: true, characterData: true });
function writeEnergy() {
  calls += 1;
  renderBar(writerBar, { now: writerVal, max: 100 });
  writerCounts.textContent = `calls: ${calls} · dom writes: ${domWrites}`;
}
writeEnergy();
document.getElementById("btn-writer-noop").addEventListener("click", writeEnergy);
document.getElementById("btn-writer-step").addEventListener("click", () => {
  writerVal = writerVal >= 90 ? 25 : writerVal + 15;
  writeEnergy();
});

const glowRest = document.getElementById("rule-glow-rest");
const glowProc = document.getElementById("rule-glow-proc");
const glowReady = document.getElementById("rule-glow-ready");
renderSlot(glowRest, { ability: { ...stateAbility, icon: 602, school: "physical", key: "1" }, cooldown: null, gcd: null, charges: 1, usable: "yes", proc: false, active: false }, 0);
renderSlot(glowProc, { ability: { ...stateAbility, icon: 104, school: "fire", key: "2" }, cooldown: null, gcd: null, charges: 1, usable: "yes", proc: true, active: false }, 0);
renderSlot(glowReady, { ability: { ...stateAbility, icon: 202, school: "frost", key: "3" }, cooldown: null, gcd: null, charges: 1, usable: "yes", proc: false, active: false }, 0);
glowReady.append(Object.assign(document.createElement("span"), { className: "sd-glow" }));
glowReady.lastElementChild.setAttribute("aria-hidden", "true");
glowReady.lastElementChild.setAttribute("data-sd-glow", "hover");
document.getElementById("btn-rule-flash").addEventListener("click", () => flashGlow(glowReady));

const tickNum = document.getElementById("rule-tick-num");
const fmt = new Intl.NumberFormat("en-US");
let tickVal = 142880;
let last = performance.now();
let acc = 0;
function loop(t) {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  if (!document.hidden) {
    acc += dt;
    if (acc >= 0.12) {
      acc = 0;
      tickVal += 137;
      tickNum.textContent = fmt.format(tickVal);
      const mana = Math.round(4800 * (0.55 + 0.35 * Math.sin(t / 1200)));
      renderBar(scaleBar, { now: mana, max: 4800 }, { hit: false });
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
