/** The doc sections of lib-reltime.html: see page-docs/index.js. */
export default {
  intro: "A time shown as how long ago it was, kept current while the page is open. Hover or focus shows the local and UTC time.",
  when: [
    "Message times, activity rows and last-seen text.",
    "Anywhere an exact timestamp matters less than recency."
  ],
  notWhen: [
    "A time the reader must act on at an exact moment: show the date and time.",
    "A range over a time axis: use a timeline."
  ],
  usage: "&lt;time class=\"sd-reltime\" data-sd-reltime datetime=\"2026-12-07T09:30:00Z\"&gt;Dec 7&lt;/time&gt;",
  api: [
    {
      "name": "sd-reltime",
      "type": "class",
      "desc": "Styles the time."
    },
    {
      "name": "data-sd-reltime",
      "type": "attribute",
      "desc": "On a <code>&lt;time datetime&gt;</code>. Writes the relative text and keeps it current. Needs <code>init()</code>."
    },
    {
      "name": "data-sd-reltime-locale, data-sd-reltime-style",
      "type": "attribute",
      "desc": "The language and the style of the text."
    },
    {
      "name": "RelativeTime",
      "type": "element",
      "desc": "The React component."
    }
  ],
  a11y: [
    "The <code>datetime</code> attribute carries the exact value for assistive tech.",
    "The tooltip shows on focus as well as hover."
  ],
  related: [
    "timeline",
    "messages",
    "feed"
  ],
};
