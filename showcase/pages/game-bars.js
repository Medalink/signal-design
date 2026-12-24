import { mountLibrary } from "../library.js";
import { renderBar } from "../../src/js/game/bar.js";

mountLibrary();

const numFmt = new Intl.NumberFormat("en-US");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let paused = false;
const heroBar = document.getElementById("bar-hero-hp");
const heroStatus = document.getElementById("bar-hero-status");
const hero = { now: 9920, max: 12400, absorb: 0, incoming: 1200 };

function syncHero(opts) {
  renderBar(heroBar, hero, opts);
  const ratio = hero.now / hero.max;
  if (ratio <= 0.2) {
    heroStatus.textContent = "Critical";
    heroStatus.dataset.tone = "danger";
  } else if (ratio <= 0.35) {
    heroStatus.textContent = "Low";
    heroStatus.dataset.tone = "warning";
  } else {
    heroStatus.textContent = "Steady";
    heroStatus.dataset.tone = "success";
  }
}

document.getElementById("btn-bar-hit").addEventListener("click", () => {
  let dmg = 2600;
  if (hero.absorb > 0) {
    const taken = Math.min(hero.absorb, dmg);
    hero.absorb -= taken;
    dmg -= taken;
  }
  hero.now = clamp(hero.now - dmg, 600, hero.max);
  syncHero({ hit: true });
});

document.getElementById("btn-bar-heal").addEventListener("click", () => {
  hero.now = clamp(hero.now + 3100, 0, hero.max);
  hero.incoming = 0;
  syncHero({ hit: false });
});

document.getElementById("btn-bar-shield").addEventListener("click", () => {
  hero.absorb = clamp(hero.absorb + 2800, 0, 5000);
  syncHero();
});

const pauseBtn = document.getElementById("btn-bar-pause");
pauseBtn.addEventListener("click", () => {
  paused = !paused;
  pauseBtn.setAttribute("aria-pressed", String(paused));
  pauseBtn.textContent = paused ? "Resume" : "Pause";
});

const resources = [
  { el: document.getElementById("bar-res-health"), now: 10540, max: 12400, phase: 0 },
  { el: document.getElementById("bar-res-mana"), now: 3600, max: 4800, phase: 1.1 },
  { el: document.getElementById("bar-res-energy"), now: 72, max: 100, phase: 2.3 },
  { el: document.getElementById("bar-res-rage"), now: 48, max: 100, phase: 3.2 },
  { el: document.getElementById("bar-res-focus"), now: 86, max: 120, phase: 4.5 },
  { el: document.getElementById("bar-res-aether"), now: 410, max: 600, phase: 5.1 },
];

const reactions = [
  { el: document.getElementById("bar-react-friendly"), max: 8200, base: 0.85, amp: 0.12, speed: 0.7 },
  { el: document.getElementById("bar-react-neutral"), max: 5400, base: 0.62, amp: 0.2, speed: 0.5 },
  { el: document.getElementById("bar-react-hostile"), max: 18500, base: 0.58, amp: 0.28, speed: 0.9 },
  { el: document.getElementById("bar-react-plain"), max: 100, base: 0.52, amp: 0.34, speed: 0.65 },
];

const ovPartialEl = document.getElementById("bar-ov-partial");
const ovFullEl = document.getElementById("bar-ov-full");
const ovPartial = { now: 6820, max: 12400, absorb: 2728, incoming: 1984 };
const ovFull = { now: 12400, max: 12400, absorb: 3472, incoming: 0 };

document.getElementById("btn-ov-shield").addEventListener("click", () => {
  ovPartial.absorb = clamp(ovPartial.absorb + 2200, 0, 5600);
  ovFull.absorb = clamp(ovFull.absorb + 1800, 0, 5600);
  renderBar(ovPartialEl, ovPartial);
  renderBar(ovFullEl, ovFull);
});

document.getElementById("btn-ov-heal").addEventListener("click", () => {
  ovPartial.incoming = ovPartial.incoming > 0 ? 0 : 2800;
  renderBar(ovPartialEl, ovPartial);
});

document.getElementById("btn-ov-hit").addEventListener("click", () => {
  let dmg = 3400;
  if (ovPartial.absorb > 0) {
    const taken = Math.min(ovPartial.absorb, dmg);
    ovPartial.absorb -= taken;
    dmg -= taken;
  }
  ovPartial.now = clamp(ovPartial.now - dmg, 1200, ovPartial.max);
  renderBar(ovPartialEl, ovPartial, { hit: true });
});

const bossBar = document.getElementById("bar-boss-hp");
const bossPhaseEl = document.getElementById("bar-boss-phase");
const boss = { now: 4400000, max: 4800000 };

function syncBoss(hit) {
  const pct = (boss.now / boss.max) * 100;
  const segLeft = Math.max(0, Math.ceil((boss.now / boss.max) * 4));
  const phase = Math.min(4, 5 - segLeft);
  bossPhaseEl.textContent = boss.now <= 0 ? "Defeated · 0 of 4 segments" : `Phase ${phase} · ${segLeft} of 4 segments`;
  renderBar(bossBar, boss, {
    segments: 4,
    label: `${pct.toFixed(1)}%`,
    hit,
  });
}

document.getElementById("btn-boss-burst").addEventListener("click", () => {
  boss.now = boss.now <= 0 ? boss.max : clamp(boss.now - 1200000, 0, boss.max);
  syncBoss(true);
});

document.getElementById("btn-boss-reset").addEventListener("click", () => {
  boss.now = boss.max;
  syncBoss(false);
});

const xpBar = document.getElementById("bar-xp");
const xpLevelEl = document.getElementById("bar-xp-level");
const xpTextEl = document.getElementById("bar-xp-text");
let xp = 68400;
const xpMax = 120000;
let level = 42;

const threatBar = document.getElementById("bar-threat");
let threat = 64;

const sizeBars = [...document.querySelectorAll("#bar-sizes-list .sd-game-bar")].map((el, i) => ({
  el,
  base: Number(el.getAttribute("aria-valuenow")) || 60,
  phase: i * 0.9,
}));

const stateNormal = document.getElementById("bar-state-normal");
const stateLow = document.getElementById("bar-state-low");
const stateCrit = document.getElementById("bar-state-critical");

syncHero();
syncBoss(false);
renderBar(ovPartialEl, ovPartial);
renderBar(ovFullEl, ovFull);

let lastTime = performance.now();
let heroTimer = 0;
let resTimer = 0;
let bossTimer = 0;
let xpTimer = 0;
let elapsed = 0;

function tick(nowMs) {
  const dt = Math.min(0.1, (nowMs - lastTime) / 1000);
  lastTime = nowMs;
  if (!paused && !document.hidden) {
    elapsed += dt;
    heroTimer += dt;
    resTimer += dt;
    bossTimer += dt;
    xpTimer += dt;

    if (heroTimer >= 1.8) {
      heroTimer = 0;
      if (hero.now > 4200) {
        const dmg = 1600 + ((Math.sin(elapsed * 3.1) + 1) * 900);
        let left = dmg;
        if (hero.absorb > 0) {
          const absorbed = Math.min(hero.absorb, left);
          hero.absorb -= absorbed;
          left -= absorbed;
        }
        hero.now = clamp(hero.now - left, 1400, hero.max);
        hero.incoming = hero.now < 5800 ? 2800 : 900;
        syncHero();
      } else {
        hero.now = clamp(hero.now + 4800, 0, hero.max);
        hero.absorb = 2400;
        hero.incoming = 0;
        syncHero();
      }
    }

    if (resTimer >= 0.45) {
      resTimer = 0;
      for (const r of resources) {
        const wave = 0.55 + 0.38 * Math.sin(elapsed * 0.8 + r.phase);
        const target = Math.round(r.max * clamp(wave, 0.14, 0.96));
        r.now = target;
        renderBar(r.el, { now: r.now, max: r.max }, { hit: false });
      }
      for (const rx of reactions) {
        const wave = rx.base + rx.amp * Math.sin(elapsed * rx.speed);
        renderBar(rx.el, { now: Math.round(rx.max * clamp(wave, 0.12, 0.98)), max: rx.max }, { hit: false });
      }
      const critVal = Math.round(12400 * (0.14 + 0.04 * Math.sin(elapsed * 1.4)));
      renderBar(stateCrit, { now: critVal, max: 12400 }, { hit: false });
      const lowVal = Math.round(12400 * (0.29 + 0.04 * Math.sin(elapsed * 0.9)));
      renderBar(stateLow, { now: lowVal, max: 12400 }, { hit: false });
      const normVal = Math.round(12400 * (0.72 + 0.06 * Math.sin(elapsed * 0.7)));
      renderBar(stateNormal, { now: normVal, max: 12400 }, { hit: false });
    }

    if (bossTimer >= 1.6) {
      bossTimer = 0;
      boss.now = boss.now <= 320000 ? boss.max : boss.now - 340000;
      syncBoss(true);
    }

    if (xpTimer >= 0.2) {
      xpTimer = 0;
      xp += 1800;
      if (xp >= xpMax) {
        xp -= xpMax;
        level += 1;
        xpLevelEl.textContent = `Level ${level}`;
      }
      xpTextEl.textContent = `${numFmt.format(xp)} / ${numFmt.format(xpMax)} XP`;
      renderBar(xpBar, { now: xp, max: xpMax }, { segments: 10 });

      threat = Math.round(62 + 34 * (0.5 + 0.5 * Math.sin(elapsed * 0.75)));
      threatBar.dataset.reaction = threat >= 90 ? "hostile" : threat >= 75 ? "neutral" : "friendly";
      renderBar(threatBar, { now: threat, max: 100 }, { format: (n) => `${n}%` });

      for (const s of sizeBars) {
        const next = Math.round(clamp(s.base + 14 * Math.sin(elapsed * 1.1 + s.phase), 18, 96));
        renderBar(s.el, { now: next, max: 100 }, {
          format: s.el.dataset.size === "cast" ? (n) => `${(n / 40).toFixed(1)} s` : (n) => `${n}%`,
          hit: false,
        });
      }
    }
  }
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
