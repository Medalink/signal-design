export default {
  when: [
    "Reference for the nine rules shared across every part in the Game section.",
  ],
  api: [
    { name: ".sd-game", type: "class", desc: "Root wrapper for game HUD parts." },
    { name: ".sd-game-plate", type: "class", desc: "Translucent tone 0 surface with no border, radius or blur for parts that live on the HUD." },
    { name: ".sd-game-tooltip", type: "class", desc: "Opaque tone 1 floating tooltip layer with <code>--sd-shadow-3</code>." },
    { name: ".sd-game-window", type: "class", desc: "Non-modal dialog in opaque tone 2 with <code>--sd-shadow-4</code>. Free and draggable by default, or docked in a lane with <code>data-sd-game-home</code> and <code>data-sd-game-lane</code>." },
    { name: "data-sd-game-home", type: "attr", desc: "Id of the HUD element a window unfolds from and folds back into; sets <code>data-sd-game-home-open</code> while open and <code>aria-expanded</code> on supporting roles." },
    { name: "data-sd-game-lane", type: "attr", desc: "Viewport lane (<code>start</code> or <code>end</code>) where a homed window docks, replacing any other open window in that lane." },
    { name: "openWindow(target, anchor?)", type: "function", desc: "Opens a <code>.sd-game-window</code>; unfolds a homed window into its lane or places a free window inside the viewport." },
    { name: "closeWindow(target, options?)", type: "function", desc: "Folds a homed window back into its home (or closes a free window) and restores focus unless <code>restoreFocus: false</code>." },
    { name: "moveWindow(target, left, top)", type: "function", desc: "Moves a free window clamped to the viewport bounds; no-op for homed windows." },
    { name: "initWindows()", type: "function", desc: "Wires open, home toggle (click, Enter, Space), close, Escape, and drag/Arrow-key movement for free windows." },
    { name: "showTip(anchor, content, options?)", type: "function", desc: "Shows the shared opaque tooltip linked via <code>aria-describedby</code>." },
    { name: "hideTip(owner?)", type: "function", desc: "Dismisses the shared tooltip and clears <code>aria-describedby</code>." },
  ],
  related: ["rules", "game-bars", "game-actions"],
};
