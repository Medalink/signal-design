/** The doc sections of lib-marks.html: see page-docs/index.js. */
export default {
  intro: "Inline highlights for comments, suggestions, mentions, and matches, plus markers in the margin.",
  when: [
    "A span of text something is attached to: a comment, a suggested insertion or deletion, a mention, a detected name.",
    "Matches of a search or a writing check that the reader steps through.",
    "A comment or suggestion on a whole block, shown as a marker in the margin.",
    "Every word of a transcript, each one a target that seeks the media and shows how sure the model was.",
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
    { name: "sd-words", type: "class", desc: "A transcript paragraph with the line height the fills and lines of its words need. Put <code>data-sd-check-ignore=\"target\"</code> on it: its words are targets inside running text (WCAG 2.5.8)." },
    { name: "sd-word-time", type: "class", desc: "The mono timestamp that leads a transcript line. It cannot be selected." },
    { name: "sd-word", type: "class", desc: "One transcript word. Give it <code>role=\"button\"</code>, <code>tabindex=\"0\"</code> on one word of the transcript and <code>-1</code> on the rest, and move the stop with the arrow keys." },
    { name: "data-state", type: "attribute", desc: "On a word: <code>low</code> (confidence under the threshold: amber, dashed line), <code>alt</code> (a second model heard another word: pink, double line), <code>fixed</code> (a glossary or OCR fix was applied: grey, dotted line) or <code>verified</code> (a person approved it: green, thin line). The app decides it, so the shading, the queue and the timeline flags agree." },
    { name: "--conf", type: "token", desc: "A low word's confidence from 0 to 1, set inline. The fill deepens as it falls." },
    { name: "data-playing", type: "attribute", desc: "On the word under the playhead: an accent fill. <code>aria-current</code> on a word is the selected one and <code>data-match</code> is a search hit." },
    { name: "sd-word-note", type: "class", desc: "The second word (<code>→sea</code>) or the percent (<code>61%</code>) after a word, in mono." },
    { name: "Mark, GutterBlock, GutterMarker", type: "function", desc: "The React components. <code>Mark</code> turns into a button when it has <code>onClick</code>." },
  ],
  a11y: [
    "A mark that opens something takes <code>role=\"button\"</code> and <code>tabindex=\"0\"</code>; React adds both with <code>onClick</code>.",
    "Meaning never rests on color alone: a deletion is struck through, a check is dashed, and the current match gets an outline.",
    "Each word state differs by line shape as well as color (dashed, double, dotted, thin solid), and in a Windows contrast theme the selected and playing words are drawn in the system colors.",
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
