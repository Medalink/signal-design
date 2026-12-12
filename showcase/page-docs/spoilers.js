/** The doc sections of lib-spoilers.html: see page-docs/index.js. */
export default {
  intro: "Message text hidden until the reader chooses to show it.",
  when: [
    "A plot twist or answer inside a message.",
    "A few words, not a whole message."
  ],
  notWhen: [
    "Media or a whole message: use a content warning.",
    "Text everyone should see."
  ],
  usage: "&lt;span class=\"sd-spoiler\" data-sd-spoiler role=\"button\" tabindex=\"0\" aria-roledescription=\"spoiler\" aria-expanded=\"false\" aria-label=\"Spoiler\"&gt;&lt;span&gt;The butler did it&lt;/span&gt;&lt;/span&gt;",
  api: [
    {
      "name": "sd-spoiler",
      "type": "class",
      "desc": "Wraps one inner <code>span</code> of plain inline content."
    },
    {
      "name": "data-sd-spoiler",
      "type": "attribute",
      "desc": "Flips the spoiler on click or key. Needs <code>init()</code>."
    },
    {
      "name": "aria-expanded",
      "type": "ARIA",
      "desc": "The state."
    },
    {
      "name": "sd:spoiler",
      "type": "event",
      "desc": "Fires when it opens or closes."
    }
  ],
  keyboard: [
    [
      "Enter, Space",
      "Reveals or hides the text."
    ]
  ],
  a11y: [
    "Closed text is out of selection, find and screen readers; <code>aria-label=\"Spoiler\"</code> stands in for it.",
    "Plain inline content only."
  ],
  motion: [
    "The cover changes shade in 120ms on hover. Only activation reveals the text."
  ],
  related: [
    "messages",
    "content-warning",
    "feed"
  ],
};
