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
  usage: "&lt;section class=\"sd-deck\" data-sd-deck=\"page\" aria-label=\"Release review\"&gt;\n  &lt;div class=\"sd-deck-slides\"&gt;\n    &lt;section class=\"sd-slide\" id=\"shipped\" aria-labelledby=\"shipped-h\" tabindex=\"0\"&gt;\n      &lt;h2 class=\"sd-display\" id=\"shipped-h\"&gt;What shipped&lt;/h2&gt;\n    &lt;/section&gt;\n  &lt;/div&gt;\n  &lt;footer class=\"sd-deck-bar\"&gt;\n    &lt;button class=\"sd-btn sd-btn-ghost sd-btn-icon\" type=\"button\" data-sd-deck-go=\"prev\" aria-label=\"Previous slide\"&gt;…&lt;/button&gt;\n    &lt;span class=\"sd-deck-count\" data-sd-deck-count&gt;&lt;/span&gt;\n    &lt;div class=\"sd-progress\" role=\"progressbar\" aria-label=\"Slides\"&gt;&lt;/div&gt;\n    &lt;button class=\"sd-btn sd-btn-ghost sd-btn-icon\" type=\"button\" data-sd-deck-go=\"next\" aria-label=\"Next slide\"&gt;…&lt;/button&gt;\n  &lt;/footer&gt;\n&lt;/section&gt;",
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
      "desc": "One slide. Its content is centered, held to <code>--deck-measure</code> and scrolls down when it is taller than the deck. It holds its positioned content, so a visually hidden label inside it does not widen the page."
    },
    {
      "name": "data-fill, sd-slide-fill",
      "type": "attribute, class",
      "desc": "<code>data-fill</code> on a slide gives the height left under its heading to the block marked <code>sd-slide-fill</code>, at least 14rem. A chart in that block fills it."
    },
    {
      "name": "sd-slide-backdrop",
      "type": "class",
      "desc": "A layer behind a slide's content, edge to edge: a canvas or a picture. It takes no clicks, so mark it <code>aria-hidden=\"true\"</code>. It covers the slide's first screen, so use it on a slide that fits the deck."
    },
    {
      "name": "data-scale",
      "type": "attribute",
      "desc": "On the deck: type, space and the measure grow with the deck past 1280 by 720, by the smaller of the two ratios, so a slide fills a large screen. At that size and under they are as written. Charts on the slides scale their text too. From 48rem up it also sets <code>--deck-gutter</code>, so set a gutter of your own on <code>sd-deck-slides</code>. The deck becomes a size container: give it a width when its parent does not, and a <code>position: fixed</code> part inside it is placed against the deck."
    },
    {
      "name": "--deck-scale",
      "type": "token",
      "def": "1",
      "desc": "The ratio <code>data-scale</code> works out, for a length of your own: <code>calc(17rem * var(--deck-scale, 1))</code>."
    },
    {
      "name": "data-enter",
      "type": "attribute",
      "desc": "On the deck: after a key or a button, the blocks of the slide that arrives rise in one after another. A swipe and reduced motion show the slide as it is."
    },
    {
      "name": "data-arrived",
      "type": "attribute",
      "desc": "Written on the slide a key or a button cut to, in a deck with <code>data-enter</code>, and removed when another slide is in view. Key a style of your own on it."
    },
    {
      "name": "data-focus=\"moved\"",
      "type": "attribute",
      "desc": "Written on a slide that took the focus without the Tab key and not straight from a slide that showed its ring: a click landed on it, a link opened it or a script focused it. That slide shows no focus ring. A slide reached with Tab shows its ring, and the ring follows the deck's keys from there. Removed when the focus leaves the slide."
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
      "desc": "A button that moves the deck. It is disabled at the end it points to. Outside the deck, give it <code>aria-controls</code> with the deck's <code>id</code>; a count or a full screen button outside the deck takes the same."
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
      "desc": "Shows a slide: its place from 0, its element or id, or <code>\"first\"</code>, <code>\"prev\"</code>, <code>\"next\"</code>, <code>\"last\"</code>. Those four words are steps even when a slide has one as its id; pass that slide's element instead."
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
    ["→", "Next slide (the previous one in a right-to-left deck)"],
    ["←", "Previous slide (the next one in a right-to-left deck)"],
    ["Page Down or Space", "Scrolls a slide taller than the deck, then the next slide"],
    ["Page Up or Shift Space", "Scrolls a slide taller than the deck back, then the previous slide"],
    ["Home / End", "First and last slide"],
    ["F", "Full screen on and off, in a deck with a <code>data-sd-deck-full</code> button. A held key does not repeat it."]
  ],
  a11y: [
    "Name the deck with <code>aria-label</code> and each slide with <code>aria-labelledby</code> pointing at its heading. The deck's name must differ from every slide's.",
    "Give each slide <code>tabindex=\"0\"</code>: a slide taller than the deck scrolls, and the keyboard reaches it that way. When the deck moves and the focus was in the slide that left, the focus goes to the slide that arrived. It shows a ring only if the slide that left showed one, which it does when Tab reached it; a slide focused by a click or a link shows none.",
    "Every slide stays in the page, so a screen reader reads the deck as one document and Tab walks into the next slide, which scrolls into view.",
    "The keys are left alone inside a field, a menu, a list box, a tab list, a tree, a grid, a radio group, a slider, a popover and a dialog that does not hold the deck. Space still presses a focused button or follows a focused link, and a focused part that scrolls sideways inside a slide keeps the arrow keys.",
    "A page holds one <code>data-sd-deck=\"page\"</code>. Its address names the slide in view; an address that names something inside a slide opens that slide and is kept.",
    "The progress bar reads \"Slide 3 of 17\" (label <code>deck.slide</code>)."
  ],
  motion: [
    "A key or a button cuts to the slide. A swipe scrolls and snaps as the browser does.",
    "With <code>data-enter</code>, the blocks of a slide a key or a button cut to rise in over <code>--sd-motion-enter</code>, each one <code>--sd-motion-press</code> after the one before. Reduced motion shows them at once."
  ],
  responsive: [
    "Under 48rem a slide starts at its top instead of centering, with 16px at its sides.",
    "Printing puts each slide on a page of its own and drops the bar.",
    "<code>data-scale</code> only grows a deck: under 1280 by 720 the sizes are the ones you wrote, so nothing shrinks on a small screen."
  ],
  notes: [
    "Give every slide an <code>id</code>. A plain <code>&lt;a href=\"#id\"&gt;</code> then opens it, with no script.",
    "A framework can render the slides: the script writes <code>aria-current</code> on the slide in view, <code>data-arrived</code> in a deck with <code>data-enter</code>, <code>data-focus</code> on a focused slide that shows no ring, and nothing else on them."
  ],
  related: [
    "layout",
    "nav-bars",
    "feedback"
  ],
};
