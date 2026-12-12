/** The doc sections of lib-badges.html: see page-docs/index.js. */
export default {
  intro: "Use a badge for a status, a chip for an editable value and a counter for a quantity.",
  when: [
    "Show a short status beside the item it describes. Leave a version or a neutral label grey.",
    "Put a marker beside a word when a list has limited space.",
    "Use a chip for a value someone can select or remove. A counter pill can reveal the items it counts.",
  ],
  notWhen: [
    "For a count attached to an avatar or icon, use a corner count from Avatars.",
    "For a status inside a sentence, use an inline status with a square and a word.",
  ],
  usage: "&lt;span class=\"sd-badge\" data-tone=\"pending\"&gt;Waiting&lt;/span&gt;\n&lt;span class=\"sd-badge\" data-tone=\"success\"&gt;Passed&lt;/span&gt;\n&lt;span class=\"sd-badge\" data-tone=\"danger\"&gt;Failed&lt;/span&gt;",
  examples: [
    {
      title: "Key and value",
      html: "<span class=\"sd-chip\"><b>Project</b> Website</span>\n<span class=\"sd-chip\"><b>Due</b> This week</span>",
    },
  ],
  api: [
    { name: "sd-dot", type: "class", desc: "A 6px square marker. Use <code>sd-dot-lg</code> for an 8px marker." },
    { name: "data-shape", type: "attribute", def: "solid", desc: "<code>hollow</code> is nothing to flag, <code>dashed</code> is unproven, on a dot." },
    { name: "sd-badge", type: "class", desc: "A sentence-case label with a tinted fill. The pending state adds a dashed edge." },
    { name: "sd-badge-solid", type: "class", desc: "Fills the badge with its tone, with canvas-colored text." },
    { name: "sd-chip", type: "class", desc: "A filter or value. An optional <code>b</code> holds its key." },
    { name: "sd-pill", type: "class", desc: "A counter with tabular digits. A button counter responds to hover." },
    { name: "data-tone", type: "attribute", def: "unset", desc: "<code>accent</code>, <code>success</code>, <code>danger</code>, <code>warning</code>, <code>pending</code>, <code>extra</code>, or <code>neutral</code>; unset is grey." },
    { name: "aria-pressed", type: "ARIA", desc: "On a <code>button.sd-chip</code>: true adds a visible edge and strengthens the neutral fill." },
    { name: "aria-checked", type: "ARIA", desc: "Draws a chip's edge the same way when the chip has a checkbox role." },
    { name: "data-sd-seg", type: "attribute", desc: "Selects one child button and emits <code>change</code> with <code>detail.value</code>." },
    { name: "data-sd-tags", type: "attribute", desc: "Adds and removes values in a tag field. See Combobox and tags for keyboard behavior." },
    { name: "Badge", type: "function", desc: "React part with <code>tone</code> and <code>solid</code> props, rendering <code>sd-badge</code>." },
  ],
  a11y: [
    "Give every status a name. A pending dot is ringed and a pending badge has a dashed edge.",
    "A dot with no text next to it needs a label: put the meaning in nearby text or an <code>aria-label</code> on a wrapper.",
    "The remove button inside a chip is a real <code>button</code>; give it an <code>aria-label</code> that names the value, since its glyph is only a multiplication sign.",
    "Set <code>aria-pressed</code> on an independent toggle chip. For a single choice, let <code>data-sd-seg</code> manage the group.",
  ],
  motion: [
    "A change in status updates the badge or dot color over 120ms. The label and shape identify the new state immediately.",
    "Interactive chips and counter pills change fill over 120ms on hover.",
    "A selected chip keeps its edge on hover. The selection and hover fill stay visible with reduced motion.",
  ],
  responsive: [
    "Badges, chips, and pills do not wrap their own text: they are <code>white-space: nowrap</code>, so put them in a wrapping row such as <code>sd-cluster</code>.",
    "A pill is capped at 100% of its container width.",
    "The chip's remove button has a 24px press box around a 16px glyph, so it holds the touch target size without making the chip taller.",
  ],
  notes: [
    "Use a dot beside a word, a badge for a short fact, a chip for an editable value and a pill for a count.",
    "Set meaning with <code>data-tone</code>, never a hue class. Leave it off when the label has no status.",
    "The badge displays the label as written. Use sentence case and a short, specific status.",
    "For a count over an icon or avatar use <code>sd-badge-count</code> with <code>data-corner</code>, not a badge.",
  ],
  related: [
    "avatars",
    "feedback",
    "pickers",
  ],
};
