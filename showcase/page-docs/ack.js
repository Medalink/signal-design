/** The doc sections of lib-ack.html: see page-docs/index.js. */
export default {
  intro: "A \"Got it\" row under an announcement that shows how many members answered and, to the announcer, who has not.",
  when: [
    "An announcement everyone must read.",
    "A change a group has to confirm."
  ],
  notWhen: [
    "A yes or no question: use a poll.",
    "A message anyone may ignore."
  ],
  usage: "&lt;div class=\"sd-ack\"&gt;\n  &lt;button class=\"sd-btn sd-btn-sm\"&gt;Got it&lt;/button&gt;\n  &lt;span class=\"sd-cells sd-ack-cells\" aria-hidden=\"true\"&gt;&lt;i data-on&gt;&lt;/i&gt;&lt;i data-on&gt;&lt;/i&gt;&lt;i&gt;&lt;/i&gt;&lt;/span&gt;\n  &lt;span class=\"sd-ack-count\"&gt;2 of 3&lt;/span&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "sd-ack",
      "type": "class",
      "desc": "The bar, with <code>-cells</code>, <code>-count</code> and <code>-waiting</code>."
    },
    {
      "name": "sd-cells",
      "type": "class",
      "desc": "One <code>i</code> per member; <code>data-on</code> once they answered."
    },
    {
      "name": "sd-ack-waiting",
      "type": "class",
      "desc": "Names who has not answered. Show it only to the announcer, who gets no button."
    },
    {
      "name": "AckBar",
      "type": "element",
      "desc": "The React component; <code>showAction={false}</code> for the announcer."
    }
  ],
  a11y: [
    "After the reader answers, the button is <code>disabled</code> and <code>data-tone=\"success\"</code> and reads as done.",
    "The count is text; the cells are decoration."
  ],
  related: [
    "messages",
    "polls",
    "activity"
  ],
};
