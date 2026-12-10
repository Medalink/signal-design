/** The doc sections of lib-deck.html: see page-docs/index.js. */
export default {
  intro: "Slides that fill the deck one at a time, moved by the keys, a swipe, a button or a link to a slide.",
  when: [
    "A talk, a walkthrough or a report shown one screen at a time.",
    "A few steps of a story inside a page, each with room for a figure."
  ],
  notWhen: [
    "Content a reader scans or searches: use a reading page (see Layout).",
    "Steps of a form: use <code>sd-steps</code> (see Combobox and tags).",
    "Tabs of one view: use <code>sd-tabs</code> (see Bars and tabs)."
  ],
  usage: "&lt;section class=\"sd-deck\" data-sd-deck=\"page\" aria-label=\"Release review\"&gt;\n  &lt;div class=\"sd-deck-slides\" tabindex=\"0\" role=\"group\" aria-label=\"Slides\"&gt;\n    &lt;section class=\"sd-slide\" id=\"shipped\" aria-labelledby=\"shipped-h\"&gt;\n      &lt;h2 class=\"sd-display\" id=\"shipped-h\"&gt;What shipped&lt;/h2&gt;\n    &lt;/section&gt;\n  &lt;/div&gt;\n  &lt;footer class=\"sd-deck-bar\"&gt;\n    &lt;button class=\"sd-btn sd-btn-ghost sd-btn-icon\" type=\"button\" data-sd-deck-go=\"prev\" aria-label=\"Previous slide\"&gt;…&lt;/button&gt;\n    &lt;span class=\"sd-deck-count\" data-sd-deck-count&gt;&lt;/span&gt;\n    &lt;div class=\"sd-progress\" role=\"progressbar\" aria-label=\"Slides\"&gt;&lt;/div&gt;\n    &lt;button class=\"sd-btn sd-btn-ghost sd-btn-icon\" type=\"button\" data-sd-deck-go=\"next\" aria-label=\"Next slide\"&gt;…&lt;/button&gt;\n  &lt;/footer&gt;\n&lt;/section&gt;",
  api: [
    {
      "name": "sd-deck",
      "type": "class",
      "desc": "The deck: the strip of slides over an optional bar. It fills the viewport unless <code>--deck-h</code> is set."
    },
    {
      "name": "data-sd-deck",
      "type": "attribute",
      "desc": "Wires the deck. The value <code>page</code> also takes the keys when the focus is outside the deck and keeps the id of the slide in view in the address, so a link opens that slide."
    },
    {
      "name": "sd-deck-slides",
      "type": "class",
      "desc": "The strip. Its scroll position is the deck's state: scroll it, link to a slide's id or call <code>goToSlide()</code>."
    },
    {
      "name": "sd-slide",
      "type": "class",
      "desc": "One slide. Its content is centered, held to <code>--deck-measure</code> and scrolls down when it is taller than the deck."
    },
    {
      "name": "aria-current=\"true\"",
      "type": "ARIA",
      "desc": "Written on the slide in view."
    },
    {
      "name": "sd-deck-bar",
      "type": "class",
      "desc": "The bar under the slides. An <code>sd-progress</code> in it shows the place in the deck; <code>sd-deck-title</code> and <code>sd-deck-count</code> are its text."
    },
    {
      "name": "data-sd-deck-go=\"first|prev|next|last\"",
      "type": "attribute",
      "desc": "A button that moves the deck. It is disabled at the end it points to. Outside the deck, name the deck with <code>aria-controls</code>."
    },
    {
      "name": "data-sd-deck-count",
      "type": "attribute",
      "desc": "Gets the text \"3 / 17\" (label <code>deck.count</code>)."
    },
    {
      "name": "data-sd-deck-full",
      "type": "attribute",
      "desc": "A button that shows the deck full screen. <code>aria-pressed</code> is written on it, and it is hidden where the browser has no full screen."
    },
    {
      "name": "--deck-h, --deck-measure, --deck-gutter",
      "type": "token",
      "def": "100dvh, 72rem, 24px",
      "desc": "The deck's height, the widest a slide's content runs and the least space at its sides."
    },
    {
      "name": "goToSlide(deck, to)",
      "type": "function",
      "desc": "Shows a slide: its place from 0, its element or id, or <code>\"first\"</code>, <code>\"prev\"</code>, <code>\"next\"</code>, <code>\"last\"</code>."
    },
    {
      "name": "initDeck()",
      "type": "function",
      "desc": "Called by <code>init()</code>. Call it again after adding a deck or slides, or by itself on a page that skips <code>init()</code>."
    },
    {
      "name": "sd:deck",
      "type": "event",
      "desc": "Fired on the deck when another slide comes into view. <code>detail</code> is <code>{ index, count, slide }</code>."
    }
  ],
  keyboard: [
    ["→ or Page Down or Space", "Next slide"],
    ["← or Page Up or Shift Space", "Previous slide"],
    ["Home / End", "First and last slide"]
  ],
  a11y: [
    "Name the deck with <code>aria-label</code> and each slide with <code>aria-labelledby</code> pointing at its heading. The deck's name must differ from every slide's.",
    "The strip scrolls, so give it <code>tabindex=\"0\"</code>, <code>role=\"group\"</code> and an <code>aria-label</code>: the keys then work from it with no button focused.",
    "Every slide stays in the page, so a screen reader reads the deck as one document and Tab walks into the next slide, which scrolls into view.",
    "The keys are left alone inside a field, a menu, a tab list, a slider and an open dialog, and Space still presses a focused button.",
    "The progress bar reads \"Slide 3 of 17\" (label <code>deck.slide</code>)."
  ],
  motion: [
    "A key or a button cuts to the slide. A swipe scrolls and snaps as the browser does."
  ],
  responsive: [
    "Under 48rem a slide starts at its top instead of centering, with 16px at its sides.",
    "Printing puts each slide on a page of its own and drops the bar."
  ],
  notes: [
    "Give every slide an <code>id</code>. A plain <code>&lt;a href=\"#id\"&gt;</code> then opens it, with no script.",
    "A framework can render the slides: the script writes <code>aria-current</code> on the slide in view and nothing else on them."
  ],
  related: [
    "layout",
    "nav-bars",
    "feedback"
  ],
};
