export default {
  when: [
    "Three to eight choices a player opens many times, with a mouse, a stick or a thumb.",
  ],
  notWhen: [
    "Longer lists, or choices that need a sentence (see Menus and settings).",
    "Light themes. Set <code>data-theme=\"ink\"</code> or <code>graphite</code> around it.",
  ],
  api: [
    { name: "createPoolMenu(canvas, options)", type: "function", desc: "Draws the menu without its labels. Returns <code>null</code> without WebGL2 on a graphics card, so the game can use <code>mountWheel</code>." },
    { name: "options.colors", type: "object", desc: "<code>own</code>, <code>danger</code>, <code>gold</code>, <code>good</code> and <code>fire</code>: CSS colors, or linear RGB from 0 to 1. Defaults: <code>--sd-accent</code>, <code>--sd-danger</code>, <code>--sd-pending</code>, <code>--sd-success</code> and <code>--sd-warning</code>." },
    { name: "options.reducedMotion", type: "boolean", desc: "Draws a still picture that changes at once. Follows the system setting when left out." },
    { name: "options.pixelRatio", type: "number", def: "1.5 to 2", desc: "Canvas pixels per CSS pixel. Give the canvas a size in CSS. A canvas that is not on the page keeps its own width and height." },
    { name: "state.count", type: "number", def: "5", desc: "How many choices, up to 8, clockwise from the top." },
    { name: "state.selected", type: "number", def: "-1", desc: "The choice the pool reaches for." },
    { name: "menu.press(index)", type: "function", desc: "A ripple for a press." },
    { name: "menu.indexAt(clientX, clientY)", type: "function", desc: "The choice nearest to a pointer, or -1 in the middle." },
    { name: "menu.place(index)", type: "function", desc: "The center of an entry as <code>{ x, y }</code> fractions of the canvas. Use it to place a button or a label, after the first render." },
    { name: "menu.refreshColors()", type: "function", desc: "Reads the colors again after a theme change." },
    { name: "menu.destroy()", type: "function", desc: "Stops drawing and frees the shared GPU context with the last part." },
  ],
  a11y: [
    "The labels are real buttons over the canvas, so keyboard and screen reader work as usual.",
    "Set <code>selected</code> on focus as well as on hover, as this page does.",
  ],
  motion: [
    "The pool reaches a choice in about a third of a second. A new choice takes over at once.",
    "With <code>prefers-reduced-motion: reduce</code> the picture is still and changes at once.",
  ],
  related: ["game-menus", "game-abilities"],
};
