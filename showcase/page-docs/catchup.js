/** The doc sections of lib-catchup.html: see page-docs/index.js. */
export default {
  intro: "A summary card above the first unread message: what happened while the reader was away.",
  when: [
    "Opening a busy conversation after time away.",
    "Mentions, polls and the most-reacted message in up to three lines."
  ],
  notWhen: [
    "A conversation with nothing new.",
    "A live count of unread messages: use a count badge."
  ],
  usage: "&lt;section class=\"sd-catchup\" aria-label=\"While you were away\"&gt;\n  &lt;header class=\"sd-catchup-head\"&gt;&lt;h3 class=\"sd-catchup-title\"&gt;While you were away&lt;/h3&gt;&lt;/header&gt;\n  &lt;ul class=\"sd-catchup-list\"&gt;\n    &lt;li&gt;&lt;span class=\"sd-catchup-mark\"&gt;@&lt;/span&gt;&lt;span class=\"sd-catchup-text\"&gt;Maya mentioned you&lt;/span&gt;&lt;/li&gt;\n  &lt;/ul&gt;\n&lt;/section&gt;",
  api: [
    {
      "name": "sd-catchup",
      "type": "class",
      "desc": "The card, with <code>-head</code>, <code>-title</code>, <code>-stat</code>, <code>-list</code>, <code>-mark</code>, <code>-text</code>, <code>-count</code> and <code>-actions</code>."
    },
    {
      "name": "sd-catchup-mark",
      "type": "class",
      "desc": "Leads each line: <code>@</code> for a mention, an icon for polls, an emoji for the most-reacted message."
    },
    {
      "name": "sd-marker",
      "type": "class",
      "desc": "With <code>data-tone=\"pending\"</code>, the new-messages line under the card."
    }
  ],
  a11y: [
    "Label the card with <code>aria-label</code>.",
    "Marks are decoration; the text says the same."
  ],
  related: [
    "feed",
    "messages",
    "activity"
  ],
};
