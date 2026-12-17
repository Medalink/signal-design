/** The doc sections of lib-window.html: see page-docs/index.js. */
export default {
  when: [
    "A frameless desktop window needs a draggable title bar with app commands and window controls.",
    "An app needs a rail and a top navigation bar above the scrolling page. Add a sidebar, details panel or bottom status bar as needed.",
    "A composer or footer toolbar stays below the scrolling content in <code>sd-shell-dock</code>.",
  ],
  notWhen: [
    "A normal page in a browser tab: the browser already has a title bar, so skip <code>sd-titlebar</code>.",
    "A page with one column and no navigation: use <code>sd-page</code> (see Layout).",
  ],
  usage: "&lt;header class=\"sd-titlebar\" role=\"region\" aria-label=\"Window\" data-tauri-drag-region&gt;\n  &lt;div class=\"sd-titlebar-start\"&gt;\n    &lt;svg class=\"sd-titlebar-mark\" aria-hidden=\"true\"&gt;…&lt;/svg&gt;\n    &lt;span class=\"sd-titlebar-brand\"&gt;&lt;b&gt;Acme&lt;/b&gt;&lt;/span&gt;\n    &lt;div class=\"sd-titlebar-nav\"&gt;\n      &lt;button class=\"sd-titlebar-btn\" type=\"button\" popovertarget=\"view\" aria-haspopup=\"menu\"&gt;View&lt;/button&gt;\n    &lt;/div&gt;\n  &lt;/div&gt;\n  &lt;div class=\"sd-titlebar-end\"&gt;\n    &lt;div class=\"sd-window-controls\"&gt;\n      &lt;button data-sd-window=\"minimize\" aria-label=\"Minimize\"&gt;…&lt;/button&gt;\n      &lt;button data-sd-window=\"maximize\" aria-label=\"Maximize\"&gt;…&lt;/button&gt;\n      &lt;button data-sd-window=\"close\" aria-label=\"Close\"&gt;…&lt;/button&gt;\n    &lt;/div&gt;\n  &lt;/div&gt;\n&lt;/header&gt;\n&lt;main class=\"sd-shell-main\"&gt;\n  &lt;header class=\"sd-shell-bar\"&gt;\n    &lt;div class=\"sd-shell-bar-title\"&gt;&lt;b&gt;Projects&lt;/b&gt;&lt;/div&gt;\n    &lt;div class=\"sd-shell-bar-end\"&gt;…&lt;/div&gt;\n  &lt;/header&gt;\n  &lt;div class=\"sd-shell-content\"&gt;…&lt;/div&gt;\n&lt;/main&gt;",
  api: [
    { name: "sd-titlebar", type: "class", desc: "The draggable bar, with <code>-start</code>, <code>-brand</code>, <code>-end</code> and <code>-metric</code> parts." },
    { name: "sd-titlebar-mark", type: "class", desc: "A 16px icon beside the brand." },
    { name: "sd-titlebar-nav", type: "class", desc: "Group <code>sd-titlebar-btn</code> buttons or links inside the start group or in the center of the bar." },
    { name: "data-desktop-only", type: "attribute", desc: "Add <code>hidden</code> too. <code>init()</code> shows the title bar only when the Tauri window API is available." },
    { name: "data-no-drag", type: "attribute", desc: "Exclude custom controls from dragging and double-click maximize. Buttons and links already opt out." },
    { name: "data-tauri-drag-region", type: "attribute", desc: "Makes the bar draggable in Tauri." },
    { name: "sd-window-controls", type: "class", desc: "The group of window buttons, which sit last in <code>sd-titlebar-end</code>." },
    { name: "data-sd-window", type: "attribute", desc: "<code>minimize</code>, <code>maximize</code> or <code>close</code> on a button. In Tauri it calls the window API; elsewhere it fires <code>sd:window</code>." },
    { name: "sd:window", type: "event", desc: "Fires on the title bar with <code>detail.action</code> when no Tauri window is present, so the app can act." },
    { name: "windowAction(action, bar)", type: "function", desc: "Runs the same action from your own code." },
    { name: "data-platform", type: "attribute", desc: "<code>mac</code>, <code>windows</code> or <code>linux</code>, set by <code>init()</code> unless you set it. On <code>mac</code> the custom buttons hide." },
    { name: "data-maximized", type: "attribute", desc: "Set on the bar while a Tauri window is maximized; it swaps the maximize and restore icons (<code>sd-icon-maximize</code>, <code>sd-icon-restore</code>)." },
    { name: "sd-shell-bar", type: "class", desc: "The full-width top navigation bar, with <code>-title</code>, <code>-center</code> and <code>-end</code>. The center item hides when the bar is narrower than 52rem." },
    { name: "sd-shell-dock", type: "class", desc: "Holds a composer or toolbar against the bottom of the main area." },
    { name: "sd-icon-btn", type: "class", desc: "An icon button for a bar's end; give it an <code>aria-label</code>." },
    { name: "sd-popover-panel", type: "class", desc: "A popover panel with <code>sd-popover-head</code> and <code>sd-popover-body</code>; <code>data-sd-align=\"end\"</code> aligns it to the trigger's far edge." },
  ],
  keyboard: [
    ["Tab", "Moves through the window buttons and the bar's controls in order."],
    ["Enter / Space", "Activates a window button."],
  ],
  a11y: [
    "Label the title bar: <code>role=\"region\" aria-label=\"Window\"</code>.",
    "Every window button and icon-only button needs an <code>aria-label</code>. In Tauri the maximize button's label switches to Restore while the window is maximized.",
    "Window buttons show a visible focus outline; leave it on.",
    "Keep one <code>h1</code> per page and the skip link at the start, as for any page.",
  ],
  motion: [
    "Window controls and icon buttons change color in 120ms. A pressed icon responds in 80ms. Reduced motion keeps the icon still.",
  ],
  responsive: [
    "A double click on an empty part of the title bar maximizes the window; clicks on buttons, links and inputs do not.",
    "On macOS the bar keeps room (78px) for the native traffic lights and hides the custom buttons.",
    "Below 48rem the sidebar moves into a drawer. It closes when the window widens to 48rem. Use <code>sd-phone-only</code> and <code>sd-desktop-only</code> for controls that change at this width.",
  ],
  notes: [
    "In React 19 use <code>Titlebar</code> with <code>TitlebarStart</code>, <code>TitlebarBrand</code>, <code>TitlebarNav</code>, <code>TitlebarEnd</code>, <code>TitlebarMetric</code> and <code>WindowControls</code>. Pass <code>desktopOnly</code> to hide the title bar in browsers.",
    "Tauri's window API is used when <code>window.__TAURI__</code> is present (<code>app.withGlobalTauri</code>); the title bar then tracks maximized state.",
    "Copy the frame from <code>showcase/shell.html</code> or <code>showcase/react-shell.jsx</code> in the repository.",
  ],
  related: [
    "rail",
    "sidebar",
    "nav-bars",
    "composer",
  ],
};
