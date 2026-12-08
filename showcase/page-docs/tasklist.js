/** The doc sections of lib-tasklist.html: see page-docs/index.js. */
export default {
  intro: "A list of tasks inside a message that people can tick off, with a bar for how many are done.",
  when: [
    "Shared to-dos in a group.",
    "Packing lists and plans that several people finish."
  ],
  notWhen: [
    "The state of build steps: use a checklist.",
    "A single yes or no: use a poll."
  ],
  usage: "&lt;section class=\"sd-tasklist\" aria-labelledby=\"tasks-h\"&gt;\n  &lt;header class=\"sd-tasklist-head\"&gt;&lt;span class=\"sd-tasklist-label\" id=\"tasks-h\"&gt;Packing&lt;/span&gt;&lt;span class=\"sd-tasklist-count\"&gt;1 of 3&lt;/span&gt;&lt;/header&gt;\n  &lt;div class=\"sd-progress\" data-tone=\"success\" style=\"--value: 33\"&gt;&lt;/div&gt;\n  &lt;ul class=\"sd-tasklist-items\"&gt;\n    &lt;li&gt;&lt;label&gt;&lt;input type=\"checkbox\" checked&gt; Tent&lt;/label&gt;&lt;/li&gt;\n  &lt;/ul&gt;\n&lt;/section&gt;",
  api: [
    {
      "name": "sd-tasklist",
      "type": "class",
      "desc": "The list, with <code>-head</code>, <code>-label</code>, <code>-count</code>, <code>-title</code>, <code>-items</code> and <code>-add</code>."
    },
    {
      "name": "input[type=checkbox]",
      "type": "element",
      "desc": "A real checkbox per item; ticked items go faint and struck through."
    },
    {
      "name": "b",
      "type": "element",
      "desc": "After the label, who ticked it, in <code>--who</code>."
    },
    {
      "name": "TaskList",
      "type": "element",
      "desc": "The React component."
    }
  ],
  keyboard: [
    [
      "Space",
      "Ticks the focused item."
    ]
  ],
  a11y: [
    "Name the list with <code>aria-labelledby</code>.",
    "The count is text, so the bar is not the only signal."
  ],
  related: [
    "checklist",
    "polls",
    "event-card"
  ],
};
