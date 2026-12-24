export default {
  when: [
    "Buff and debuff rows on unit frames, focus targets, bosses and nameplates.",
    "Active spell casts, channeled abilities with pulse ticks, interrupt feedback and pushback trails.",
  ],
  notWhen: [
    "Clickable cooldown buttons (use Action bars).",
    "Static counters without duration or school (use Badges).",
  ],
  usage: "&lt;div class=\"sd-game-auras\" data-anchor=\"top-start\" data-size=\"md\" role=\"list\" aria-label=\"Buffs\"&gt;\n  &lt;template&gt;\n    &lt;div class=\"sd-game-aura\" role=\"listitem\" tabindex=\"0\"&gt;\n      &lt;span class=\"sd-game-aura-time sd-count\"&gt;&lt;/span&gt;\n      &lt;span class=\"sd-game-aura-stacks sd-count\"&gt;&lt;/span&gt;\n    &lt;/div&gt;\n  &lt;/template&gt;\n&lt;/div&gt;\n\n&lt;div class=\"sd-game-cast\" role=\"progressbar\" aria-label=\"Cast\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"0\" data-state=\"idle\"&gt;&lt;/div&gt;",
  api: [
    { name: "sd-game-auras", type: "class", desc: "Wrapping aura row anchored to one of four corners via <code>data-anchor</code>. Sorts ascending by time left." },
    { name: "sd-game-aura", type: "class", desc: "Square aura icon in 24px (<code>sm</code>), 32px (<code>md</code>) or 40px (<code>lg</code>) with conic duration wipe and stack counter." },
    { name: "data-anchor", type: "attribute", def: "top-start", desc: "Corner anchor for growth and wrap direction: <code>top-start</code>, <code>top-end</code>, <code>bottom-start</code>, <code>bottom-end</code>." },
    { name: "data-dispel", type: "attribute", desc: "2px edge in a role color: <code>magic</code>, <code>curse</code>, <code>poison</code> or <code>bleed</code>." },
    { name: "data-removable", type: "attribute", desc: "Marks an aura the player can dispel with a full-saturation edge and top-right corner pip." },
    { name: "renderAuras(host, auras, now, options?)", type: "function", desc: "Idempotent list reconciler using the host's <code>&lt;template&gt;</code> and <code>data-key</code> with enter, exit, refresh and move motion." },
    { name: "initAuras()", type: "function", desc: "Wires delegated hover and keyboard-focus tooltips for every aura row." },
    { name: "sd-game-cast", type: "class", desc: "20px cast and channel bar (6px text-less <code>data-size=\"nameplate\"</code> variant) with leading edge light, queue window and lock shape." },
    { name: "--queue-window", type: "token", def: "0.16", desc: "Fraction of the bar at its finishing end marking the ability queue window." },
    { name: "--ticks", type: "token", def: "0", desc: "Pulse tick divider count rendered across channeled casts." },
    { name: "renderCast(el, cast, now, options?)", type: "function", desc: "Idempotent renderer for a <code>Cast</code> or <code>null</code>, driving completion flash, 600ms interrupt hold and pushback trail." },
  ],
  a11y: [
    "Aura icons expose name, buff/debuff kind, dispel type, removability, stacks and remaining time via <code>aria-label</code> and keyboard-focus tooltips.",
    "Harmful auras differ by top-left notch and bottom edge, not color alone. Uninterruptible casts differ by lock glyph, end caps, border frame and diagonal hatch.",
    "Cast bars use <code>role=\"progressbar\"</code> and preserve <code>aria-label</code> on the 6px nameplate variant.",
  ],
  motion: [
    "Auras enter on <code>--sd-motion-enter</code>, flash on refresh, pulse in the last 3 seconds, exit on <code>--sd-motion-exit</code> and close gaps on <code>--sd-motion-move</code>.",
    "Stack gains pop once on <code>--sd-game-motion-pop</code>.",
    "Pushback leaves a white trail behind a hit shift; interrupts turn to danger, shake on the hit role, hold 600ms and fade.",
  ],
  related: ["game-rules", "game-bars", "game-actions"],
};
