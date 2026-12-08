/** The doc sections of lib-hovercard.html: see page-docs/index.js. */
export default {
  intro: "A small card that shows a person's profile beside the name or avatar it describes.",
  when: [
    "Hovering or focusing a name in a message, a roster row or a mention.",
    "A short profile with a status, an about line, shared groups and two actions."
  ],
  notWhen: [
    "Anything the person must act on at length: open a dialog or a page instead.",
    "Content that must be reachable on touch only through hover."
  ],
  usage: "&lt;div class=\"sd-hovercard\" role=\"group\" aria-label=\"Maya\"&gt;\n  &lt;div class=\"sd-profile\" style=\"--who: var(--sd-extra)\"&gt;\n    &lt;header class=\"sd-profile-head\"&gt;\n      &lt;span class=\"sd-avatar sd-avatar-xl\" data-tone=\"extra\"&gt;MA&lt;/span&gt;\n      &lt;div&gt;&lt;h3 class=\"sd-profile-name\"&gt;Maya&lt;/h3&gt;&lt;p class=\"sd-profile-status\"&gt;planning brunch&lt;/p&gt;&lt;/div&gt;\n    &lt;/header&gt;\n    &lt;section class=\"sd-profile-section\"&gt;\n      &lt;h4 class=\"sd-profile-label\"&gt;About&lt;/h4&gt;\n      &lt;p class=\"sd-profile-about\"&gt;Climber, bad cook, good eater.&lt;/p&gt;\n    &lt;/section&gt;\n  &lt;/div&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "sd-hovercard",
      "type": "class",
      "desc": "The frame. React <code>HoverCard</code> content uses it."
    },
    {
      "name": "sd-profile",
      "type": "class",
      "desc": "The profile itself, with no frame. It also sits in an <code>sd-dialog-body</code>."
    },
    {
      "name": "sd-profile-head, -name, -status",
      "type": "class",
      "desc": "The avatar, the name in the person's <code>--who</code>, and an emoji then text status."
    },
    {
      "name": "sd-profile-section, -label, -about, -groups",
      "type": "class",
      "desc": "Sections of the profile. Leave out a section that has nothing in it."
    },
    {
      "name": "sd-profile-actions",
      "type": "class",
      "desc": "The actions row: Message and Call."
    }
  ],
  a11y: [
    "Give the card <code>role=\"group\"</code> and an <code>aria-label</code> naming the person.",
    "Offer the same profile in a dialog for touch screens and for keyboard users."
  ],
  motion: [
    "The card arrives in 180ms from the side of its trigger and leaves in 120ms."
  ],
  related: [
    "people",
    "avatars",
    "overlays",
    "activity"
  ],
};
