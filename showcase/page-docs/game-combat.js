export default {
  when: [
    "Surfacing immediate combat events over a moving arena: floating numbers, boss warnings, damage direction, screen-edge health cues and combo points.",
    "Reporting loss of control, press refusals, death recaps and level-up transitions.",
  ],
  notWhen: [
    "Persistent historical meters or scrolling chat feeds (see Chat, logs and meters).",
    "Static unit health or resource frames (see Unit frames).",
  ],
  usage: "&lt;div class=\"sd-game-float-layer\" id=\"floats\" aria-hidden=\"true\"&gt;&lt;/div&gt;\n&lt;div class=\"sd-game-alert-layer\" id=\"alerts\"&gt;&lt;/div&gt;\n&lt;div class=\"sd-game-vignette\" id=\"vignette\" aria-hidden=\"true\"&gt;&lt;/div&gt;\n&lt;div class=\"sd-game-pips\" id=\"combo\" role=\"meter\" aria-label=\"Combo points\"&gt;&lt;/div&gt;",
  api: [
    { name: "spawnCombatText(layer, event, anchor, options?)", type: "function", desc: "Spawns or merges pooled combat text at screen coordinates, staggering into non-overlapping lanes." },
    { name: "getCombatTextStats(layer)", type: "function", desc: "Returns active, pooled, peak and merged counts for a combat text layer." },
    { name: "spawnAlert(layer, warning)", type: "function", desc: "Shows a school-edged <code>role=\"alert\"</code> warning with a draining bar. Caps visible alerts at two and queues the rest." },
    { name: "renderVignette(el, health, now?, options?)", type: "function", desc: "Drives radial edge danger state (<code>low</code>, <code>critical</code>) with zero blurred box shadows." },
    { name: "triggerVignetteHit(el, strength?)", type: "function", desc: "Flashes the danger edge gradient proportional to hit strength." },
    { name: "triggerVignetteHeal(el, strength?)", type: "function", desc: "Answers a large heal once along the edge in the health color." },
    { name: "renderComboPips(el, combo, now?)", type: "function", desc: "Renders square combo pips with pop fill, full-cap glow flash and reverse staggered drain." },
    { name: "renderReticle(el, state?, now?)", type: "function", desc: "Updates crosshair gap through <code>--spread</code> (0 to 1)." },
    { name: "triggerHitMarker(el, crit?)", type: "function", desc: "Flashes diagonal hit marker ticks, heavier warning ticks on crits." },
    { name: "spawnDamageDirection(layer, angleDeg, strength?, options?)", type: "function", desc: "Places a directional danger chevron around screen centre pointing at the attacker." },
    { name: "renderControlLoss(el, effect, now?)", type: "function", desc: "Renders the active stun, silence, root or freeze plate with glyph, name, timer and draining bar." },
    { name: "showGameError(el, reasonOrText, options?)", type: "function", desc: "Displays a press refusal centre screen, replacing prior text instead of stacking." },
    { name: "renderDeathRecap(el, hits, options?)", type: "function", desc: "Reconciles the last five hits before death from a <code>&lt;template&gt;</code>, marking the killing blow." },
    { name: "triggerLevelUp(el, level, options?)", type: "function", desc: "Pops the display level, bursts Signal particles and sweeps the segmented experience bar back to empty." },
  ],
  a11y: [
    "Boss warnings use <code>role=\"alert\"</code>; loss of control uses <code>role=\"status\" aria-live=\"assertive\"</code>; error refusals use <code>aria-live=\"polite\"</code>.",
    "Decorative combat text, vignettes, hit markers and directional marks are <code>aria-hidden=\"true\"</code>.",
  ],
  motion: [
    "Combat text floats on <code>--sd-game-motion-float</code> (1100ms); crits overshoot once on <code>--sd-game-ease-pop</code>.",
    "Critical vignette breathes on <code>--sd-game-motion-pulse</code> (1000ms). Reduced motion swaps floats to in-place fades and holds critical vignette as a still thin edge.",
  ],
  related: ["game-bars", "game-actions", "game-frames"],
};
