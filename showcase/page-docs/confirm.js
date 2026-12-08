/** The doc sections of lib-confirm.html: see page-docs/index.js. */
export default {
  intro: "A small dialog that keeps its action disabled until the person types a phrase, for actions that cannot be undone.",
  when: [
    "Deleting a cluster, a workspace or any data that cannot be restored.",
    "An action whose name you want the person to read once more."
  ],
  notWhen: [
    "A reversible action: a plain dialog with Cancel and the action does it (see Overlays).",
    "A choice between two safe options."
  ],
  usage: "&lt;button class=\"sd-btn\" data-tone=\"danger\" data-sd-open=\"confirm\"&gt;Delete cluster&lt;/button&gt;\n&lt;dialog class=\"sd-dialog sd-dialog-sm sd-confirm\" id=\"confirm\" data-sd-confirm=\"prod-cluster\" aria-labelledby=\"confirm-h\"&gt;\n  &lt;header class=\"sd-dialog-head\"&gt;&lt;span id=\"confirm-h\"&gt;Delete cluster?&lt;/span&gt;&lt;/header&gt;\n  &lt;div class=\"sd-dialog-body\"&gt;\n    &lt;div class=\"sd-field\"&gt;\n      &lt;label class=\"sd-field-label\" for=\"confirm-input\"&gt;Type &lt;code class=\"sd-confirm-phrase\"&gt;prod-cluster&lt;/code&gt; to confirm&lt;/label&gt;\n      &lt;input id=\"confirm-input\" data-sd-confirm-input autocomplete=\"off\" spellcheck=\"false\"&gt;\n    &lt;/div&gt;\n  &lt;/div&gt;\n  &lt;footer class=\"sd-dialog-foot\"&gt;\n    &lt;button class=\"sd-btn sd-btn-ghost\" data-sd-close&gt;Cancel&lt;/button&gt;\n    &lt;button class=\"sd-btn\" data-tone=\"danger\" data-sd-confirm-action data-sd-close=\"delete\" disabled&gt;Delete cluster&lt;/button&gt;\n  &lt;/footer&gt;\n&lt;/dialog&gt;",
  api: [
    {
      "name": "sd-confirm",
      "type": "class",
      "desc": "Added to an <code>sd-dialog</code> that asks for typed confirmation."
    },
    {
      "name": "data-sd-confirm",
      "type": "attribute",
      "desc": "On the dialog. Its value is the phrase to type."
    },
    {
      "name": "data-sd-confirm-input",
      "type": "attribute",
      "desc": "On the text field the phrase is typed into."
    },
    {
      "name": "data-sd-confirm-action",
      "type": "attribute",
      "desc": "On the action button, which stays disabled until the text matches."
    },
    {
      "name": "sd-confirm-phrase",
      "type": "class",
      "desc": "The phrase, shown in code type inside the label."
    }
  ],
  keyboard: [
    [
      "Esc",
      "Closes the dialog without acting."
    ],
    [
      "Enter",
      "Runs the action once it is enabled."
    ]
  ],
  a11y: [
    "The dialog is named by its title through <code>aria-labelledby</code>.",
    "The label states the exact phrase, so a screen reader reads what to type.",
    "The disabled action is a real <code>disabled</code> button, not a styled one."
  ],
  motion: [
    "The dialog arrives in 180ms and leaves in 120ms, like every dialog."
  ],
  related: [
    "overlays",
    "fields",
    "input-hint"
  ],
};
