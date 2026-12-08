/** The doc sections of lib-checklist.html: see page-docs/index.js. */
export default {
  intro: "A list of steps with a state each: done, running, queued, waiting, failed or skipped.",
  when: [
    "The checks of a build or a release, read at a glance.",
    "A short run of steps where the state of each matters."
  ],
  notWhen: [
    "Tasks people tick off in a message: use a task list (see Task list).",
    "Stages joined in a pipeline: use Flow."
  ],
  usage: "&lt;section class=\"sd-checklist\" aria-labelledby=\"checks-h\"&gt;\n  &lt;h3 class=\"sd-checklist-head\" id=\"checks-h\"&gt;Release checks&lt;/h3&gt;\n  &lt;ul&gt;\n    &lt;li data-status=\"done\"&gt;&lt;i&gt;&lt;/i&gt;&lt;b&gt;Build&lt;/b&gt;&lt;span&gt;41s&lt;/span&gt;&lt;/li&gt;\n    &lt;li data-status=\"running\" style=\"--value: 60\"&gt;&lt;i&gt;&lt;/i&gt;&lt;b&gt;Tests&lt;/b&gt;&lt;span&gt;60%&lt;/span&gt;&lt;/li&gt;\n    &lt;li data-status=\"queued\"&gt;&lt;i&gt;&lt;/i&gt;&lt;b&gt;Deploy&lt;/b&gt;&lt;span&gt;Queued&lt;/span&gt;&lt;/li&gt;\n  &lt;/ul&gt;\n&lt;/section&gt;",
  api: [
    {
      "name": "sd-checklist, sd-checklist-head",
      "type": "class",
      "desc": "The list and its heading."
    },
    {
      "name": "data-status",
      "type": "attribute",
      "desc": "On a <code>li</code>: done, running, queued, waiting, failed or skipped."
    },
    {
      "name": "--value",
      "type": "token",
      "desc": "0 to 100 on a running check."
    },
    {
      "name": "data-tone",
      "type": "attribute",
      "desc": "On a result, for an exception."
    },
    {
      "name": "data-chart-theme",
      "type": "attribute",
      "desc": "<code>mono</code> or <code>spectrum</code>."
    }
  ],
  a11y: [
    "Each state is also written as the result text, so color is never the only signal.",
    "Name the section with <code>aria-labelledby</code>."
  ],
  related: [
    "flow",
    "tasklist",
    "feedback"
  ],
};
