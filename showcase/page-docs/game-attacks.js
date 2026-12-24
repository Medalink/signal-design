export default {
  when: [
    "An attack the player can walk out of, with at least a second of warning.",
  ],
  notWhen: [
    "Attacks that cannot be dodged (see Combat feedback).",
    "Light themes. Set <code>data-theme=\"ink\"</code> or <code>graphite</code> around it.",
  ],
  api: [
    { name: "createAttackShapes(canvas, options)", type: "function", desc: "Draws one attack at a time. Returns <code>null</code> without WebGL2 on a graphics card, so the game can use <code>spawnAlert</code>." },
    { name: "options.colors", type: "object", desc: "<code>own</code>, <code>danger</code>, <code>gold</code>, <code>good</code> and <code>fire</code>: CSS colors, or linear RGB from 0 to 1. Defaults: <code>--sd-accent</code>, <code>--sd-danger</code>, <code>--sd-pending</code>, <code>--sd-success</code> and <code>--sd-warning</code>." },
    { name: "options.reducedMotion", type: "boolean", desc: "Draws a still picture that changes at once. Follows the system setting when left out." },
    { name: "options.pixelRatio", type: "number", def: "1.5 to 2", desc: "Canvas pixels per CSS pixel. Give the canvas a size in CSS. A canvas that is not on the page keeps its own width and height." },
    { name: "state.attack", type: "object", def: "null", desc: "<code>{ shape, progress, angle }</code>. <code>shape</code> is <code>cone</code>, <code>ring</code> or <code>lines</code>. <code>progress</code> runs from 0 to 1. <code>angle</code> is in radians, growing to the right. <code>null</code> fades it out." },
    { name: "state.player", type: "object", def: "null", desc: "<code>{ x, y, hurt }</code>, from the center, up positive. 1 is half the height of the picture, or a third of its width when it is narrower than 3:2. <code>hurt</code> runs from 0 to 1 and turns your pool pink." },
    { name: "shapes.land()", type: "function", desc: "The flash when the attack lands." },
    { name: "shapes.unitsAt(clientX, clientY)", type: "function", desc: "The position under a pointer, in the same units as <code>player</code>." },
    { name: "attackCovers(attack, x, y, margin)", type: "function", desc: "True when a point is inside the shape. The picture uses the same geometry." },
    { name: "shapes.refreshColors()", type: "function", desc: "Reads the colors again after a theme change." },
    { name: "shapes.destroy()", type: "function", desc: "Stops drawing and frees the shared GPU context with the last part." },
  ],
  a11y: [
    "The canvas says nothing to a screen reader. Say the attack and the time left in words or with a sound.",
    "Safe ground is dark and has no stripes, so the shape does not depend on red alone.",
  ],
  motion: [
    "The red moves at the speed of your <code>progress</code>. The flash fades in about half a second.",
    "With <code>prefers-reduced-motion: reduce</code> the picture is still and changes at once.",
  ],
  related: ["game-combat", "game-enemy", "game-ground"],
};
