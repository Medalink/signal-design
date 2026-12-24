export default {
  when: [
    "The few effects on the player that change what to do next.",
  ],
  notWhen: [
    "Long lists of effects, or which effect it is by icon and name (see Auras and casts).",
    "Light themes. Set <code>data-theme=\"ink\"</code> or <code>graphite</code> around it.",
  ],
  api: [
    { name: "createEffectOrbits(canvas, options)", type: "function", desc: "Draws the effects around your pool. Returns <code>null</code> without WebGL2 on a graphics card, so the game can use <code>renderAuras</code>." },
    { name: "options.colors", type: "object", desc: "<code>own</code>, <code>danger</code>, <code>gold</code>, <code>good</code> and <code>fire</code>: CSS colors, or linear RGB from 0 to 1. Defaults: <code>--sd-accent</code>, <code>--sd-danger</code>, <code>--sd-pending</code>, <code>--sd-success</code> and <code>--sd-warning</code>." },
    { name: "options.reducedMotion", type: "boolean", desc: "Draws a still picture that changes at once. Follows the system setting when left out." },
    { name: "options.pixelRatio", type: "number", def: "1.5 to 2", desc: "Canvas pixels per CSS pixel. Give the canvas a size in CSS. A canvas that is not on the page keeps its own width and height." },
    { name: "state.effects", type: "array", desc: "<code>{ id, kind, remaining }</code>. <code>kind</code> is <code>good</code> or <code>bad</code>. <code>remaining</code> runs from 1 to 0. Up to 4 of each are drawn; send the most important first." },
    { name: "orbits.refreshColors()", type: "function", desc: "Reads the colors again after a theme change." },
    { name: "orbits.destroy()", type: "function", desc: "Stops drawing and frees the shared GPU context with the last part." },
  ],
  a11y: [
    "The canvas says nothing to a screen reader. List the effects with their names and time left somewhere a screen reader can reach.",
    "Good and bad differ in shape and movement as well as color.",
  ],
  motion: [
    "Good effects take 8 to 16 seconds to go around once. New and ending effects flash for under a second.",
    "With <code>prefers-reduced-motion: reduce</code> the picture is still and changes at once.",
  ],
  related: ["game-auras", "game-allies", "game-ground"],
};
