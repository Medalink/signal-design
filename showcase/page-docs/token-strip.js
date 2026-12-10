/** The doc sections of lib-token-strip.html: see page-docs/index.js. */
export default {
  intro: "A line of text cut into the tokens a language model reads, with each token's number and the one not written yet.",
  when: [
    "Showing how a model splits a prompt, in a lesson or a debugger.",
    "Showing a completion one token at a time, with the next one pending."
  ],
  notWhen: [
    "A transcript whose words a person fixes: use <code>sd-word</code> (see Transcripts in the parts table).",
    "Labels a person adds and removes: use <code>sd-tags</code> (see Combobox and tags).",
    "A code sample: use a code block."
  ],
  usage: "&lt;p class=\"sd-token-strip\"&gt;\n  &lt;span class=\"sd-token\" data-id=\"791\"&gt;The&lt;/span&gt;&lt;span class=\"sd-token\" data-id=\"4059\"&gt; sky&lt;/span&gt;&lt;span class=\"sd-token\" data-id=\"374\"&gt; is&lt;/span&gt;&lt;span class=\"sd-token\" data-state=\"next\"&gt; blue&lt;/span&gt;\n&lt;/p&gt;",
  api: [
    {
      "name": "sd-token-strip",
      "type": "class",
      "desc": "The strip. It wraps, is set in <code>--sd-font-mono</code> and takes the font size around it."
    },
    {
      "name": "sd-token",
      "type": "class",
      "desc": "One token. Its spaces are kept, so write a leading space inside the token it belongs to and leave none between tokens."
    },
    {
      "name": "data-id",
      "type": "attribute",
      "desc": "On a token: its number, printed under it and not read out."
    },
    {
      "name": "data-state=\"next\"",
      "type": "attribute",
      "desc": "On a token that is not written yet: a dashed edge and no fill."
    },
    {
      "name": "data-state=\"weighted\", --w",
      "type": "attribute, token",
      "def": "0",
      "desc": "On a token: a fill as strong as <code>--w</code>, from 0 to 1. Use it for how much one token draws on the others, or any weight per token."
    },
    {
      "name": "aria-current=\"true\"",
      "type": "ARIA",
      "desc": "On the one token the weights are read from: a solid fill."
    }
  ],
  a11y: [
    "The strip reads as its text. The fills and the numbers are for the eye, so say in the text around the strip how many tokens it holds when that matters.",
    "A weight is shown by fill, and in a Windows contrast theme by an edge as thick as the weight. Say the heaviest ones in a sentence beside the strip."
  ],
  notes: [
    "Write the tokens with no white space between the <code>span</code>s: every space inside the strip is shown.",
    "The two fills alternate by position, so the strip needs no class per token."
  ],
  related: [
    "snippet",
    "badges",
    "weighted"
  ],
};
