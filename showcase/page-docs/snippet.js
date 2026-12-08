/** The doc sections of lib-snippet.html: see page-docs/index.js. */
export default {
  intro: "One copyable line for a command, SHA, URL or token. The prompt stays out of a selection, and a long line scrolls instead of being cut.",
  when: [
    "An install command, a commit SHA, a URL or an API token the reader will copy.",
    "A short value inside a sentence, with <code>sd-snippet-inline</code>."
  ],
  notWhen: [
    "Several lines of code: use a code block (see Stats and tables).",
    "A value the reader should not copy."
  ],
  usage: "&lt;div class=\"sd-snippet\"&gt;\n  &lt;span class=\"sd-snippet-prompt\" aria-hidden=\"true\"&gt;$&lt;/span&gt;\n  &lt;code class=\"sd-snippet-text\" id=\"install\" tabindex=\"0\"&gt;pnpm add github:Medalink/signal-design&lt;/code&gt;\n  &lt;button type=\"button\" class=\"sd-btn sd-btn-ghost sd-btn-sm sd-snippet-copy\" data-sd-copy=\"#install\"&gt;Copy&lt;/button&gt;\n&lt;/div&gt;",
  api: [
    {
      "name": "sd-snippet",
      "type": "class",
      "desc": "The line: an optional prompt, the text and a copy button."
    },
    {
      "name": "sd-snippet-inline",
      "type": "class",
      "desc": "Fits the snippet into a sentence."
    },
    {
      "name": "sd-snippet-prompt",
      "type": "class",
      "desc": "The prompt, such as <code>$</code>. Not selectable."
    },
    {
      "name": "sd-snippet-text",
      "type": "class",
      "desc": "The copyable text. Give it an <code>id</code> and <code>tabindex=\"0\"</code> so a long line scrolls by keyboard."
    },
    {
      "name": "data-sd-copy",
      "type": "attribute",
      "desc": "On the copy button; the value is the selector of the text. Needs <code>init()</code>."
    }
  ],
  a11y: [
    "Hide the prompt from assistive tech with <code>aria-hidden=\"true\"</code>.",
    "The text is focusable so a keyboard user can scroll a long line."
  ],
  related: [
    "setup",
    "stats",
    "owned"
  ],
};
