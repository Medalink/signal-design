export default {
  when: [
    "Loot on the ground or in a chest, when the player chooses what to take.",
  ],
  notWhen: [
    "Bags, equipment and stats (see Items and inventory).",
    "Light themes. Set <code>data-theme=\"ink\"</code> or <code>graphite</code> around it.",
  ],
  api: [
    { name: "createItemCrystals(canvas, options)", type: "function", desc: "Draws a row of crystals. Returns <code>null</code> without WebGL2 on a graphics card, so the game can use <code>renderItem</code>." },
    { name: "options.colors", type: "object", desc: "<code>own</code>, <code>danger</code>, <code>gold</code>, <code>good</code> and <code>fire</code>: CSS colors, or linear RGB from 0 to 1. Defaults: <code>--sd-accent</code>, <code>--sd-danger</code>, <code>--sd-pending</code>, <code>--sd-success</code> and <code>--sd-warning</code>." },
    { name: "options.reducedMotion", type: "boolean", desc: "Draws a still picture that changes at once. Follows the system setting when left out." },
    { name: "options.pixelRatio", type: "number", def: "1.5 to 2", desc: "Canvas pixels per CSS pixel. Give the canvas a size in CSS. A canvas that is not on the page keeps its own width and height." },
    { name: "state.items", type: "array", desc: "Up to 8 of <code>{ rarity }</code> or <code>null</code>. An entry that turns <code>null</code> flies to the bag." },
    { name: "item.rarity", type: "string", def: "common", desc: "<code>common</code>, <code>uncommon</code>, <code>rare</code>, <code>epic</code>, <code>legendary</code> or <code>mythic</code>, which is drawn as legendary." },
    { name: "state.hover", type: "number", def: "-1", desc: "The item under the pointer, which grows and lights up." },
    { name: "crystals.indexAt(clientX, clientY)", type: "function", desc: "The entry under a pointer, or -1." },
    { name: "crystals.place(index)", type: "function", desc: "The center of an entry as <code>{ x, y }</code> fractions of the canvas. Use it to place a button or a label, after the first render." },
    { name: "crystals.refreshColors()", type: "function", desc: "Reads the colors again after a theme change." },
    { name: "crystals.destroy()", type: "function", desc: "Stops drawing and frees the shared GPU context with the last part." },
  ],
  a11y: [
    "The canvas says nothing to a screen reader. Give each item a button with its name and rarity.",
    "Each rarity has its own number of sides, so it does not depend on color.",
  ],
  motion: [
    "A taken item flies to the bag in about half a second.",
    "With <code>prefers-reduced-motion: reduce</code> the picture is still and changes at once.",
  ],
  related: ["game-items", "game-experience"],
};
