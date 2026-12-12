/** The doc sections of lib-voice.html: see page-docs/index.js. */
export default {
  intro: "Play, seek and change speed without leaving a conversation.",
  when: [
    "Playing a voice message inside a message body.",
    "Any short audio the app plays for the reader."
  ],
  notWhen: [
    "Recording a message: use the composer's recording state.",
    "Long audio with chapters or a transcript."
  ],
  usage: "&lt;div class=\"sd-voice\" role=\"group\" aria-label=\"Voice message, 0:24\"&gt;\n  &lt;button type=\"button\" class=\"sd-btn sd-btn-icon sd-voice-play\" aria-label=\"Play\"&gt;&lt;!-- play icon --&gt;&lt;/button&gt;\n  &lt;div class=\"sd-voice-wave\" role=\"slider\" tabindex=\"0\" aria-label=\"Position\" aria-valuemin=\"0\" aria-valuemax=\"24\" aria-valuenow=\"0\"&gt;&lt;i style=\"--h: .4; --at: 0\"&gt;&lt;/i&gt;...&lt;/div&gt;\n  &lt;time class=\"sd-voice-time\" datetime=\"PT24S\"&gt;0:24&lt;/time&gt;\n  &lt;button type=\"button\" class=\"sd-voice-speed\" aria-label=\"Playback speed 1×\"&gt;1×&lt;/button&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "sd-voice",
      "type": "class",
      "desc": "The group. <code>data-playing</code> is set while it plays."
    },
    {
      "name": "sd-voice-play",
      "type": "class",
      "desc": "A square filled button. Its <code>aria-label</code> flips between Play and Pause."
    },
    {
      "name": "sd-voice-wave",
      "type": "class",
      "desc": "A slider; one <code>&lt;i&gt;</code> per bar, <code>--h</code> the 0 to 1 peak and <code>--at</code> its place. <code>--progress</code> lights the bars up to it."
    },
    {
      "name": "sd-voice-time, sd-voice-speed",
      "type": "class",
      "desc": "Elapsed time in tabular figures and the playback speed button (1×, 1.5×, 2×)."
    },
    {
      "name": "VoiceNote",
      "type": "element",
      "desc": "The React component."
    }
  ],
  keyboard: [
    [
      "Space",
      "Plays or pauses from the play button."
    ],
    [
      "Left, Right, Up, Down",
      "Seek by one second."
    ],
    [
      "Home, End",
      "Jump to the start or end of the note."
    ]
  ],
  a11y: [
    "Use elapsed seconds for <code>aria-valuenow</code> and include elapsed and total time in <code>aria-valuetext</code>."
  ],
  related: [
    "composer",
    "attachments",
    "messages"
  ],
};
