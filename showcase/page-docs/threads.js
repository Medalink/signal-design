/** The doc sections of lib-threads.html: see page-docs/index.js. */
export default {
  intro: "A reply chip under a message and the panel that opens beside it with the replies.",
  when: [
    "Side conversations that should not fill the main feed.",
    "Showing how many replies a message has and who wrote them."
  ],
  notWhen: [
    "A single reply quoting a message: use message replies (see Messages).",
    "A flat chat with no side conversations."
  ],
  usage: "&lt;button class=\"sd-thread-chip\" aria-expanded=\"false\" aria-controls=\"thread\"&gt;\n  &lt;span class=\"sd-avatar-stack\" aria-hidden=\"true\"&gt;&lt;span class=\"sd-avatar\" data-tone=\"accent\"&gt;M&lt;/span&gt;&lt;/span&gt;\n  &lt;b&gt;1 reply&lt;/b&gt;&lt;time datetime=\"12:31\"&gt;12:31 PM&lt;/time&gt;\n&lt;/button&gt;\n\n&lt;section class=\"sd-thread\" id=\"thread\" aria-label=\"Thread\"&gt;\n  &lt;header class=\"sd-thread-head\"&gt;&lt;h2 class=\"sd-thread-title\"&gt;Thread&lt;/h2&gt;&lt;/header&gt;\n  ...\n&lt;/section&gt;",
  api: [
    {
      "name": "sd-thread-chip",
      "type": "class",
      "desc": "A button under the root message: avatars, a reply count and a time."
    },
    {
      "name": "sd-thread",
      "type": "class",
      "desc": "The panel, with <code>-head</code>, <code>-title</code>, <code>-body</code>, <code>-root</code>, <code>-replies</code> and <code>-foot</code>."
    },
    {
      "name": "aria-expanded, aria-controls",
      "type": "ARIA",
      "desc": "On the chip, while the panel is open."
    },
    {
      "name": "data-compact",
      "type": "attribute",
      "desc": "On a reply <code>sd-message</code>: no time column."
    }
  ],
  a11y: [
    "The root row takes <code>aria-current</code> while its thread is open.",
    "Label the panel with <code>aria-label=\"Thread\"</code> and give its close button a label."
  ],
  responsive: [
    "Below 640px the panel sits under the messages instead of beside them."
  ],
  related: [
    "messages",
    "feed",
    "composer"
  ],
};
