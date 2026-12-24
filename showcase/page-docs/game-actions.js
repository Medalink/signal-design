export default {
  when: [
    "Combat hotbars, companion controls, stance toggles and compact cooldown clusters.",
    "Any ability trigger that needs a radial cooldown wipe, charge count, proc edge or opaque tooltip.",
  ],
  notWhen: [
    "Standard page forms or dialog actions (use Buttons).",
  ],
  usage: "&lt;button type=\"button\" class=\"sd-game-slot\" data-school=\"fire\" data-state=\"cooling\"\n  aria-label=\"Cinder Lance, key 1\" style=\"--cooldown: 0.4\"&gt;\n  &lt;svg class=\"sd-game-icon\" aria-hidden=\"true\"&gt;…&lt;/svg&gt;\n  &lt;kbd class=\"sd-game-slot-key\"&gt;1&lt;/kbd&gt;\n  &lt;span class=\"sd-game-slot-time\"&gt;3&lt;/span&gt;\n  &lt;span class=\"sd-game-slot-count sd-count\"&gt;2&lt;/span&gt;\n&lt;/button&gt;",
  api: [
    { name: "sd-game-actionbar", type: "class", desc: "Flex or column group wrapper for slots. Supports <code>data-layout=\"vertical\"</code> and <code>data-size=\"compact\"</code>." },
    { name: "sd-game-slot", type: "class", desc: "48px (36px compact) control button with 4px corner radius." },
    { name: "--cooldown", type: "token", def: "0", desc: "Remaining cooldown fraction from 0 to 1, drawn clockwise from top." },
    { name: "--gcd", type: "token", def: "0", desc: "Remaining global cooldown fraction from 0 to 1." },
    { name: "data-state", type: "attribute", def: "ready", desc: "<code>ready</code> or <code>cooling</code>." },
    { name: "data-usable", type: "attribute", desc: "<code>resource</code>, <code>range</code> or <code>dead</code>." },
    { name: "data-proc", type: "attribute", desc: "Orbits <code>sd-glow</code> in the ability's school color." },
    { name: "renderSlot(el, slot, now)", type: "function", desc: "Idempotent renderer for a <code>SlotState</code>. Triggers ready glow and glyph pop when a cooldown finishes." },
    { name: "gameIcon(seed, school?)", type: "function", desc: "Deterministic inline SVG glyph generator biased by school motif family." },
    { name: "initActionBars()", type: "function", desc: "Wires roving focus, arrow movement, keybind presses and hover/focus tooltip plates." },
  ],
  keyboard: [
    ["Arrow keys", "Move focus within the action bar (2D aware across wrapped rows)."],
    ["Home / End", "Jump to the first or last slot."],
    ["Enter / Space", "Activate the focused slot."],
    ["Slot key", "Activates the matching slot while focus is inside the bar."],
    ["Escape", "Hides the open ability tooltip."],
  ],
  motion: [
    "Press answers in 80ms.",
    "Cooldown end flashes <code>sd-glow</code> and pops the glyph once on <code>--sd-game-motion-pop</code>.",
    "Procs orbit continuously until reduced motion is requested.",
  ],
  related: ["game-rules", "game-bars"],
};
