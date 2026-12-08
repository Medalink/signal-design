/** The doc sections of lib-link-cards.html: see page-docs/index.js. */
export default {
  intro: "A preview of a linked page with its title, text and an image, in several shapes.",
  when: [
    "A URL pasted into a message.",
    "An invite with a button, a document or a blocked link with a note."
  ],
  notWhen: [
    "A file the person uploaded: use a file block.",
    "A plain link in a sentence."
  ],
  usage: "&lt;a class=\"sd-link-card\" href=\"https://example.com/post\"&gt;\n  &lt;span class=\"sd-link-card-site\"&gt;example.com&lt;/span&gt;\n  &lt;span class=\"sd-link-card-title\"&gt;A page title&lt;/span&gt;\n  &lt;span class=\"sd-link-card-desc\"&gt;A line from the page.&lt;/span&gt;\n&lt;/a&gt;",
  api: [
    {
      "name": "sd-link-card",
      "type": "class",
      "desc": "The card. <code>-hero</code> puts the thumb on top; <code>-compact</code> is a short one; <code>-type</code> marks documents."
    },
    {
      "name": "data-blocked, sd-link-card-note",
      "type": "attribute",
      "desc": "A blocked link. Render a <code>&lt;div&gt;</code>, not a link."
    },
    {
      "name": "aria-busy=\"true\"",
      "type": "ARIA",
      "desc": "While the preview loads."
    },
    {
      "name": "sd-link-card-actions",
      "type": "class",
      "desc": "Buttons under the text, such as Join on an invite; the card is a <code>&lt;div&gt;</code>."
    },
    {
      "name": "sd-link-card-dismiss",
      "type": "class",
      "desc": "An icon button in the end column, floating over the media in a hero."
    },
    {
      "name": "sd-link-card-media",
      "type": "class",
      "desc": "Only an image, GIF or video, shown whole."
    }
  ],
  a11y: [
    "A <code>&lt;div&gt;</code> card takes <code>role=\"link\"</code> and <code>tabindex=\"0\"</code>.",
    "Give the dismiss button an <code>aria-label</code>."
  ],
  related: [
    "messages",
    "attachments",
    "feed"
  ],
};
