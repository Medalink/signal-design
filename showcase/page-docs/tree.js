/** The doc sections of lib-tree.html: see page-docs/index.js. */
export default {
  intro: "Nested items with one tab stop, a chevron per branch, row actions, and drop targets.",
  when: [
    "A hierarchy the reader moves through: chapters in a binder, files in a project, sections of a document.",
    "A list where rows nest to unlimited depth and a branch opens and closes in place.",
    "Rows that can be reordered or moved between branches, reported as callbacks the app applies to its own data.",
  ],
  notWhen: [
    "A flat list of work. Use rows (see Rows) or <code>sd-item</code> (see People).",
    "Navigation between pages. Use the sidebar or the nav bars (see Sidebar, Bars and tabs).",
    "A table of records with columns. Use a table (see Stats and tables).",
  ],
  usage: "&lt;ul class=\"sd-tree\" role=\"tree\" aria-label=\"Manuscript\"&gt;\n  &lt;li role=\"treeitem\" aria-level=\"1\" aria-expanded=\"true\" aria-selected=\"false\" tabindex=\"0\"&gt;\n    &lt;div class=\"sd-tree-row\" style=\"--level: 0\"&gt;\n      &lt;span class=\"sd-tree-toggle\" aria-hidden=\"true\"&gt;&lt;/span&gt;\n      &lt;span class=\"sd-tree-label\"&gt;Part one&lt;/span&gt;\n      &lt;span class=\"sd-tree-meta\"&gt;1&lt;/span&gt;\n    &lt;/div&gt;\n    &lt;ul class=\"sd-tree-group\" role=\"group\"&gt;\n      &lt;li role=\"treeitem\" aria-level=\"2\" aria-selected=\"true\" tabindex=\"-1\"&gt;\n        &lt;div class=\"sd-tree-row\" style=\"--level: 1\"&gt;\n          &lt;span class=\"sd-tree-toggle\" data-leaf aria-hidden=\"true\"&gt;&lt;/span&gt;\n          &lt;span class=\"sd-tree-label\"&gt;The harbour&lt;/span&gt;\n        &lt;/div&gt;\n      &lt;/li&gt;\n    &lt;/ul&gt;\n  &lt;/li&gt;\n&lt;/ul&gt;",
  api: [
    { name: "sd-tree", type: "class", desc: "The root list. Give it <code>role=\"tree\"</code> and an <code>aria-label</code>." },
    { name: "sd-tree-group", type: "class", desc: "The nested list of a branch, with <code>role=\"group\"</code>. Hide a collapsed branch's group." },
    { name: "sd-tree-row", type: "class", desc: "The row inside a tree item. <code>--level</code> indents it by 18px per level." },
    { name: "sd-tree-toggle", type: "class", desc: "The chevron. It points down when its item is <code>aria-expanded=\"true\"</code>. <code>data-leaf</code> hides it on an item with no children." },
    { name: "sd-tree-label", type: "class", desc: "The item's text. It takes the free space and cuts with an ellipsis." },
    { name: "sd-tree-meta", type: "class", desc: "A quiet count or note at the end of the row." },
    { name: "sd-tree-actions", type: "class", desc: "Pointer buttons over the end of the row, shown on hover, keyboard focus and selection. Mark them <code>aria-hidden</code> with <code>tabindex=\"-1\"</code>." },
    { name: "aria-expanded", type: "ARIA", desc: "On a branch's tree item: <code>true</code> or <code>false</code>. A leaf has none." },
    { name: "aria-selected", type: "ARIA", desc: "On the chosen item. Its row takes the raised fill and a start edge." },
    { name: "aria-disabled", type: "ARIA", desc: "On an item that takes no focus or click. Its text turns faint." },
    { name: "aria-keyshortcuts", type: "ARIA", desc: "On an item whose row actions run from keys, such as <code>F2 Delete</code>." },
    { name: "data-drop", type: "attribute", desc: "On a row while dragging: <code>before</code>, <code>after</code> or <code>inside</code>, where the dragged item would land." },
    { name: "data-dragging", type: "attribute", desc: "On the row being dragged. It fades to half." },
    { name: "--level", type: "token", def: "0", desc: "How many levels deep a row is, set inline on <code>sd-tree-row</code>." },
    { name: "Tree, TreeItem", type: "function", desc: "The React components (<code>signal-design/react</code>). They own focus, the arrow keys, expansion, selection, <code>onMove</code> and the row actions." },
  ],
  keyboard: [
    ["ArrowDown, ArrowUp", "Move to the next or previous visible item."],
    ["ArrowRight", "Open a closed branch, then move to its first child."],
    ["ArrowLeft", "Close an open branch, else move to the parent."],
    ["Home, End", "Move to the first or last visible item."],
    ["Enter, Space", "Select the focused item."],
    ["Alt+ArrowUp, Alt+ArrowDown", "React only: move the item before or after its neighbour, reported to <code>onMove</code>."],
  ],
  a11y: [
    "The tree is one tab stop: the selected item, else the first, carries <code>tabindex=\"0\"</code> and the others <code>-1</code>.",
    "Focus is on the tree item; its row draws the ring. A tree item cannot hold buttons, so row actions run from keys named in <code>aria-keyshortcuts</code>.",
    "The plain HTML here wires selection, expansion and the arrow keys for the demo only. In your own page write the same, or use the React components.",
  ],
  motion: [
    "The chevron turns over <code>--sd-motion-move</code>. Hover and selection fade over <code>--sd-motion-fast</code>.",
    "<code>prefers-reduced-motion</code> removes the turn.",
  ],
  responsive: [
    "Rows are 32px tall at any width and the label cuts with an ellipsis, so a narrow column keeps one line per item.",
  ],
  notes: [
    "In a framework that renders the tree, render <code>aria-expanded</code> and <code>aria-selected</code> yourself.",
    "A drop never moves anything by itself: the app reorders its own data from the <code>onMove</code> report.",
  ],
  related: [
    "sidebar",
    "rows",
    "owned",
    "nav-bars",
  ],
};
