/** The doc sections of lib-people.html: see page-docs/index.js. */
export default {
  when: [
    "A list of people or conversations with a name, a second line and a time: <code>sd-item</code> rows in <code>sd-item-group</code> sections.",
    "Presence matters: with <code>data-status</code> on <code>sd-avatar</code> an online person keeps a color, an offline one is grey, and away or busy adds a corner square.",
    "A group's members by role and presence: <code>sd-roster</code>.",
  ],
  notWhen: [
    "A table of records with columns: use a table (see Stats and tables).",
    "A single status on a thing, not a person: a badge or status does that (see Badges).",
  ],
  usage: "&lt;a class=\"sd-item\" href=\"#alex\" data-unread aria-current=\"true\"&gt;\n  &lt;span class=\"sd-avatar\" data-tone=\"extra\" data-status=\"online\"&gt;AL&lt;/span&gt;\n  &lt;span class=\"sd-item-body\"&gt;\n    &lt;span class=\"sd-item-title\"&gt;Alex&lt;/span&gt;\n    &lt;span class=\"sd-item-sub\"&gt;Reviewing the spec&lt;/span&gt;\n  &lt;/span&gt;\n  &lt;span class=\"sd-item-end\"&gt;2m&lt;/span&gt;\n&lt;/a&gt;",
  api: [
    { name: "sd-item", type: "class", desc: "A row, with <code>-body</code>, <code>-title</code>, <code>-sub</code>, <code>-end</code>, <code>-group</code> and <code>-nested</code>." },
    { name: "sd-item-time", type: "class", desc: "A mono time that leads a row, eight characters wide so the titles line up. A row that jumps to a time is a <code>&lt;button&gt;</code>." },
    { name: "data-wrap", type: "attribute", desc: "On an <code>sd-item</code>: the row fills its container and its title and second line wrap instead of ending in an ellipsis." },
    { name: "data-unread", type: "attribute", desc: "Bolds the row's title; in <code>sd-activity</code> it draws a pending-tone square on the left edge." },
    { name: "data-muted", type: "attribute", desc: "Quiets a row by color, not opacity." },
    { name: "aria-current", type: "ARIA", desc: "Marks the open row." },
    { name: "data-status", type: "attribute", desc: "On <code>sd-avatar</code>: <code>online</code> keeps its color, <code>offline</code> is grey, <code>away</code> or <code>busy</code> adds a corner square." },
    { name: "--sd-ring", type: "token", desc: "Set to the panel color so the ring of an away or busy square matches the background." },
    { name: "sd-badge-count", type: "class", desc: "A number; <code>data-corner</code> pins it to an icon button, and <code>data-tone</code> colors it only when it is a status." },
    { name: "sd-roster", type: "class", desc: "Members by role: <code>sd-roster-group</code>, <code>sd-roster-head</code> (sticky, <code>aria-expanded</code>) with <code>-label</code> and <code>-count</code>, then <code>sd-roster-row</code>." },
    { name: "data-presence", type: "attribute", desc: "On <code>sd-roster-row</code>: <code>online</code> (the name in its <code>--who</code> color), <code>offline</code> (grey) or <code>unresolved</code>. No dot." },
    { name: "sd-roster-sub, sd-roster-more", type: "class", desc: "A mono second line inside the name, which makes the row 48px; and a button that pages in the next 25." },
    { name: "sd-avatar-grid", type: "class", desc: "Four avatars two by two in one square for a group chat; React <code>AvatarGrid</code>." },
  ],
  keyboard: [
    ["Tab", "Moves through conversation rows and roster heads."],
    ["Enter / Space", "Activates a row or toggles a roster head."],
  ],
  a11y: [
    "Add an <code>sd-sr-only</code> \"Unread: \" before a title so assistive tech hears what the bold style shows.",
    "Online is a color and offline is grey, a difference of lightness as well as hue; label an avatar or row with the status where it matters.",
    "In a roster, <code>aria-expanded</code> on the head's button is the group's state; the app toggles it.",
  ],
  motion: [
    "Row hover fills fade over 120ms.",
    "<code>prefers-reduced-motion</code> cuts those transitions to 0.01ms.",
  ],
  responsive: [
    "A long title ends in an ellipsis so the trailing time column holds.",
    "The roster scrolls inside its container; give that container a width and a max height.",
  ],
  notes: [
    "<code>sd-item-end</code> holds a time, a count, or a badge.",
    "Inbox tabs, row actions, saved reminders, and profile hover cards each have their own page.",
  ],
  related: [
    "avatars",
    "messages",
    "badges",
    "menus",
    "hovercard",
    "activity",
  ],
};
