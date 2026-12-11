/** The doc sections of lib-broadcast.html: see page-docs/index.js. */
export default {
  intro: "Scenes, alerts, latest-event labels, a webcam frame, a goal, and credits for OBS browser sources.",
  when: [
    "A stream scene for an OBS browser source: starting soon, in game, be right back, ending.",
    "Live alerts, a latest-follower label, a goal or a countdown laid over a stream.",
  ],
  notWhen: [
    "Anything inside an app. A scene is sized in a 1920 by 1080 frame and its type shrinks with it, so it is a picture, not interface.",
    "A progress or status in an app. Use the feedback parts (see Feedback).",
  ],
  usage: "&lt;div class=\"sd-scene\" id=\"scene\"&gt;\n  &lt;div class=\"sd-scene-copy\"&gt;\n    &lt;p class=\"sd-scene-title\"&gt;Starting soon&lt;/p&gt;\n  &lt;/div&gt;\n  &lt;div class=\"sd-scene-bar\"&gt;\n    &lt;span class=\"sd-scene-label\" data-tone=\"extra\"&gt;&lt;span class=\"sd-scene-label-kind\"&gt;Follow&lt;/span&gt;&lt;span data-sd-latest=\"follow\"&gt;nightowl_42&lt;/span&gt;&lt;/span&gt;\n  &lt;/div&gt;\n  &lt;div class=\"sd-stream-alert\" hidden&gt;&lt;div class=\"sd-stream-alert-body\"&gt;&lt;span class=\"sd-stream-alert-kind\"&gt;&lt;/span&gt;&lt;span class=\"sd-stream-alert-name\"&gt;&lt;/span&gt;&lt;span class=\"sd-stream-alert-detail\"&gt;&lt;/span&gt;&lt;/div&gt;&lt;/div&gt;\n&lt;/div&gt;\n\n&lt;script type=\"module\"&gt;\n  import { mountStream } from \"signal-design/js\";\n  const stream = mountStream(document.getElementById(\"scene\"));\n  stream.alert({ kind: \"follow\", name: \"nightowl_42\" });\n&lt;/script&gt;",
  api: [
    { name: "sd-scene", type: "class", desc: "A 16:9 frame in its own container. Inside it, size everything in <code>var(--sd-u)</code>, one pixel of the 1920 frame." },
    { name: "data-clear", type: "attribute", desc: "On the scene: a transparent background, so only the overlay pieces paint over game capture." },
    { name: "sd-scene-copy", type: "class", desc: "The copy block: kicker, title, count and line. <code>data-align=\"center\"</code> centers it." },
    { name: "sd-scene-kicker, sd-scene-title, sd-scene-count, sd-scene-line", type: "class", desc: "The parts of the copy block. <code>data-size=\"md\"</code> on the title makes it smaller." },
    { name: "sd-live", type: "class", desc: "A square that blinks, in the tone of the scene's state (<code>--tone</code>)." },
    { name: "sd-scene-bar", type: "class", desc: "The bottom bar: latest events at the start, <code>sd-scene-bar-end</code> at the end." },
    { name: "sd-scene-label", type: "class", desc: "A latest-event label with <code>sd-scene-label-kind</code> beside the name. <code>sd-scene-labels</code> stacks them at the top end of the frame." },
    { name: "sd-cam", type: "class", desc: "A webcam frame with <code>sd-cam-feed</code> (clear for the camera source) and a name tag, <code>sd-cam-tag</code>." },
    { name: "sd-scene-goal", type: "class", desc: "A goal as square cells in <code>sd-cells</code>. <code>data-sd-goal</code>, <code>data-value</code> and <code>data-max</code> make <code>mountStream</code> light one cell per event." },
    { name: "sd-credits", type: "class", desc: "A column that rolls up, with <code>sd-credits-roll</code> inside. A <code>section</code> per group, toned with <code>data-tone</code>. <code>--duration</code> sets one pass." },
    { name: "sd-stream-alert", type: "class", desc: "The alert card, <code>hidden</code> until fired. <code>data-place=\"top\"</code> centers it at the top; <code>data-size=\"big\"</code> enlarges it. <code>data-tone</code> sets the tone block." },
    { name: "data-sd-latest", type: "attribute", desc: "On a text element: <code>mountStream</code> writes the newest name of that alert kind into it." },
    { name: "data-sd-timer", type: "attribute", desc: "<code>300</code> counts down from 300 seconds as mm:ss; <code>up</code> counts up from 0." },
    { name: "mountStream(scene, options)", type: "function", desc: "Mounts alerts, latest labels, goals and timers on a scene. <code>stream.alert({ kind, name, detail?, tone?, size?, amount?, hold? })</code> queues an alert; <code>dispose()</code> stops it. <code>init()</code> does not call it." },
    { name: "renderScene(root, { scene, fields, layers, camera })", type: "function", desc: "Draws <code>start</code>, <code>game</code>, <code>brb</code> or <code>end</code> into <code>root</code>, which becomes the scene. <code>fields</code> and <code>layers</code> default to <code>SCENE_TABLE[scene]</code>. Field text only becomes text nodes. <code>camera: \"hole\"</code> leaves the camera frame transparent. Returns <code>{ scene, slots(), dispose() }</code>." },
    { name: "SCENE_TABLE", type: "constant", desc: "Each scene's layers and the default text of every field it reads. <code>SCENE_LAYERS</code> and <code>SCENE_FIELDS</code> list every name." },
    { name: "data-sd-slot", type: "attribute", desc: "On the camera feed <code>renderScene</code> draws: the area a native source covers. <code>sceneSlots(root)</code> reads each slot's rectangle in 1920×1080 units." },
    { name: "sd:alert", type: "event", desc: "Dispatched on the scene when an alert shows, with its details." },
  ],
  a11y: [
    "A scene is a picture. Wrap it in <code>role=\"img\"</code> with an <code>aria-label</code> that says what it shows; its small type is then not read as page text.",
    "Keep the buttons that fire an alert outside the scene.",
    "A burst of square particles is skipped under <code>prefers-reduced-motion</code>, and the alert card cuts in and out.",
  ],
  motion: [
    "A scene may loop: the <code>sd-live</code> blink, the credits roll, and the alert entrance. That is the one exception to Signal's state-change-only motion rule.",
    "An alert card enters in 220ms, shimmers its name once, and leaves over <code>--sd-motion-exit</code>.",
    "<code>prefers-reduced-motion</code> stops every loop and the burst.",
  ],
  responsive: [
    "The frame fills its container and everything inside scales with it, so text shrinks with the width. Size a preview with a <code>max-width</code> on a wrapper.",
    "As an OBS source, give the scene <code>data-full</code> to fill the viewport.",
  ],
  notes: [
    "Pair a scene with <code>sd-rain</code> as a background layer (see Rain).",
    "Colors are signal roles: follow is extra, sub is success, raid is accent and bits is warning.",
  ],
  related: [
    "rain",
    "art",
    "glow",
    "feedback",
  ],
};
