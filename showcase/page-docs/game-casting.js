export default {
  when: [
    "A cast of about a second or longer.",
  ],
  notWhen: [
    "Casts of many enemies at once, or a cast with its name and seconds (see Auras and casts).",
    "Light themes. Set <code>data-theme=\"ink\"</code> or <code>graphite</code> around it.",
  ],
  api: [
    { name: "createCastStar(canvas, options)", type: "function", desc: "Draws the star. Returns <code>null</code> without WebGL2 on a graphics card, so the game can use <code>renderCast</code>." },
    { name: "options.colors", type: "object", desc: "<code>own</code>, <code>danger</code>, <code>gold</code>, <code>good</code> and <code>fire</code>: CSS colors, or linear RGB from 0 to 1. Defaults: <code>--sd-accent</code>, <code>--sd-danger</code>, <code>--sd-pending</code>, <code>--sd-success</code> and <code>--sd-warning</code>." },
    { name: "options.reducedMotion", type: "boolean", desc: "Draws a still picture that changes at once. Follows the system setting when left out." },
    { name: "options.pixelRatio", type: "number", def: "1.5 to 2", desc: "Canvas pixels per CSS pixel. Give the canvas a size in CSS. A canvas that is not on the page keeps its own width and height." },
    { name: "state.progress", type: "number", def: "null", desc: "0 to 1 while casting, <code>null</code> when not." },
    { name: "star.finish()", type: "function", desc: "Closes the star and sends out a ring of light." },
    { name: "star.interrupt()", type: "function", desc: "Breaks the star. The pieces turn red and drift apart." },
    { name: "star.refreshColors()", type: "function", desc: "Reads the colors again after a theme change." },
    { name: "star.destroy()", type: "function", desc: "Stops drawing and frees the shared GPU context with the last part." },
  ],
  a11y: [
    "The canvas says nothing to a screen reader. Say the start and the result of a long cast in words.",
    "A broken cast falls apart as well as turning red.",
  ],
  motion: [
    "The star follows your <code>progress</code>. The flash and the breakup each take under a second.",
    "With <code>prefers-reduced-motion: reduce</code> the picture is still and changes at once.",
  ],
  related: ["game-auras", "game-abilities"],
};
