export default {
  intro: "Place selectable points and regions over an image. Each spot stays aligned as the image scales.",
  when: [
    "Show a device port, an empty drive slot or the state of a room on a floor plan.",
    "Let an operator align annotations with a new photograph.",
  ],
  notWhen: ["Use a table for comparing values across devices or a globe for geographic routes."],
  usage: `&lt;button type="button" class="sd-btn" data-sd-pinmap-zoom-in aria-controls="board"&gt;Zoom in&lt;/button&gt;
&lt;button type="button" class="sd-btn" data-sd-pinmap-zoom-out aria-controls="board"&gt;Zoom out&lt;/button&gt;
&lt;button type="button" class="sd-btn" data-sd-pinmap-zoom-reset aria-controls="board"&gt;Reset&lt;/button&gt;
&lt;figure id="board" class="sd-pinmap" data-sd-pinmap data-sd-pinmap-zoom&gt;
  &lt;img class="sd-pinmap-img" src="board.jpg" alt="Motherboard viewed from above"&gt;
  &lt;div class="sd-pinmap-layer"&gt;
    &lt;button type="button" class="sd-pinmap-spot" data-pin-id="drive" data-sd-tip-for="drive-info"
      data-tone="success" aria-pressed="false" aria-label="5 M.2_1 installed"
      style="--x: 15%; --y: 57.5%; --w: 46%; --h: 7.5%"&gt;
      &lt;span class="sd-pinmap-pin"&gt;5&lt;/span&gt;
      &lt;span class="sd-pinmap-label"&gt;M.2_1&lt;/span&gt;
      &lt;span class="sd-pinmap-handle" data-handle="se"&gt;&lt;/span&gt;
    &lt;/button&gt;
  &lt;/div&gt;
&lt;/figure&gt;
&lt;template id="drive-info"&gt;
  &lt;p class="sd-tip-title"&gt;M.2_1&lt;/p&gt;
  &lt;p class="sd-tip-body"&gt;2 TB NVMe drive&lt;/p&gt;
&lt;/template&gt;

&lt;script type="module"&gt;
  import { init } from "signal-design/js";
  init();
&lt;/script&gt;`,
  api: [
    { name: "sd-pinmap", type: "class", desc: "A fluid figure. Put the image and the overlay layer inside it. Place captions and controls outside." },
    { name: "sd-pinmap-layout", type: "class", desc: "Place the map and an sd-pinmap-aside in this grid. At 56rem and above the inspector sticks beside the map and scrolls internally." },
    { name: "sd-pinmap-stage", type: "class", desc: "Optional viewport. Wrap the image and layer together in sd-pinmap-canvas inside it. Set --pinmap-max-h to change the height limit." },
    { name: "data-sd-pinmap-zoom", type: "attribute", desc: "Scroll over the figure to zoom from 50% to 400% around the cursor. Drag the background to pan or double-click to reset." },
    { name: "Zoom buttons", type: "attribute", desc: "Set data-sd-pinmap-zoom-in, data-sd-pinmap-zoom-out or data-sd-pinmap-zoom-reset with aria-controls pointing to the figure ID." },
    { name: "data-sd-tip-for", type: "attribute", desc: "Give a spot the ID of a template or hidden element with noninteractive details. Hover or focus to show them. Escape dismisses the tooltip." },
    { name: "sd-pinmap-img", type: "class", desc: "The image sets the aspect ratio. Set its intrinsic width and height to reserve space while loading." },
    { name: "sd-pinmap-layer", type: "class", desc: "Holds the buttons above the full image." },
    { name: "sd-pinmap-spot", type: "class", desc: "A button with a unique data-pin-id. Give --x and --y as percentages from the left and top. Add both --w and --h for a region with that top left corner. Omit both for a point centered there." },
    { name: "sd-pinmap-pin", type: "class", desc: "The visible number. An optional sd-pinmap-label appears when there is room." },
    { name: "data-tone", type: "attribute", desc: "A status color. Add data-empty for a dashed region and data-changed to underline an updated number." },
    { name: "aria-pressed", type: "ARIA", desc: "Set true on the selected button. A manually rendered aria-current=true also marks the current spot." },
    { name: "data-sd-pinmap", type: "attribute", desc: "With init(), a click selects one spot. Use manual to receive select events while your app owns selection. Use calibrate to enable editing." },
    { name: "data-calibrating", type: "attribute", desc: "Toggle on the figure to edit in either select or manual mode. Remove it to finish editing." },
    { name: "sd-pinmap-handle", type: "class", desc: "Optional span with data-handle=se inside a region. Drag the bottom right corner to resize during calibration." },
    { name: "mountPinmap(root, options)", type: "function", desc: "Wire one figure without init(). Pass mode of select, manual or calibrate. On zoomable figures use setZoom(scale) to zoom about the center or resetZoom() to restore the original view. Call destroy() to remove these listeners and restore the original attribute." },
    { name: "sd:pinmap-zoom", type: "event", desc: "Bubbles from the figure with { scale, tx, ty, min, max }. The offsets are in pixels." },
    { name: "sd:pinmap-select", type: "event", desc: "Bubbles from the activated button with { id, spot }." },
    { name: "sd:pinmap-move", type: "event", desc: "Reports live { id, spot, x, y, w, h } with numeric percentages. A point has zero width and height. Canceling restores the starting coordinates." },
    { name: "sd:pinmap-change", type: "event", desc: "Save the same detail on release or after a keyboard edit." },
  ],
  keyboard: [
    ["Tab", "Focus the next spot in markup order."],
    ["Enter or Space", "Select the focused spot."],
    ["+ or = / - / 0", "Zoom in, zoom out or reset while focus is in a zoomable map."],
    ["Arrow keys", "Move by 0.5 percentage points while calibrating. Hold Shift for 5."],
    ["Alt + arrow keys", "Resize a region with a handle while calibrating."],
  ],
  a11y: [
    "Give the image meaningful alt text and each button a name that includes its number, label and status. The status must be clear without color.",
    "Keep targets at least 44 pixels apart on small screens. For denser diagrams offer a list of the same actions.",
  ],
  responsive: ["Points keep their size. Regions scale with the image. Labels hide on narrow regions."],
  motion: ["Color changes use the fast transition unless reduced motion is requested. Movement tracks the pointer directly."],
  related: ["globe", "flow", "stats"],
};
