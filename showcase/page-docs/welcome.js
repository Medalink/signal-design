/** The doc sections of lib-welcome.html: see page-docs/index.js. */
export default {
  intro: "What a new member sees once on entering a group: the group tile, its name and size, the rules and labels to choose.",
  when: [
    "The first visit to a group, in the conversation area or a dialog.",
    "Asking a new member to pick labels."
  ],
  notWhen: [
    "A returning member: use the catch-up card.",
    "A sign-up form: use fields."
  ],
  usage: "&lt;section class=\"sd-welcome\" aria-labelledby=\"welcome-name\"&gt;\n  &lt;header class=\"sd-welcome-head\"&gt;\n    &lt;span class=\"sd-rail-tile\" role=\"img\" aria-label=\"Weekend Crew\"&gt;WC&lt;/span&gt;\n    &lt;div&gt;&lt;h2 class=\"sd-welcome-name\" id=\"welcome-name\"&gt;Weekend Crew&lt;/h2&gt;&lt;p class=\"sd-welcome-count\"&gt;12 members&lt;/p&gt;&lt;/div&gt;\n  &lt;/header&gt;\n  &lt;ol class=\"sd-welcome-rules\"&gt;&lt;li&gt;Be kind.&lt;/li&gt;&lt;/ol&gt;\n  &lt;button class=\"sd-btn\"&gt;Join the crew&lt;/button&gt;\n&lt;/section&gt;",
  api: [
    {
      "name": "sd-welcome",
      "type": "class",
      "desc": "The welcome, with <code>-head</code>, <code>-name</code>, <code>-count</code>, <code>-rules</code> and <code>-labels</code>."
    },
    {
      "name": "sd-welcome-labels",
      "type": "class",
      "desc": "A row of <code>sd-chip</code> toggles with <code>aria-pressed</code>; a picked one is success with its check."
    }
  ],
  a11y: [
    "Name the section with <code>aria-labelledby</code>.",
    "Keep one primary action on the screen."
  ],
  related: [
    "rail",
    "catchup",
    "choices"
  ],
};
