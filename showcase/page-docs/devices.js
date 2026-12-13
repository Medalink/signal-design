export default {
  intro: "Frame screenshots, recordings or live controls. Each screen keeps its own size and content.",
  when: [
    "Show the same app at several widths in a release note or on a product page.",
    "Give a walkthrough a visible screen edge while keeping the video controls available.",
  ],
  usage: `&lt;div class="sd-device sd-device-phone" style="--sd-device-ratio: 375 / 812; max-width: 20rem"&gt;
  &lt;div class="sd-device-screen"&gt;
    &lt;img src="./device-img/chat-phone.webp" alt="Garden Club chat in the plans channel"&gt;
  &lt;/div&gt;
&lt;/div&gt;`,
  api: [
    { name: "sd-device", type: "class", desc: "Pair with <code>sd-device-phone</code>, <code>sd-device-tablet</code>, <code>sd-device-laptop</code> or <code>sd-device-browser</code>. Set the width on this outer element." },
    { name: "sd-device-screen", type: "class", desc: "Wrap the content once. A single image, picture, video, canvas or iframe fills the screen. Live HTML scrolls inside it." },
    { name: "sd-device-bar", type: "class", desc: "The browser toolbar goes before the screen. Put a display address in a span and set <code>aria-hidden</code> on the decorative bar." },
    { name: "sd-device-spread", type: "class", desc: "A browser or laptop, plus a tablet, a phone or both. Make each device a direct child. A device with keyboard focus moves in front." },
    { name: "data-orientation", type: "attribute", desc: "Use <code>portrait</code> or <code>landscape</code>. Phones and tablets start upright. Laptops and browsers start wide." },
    { name: "data-camera", type: "attribute", desc: "Set to <code>off</code> on the phone to remove the camera and the space it takes." },
    { name: "--sd-device-ratio", type: "token", desc: "Screen width divided by height, such as <code>375 / 812</code>. Overrides the orientation’s default proportions." },
    { name: "--sd-device-fit", type: "token", def: "contain", desc: "Use <code>cover</code> to fill the screen when cropping is acceptable." },
    { name: "--sd-device-glass", type: "token", desc: "Match the phone’s camera strip to the background of the content next to it." },
  ],
  a11y: [
    "Keep image alternatives, playback controls, captions and frame titles on the content. A frame adds no focus stop or label.",
    "Use the spread for stills. Give an interactive demo its own frame so another device cannot cover a control.",
  ],
  responsive: [
    "The frame fills its parent. Cap its width with <code>max-width</code>. The bezel and camera scale with the frame.",
    "Changing orientation moves the hardware. Supply the matching capture or let live content reflow. The frame keeps text upright.",
  ],
  notes: [
    "Import <code>DevicePhone</code>, <code>DeviceTablet</code>, <code>DeviceLaptop</code>, <code>DeviceBrowser</code> and <code>DeviceSpread</code> from <code>signal-design/react</code>. Pass screen content as children. The four frames take <code>orientation</code> and <code>aspectRatio</code>. The phone takes <code>camera={false}</code> and the browser takes <code>address</code>.",
    "No script is needed for the outlines. Keep the original viewport dimensions when exporting screenshots.",
  ],
  related: ["deck", "attachments", "window"],
};
