export default {
  when: [
    "The one enemy a player is fighting, such as a boss or the current target.",
  ],
  notWhen: [
    "Many enemies at once, or a health value to the exact number (see Group and boss frames).",
    "Light themes. Set <code>data-theme=\"ink\"</code> or <code>graphite</code> around it.",
  ],
  api: [
    { name: "createEnemyFire(canvas, options)", type: "function", desc: "Draws the fire. Returns <code>null</code> without WebGL2 on a graphics card, so the game can use <code>renderBoss</code>." },
    { name: "options.colors", type: "object", desc: "<code>own</code>, <code>danger</code>, <code>gold</code>, <code>good</code> and <code>fire</code>: CSS colors, or linear RGB from 0 to 1. Defaults: <code>--sd-accent</code>, <code>--sd-danger</code>, <code>--sd-pending</code>, <code>--sd-success</code> and <code>--sd-warning</code>." },
    { name: "options.reducedMotion", type: "boolean", desc: "Draws a still picture that changes at once. Follows the system setting when left out." },
    { name: "options.pixelRatio", type: "number", def: "1.5 to 2", desc: "Canvas pixels per CSS pixel. Give the canvas a size in CSS. A canvas that is not on the page keeps its own width and height." },
    { name: "state.health", type: "number", def: "1", desc: "0 to 1. The ash circle shows the full size." },
    { name: "fire.hit({ angle, amount })", type: "function", desc: "Knocks a piece off on one side. <code>amount</code> is the share of health lost and sets its size. Change <code>state.health</code> yourself." },
    { name: "fire.angleAt(clientX, clientY)", type: "function", desc: "The angle from the center to a pointer, for <code>hit</code>." },
    { name: "fire.refreshColors()", type: "function", desc: "Reads the colors again after a theme change." },
    { name: "fire.destroy()", type: "function", desc: "Stops drawing and frees the shared GPU context with the last part." },
  ],
  a11y: [
    "The canvas says nothing to a screen reader. Keep an element with <code>role=\"meter\"</code>, a label and the current value next to it, as this page does.",
  ],
  motion: [
    "A piece flies off in about a second. The flames move all the time.",
    "With <code>prefers-reduced-motion: reduce</code> the picture is still and changes at once.",
  ],
  related: ["game-groups", "game-attacks", "game-bars"],
};
