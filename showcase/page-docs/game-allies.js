export default {
  when: [
    "A group of up to 8 players, above all for the one who heals.",
  ],
  notWhen: [
    "Raids of 20 or 40, or a list with names and roles (see Group and boss frames).",
    "Light themes. Set <code>data-theme=\"ink\"</code> or <code>graphite</code> around it.",
  ],
  api: [
    { name: "createGroupPools(canvas, options)", type: "function", desc: "Draws the group. Returns <code>null</code> without WebGL2 on a graphics card, so the game can use <code>renderParty</code>." },
    { name: "options.colors", type: "object", desc: "<code>own</code>, <code>danger</code>, <code>gold</code>, <code>good</code> and <code>fire</code>: CSS colors, or linear RGB from 0 to 1. Defaults: <code>--sd-accent</code>, <code>--sd-danger</code>, <code>--sd-pending</code>, <code>--sd-success</code> and <code>--sd-warning</code>." },
    { name: "options.reducedMotion", type: "boolean", desc: "Draws a still picture that changes at once. Follows the system setting when left out." },
    { name: "options.pixelRatio", type: "number", def: "1.5 to 2", desc: "Canvas pixels per CSS pixel. Give the canvas a size in CSS. A canvas that is not on the page keeps its own width and height." },
    { name: "state.health", type: "number", def: "1", desc: "Your own health, 0 to 1." },
    { name: "state.members", type: "array", desc: "Up to 8 of <code>{ health, healing }</code>, clockwise from the top. <code>healing</code> draws the green thread from you." },
    { name: "pools.indexAt(clientX, clientY)", type: "function", desc: "The entry under a pointer, or -1." },
    { name: "pools.place(index)", type: "function", desc: "The center of an entry as <code>{ x, y }</code> fractions of the canvas. Use it to place a button or a label, after the first render." },
    { name: "pools.refreshColors()", type: "function", desc: "Reads the colors again after a theme change." },
    { name: "pools.destroy()", type: "function", desc: "Stops drawing and frees the shared GPU context with the last part." },
  ],
  a11y: [
    "The canvas says nothing to a screen reader. Give each friend a button or a row with their name and health.",
    "A hurt friend is smaller and beats faster, and turns pink below about a third.",
  ],
  motion: [
    "A healthy heart beats about every 1.8 seconds, a hurt one about twice a second.",
    "With <code>prefers-reduced-motion: reduce</code> the picture is still and changes at once.",
  ],
  related: ["game-groups", "game-ground", "game-effects"],
};
