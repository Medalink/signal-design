/** The doc sections of lib-regions.html: see page-docs/index.js. */
export default {
  intro: "A region is a titled section of a page. Regions are set apart by space, not by boxes or rules.",
  when: [
    "A page of several unrelated blocks: a title row, then the content straight on the page.",
    "Dashboard bands that read as one column, or as columns with <code>data-axis=\"x\"</code>."
  ],
  notWhen: [
    "One readout, file or form section that needs a fill: use a card or panel (see Layout).",
    "Grouping parts inside one tile: the tile's fill already does that."
  ],
  usage: "&lt;div class=\"sd-regions\"&gt;\n  &lt;section class=\"sd-region\" aria-labelledby=\"totals\"&gt;\n    &lt;div class=\"sd-region-head\"&gt;&lt;h2 class=\"sd-region-title\" id=\"totals\"&gt;Totals&lt;/h2&gt;&lt;/div&gt;\n    ...\n  &lt;/section&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "sd-regions",
      "type": "class",
      "desc": "The column of regions, spaced <code>--sd-space-region</code> (48px) apart."
    },
    {
      "name": "sd-region",
      "type": "class",
      "desc": "One region: a head, then its content."
    },
    {
      "name": "sd-region-head, sd-region-title, sd-region-meta",
      "type": "class",
      "desc": "The title row and its meta text."
    },
    {
      "name": "data-divided",
      "type": "attribute",
      "desc": "Adds a faint rule between bands."
    },
    {
      "name": "data-axis=\"x\"",
      "type": "attribute",
      "desc": "Sets regions side by side, stacked below 48rem."
    }
  ],
  a11y: [
    "Label each <code>section</code> with <code>aria-labelledby</code> pointing at its title."
  ],
  responsive: [
    "Columns set with <code>data-axis=\"x\"</code> stack below 48rem."
  ],
  related: [
    "layout",
    "stats",
    "rules"
  ],
};
