export default {
  when: [
    "Single-unit HUD frames for player, target, target of target, focus and pet.",
    "The compact centre cluster under the player character holding health, resource, cast, combo points and active cooldowns.",
  ],
  notWhen: [
    "Multi-unit party or raid grids (use Group frames).",
    "Standalone boss phase bars or world-projected nameplates.",
  ],
  usage: "&lt;div class=\"sd-game-unit\" data-variant=\"player\" role=\"group\" tabindex=\"0\"&gt;&lt;/div&gt;\n\n&lt;div class=\"sd-game-cluster\" data-combat=\"true\" role=\"region\" aria-label=\"Player cluster\"&gt;\n  &lt;div class=\"sd-game-cluster-pips\"&gt;&lt;div class=\"sd-game-pips\"&gt;&lt;/div&gt;&lt;/div&gt;\n  &lt;div class=\"sd-game-bar sd-game-cluster-health\" data-resource=\"health\"&gt;&lt;/div&gt;\n  &lt;div class=\"sd-game-bar sd-game-cluster-resource\" data-resource=\"energy\" data-size=\"resource\"&gt;&lt;/div&gt;\n  &lt;div class=\"sd-game-cast sd-game-cluster-cast\" data-state=\"idle\"&gt;&lt;/div&gt;\n  &lt;div class=\"sd-game-actionbar sd-game-cluster-slots\" data-size=\"compact\"&gt;\n    &lt;template&gt;&lt;button type=\"button\" class=\"sd-game-slot\" data-size=\"compact\"&gt;&lt;/button&gt;&lt;/template&gt;\n  &lt;/div&gt;\n&lt;/div&gt;",
  api: [
    { name: "sd-game-unit", type: "class", desc: "Frameless unit stack where the health bar is the frame itself, with a 3px <code>--who</code> or reaction start edge." },
    { name: "data-variant", type: "attribute", def: "player", desc: "Layout variant: <code>player</code>, <code>target</code> (mirrored), <code>focus</code>, <code>target-of-target</code> (<code>tot</code>) or <code>pet</code>." },
    { name: "data-auras", type: "attribute", def: "above", desc: "Set to <code>below</code> when a unit frame sits near the top viewport edge so aura rows hang below the resource bar instead of clipping." },
    { name: "renderUnit(el, unit, now, options?)", type: "function", desc: "Idempotent renderer driving health, resource, cast, corner-anchored buffs/debuffs, status glyphs, raid mark, threat, dispel edge and hit shake. Accepts <code>showLevel</code>, <code>showMarks</code>, <code>showValue</code>, <code>showPercent</code>, <code>showCast</code> (all default <code>true</code>), <code>compact</code>, <code>castOptions</code> and <code>auras</code> (<code>\"above\" | \"below\"</code>)." },
    { name: "triggerUnitHit(el)", type: "function", desc: "Replays the <code>sd-game-hit</code> shake and flash across a unit frame or cluster." },
    { name: "sd-game-cluster", type: "class", desc: "320px centre cluster stacking combo pips, thin health and resource bars, cast bar and a fixed-height row of 36px cooldown/proc slots." },
    { name: "data-combat", type: "attribute", def: "true", desc: "Recedes the cluster to 36% opacity when <code>false</code> out of combat." },
    { name: "renderCluster(el, state, now, options?)", type: "function", desc: "Idempotent cluster renderer hosting <code>renderBar</code>, <code>renderCast</code>, <code>renderComboPips</code> and FLIP-reconciled <code>renderSlot</code> items." },
  ],
  a11y: [
    "Every unit frame is keyboard-focusable with a complete <code>aria-label</code> summarizing name, level, rank, role, health, resource and active state flags.",
    "Status flags pair color with shape or text (rank chevrons, leader crown, combat diamond, dashed out-of-range outline, diagonal offline hatch, Dead/Offline readout).",
    "Compact variants hide redundant numbers visually while preserving full screen reader text.",
  ],
  motion: [
    "Health loss shakes the entire unit frame on the <code>hit</code> role while F1's health bar drains its white ghost trail.",
    "Cluster cooldown slots enter on <code>--sd-motion-enter</code>, flash and hold 360ms on ready, exit on <code>--sd-motion-exit</code> and close gaps on <code>--sd-motion-move</code> without shifting row height.",
    "All motion stops under <code>prefers-reduced-motion: reduce</code>.",
  ],
  related: ["game-rules", "game-bars", "game-actions", "game-auras"],
};