/** The doc sections of lib-surfaces.html: see page-docs/index.js. */
export default {
  when: [
    "Change the link color or control fill on hover. Show an outline for keyboard focus.",
    "Use <code>data-sd-sweep=\"progress\"</code> to follow a value such as the percentage of a file prepared for export.",
    "Auto-hide a scrollbar when the content and its position stay clear without a permanent thumb.",
  ],
  notWhen: [
    "Use a plain label for text that has no action.",
    "For work of unknown duration, use a busy button or an indeterminate progress bar.",
    "When the scroll position needs to stay visible, call <code>init({ scrollbars: \"always\" })</code>.",
  ],
  usage: "&lt;button type=\"button\" class=\"sd-btn\" data-sd-copy=\"Review notes.pdf\"&gt;Copy filename&lt;/button&gt;\n&lt;span data-sd-sweep=\"progress\" style=\"--sd-sweep: 0.5\"&gt;Preparing review notes&lt;/span&gt;\n&lt;span&gt;50%&lt;/span&gt;\n\n&lt;script type=\"module\"&gt;\n  import { init } from \"signal-design/js\";\n  init();\n&lt;/script&gt;",
  api: [
    { name: "--sd-motion-fast", type: "token", def: "120ms", desc: "Duration of a color or fill change." },
    { name: "--sd-sweep", type: "token", def: "1", desc: "Position from 0 to 1. Progress mode uses muted text ahead of the band." },
    { name: "data-sd-sweep", type: "attribute", desc: "Set <code>progress</code> on a label to display a value you supply." },
    { name: "init({ scrollbars })", type: "function", def: "auto", desc: "auto hides the thumb when idle; always keeps scrollbars visible." },
    { name: "setScrollbars(mode)", type: "function", desc: "Changes the scrollbar mode after init()." },
    { name: "initScrollbars(mode)", type: "function", desc: "The scrollbars alone, for pages that skip init(), such as React ones." },
    { name: "data-sd-scrollbars", type: "attribute", desc: "Set on the html element with the mode." },
    { name: "data-sd-scrolling", type: "attribute", desc: "On whatever scrolls, while it scrolls and for 2s after." },
  ],
  a11y: [
    "Keep progress readable as a number. The sweep stops in reduced motion and forced colors.",
    "A scroll box that has no focusable child needs <code>tabindex=\"0\"</code> and an <code>aria-label</code> so a keyboard user can scroll it.",
    "Scrollbars change only the thumb color, so layout does not shift when they appear.",
  ],
  motion: [
    "Hover changes color in 120ms. The text stays in place when the pointer moves across controls.",
    "The scrollbar thumb appears on scroll and hides two seconds after scrolling stops.",
  ],
  notes: [
    "Hover and focus use CSS. For auto-hiding scrollbars in a framework page, call <code>initScrollbars()</code> once.",
  ],
  related: [
    "buttons",
    "nav-bars",
    "feedback",
    "layout",
  ],
};
