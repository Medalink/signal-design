/** The doc sections of lib-fields.html: see page-docs/index.js. */
export default {
  intro: "Keep the label in sight. Show how to correct a mistake where it happened.",
  when: [
    "Use a field for a name, an address or a value someone can edit.",
    "When a specific format is required, show a valid example in the hint.",
    "A file dropzone wraps a native file input for keyboard and touch access.",
  ],
  notWhen: [
    "A choice between options shown all at once: option cards and radios do that (see Choices).",
    "Picking many values with search: a combobox does that (see Combobox and tags).",
  ],
  usage: "&lt;div class=\"sd-field\"&gt;\n  &lt;label class=\"sd-field-label\" for=\"name\"&gt;Name&lt;/label&gt;\n  &lt;input id=\"name\" aria-describedby=\"name-hint\"&gt;\n  &lt;p class=\"sd-field-hint\" id=\"name-hint\"&gt;Shown on your profile.&lt;/p&gt;\n&lt;/div&gt;",
  api: [
    { name: "sd-form", type: "class", desc: "The form grid. sd-form-row places fields side by side when space permits." },
    { name: "sd-field", type: "class", desc: "One field: label, control, hint, and error in a column." },
    { name: "sd-field-label", type: "class", desc: "The visible label. Point its for at the control." },
    { name: "sd-field-hint, sd-field-error", type: "class", desc: "Helper text under the control; the error shows when the field is invalid." },
    { name: "sd-field-aside", type: "class", desc: "A marker in the label, such as optional." },
    { name: "data-invalid, aria-invalid", type: "attribute", desc: "Shows the error text and reddens the label." },
    { name: "sd-input-group, sd-addon", type: "class", desc: "Joins a prefix or a button to an input." },
    { name: "sd-control-sm, sd-control-lg", type: "class", desc: "Smaller and larger controls, matching the button sizes." },
    { name: "sd-dropzone", type: "class", desc: "A label wrapping a file input, with a drag state." },
  ],
  keyboard: [
    ["Tab", "Moves between controls in DOM order; keep the label before its control."],
    ["Enter", "Submits the form, unless it moves to the next line in a textarea."],
  ],
  a11y: [
    "Connect a visible label to each control with a matching for and id. A placeholder disappears when someone types.",
    "Use one container for the hint and error. Point aria-describedby at that container so the hidden message stays silent.",
    "Set aria-invalid when a value fails validation. Clear the state as soon as the value is valid.",
  ],
  motion: [
    "The keyboard focus ring appears immediately. The label, fill and border change over 120ms.",
    "During editing, a hint or error moves 2px into place. A switch thumb travels in 200ms. Reduced motion shows the final state immediately.",
  ],
  related: [
    "choices",
    "pickers",
    "elements",
    "input-hint",
  ],
};
