/** The doc sections of lib-rules.html: see page-docs/index.js. */
export default {
  intro: "Use spacing to group related content, contrast to show priority and color to communicate state.",
  when: [
    "Start a screen by identifying the subject, its current state and the next useful action.",
    "Try the same layout with a long name, no results, an error and work in progress. Keep recovery close to the problem.",
    "Compare examples in ink, graphite and paper. Then navigate with the keyboard at phone width.",
  ],
  notWhen: [
    "For a control that already exists, start with its component reference. It includes the markup and keyboard behavior.",
    "When a framework renders state, let it update ARIA and omit the matching Signal behavior attribute.",
  ],
  usage: "&lt;section class=\"sd-region\" aria-labelledby=\"project\"&gt;\n  &lt;div class=\"sd-region-head\"&gt;\n    &lt;h2 class=\"sd-region-title\" id=\"project\"&gt;Homepage update&lt;/h2&gt;\n    &lt;span class=\"sd-badge\" data-tone=\"pending\"&gt;In review&lt;/span&gt;\n  &lt;/div&gt;\n  &lt;button class=\"sd-btn sd-btn-primary\" type=\"button\" data-sd-toggle=\"files\" aria-controls=\"files\" aria-expanded=\"false\"&gt;Review files&lt;/button&gt;\n  &lt;div class=\"sd-expand\" id=\"files\"&gt;&lt;div&gt;index.html and app.css&lt;/div&gt;&lt;/div&gt;\n&lt;/section&gt;",
  api: [
    { name: "sd-", type: "class", desc: "The prefix of every Signal class, such as <code>sd-btn</code> and <code>sd-badge</code>." },
    { name: "data-tone", type: "attribute", def: "unset", desc: "accent, success, danger, warning, pending, extra, or neutral. A component never takes a color class." },
    { name: "aria-pressed", type: "ARIA", desc: "A toggled or chosen control. The CSS styles it, and your code can set it." },
    { name: "aria-expanded", type: "ARIA", desc: "An open or closed control. <code>data-sd-toggle</code> keeps it in sync with its panel." },
    { name: "aria-current", type: "ARIA", desc: "The current location in navigation, such as <code>aria-current=\"page\"</code>. Use the foreground color for the current link." },
    { name: "aria-selected", type: "ARIA", desc: "The chosen tab, option, or row." },
    { name: "data-sd-*", type: "attribute", desc: "Behavior that <code>init()</code> wires, such as <code>data-sd-seg</code>, <code>data-sd-toggle</code>, and <code>data-sd-open</code>." },
    { name: "init()", type: "function", desc: "Wires every <code>data-sd-*</code> attribute once. Its listeners are delegated, so markup added later works." },
    { name: "data-sd-check-ignore", type: "attribute", desc: "Exempts an element from named <code>signal-design check</code> rules, for what is right on purpose." },
  ],
  a11y: [
    "Keep labels visible while a field contains a value. Pair errors with a specific way to correct them.",
    "Use fill alone to mark a selected segment or icon toggle. The outline follows keyboard focus.",
    "Test both a keyboard and touch. Run <code>npx signal-design check &lt;url&gt; --a11y</code> for the automated checks.",
  ],
  motion: [
    "Use <code>--sd-motion-press</code> for the 80ms acknowledgment of a press and <code>--sd-motion-fast</code> for a 120ms state change.",
    "A layer enters in 180ms and exits in 120ms. Use the enter and exit easing tokens. A move or resize takes 200ms.",
    "Change the text color or control fill on hover. Keep labels, counts and status marks steady and legible.",
    "Respect <code>prefers-reduced-motion</code>. Keep the result readable when transitions and loops stop.",
  ],
  notes: [
    "Use native elements and Signal classes. Source colors, corners, motion, space and elevation from the corresponding tokens.",
    "Keep headings, navigation and focus marks neutral. Use <code>text-fg-muted</code> or <code>text-fg-faint</code> for secondary text.",
    "Give each state one writer. Drive appearance from the same attributes a screen reader uses.",
  ],
  related: [
    "color",
    "type",
    "owned",
    "buttons",
  ],
};
