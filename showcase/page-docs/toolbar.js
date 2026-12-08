/** The doc sections of lib-toolbar.html: see page-docs/index.js. */
export default {
  intro: "A row of toggle and action buttons for a document surface, with one tab stop.",
  when: [
    "The actions of a document or editing surface: formatting toggles, block types, undo and redo.",
    "A row of related buttons that should take one tab stop, with arrows between them.",
  ],
  notWhen: [
    "Page navigation. Use the bars and tabs (see Bars and tabs).",
    "A set of exclusive choices. Use a segmented control (see Choices).",
    "A row of ordinary buttons that submit a form. Use <code>sd-actions</code> (see Buttons).",
  ],
  usage: "&lt;div class=\"sd-toolbar\" role=\"toolbar\" aria-label=\"Formatting\"&gt;\n  &lt;div class=\"sd-toolbar-group\" role=\"group\" aria-label=\"Text\"&gt;\n    &lt;button type=\"button\" class=\"sd-btn sd-btn-ghost sd-btn-sm sd-btn-icon sd-toolbar-btn\" aria-pressed=\"false\" aria-label=\"Bold\"&gt;B&lt;/button&gt;\n  &lt;/div&gt;\n  &lt;span class=\"sd-toolbar-sep\" role=\"separator\" aria-orientation=\"vertical\"&gt;&lt;/span&gt;\n  &lt;button type=\"button\" class=\"sd-btn sd-btn-ghost sd-btn-sm sd-toolbar-btn sd-toolbar-end\"&gt;Share&lt;/button&gt;\n&lt;/div&gt;",
  api: [
    { name: "sd-toolbar", type: "class", desc: "The row: a tone-1 bar with an edge shadow below. A row wider than its container scrolls inside itself." },
    { name: "sd-toolbar-group", type: "class", desc: "A set of related buttons with <code>role=\"group\"</code> and an <code>aria-label</code>." },
    { name: "sd-toolbar-sep", type: "class", desc: "A gap between groups with <code>role=\"separator\"</code>. It draws no line." },
    { name: "sd-toolbar-btn", type: "class", desc: "On an <code>sd-btn sd-btn-ghost sd-btn-sm</code>. Pressed is a fill and full-strength text; unpressed is muted." },
    { name: "sd-toolbar-end", type: "class", desc: "Pushes the part and everything after it to the far side." },
    { name: "aria-pressed", type: "ARIA", desc: "On a toggle: <code>true</code> or <code>false</code>. A plain action has none." },
    { name: "role=\"toolbar\"", type: "ARIA", desc: "On the row, with an <code>aria-label</code> and <code>aria-orientation=\"horizontal\"</code>." },
    { name: "Toolbar, ToolbarGroup, ToolbarSeparator, ToolbarButton, ToolbarMore", type: "function", desc: "The React components. They own the one tab stop and the arrow keys; <code>ToolbarMore</code> is the overflow menu." },
  ],
  keyboard: [
    ["ArrowRight, ArrowLeft", "Move to the next or previous button."],
    ["Home, End", "Move to the first or last button."],
    ["Enter, Space", "Press the focused button."],
  ],
  a11y: [
    "Give every icon-only button an <code>aria-label</code> and label each group.",
    "The row is one tab stop: one button carries <code>tabindex=\"0\"</code> and the rest <code>-1</code>. The plain HTML here wires that for the demo only; React does it for you.",
    "State is in <code>aria-pressed</code>, never in color alone.",
  ],
  motion: [
    "A button's fill fades in over <code>--sd-motion-fast</code> and a press answers in <code>--sd-motion-press</code>.",
  ],
  responsive: [
    "A toolbar wider than its container scrolls sideways inside itself with its scrollbar hidden. Fold what you can spare into <code>ToolbarMore</code>.",
  ],
  notes: [
    "Pair the toolbar with a manuscript (see Manuscript) and a status bar.",
    "In a framework that owns the toggles, render <code>aria-pressed</code> yourself.",
  ],
  related: [
    "manuscript",
    "marks",
    "buttons",
    "choices",
  ],
};
