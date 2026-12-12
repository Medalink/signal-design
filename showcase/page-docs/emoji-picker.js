/** The doc sections of lib-emoji-picker.html: see page-docs/index.js. */
export default {
  intro: "A grid of emoji to insert or react with, searchable by category, and a group's own custom emoji.",
  when: [
    "Adding a reaction or an emoji to a message.",
    "A group with its own emoji."
  ],
  notWhen: [
    "A fixed handful of reactions: show buttons directly.",
    "Choosing icons for the interface: use the icon set."
  ],
  usage: "&lt;div popover id=\"emoji\" class=\"sd-popover sd-emoji-picker\" role=\"dialog\" aria-label=\"Emoji\"&gt;\n  &lt;div class=\"sd-emoji-search\"&gt;&lt;!-- search icon --&gt;&lt;input type=\"search\" placeholder=\"Search emoji\" aria-label=\"Search emoji\"&gt;&lt;/div&gt;\n  &lt;div class=\"sd-emoji-cats\"&gt;...&lt;/div&gt;\n  &lt;div class=\"sd-emoji-scroll\"&gt;&lt;div class=\"sd-emoji-grid\"&gt;...&lt;/div&gt;&lt;/div&gt;\n  &lt;div class=\"sd-emoji-foot\"&gt;...&lt;/div&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "sd-emoji-picker",
      "type": "class",
      "desc": "The picker, with <code>-search</code>, <code>-cats</code>, <code>-scroll</code>, <code>-grid</code>, <code>-foot</code> and <code>-empty</code>."
    },
    {
      "name": "aria-pressed",
      "type": "ARIA",
      "desc": "On the current category, and on emoji the viewer already reacted with."
    },
    {
      "name": "data-group",
      "type": "attribute",
      "desc": "On a group's category button, with the group's initials or an image."
    },
    {
      "name": "data-add",
      "type": "attribute",
      "desc": "The empty slot at the end that adds an emoji."
    },
    {
      "name": "sd-emoji",
      "type": "class",
      "desc": "An <code>img</code> sized to the line (1.25em) with <code>alt=\":name:\"</code>."
    }
  ],
  a11y: [
    "Every emoji button needs a name; an image emoji takes its <code>alt</code>.",
    "<code>aria-current=\"true\"</code> marks the emoji the footer names."
  ],
  motion: [
    "The popover opens in 180ms. An emoji image responds to hover in 120ms and to press in 80ms. Its cell stays in place.",
  ],
  related: [
    "composer",
    "messages",
    "menus"
  ],
};
