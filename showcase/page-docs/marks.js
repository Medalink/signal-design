/** The doc sections of lib-marks.html: see page-docs/index.js. */
export default {
  intro: "Inline highlights for comments, suggestions, mentions, and matches, plus markers in the margin.",
  when: [
    "A span of text something is attached to: a comment, a suggested insertion or deletion, a mention, a detected name.",
    "Matches of a search or a writing check that the reader steps through.",
    "A comment or suggestion on a whole block, shown as a marker in the margin.",
  ],
  notWhen: [
    "A status or a count in a sentence. Use a badge or a count (see Badges).",
    "A link that only navigates. Use a plain link.",
    "Highlighting for emphasis. Use <code>em</code> or <code>strong</code>.",
  ],
  usage: "&lt;mark class=\"sd-mark\" data-mark=\"comment\"&gt;the harbour&lt;/mark&gt;\n&lt;ins class=\"sd-mark\" data-mark=\"insert\"&gt;added&lt;/ins&gt;\n&lt;del class=\"sd-mark\" data-mark=\"delete\"&gt;removed&lt;/del&gt;\n\n&lt;p class=\"sd-gutter-block\"&gt;The harbour woke…\n  &lt;button type=\"button\" class=\"sd-gutter-marker\" data-kind=\"comment\" aria-label=\"2 comments\"&gt;2&lt;/button&gt;\n&lt;/p&gt;",
  api: [
    { name: "sd-mark", type: "class", desc: "An inline span with something attached. Use <code>mark</code>, <code>ins</code>, <code>del</code>, <code>a</code> or <code>span</code>. Underlines and fills wrap across lines." },
    { name: "data-mark", type: "attribute", desc: "<code>comment</code> (grey fill), <code>insert</code> (green), <code>delete</code> (pink, struck through), <code>mention</code> (the person's color), <code>entity</code> (dotted underline), <code>find</code> (grey fill) or <code>check</code> (dashed underline)." },
    { name: "aria-current", type: "ARIA", desc: "On the open comment or the current find or check match. It gets the accent, a heavier line and an outline." },
    { name: "data-resolved", type: "attribute", desc: "A settled comment or marker: faint, with a dotted line." },
    { name: "--who", type: "token", desc: "A mention's color, set inline. It falls back to <code>--sd-extra</code>." },
    { name: "sd-gutter-block", type: "class", desc: "A block of a manuscript page that can carry a marker. <code>data-side=\"start\"</code> moves the marker to the other margin." },
    { name: "sd-gutter-marker", type: "class", desc: "A square button in the side padding, level with the first line. Its text is a count or glyph." },
    { name: "data-kind", type: "attribute", desc: "On a marker: <code>comment</code> or <code>suggestion</code> (a dashed edge)." },
    { name: "Mark, GutterBlock, GutterMarker", type: "function", desc: "The React components. <code>Mark</code> turns into a button when it has <code>onClick</code>." },
  ],
  a11y: [
    "A mark that opens something takes <code>role=\"button\"</code> and <code>tabindex=\"0\"</code>; React adds both with <code>onClick</code>.",
    "Meaning never rests on color alone: a deletion is struck through, a check is dashed, and the current match gets an outline.",
    "A gutter marker's <code>aria-label</code> says what it is (\"2 comments\"), since its text is only a count.",
  ],
  motion: [
    "Fills and line colors fade over <code>--sd-motion-fast</code>.",
  ],
  responsive: [
    "A gutter marker sits in the page padding and shrinks with it, down to the padding's width.",
  ],
  notes: [
    "Marks and markers belong inside a manuscript page (see Manuscript).",
    "Color means status only: insert, delete, the open comment and a person's mention. Everything else is grey.",
  ],
  related: [
    "manuscript",
    "toolbar",
    "badges",
    "color",
  ],
};
