export default {
  when: [
    "The few abilities a player uses all the time.",
    "When a player should see what is ready without reading numbers.",
  ],
  notWhen: [
    "More than 8 abilities, or exact seconds on every one (see Action bars).",
    "Light themes. Set <code>data-theme=\"ink\"</code> or <code>graphite</code> around it.",
  ],
  api: [
    { name: "createAbilityDrops(canvas, options)", type: "function", desc: "Draws a row of drops. Returns <code>null</code> without WebGL2 on a graphics card, so the game can use <code>renderSlot</code>." },
    { name: "options.colors", type: "object", desc: "<code>own</code>, <code>danger</code>, <code>gold</code>, <code>good</code> and <code>fire</code>: CSS colors, or linear RGB from 0 to 1. Defaults: <code>--sd-accent</code>, <code>--sd-danger</code>, <code>--sd-pending</code>, <code>--sd-success</code> and <code>--sd-warning</code>." },
    { name: "options.reducedMotion", type: "boolean", desc: "Draws a still picture that changes at once. Follows the system setting when left out." },
    { name: "options.pixelRatio", type: "number", def: "1.5 to 2", desc: "Canvas pixels per CSS pixel. Give the canvas a size in CSS. A canvas that is not on the page keeps its own width and height." },
    { name: "state.abilities", type: "array", desc: "Up to 8 of <code>{ ready, icon, ultimate }</code>. <code>ready</code> runs from 0 (just used) to 1 (ready). The drop bursts when it leaves 1 and flashes when it gets back." },
    { name: "ability.icon", type: "string", desc: "<code>slash</code>, <code>bolt</code>, <code>shield</code> or <code>star</code>. Leave it out and place your own picture with <code>drops.place(index)</code>." },
    { name: "ability.ultimate", type: "boolean", def: "false", desc: "Draws the drop in gold." },
    { name: "state.hover", type: "number", def: "-1", desc: "The drop under the pointer, which grows a little." },
    { name: "drops.deny(index)", type: "function", desc: "A short flash for a press while the ability is not ready." },
    { name: "drops.indexAt(clientX, clientY)", type: "function", desc: "The entry under a pointer, or -1." },
    { name: "drops.place(index)", type: "function", desc: "The center of an entry as <code>{ x, y }</code> fractions of the canvas. Use it to place a button or a label, after the first render." },
    { name: "drops.refreshColors()", type: "function", desc: "Reads the colors again after a theme change." },
    { name: "drops.destroy()", type: "function", desc: "Stops drawing and frees the shared GPU context with the last part." },
  ],
  a11y: [
    "The canvas says nothing to a screen reader. Give each ability a real button with its name, as this page does.",
    "Ready is shown by the level and the shape as well as by brightness.",
  ],
  motion: [
    "A burst takes about 0.6 seconds. The surface of a filling drop moves all the time.",
    "With <code>prefers-reduced-motion: reduce</code> the picture is still and changes at once.",
  ],
  related: ["game-actions", "game-casting", "game-ground"],
};
