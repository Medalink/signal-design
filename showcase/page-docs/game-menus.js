export default {
  when: [
    "Title screens, pause overlays, tabbed game settings, save slots, social and group finder, quest logs, NPC dialogue, stacked game toasts, interaction prompts, radial ping wheels and loading screens.",
  ],
  notWhen: [
    "Continuous combat bars or ability slots inside the active HUD (see Bars and Action bars).",
  ],
  usage: "&lt;div class=\"sd-game-menu-list\" role=\"listbox\" aria-label=\"Main menu\"&gt;\n  &lt;button type=\"button\" class=\"sd-game-menu-item\" role=\"option\" aria-selected=\"true\"&gt;Continue&lt;/button&gt;\n  &lt;button type=\"button\" class=\"sd-game-menu-item\" role=\"option\"&gt;Settings&lt;/button&gt;\n&lt;/div&gt;",
  api: [
    { name: "mountMenuList(listEl, options)", type: "function", desc: "Wires arrow keys, Home/End, Enter/Space and pointer tracking with a gliding selection marker." },
    { name: "mountPauseMenu(root, options)", type: "function", desc: "Toggles the pause scrim, traps Escape to resume and restores focus to the opening trigger." },
    { name: "mountSettings(root, options)", type: "function", desc: "Applies settings live as controls move (default <code>live: true</code>), including interface scale, party frames, combat text, shapes, reduced motion and text step, with live slider readouts and a full Reset. Pass <code>live: false</code> for explicit Apply with the 10-second graphics revert dialog." },
    { name: "renderSaves(gridEl, saves, options)", type: "function", desc: "Renders save cards with procedural theme-aware thumbnails, empty slot creation and delete hooks." },
    { name: "mountSocial(root, data, options)", type: "function", desc: "Sortable guild roster table, queue timer and sequential ready-check dialog." },
    { name: "mountQuestLog(root, quests, options)", type: "function", desc: "Zone-grouped quest list synced with live encounter objectives, rarity rewards, Track and Abandon actions." },
    { name: "mountDialogue(root, nodes, options)", type: "function", desc: "Typewriter speaker view (instant with reduced motion or click/Enter) and 1–9 numbered reply shortcuts." },
    { name: "spawnToast(layer, toast, options)", type: "function", desc: "Spawns achievement, quest, item or invite toasts with a draining life bar paused on hover or focus. When bounded by <code>options.maxHeight</code> (or the layer's CSS <code>max-height</code>) or <code>options.maxVisible</code>, shows only whole toasts that fit, queues the rest with action toasts ahead of passive ones, starts each waiting toast's timer on appearance and emits <code>sd:toast-queue</code>." },
    { name: "fitToasts(layer, maxHeight)", type: "function", desc: "Updates a toast layer's height limit and immediately queues or shows toasts to match available space." },
    { name: "mountPrompt(el, options)", type: "function", desc: "Press and hold-to-fill interaction prompts scoped to the focused control." },
    { name: "mountWheel(stageEl, options)", type: "function", desc: "Eight-direction 3×3 quick wheel driven by holding Q, arrows/WASD, 1–8 or pointer direction." },
    { name: "renderLoading(root, data)", type: "function", desc: "Updates destination copy, step status, <code>sd-arcs</code> state and progress bar." },
  ],
  keyboard: [
    ["Arrow Up / Down, Home, End", "Move the gliding marker inside a menu list or quest log."],
    ["Escape", "Resumes the pause menu, cancels keybind capture or closes the quick wheel."],
    ["1–9", "Selects replies in the focused dialogue box."],
    ["1–8, Arrows, WASD, hold Q", "Opens and selects a choice inside the focused quick wheel."],
    ["F / E / Enter / Space", "Activates or holds the focused interaction prompt."],
  ],
  motion: [
    "Menu markers glide on <code>--sd-motion-move</code> and <code>--sd-ease-move</code>.",
    "Pause scrim, panel and wheel fade in on <code>--sd-motion-enter</code>.",
    "Dialogue text reveals immediately under reduced motion, and toast timers pause while hovered or focused.",
  ],
  related: ["game-rules", "game-bars", "game-actions"],
};