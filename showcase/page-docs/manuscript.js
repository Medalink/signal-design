/** The doc sections of lib-manuscript.html: see page-docs/index.js. */
export default {
  intro: "One page at a reading measure, in the interface, reading, or mono face.",
  when: [
    "Prose a person writes or reads at length: a chapter, an article, a draft in an editor.",
    "A document surface that needs a reading measure of about 66 characters and room for margin markers.",
  ],
  notWhen: [
    "Interface text and short copy. Plain elements and the type scale cover it (see Type, Elements).",
    "A card that holds one fact. Use a card or panel (see Surfaces).",
    "Code with a header and a copy button. Use <code>sd-code</code> (see Setup).",
  ],
  usage: "&lt;div class=\"sd-manuscript\"&gt;\n  &lt;article class=\"sd-manuscript-page\" data-face=\"reading\" style=\"--measure: 38rem\" tabindex=\"0\" aria-label=\"Chapter one\"&gt;\n    &lt;h1&gt;Chapter one&lt;/h1&gt;\n    &lt;p&gt;The harbour woke before the town did.&lt;/p&gt;\n  &lt;/article&gt;\n&lt;/div&gt;",
  api: [
    { name: "sd-manuscript", type: "class", desc: "The scroller on the canvas. It holds one page and keeps its padding as it shrinks." },
    { name: "sd-manuscript-page", type: "class", desc: "One page: a card fill, a reading size and line height, and styled headings, quotes and lists." },
    { name: "--measure", type: "token", def: "40rem", desc: "The page width, set on the page. It shrinks with its container." },
    { name: "data-face", type: "attribute", desc: "<code>reading</code> sets the page in the reading face (Literata) with real italics and a semibold for strong text. <code>mono</code> sets it in Source Code Pro. Without it the page takes the interface face." },
    { name: "sd-reading", type: "class", desc: "The same reading face on any element that is not a manuscript page." },
    { name: "sd-statusbar-cell", type: "class", desc: "A direct child of <code>sd-statusbar[data-cells]</code>. Use a button for an action and a link for a destination. <code>sd-statusbar-end</code> pushes it to the far side." },
    { name: "Manuscript, StatusSegment", type: "function", desc: "The React components. <code>measure</code> and <code>face</code> set the page; <code>wrapRef</code> reaches the scroller." },
  ],
  a11y: [
    "A page that scrolls takes <code>tabindex=\"0\"</code> and an <code>aria-label</code> so a keyboard can reach and scroll it.",
    "A status bar segment that does something is a button; a plain fact is text. Color sits on its dot, never its words.",
  ],
  motion: [
    "A status bar button fades its fill over <code>--sd-motion-fast</code>.",
  ],
  responsive: [
    "The page padding runs from 20px to 64px with the viewport and the page never exceeds its container.",
  ],
  notes: [
    "Marks and margin markers live inside the page (see Marks and gutters).",
    "The interface never uses the reading face; only the prose to be read does.",
  ],
  related: [
    "marks",
    "toolbar",
    "type",
    "window",
  ],
};
