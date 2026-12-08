/** The doc sections of lib-attachments.html: see page-docs/index.js. */
export default {
  when: [
    "A banner states something about the whole view, such as an update or a lost connection.",
    "A message carries a file, a text-file preview, or an image attachment.",
    "A call grid shows speaking, muted and raised-hand states with <code>sd-tiles</code>.",
  ],
  notWhen: [
    "Plain text in a message: the message's own text does that (see Messages).",
    "A result or a note about an action: feedback does that (see Feedback).",
    "Fetching previews, storing files or counting votes: these parts style state; the app owns the data.",
  ],
  usage: "&lt;div class=\"sd-file\"&gt;\n  &lt;span class=\"sd-file-type\"&gt;PDF&lt;/span&gt;\n  &lt;span class=\"sd-file-body\"&gt;\n    &lt;span class=\"sd-file-name\"&gt;onboarding-flow-v3.pdf&lt;/span&gt;\n    &lt;span class=\"sd-file-meta\"&gt;2.4 MB&lt;/span&gt;\n  &lt;/span&gt;\n  &lt;button class=\"sd-btn sd-btn-sm\"&gt;Open&lt;/button&gt;\n&lt;/div&gt;",
  api: [
    { name: "sd-banner", type: "class", desc: "A full-width notice with a <code>data-tone</code>; <code>sd-banner-actions</code> holds buttons. Use <code>role=\"status\"</code> or <code>role=\"alert\"</code>." },
    { name: "sd-file", type: "class", desc: "A file row with <code>-type</code>, <code>-body</code>, <code>-name</code> and <code>-meta</code>. A <code>button.sd-file</code> opens the file on click." },
    { name: "sd-file-preview", type: "class", desc: "A <code>pre</code> as the last child of a <code>div.sd-file</code>, never inside a button: mono, muted, clipped to 7 lines." },
    { name: "button.sd-shot", type: "class", desc: "An image attachment that opens a viewer. <code>sd-shot-hint</code> is a decorative icon on hover; <code>aria-busy</code> shows <code>sd-shot-status</code>; <code>data-failed</code> shows <code>sd-shot-note</code>. Set <code>--ratio</code> and a width." },
    { name: "sd-tiles, sd-tile", type: "class", desc: "A call grid; <code>data-speaking</code>, <code>data-muted</code> and <code>data-hand</code> on a tile show its state." },
    { name: "sd-grid-picker", type: "class", desc: "A <code>role=\"listbox\"</code> grid of options, with <code>--cols</code> for the column count." },
  ],
  keyboard: [
    ["Tab", "Reaches banner actions, file buttons, and image buttons."],
    ["Enter / Space", "Opens a file or image button."],
  ],
  a11y: [
    "Give image attachments real <code>alt</code> text; a decorative <code>sd-shot-hint</code> is <code>aria-hidden</code>.",
    "Give banners <code>role=\"status\"</code> for updates or <code>role=\"alert\"</code> for errors.",
  ],
  motion: [
    "Hover and focus changes on file and image rows run 120ms; an <code>sd-shot</code> fill runs 120ms.",
    "<code>prefers-reduced-motion</code> cuts transitions to 0.01ms.",
  ],
  responsive: [
    "Banners and file rows fill the message body; set a width and <code>--ratio</code> on an <code>sd-shot</code> to keep its shape.",
  ],
  notes: [
    "Inside a message, these blocks pick up the row's hover fill; they do not take their own.",
    "Voice notes, content warnings, polls, event cards, task lists, acknowledge bars, and link cards each have their own page.",
  ],
  related: [
    "messages",
    "composer",
    "feedback",
    "overlays",
    "voice",
    "content-warning",
    "polls",
    "event-card",
    "tasklist",
    "ack",
    "link-cards",
  ],
};
