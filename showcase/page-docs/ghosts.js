export default {
  intro: "Start with any ID. Customize the ghost, save it in this browser or copy its settings to your app.",
  when: [
    "Use a stable ID when a name can change or a picture is missing.",
    "Show a live ghost in a profile or a lighter image beside each item in a long list.",
  ],
  usage: `&lt;span class="sd-avatar sd-avatar-xl" role="img" aria-label="Garden project" id="garden"&gt;&lt;/span&gt;
&lt;script type="module"&gt;
  import { mountGhost } from "signal-design/ghost";
  const ghost = mountGhost(document.querySelector("#garden"), "project:42");
  ghost.setMood("greet");
&lt;/script&gt;`,
  api: [
    { name: "mountGhostEditor", type: "function", desc: "Pass a dedicated element, an ID and an optional saved <code>tint</code>. Use <code>onChange</code> for live edits and <code>onSave</code> to store the result. React apps use <code>GhostEditor</code> with <code>ghostId</code>." },
    { name: "tint", type: "object", desc: "The editor gives you the same hue, tone and style that the player and still images accept. Reset returns <code>null</code> for the original look. Revert restores the last save." },
    { name: "mountGhost", type: "function", desc: "Pass a dedicated element, an ID and optional settings. Call <code>destroy()</code> before removing the element. Mounting again on the same element replaces its ghost." },
    { name: "ghostSvg", type: "function", desc: "Returns a standalone SVG string. Accepts a string, number or bigint ID, including zero. Numbers use their decimal text." },
    { name: "ghostDataUri", type: "function", desc: "Returns an image source for the same drawing. Pass <code>{ theme: \"paper\" }</code> for a light surface." },
    { name: "ghostDefaults", type: "function", desc: "Returns the ID’s hue, tone and style. Change a feature and pass the result as <code>tint</code> to override the default." },
    { name: "setMood", type: "function", desc: "Play a temporary expression such as <code>greet</code>, <code>love</code>, <code>typing</code> or <code>celebrate</code>." },
    { name: "setRestingMood", type: "function", desc: "Change the expression between reactions. Pass <code>null</code> to return to the ID’s own face." },
    { name: "react", type: "function", desc: "Pass an emoji. The ten shown above change the ghost’s outline. Other emoji play a mood." },
    { name: "setPaused", type: "function", desc: "Pass <code>true</code> to return to rest or <code>false</code> to resume." },
    { name: "--sd-avatar-size", type: "token", desc: "Sets the width and height. The small drawing is for 22px and below, medium for 23–39px and large for 40px and above." },
  ],
  a11y: [
    "Name a meaningful ghost with <code>role=\"img\"</code> and <code>aria-label</code>. Beside an equivalent name, mark it <code>aria-hidden=\"true\"</code>.",
    "Give reactions a keyboard control. Pair presence with words wherever it matters.",
  ],
  motion: [
    "Live ghosts blink, breathe and follow the pointer. Set <code>follow: false</code> to stop eye tracking or <code>motion: \"bob\"</code> for drift and simple expressions.",
    "Offscreen ghosts and hidden tabs rest. Reduced motion, offline presence and <code>motion: \"still\"</code> stop animation.",
  ],
  notes: [
    "Save ghost remembers the look for this ID in this browser. Copy settings includes the ID and tint. Download SVG gives you a still in the current theme.",
    "Use <code>Ghost</code> from <code>signal-design/react</code> with <code>ghostId</code> and <code>label</code>. Each instance has its own reaction handle.",
    "The ID is hashed locally. A ghost is a visual cue, so keep using the original ID to distinguish records.",
  ],
  related: ["avatars", "art", "emoji-picker"],
};
