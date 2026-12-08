/** The doc sections of lib-weighted.html: see page-docs/index.js. */
export default {
  intro: "A bar whose segments are sized by their weight, such as words drafted against a goal.",
  when: [
    "Progress made of unequal parts: chapters against a word goal.",
    "A budget split into drafted, current, planned and open shares."
  ],
  notWhen: [
    "One value against a limit: use a progress bar or meter (see Feedback and Charts).",
    "A trend over time: use a chart."
  ],
  usage: "&lt;div class=\"sd-weighted\" role=\"img\" aria-label=\"41,200 of 80,000 words drafted\"&gt;\n  &lt;i data-state=\"drafted\" style=\"--weight: 30000\" title=\"Parts one and two\"&gt;&lt;/i&gt;\n  &lt;i data-state=\"current\" style=\"--weight: 11200\" title=\"Chapter 4\"&gt;&lt;/i&gt;\n  &lt;i data-state=\"open\" style=\"--weight: 38800\" title=\"To the goal\"&gt;&lt;/i&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "sd-weighted",
      "type": "class",
      "desc": "The bar. Segments are its <code>&lt;i&gt;</code> children."
    },
    {
      "name": "--weight",
      "type": "token",
      "desc": "On a segment. Its width is its share of the sum of all weights."
    },
    {
      "name": "data-state=\"drafted|current|planned|open\"",
      "type": "attribute",
      "desc": "A filled, outlined, dim or dashed segment."
    }
  ],
  a11y: [
    "Give the bar <code>role=\"img\"</code> and an <code>aria-label</code> that states the totals; segments are not read."
  ],
  related: [
    "charts",
    "feedback",
    "checklist"
  ],
};
