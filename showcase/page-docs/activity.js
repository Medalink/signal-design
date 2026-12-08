/** The doc sections of lib-activity.html: see page-docs/index.js. */
export default {
  intro: "An inbox of the things that need you, in tabs, with row actions and saved items that carry a reminder.",
  when: [
    "Mentions, replies and invites collected from every group.",
    "Saved messages with an optional reminder."
  ],
  notWhen: [
    "The people in a conversation: use the roster (see People).",
    "A live feed of events: use rows."
  ],
  usage: "&lt;section class=\"sd-activity\" aria-label=\"Activity\"&gt;\n  &lt;div class=\"sd-tabs\" role=\"tablist\"&gt;...&lt;/div&gt;\n  &lt;div class=\"sd-tabpanel\" role=\"tabpanel\"&gt;\n    &lt;a class=\"sd-item\" href=\"#\" data-unread&gt;\n      &lt;span class=\"sd-item-mark\"&gt;@&lt;/span&gt;\n      &lt;span class=\"sd-item-body\"&gt;&lt;span class=\"sd-item-title\"&gt;&lt;b class=\"sd-message-author\"&gt;Maya&lt;/b&gt; mentioned you&lt;/span&gt;&lt;/span&gt;\n      &lt;span class=\"sd-item-end\"&gt;&lt;time&gt;09:12&lt;/time&gt;&lt;/span&gt;\n    &lt;/a&gt;\n  &lt;/div&gt;\n&lt;/section&gt;",
  api: [
    {
      "name": "sd-activity",
      "type": "class",
      "desc": "Tabs and panels of <code>sd-item</code> rows."
    },
    {
      "name": "sd-item-mark",
      "type": "class",
      "desc": "A 24px box leading the row: <code>@</code>, an icon or an emoji."
    },
    {
      "name": "data-unread",
      "type": "attribute",
      "desc": "A pending-tone square at the left edge. Add an <code>sd-sr-only</code> \"Unread\" for assistive tech."
    },
    {
      "name": "sd-item-row, sd-item-actions",
      "type": "class",
      "desc": "A box around the link and an actions cell as siblings, because a link cannot hold a button."
    },
    {
      "name": "sd-badge",
      "type": "class",
      "desc": "With <code>data-tone=\"pending\"</code>, a clock icon and a time: the reminder on a saved item."
    }
  ],
  keyboard: [
    [
      "Tab",
      "Reaches the row link, then its action."
    ],
    [
      "Arrow keys",
      "Move between tabs."
    ]
  ],
  a11y: [
    "The row actions show on hover and keyboard focus, and always on touch.",
    "Mark the current row with <code>aria-current</code> on the link."
  ],
  related: [
    "people",
    "messages",
    "catchup",
    "hovercard"
  ],
};
