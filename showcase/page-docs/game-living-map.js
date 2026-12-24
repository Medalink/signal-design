export default {
  when: [
    "A small map that is always in view, or a larger one of the area around the player.",
  ],
  notWhen: [
    "A world map with place names and pins to pick (see Map and tracking).",
    "Light themes. Set <code>data-theme=\"ink\"</code> or <code>graphite</code> around it.",
  ],
  api: [
    { name: "createLivingMap(canvas, options)", type: "function", desc: "Draws the map around the player. Returns <code>null</code> without WebGL2 on a graphics card, so the game can use <code>mountMinimap</code>." },
    { name: "options.colors", type: "object", desc: "<code>own</code>, <code>danger</code>, <code>gold</code>, <code>good</code> and <code>fire</code>: CSS colors, or linear RGB from 0 to 1. Defaults: <code>--sd-accent</code>, <code>--sd-danger</code>, <code>--sd-pending</code>, <code>--sd-success</code> and <code>--sd-warning</code>." },
    { name: "options.reducedMotion", type: "boolean", desc: "Draws a still picture that changes at once. Follows the system setting when left out." },
    { name: "options.pixelRatio", type: "number", def: "1.5 to 2", desc: "Canvas pixels per CSS pixel. Give the canvas a size in CSS. A canvas that is not on the page keeps its own width and height." },
    { name: "options.terrain", type: "object", desc: "<code>{ heights, columns, rows, width, height, x, y }</code>. <code>heights</code> is a <code>Float32Array</code> from 0 to 1, row by row from the north west corner. <code>width</code> and <code>height</code> are in map units and <code>x</code>, <code>y</code> is the center. Without it the map invents a landscape." },
    { name: "options.waterline", type: "number", def: "0.4", desc: "Heights below this are water. 0 for none." },
    { name: "state.x, state.y", type: "number", def: "0", desc: "Where the player is, in map units. North is up." },
    { name: "state.heading", type: "number", def: "0", desc: "Radians from north, growing clockwise." },
    { name: "state.span", type: "number", def: "1", desc: "Map units from the center of the picture to its top, or two thirds of the way to its sides when the picture is narrower than 3:2." },
    { name: "state.goal", type: "object", def: "null", desc: "<code>{ x, y }</code>. A dashed line draws itself to it. A goal outside the picture is shown at the edge." },
    { name: "state.units", type: "array", desc: "<code>{ x, y, kind }</code> with <code>enemy</code> or <code>friend</code>. The 8 nearest are drawn." },
    { name: "map.pointAt(clientX, clientY)", type: "function", desc: "The map position under a pointer." },
    { name: "map.refreshColors()", type: "function", desc: "Reads the colors again after a theme change." },
    { name: "map.destroy()", type: "function", desc: "Stops drawing and frees the shared GPU context with the last part." },
  ],
  a11y: [
    "The canvas says nothing to a screen reader. Say the direction and distance to the goal in words.",
    "Enemies are triangles, friends are dots and the goal is a diamond.",
  ],
  motion: [
    "The path runs toward the goal. Marks pulse about once a second for enemies and every two seconds for friends.",
    "With <code>prefers-reduced-motion: reduce</code> the picture is still and changes at once.",
  ],
  related: ["game-map", "game-allies"],
};
