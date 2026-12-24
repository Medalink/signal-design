export default {
  when: [
    "A character screen, a results screen, or a short look after a fight.",
  ],
  notWhen: [
    "A thin bar that is always in view (see Character and talents).",
    "Light themes. Set <code>data-theme=\"ink\"</code> or <code>graphite</code> around it.",
  ],
  api: [
    { name: "createExperienceRings(canvas, options)", type: "function", desc: "Draws the rings. Returns <code>null</code> without WebGL2 on a graphics card, so the game can use <code>renderXp</code>." },
    { name: "options.colors", type: "object", desc: "<code>own</code>, <code>danger</code>, <code>gold</code>, <code>good</code> and <code>fire</code>: CSS colors, or linear RGB from 0 to 1. Defaults: <code>--sd-accent</code>, <code>--sd-danger</code>, <code>--sd-pending</code>, <code>--sd-success</code> and <code>--sd-warning</code>." },
    { name: "options.reducedMotion", type: "boolean", desc: "Draws a still picture that changes at once. Follows the system setting when left out." },
    { name: "options.pixelRatio", type: "number", def: "1.5 to 2", desc: "Canvas pixels per CSS pixel. Give the canvas a size in CSS. A canvas that is not on the page keeps its own width and height." },
    { name: "state.level", type: "number", def: "0", desc: "One ring for each level, 8 at most. A higher level sends out a pulse." },
    { name: "state.progress", type: "number", def: "0", desc: "Progress to the next level, 0 to 1." },
    { name: "rings.refreshColors()", type: "function", desc: "Reads the colors again after a theme change." },
    { name: "rings.destroy()", type: "function", desc: "Stops drawing and frees the shared GPU context with the last part." },
  ],
  a11y: [
    "The canvas says nothing to a screen reader. Keep an element with <code>role=\"meter\"</code>, a label and the current value next to it, and write the level as a number.",
  ],
  motion: [
    "The gold ring eases to a new value in about half a second. A new level sends out one pulse.",
    "With <code>prefers-reduced-motion: reduce</code> the picture is still and changes at once.",
  ],
  related: ["game-character", "game-crystals"],
};
