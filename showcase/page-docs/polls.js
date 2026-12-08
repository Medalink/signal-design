/** The doc sections of lib-polls.html: see page-docs/index.js. */
export default {
  intro: "A question with options, votes and a result, inside a conversation.",
  when: [
    "Asking a group to pick a time, a place or a plan.",
    "A decision that stays visible after it closes."
  ],
  notWhen: [
    "A free-text answer: ask in a message.",
    "A setting with one choice: use option cards or a segmented control."
  ],
  usage: "&lt;div class=\"sd-poll\"&gt;\n  &lt;div class=\"sd-poll-head\"&gt;&lt;span class=\"sd-badge\"&gt;Open&lt;/span&gt;&lt;time&gt;Closes Fri&lt;/time&gt;&lt;/div&gt;\n  ...\n  &lt;div class=\"sd-poll-foot\"&gt;12 votes&lt;/div&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "sd-poll",
      "type": "class",
      "desc": "The poll, with <code>-head</code> and <code>-foot</code>."
    },
    {
      "name": "data-chosen",
      "type": "attribute",
      "desc": "On the option the viewer chose, with a check icon labelled for screen readers."
    },
    {
      "name": "sd-poll-voters",
      "type": "class",
      "desc": "A <code>b</code> per voter, in their <code>--who</code> color."
    },
    {
      "name": "disabled",
      "type": "attribute",
      "desc": "On options once the poll is decided or closed."
    }
  ],
  a11y: [
    "The chosen option is named, not only drawn.",
    "Options are real buttons, disabled once closed."
  ],
  related: [
    "messages",
    "event-card",
    "tasklist"
  ],
};
