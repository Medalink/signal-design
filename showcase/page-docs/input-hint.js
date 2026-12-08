/** The doc sections of lib-input-hint.html: see page-docs/index.js. */
export default {
  intro: "A notice under a text field when a paste carried characters you cannot see, with a Clean button that removes them.",
  when: [
    "Tokens, keys, hostnames and paths pasted from elsewhere, where a trailing space breaks the value.",
    "A field where hidden characters would otherwise fail without a visible cause."
  ],
  notWhen: [
    "Validation of a format: use the field error (see Fields).",
    "Free prose, where spaces and line breaks are expected."
  ],
  usage: "&lt;div class=\"sd-field\"&gt;\n  &lt;label class=\"sd-field-label\" for=\"token\"&gt;API token&lt;/label&gt;\n  &lt;input id=\"token\" data-sd-input-hint=\"whitespace\" autocomplete=\"off\" spellcheck=\"false\"&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "data-sd-input-hint=\"whitespace\"",
      "type": "attribute",
      "desc": "On an input or textarea. Shows what a paste carried in: spaces at the ends, tabs, line breaks, non-breaking and zero-width characters."
    },
    {
      "name": "whitespaceHint",
      "type": "attribute",
      "desc": "React prop on <code>Input</code> and <code>Textarea</code>, used without the attribute."
    }
  ],
  a11y: [
    "Keep a visible label on the field; the hint is an addition, not the label.",
    "The hint and its Clean button are real elements in tab order after the field."
  ],
  related: [
    "fields",
    "pickers",
    "owned"
  ],
};
