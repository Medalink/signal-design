/** The doc sections of lib-dev-inspector.html: see page-docs/index.js. */
export default {
  intro: "A development panel that switches theme and font live and outlines what breaks Signal's rules, in place.",
  when: [
    "Building an app on Signal and checking it as you go.",
    "Finding corners, shadows, type, primary buttons, labels, overflow and targets that break a rule."
  ],
  notWhen: [
    "Production: apps that never import it ship none of it.",
    "CI: run <code>signal-design check</code> instead."
  ],
  usage: "import { mountInspector } from \"signal-design/dev\";\n\nmountInspector(); // Alt Shift I toggles it",
  api: [
    {
      "name": "mountInspector()",
      "type": "function",
      "desc": "Mounts the panel and returns its controls, including <code>toggle()</code>."
    },
    {
      "name": "signal-design/dev",
      "type": "function",
      "desc": "The entry that holds it, so other apps ship none of it."
    }
  ],
  keyboard: [
    [
      "Alt Shift I",
      "Shows or hides the panel."
    ]
  ],
  a11y: [
    "The panel is a development tool; the page it inspects is unchanged for users."
  ],
  related: [
    "setup",
    "rules",
    "live-feed"
  ],
};
