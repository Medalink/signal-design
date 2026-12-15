export default {
  intro: "Give the main action the strongest contrast. Keep related actions together.",
  when: [
    "Choose one primary action when the next step is clear. A toolbar of equal actions can use plain buttons throughout.",
    "Use a verb that predicts the result, such as <code>Save changes</code> or <code>Delete file</code>.",
  ],
  notWhen: [
    "Use a link to go to another page. A link keeps browser actions such as opening a new tab.",
    "Use a radio group or a segmented control to choose a value for a form.",
  ],
  usage: "&lt;div class=\"sd-actions\"&gt;\n  &lt;button class=\"sd-btn sd-btn-primary\" type=\"submit\"&gt;Save changes&lt;/button&gt;\n  &lt;button class=\"sd-btn\" type=\"reset\"&gt;Reset&lt;/button&gt;\n&lt;/div&gt;",
  install: {
    cmd: "pnpm add github:Medalink/signal-design",
    note: "Import <code>signal-design</code> after Tailwind or link <code>dist/signal.css</code> with its fonts. Call <code>init()</code> for behaviors such as <code>data-sd-copy</code>.",
  },
  examples: [
    {
      title: "Form actions",
      html: '<div class="sd-actions sd-actions-end">\n  <button class="sd-btn sd-btn-ghost" type="reset">Reset</button>\n  <button class="sd-btn sd-btn-primary" type="submit">Save changes</button>\n</div>',
    },
    {
      title: "Destructive confirmation",
      html: '<div class="sd-actions">\n  <button class="sd-btn" type="button">Keep project</button>\n  <button class="sd-btn" type="button" data-tone="danger">Delete project</button>\n</div>',
    },
  ],
  responsive: [
    "Group related buttons in <code>sd-actions</code>. When space runs out, the row wraps between buttons and keeps each label together.",
    "On touch screens Signal increases the hit area. Show essential information in the label, since hover is available only on a pointing device that supports it.",
  ],
  notes: [
    "Use <code>type=\"button\"</code> for a non-submit action inside a form.",
    "A toggle has one accessible name across both states. Change <code>aria-pressed</code> when it switches.",
    "A pressed button marks a persistent choice. A busy button indicates work in progress. Only set both if the two facts are independent.",
  ],
  api: [
    { name: "sd-btn", type: "class", desc: "The base button with a raised fill and a medium label." },
    { name: "sd-btn-primary", type: "class", desc: "A solid fill for at most one action in a view." },
    { name: "sd-btn-ghost", type: "class", desc: "Transparent until hover, for toolbars and quiet actions." },
    { name: "sd-btn-link", type: "class", desc: "A button that looks like a link." },
    { name: "sd-btn-sm, sd-btn-lg", type: "class", desc: "Small and large sizes." },
    { name: "sd-btn-icon", type: "class", desc: "A square button for an icon. Give the button an accessible name with aria-label." },
    { name: "sd-btn-block", type: "class", desc: "Takes the full width of its column, for stacked forms." },
    { name: "sd-btn-group", type: "class", desc: "Joins buttons into one control with role=\"group\"." },
    { name: "sd-actions, sd-actions-end", type: "class", desc: "A wrapping row of related controls. Add sd-actions-end to align them to the end." },
    { name: "data-tone", type: "attribute", def: "unset", desc: "success, danger, warning, pending, or accent, on plain and primary buttons." },
    { name: "aria-pressed", type: "ARIA", def: "unset", desc: "Marks a toggle as on or off without changing its name." },
    { name: "aria-busy", type: "ARIA", def: "false", desc: "Marks work in progress. Guard the action against repeated clicks while it runs." },
    { name: "data-sd-particles", type: "attribute", desc: "Use <code>hover</code> to trace the edge on hover, keyboard focus, touch and while busy. Use <code>busy</code> to limit the effect to work in progress." },
    { name: "sd-kbd", type: "class", desc: "A key look for any element, inside a button or beside it." },
  ],
  keyboard: [
    ["Enter", "Activates the focused button."],
    ["Space", "Activates the focused button."],
  ],
  a11y: [
    "Give an icon button an accessible name with <code>aria-label</code>.",
    "A busy button stays focusable. Prevent duplicate requests in your handler and announce the result when it matters.",
    "Use the native <code>disabled</code> attribute for an unavailable action. If you use <code>aria-disabled</code>, also block activation in your handler.",
  ],
  motion: [
    "A press moves the button down 1px in 80ms. It returns in 120ms. An icon grows slightly on hover and draws in on press. Reduced motion keeps both still.",
    "On hover, the button changes color over 120ms. The label stays still.",
    "Busy marks stay inside the button, so the label and its neighbors stay in place.",
  ],
  related: [
    "particles",
    "choices",
    "menus",
    "surfaces",
    "overlays",
  ],
};
