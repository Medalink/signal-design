export default {
  when: [
    "Party columns and 20- or 40-unit raid grids where healers read missing health, incoming heals, threat and dispels at a glance.",
    "Encounter boss frames with exact phase marks, phase sweeps, stacking auras, enrage countdowns and cast bars.",
    "Pooled world-anchored nameplates that scale width with distance, show threat and execute marks, and step apart instead of overlapping.",
  ],
  notWhen: [
    "Standalone single-unit bars without group or target behavior (use Bars).",
    "Static dashboards or progress tables (use Stats and tables).",
  ],
  usage: "&lt;div class=\"sd-game-party\" id=\"party\" role=\"group\" aria-label=\"Party frames\"&gt;&lt;/div&gt;\n&lt;div class=\"sd-game-raid\" id=\"raid\" role=\"region\" aria-label=\"Raid grid\"&gt;&lt;/div&gt;\n&lt;div class=\"sd-game-boss\" id=\"boss\" role=\"region\" aria-label=\"Boss frame\"&gt;&lt;/div&gt;\n&lt;div class=\"sd-game-nameplates\" id=\"nameplates\" aria-label=\"Unit nameplates\"&gt;&lt;/div&gt;",
  api: [
    { name: "sd-game-party", type: "class", desc: "Vertical column of containerless 24px health bars with 4px resource strips, role shapes and four-corner aura marks." },
    { name: "sd-game-raid", type: "class", desc: "Reflowing groups of five filled in reduced-strength <code>--who</code> color, with missing health right, centred removable dispel glyph and 44px phone hit height." },
    { name: "renderParty(host, units, now, options?)", type: "function", desc: "Idempotent party renderer wiring click/Enter target selection via <code>sd:target</code>." },
    { name: "renderRaid(host, units, now, options?)", type: "function", desc: "Idempotent 20/40-unit raid grid renderer updating cached cells in place." },
    { name: "sd-game-boss", type: "class", desc: "32px top-centre boss bar with exact phase boundary marks, phase sweep, stacking aura host, enrage countdown and cast bar beneath." },
    { name: "renderBoss(el, boss, state, now, options?)", type: "function", desc: "Idempotent boss frame renderer hosting <code>renderBar</code>, <code>renderCast</code> and <code>renderAuras</code>." },
    { name: "triggerBossPhaseSweep(el)", type: "function", desc: "Replays the horizontal phase sweep and phase-name entrance transition." },
    { name: "sd-game-nameplates", type: "class", desc: "Absolute overlay layer hosting pooled 10px world nameplates with execute marks, threat edges and overlap separation." },
    { name: "renderNameplates(layer, units, screenOf, now, options?)", type: "function", desc: "Zero-allocation steady-state nameplate renderer projecting through <code>screenOf</code>." },
  ],
  a11y: [
    "Party frames and raid cells are native buttons with descriptive accessible names covering role, vital percentage, range, threat and removable debuffs.",
    "Urgent enrage state changes by hazard triangle shape, word and color together, not color alone.",
    "Nameplate text never scales below the 12px floor; only bar width scales with distance.",
  ],
  motion: [
    "Raid and party hits flash and keep the white damage trail via <code>renderBar</code>.",
    "Boss phase changes sweep the bar on the compositor and slide the new phase name in; urgent enrage breathes on <code>--sd-game-motion-pulse</code>.",
    "Nameplates glide smoothly as units move and step apart vertically; reduced motion snaps immediately and stops pulses.",
  ],
  related: ["game-bars", "game-auras", "game-frames"],
};
