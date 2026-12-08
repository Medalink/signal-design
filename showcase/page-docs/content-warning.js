/** The doc sections of lib-content-warning.html: see page-docs/index.js. */
export default {
  intro: "Media or a file hidden behind a short warning until the reader opens it.",
  when: [
    "Images or files that some readers would rather opt in to.",
    "A group's rule that some content is covered."
  ],
  notWhen: [
    "A few words inside a sentence: use a spoiler.",
    "Content that is not sensitive."
  ],
  usage: "&lt;div class=\"sd-cw\" style=\"width: 18rem\"&gt;\n  &lt;div class=\"sd-cw-media\" id=\"media\"&gt;...&lt;/div&gt;\n  &lt;div class=\"sd-cw-cover\"&gt;\n    &lt;span class=\"sd-badge\" id=\"warn\"&gt;Flashing images&lt;/span&gt;\n    &lt;button type=\"button\" class=\"sd-btn sd-btn-sm sd-cw-toggle\" data-sd-cw aria-expanded=\"false\" aria-controls=\"media\" aria-describedby=\"warn\"&gt;\n      &lt;span class=\"sd-cw-show\"&gt;Show&lt;/span&gt;&lt;span class=\"sd-cw-hide\"&gt;Hide&lt;/span&gt;\n    &lt;/button&gt;\n  &lt;/div&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "sd-cw",
      "type": "class",
      "desc": "Wraps <code>sd-cw-media</code> and <code>sd-cw-cover</code>."
    },
    {
      "name": "data-sd-cw",
      "type": "attribute",
      "desc": "Flips it and fires <code>sd:cw</code>. Needs <code>init()</code>."
    },
    {
      "name": "aria-expanded",
      "type": "ARIA",
      "desc": "On the toggle, the state; <code>aria-controls</code> names the media."
    },
    {
      "name": "ContentWarning",
      "type": "element",
      "desc": "The React component with <code>label</code>, <code>open</code>, <code>defaultOpen</code> and <code>onOpenChange</code>."
    }
  ],
  a11y: [
    "Closed, the media is out of sight, tab order and assistive tech.",
    "The warning chip describes the toggle through <code>aria-describedby</code>."
  ],
  responsive: [
    "Set the width on <code>sd-cw</code>."
  ],
  related: [
    "spoilers",
    "attachments",
    "messages"
  ],
};
