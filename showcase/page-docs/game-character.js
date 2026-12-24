export default {
  when: [
    "Character inspection windows, talent circuit trees, spellbooks, achievements, reputation standings, experience bars and attribute point steppers.",
  ],
  notWhen: [
    "Standard app profiles or settings forms (use Profile card or Forms).",
  ],
  usage: "&lt;div class=\"sd-game-xp\"&gt;\n  &lt;div class=\"sd-game-xp-track\"&gt;\n    &lt;div class=\"sd-game-bar\" data-resource=\"mana\" data-size=\"experience\" data-segmented\n      role=\"meter\" aria-label=\"Experience\" style=\"--value: 0.4; --rested: 0.3; --segments: 10\"&gt;&lt;/div&gt;\n  &lt;/div&gt;\n&lt;/div&gt;",
  api: [
    { name: "renderSheet(el, character)", type: "function", desc: "Populates a <code>sd-game-sheet</code> window with animated counting primary/secondary stats tinted in <code>accent</code> over <code>--sd-game-motion-travel</code>, signed change deltas, reputation and currency tabs." },
    { name: "renderEquipPreview(host, item, opts)", type: "function", desc: "Shows destination slot highlight, signed stat differences beside primary and secondary rows and replacement label on the sheet." },
    { name: "generateTalentTree(seed, options?)", type: "function", desc: "Deterministically generates tiers, node kinds (<code>single</code>, <code>ranked</code>, <code>choice</code>), school colors and DAG links from any seed." },
    { name: "computeSpendPlan(tree, ranks, nodeId)", type: "function", desc: "Computes the shortest valid rank-by-rank path to learn a node, respecting <code>requires</code> and <code>tierReq</code>, total cost and shortfall reason." },
    { name: "mountTalents(host, tree, options?)", type: "function", desc: "Mounts the interactive circuit tree with affordable/over-budget dashed path previews, 170ms sequential learning with ring pulses, locked-reason tooltips, keyboard grid navigation, search, loadouts and mid-sequence Reset." },
    { name: "renderSpellbook(el, abilities, options?)", type: "function", desc: "Groups abilities by school with passive badges and unlearned level markers." },
    { name: "renderAchievements(el, data)", type: "function", desc: "Reconciles category-filtered achievement rows with counting point totals and completion <code>sd-glow</code> flashes." },
    { name: "renderReputation(el, factions)", type: "function", desc: "Renders segmented standing bars colored by faction standing with the remaining amount to the next tier." },
    { name: "renderXp(el, xp)", type: "function", desc: "Updates the 6px segmented experience bar with <code>--rested</code> bonus band, gain ticks and level-up glow flash." },
    { name: "mountAttributes(host, initial, options?)", type: "function", desc: "Wires point pool steppers with before-spend derived previews and a single confirm action." },
  ],
  keyboard: [
    ["Arrow keys", "Move focus spatially across talent tree nodes (single tab stop)."],
    ["Home / End", "Jump to the first or last node in the current talent tier."],
    ["Enter / Space", "Spend a talent point, or cycle a choice talent when active."],
    ["Shift+Enter / Backspace", "Refund a talent point if no dependent node requires it."],
    ["Arrow keys (tabs)", "Switch between Stats, Reputation and Currency inside the character sheet."],
  ],
  motion: [
    "Changed character sheet numbers count smoothly in <code>accent</code> over <code>--sd-game-motion-travel</code> and show a signed delta that fades over 1.6s.",
    "Spending a talent point pops the node, flashes <code>sd-glow</code> and sends light travelling along unlocked SVG links; refunding walks the light back.",
    "Achievements and committed attributes flash <code>sd-glow</code> once; level-ups flash the experience bar.",
  ],
  related: ["game-rules", "game-bars", "game-actions"],
};
