/** The doc sections of lib-json.html: see page-docs/index.js. */
export default {
  intro: "A collapsible tree of any JSON value, with long strings wrapped to the box.",
  when: [
    "Showing a payload, a config or a response the reader will inspect.",
    "Data whose shape you do not know ahead of time."
  ],
  notWhen: [
    "A fixed set of facts: use a key-value list (see Stats and tables).",
    "Code the reader will copy: use a snippet or code block."
  ],
  usage: "&lt;div class=\"sd-json\" data-sd-json id=\"payload\"&gt;&lt;/div&gt;\n\n&lt;script type=\"module\"&gt;\n  import { mountJson } from \"signal-design/js\";\n  mountJson(document.getElementById(\"payload\"), { service: \"checkout\", replicas: 3 });\n&lt;/script&gt;",
  api: [
    {
      "name": "sd-json",
      "type": "class",
      "desc": "The viewer root."
    },
    {
      "name": "mountJson(root, data, options)",
      "type": "function",
      "desc": "Renders <code>data</code> into the root and returns its controls."
    },
    {
      "name": "expandDepth",
      "type": "attribute",
      "desc": "Option: how many levels start open."
    },
    {
      "name": "set(data)",
      "type": "function",
      "desc": "Replaces the data."
    },
    {
      "name": "expandAll(), collapseAll()",
      "type": "function",
      "desc": "Open or close every branch."
    },
    {
      "name": "JsonView",
      "type": "element",
      "desc": "The React component, with <code>label</code>, <code>expandDepth</code> and <code>data</code>."
    }
  ],
  keyboard: [
    [
      "Tab",
      "Moves between branches."
    ],
    [
      "Enter, Space",
      "Opens or closes a branch."
    ]
  ],
  a11y: [
    "Branches are buttons with <code>aria-expanded</code>.",
    "Give the viewer a <code>label</code> so the region is named."
  ],
  related: [
    "stats",
    "snippet",
    "owned"
  ],
};
