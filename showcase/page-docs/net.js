/** The doc sections of lib-net.html: see page-docs/index.js. */
export default {
  intro: "Layers of units joined by a line for every weight, with a pass that lights the layers in turn.",
  when: [
    "Explaining what a model's weights are, or how a value runs through them.",
    "A small picture of a layered network beside its numbers."
  ],
  notWhen: [
    "A graph of who links to whom: use <code>sd-linkgraph</code> (see Charts).",
    "A process with stations and tokens that travel: use <code>sd-machine</code> (see Machine).",
    "Stages of work with a status each: use <code>sd-flow</code> (see Flow)."
  ],
  usage: "&lt;div class=\"sd-net\" id=\"net\" role=\"img\" aria-label=\"Three inputs, two layers of five units, two outputs\"&gt;\n  &lt;div class=\"sd-net-ends\"&gt;&lt;span&gt;Inputs&lt;/span&gt;&lt;span&gt;Outputs&lt;/span&gt;&lt;/div&gt;\n&lt;/div&gt;\n\n&lt;script type=\"module\"&gt;\n  import { mountNet } from \"signal-design/js\";\n  const net = mountNet(document.getElementById(\"net\"), { layers: [3, 5, 5, 2], seed: 7 });\n  net.pass();\n&lt;/script&gt;",
  api: [
    {
      "name": "sd-net",
      "type": "class",
      "desc": "The root. <code>mountNet()</code> puts the picture first in it, so a caption written inside stays under it."
    },
    {
      "name": "mountNet(root, { layers, seed, weights })",
      "type": "function",
      "desc": "Draws the network. <code>layers</code> is the number of units in each layer. <code>weights[layer][from][to]</code>, from -1 to 1, sets the lines; a weight that is missing or not a number comes from <code>seed</code> (default 1), and the same seed draws the same network. Returns <code>{ pass, clear, set, destroy }</code>. Not mounted by <code>init()</code>."
    },
    {
      "name": "pass()",
      "type": "function",
      "desc": "Lights the layers first to last and returns a promise that resolves when the last one is lit, or as soon as <code>clear()</code>, <code>set()</code>, <code>destroy()</code> or another pass cuts it short. They stay lit until then."
    },
    {
      "name": "set(options)",
      "type": "function",
      "desc": "Draws again with some options replaced. Nothing stays lit."
    },
    {
      "name": "sd-net-ends",
      "type": "class",
      "desc": "A caption row: its first child sits under the first layer and its last under the last."
    },
    {
      "name": "--h",
      "type": "token",
      "desc": "On the root: the most height the picture takes."
    }
  ],
  a11y: [
    "The picture is hidden from a screen reader. Give the root <code>role=\"img\"</code> and an <code>aria-label</code> that says the layers and what the lines mean.",
    "Weights differ by line weight and by a dash for negative, never by hue, so the picture reads in every theme and in a contrast theme."
  ],
  motion: [
    "A pass lights one layer every <code>--sd-motion-move</code> (200ms). Under reduced motion every layer lights at once."
  ],
  notes: [
    "Keep the layers small: every unit joins every unit of the next layer, so [4, 6, 6, 3] already draws 78 lines.",
    "The network is a picture, not a model: it computes nothing."
  ],
  related: [
    "machine",
    "flow",
    "charts"
  ],
};
