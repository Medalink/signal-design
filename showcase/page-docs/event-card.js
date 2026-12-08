/** The doc sections of lib-event-card.html: see page-docs/index.js. */
export default {
  intro: "A card for something planned in a conversation: when, where, who is coming and an answer.",
  when: [
    "Planning a meetup or a call inside a group.",
    "Collecting yes, maybe and no from members."
  ],
  notWhen: [
    "A calendar view: use the schedule.",
    "A question with several options: use a poll."
  ],
  usage: "&lt;div class=\"sd-event-card\"&gt;\n  &lt;div class=\"sd-event-card-head\"&gt;&lt;h3 class=\"sd-event-card-title\"&gt;Brunch&lt;/h3&gt;&lt;/div&gt;\n  &lt;p class=\"sd-event-card-line\"&gt;Sat 10:00 · Harbour Cafe&lt;/p&gt;\n  &lt;div class=\"sd-event-card-rsvp\"&gt;&lt;button class=\"sd-btn sd-btn-sm\" aria-pressed=\"false\"&gt;Going&lt;/button&gt;&lt;/div&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "sd-event-card",
      "type": "class",
      "desc": "The card, with <code>-head</code>, <code>-title</code>, <code>-line</code>, <code>-who</code>, <code>-count</code>, <code>-rsvp</code> and <code>-add</code>."
    },
    {
      "name": "aria-pressed",
      "type": "ARIA",
      "desc": "On an RSVP button: the viewer's answer, drawn in success with a check icon."
    },
    {
      "name": "sd-avatar-stack",
      "type": "class",
      "desc": "Who is coming."
    },
    {
      "name": "EventCard",
      "type": "element",
      "desc": "The React component."
    }
  ],
  a11y: [
    "The answer is a pressed state, not color alone.",
    "\"Add to calendar\" is a link with a visible name."
  ],
  related: [
    "polls",
    "messages",
    "tasklist"
  ],
};
