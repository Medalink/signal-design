/**
 * Generate the files AI tools and editors read, from the live showcase:
 *
 *   ai/components.json      every block: classes, attributes, HTML, JS, notes
 *   ai/tokens.json          every token, resolved per theme (W3C design tokens)
 *   llms-full.txt           AGENTS.md, the building-pages table plus every component snippet, one file
 *   vscode/html-data.json   data-sd-* attribute completions with descriptions
 *   vscode/css-data.json    --sd-* custom property completions with values
 *
 *   node scripts/build-ai.mjs           write the files
 *   node scripts/build-ai.mjs --validate   run every build step and every throw, write nothing (the ship gate)
 *   node scripts/build-ai.mjs --check   fail if they are out of date (CI)
 *   SD_AI_OUT=dir node scripts/build-ai.mjs   write under dir instead (a local look)
 *
 * Starts its own Vite server for the showcase, so it needs no dev server.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright";
import { LIBRARY } from "../showcase/pages.js";
import { watchTransient } from "./transient.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const validate = process.argv.includes("--validate");
const out = process.env.SD_AI_OUT ? resolve(process.env.SD_AI_OUT) : root;
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));

/* The ring's worktree is cleaned before every run, so Vite always starts cold, and the first
   showcase page can take over 30 s to transform when the machine is busy (the release ring
   failed exactly there on 2026-11-15, then again at 120 s on 2026-11-19 while the lab was
   measuring the machine). Give the waits a real budget: a page that never renders still
   fails, just later. */
const NAVIGATION_TIMEOUTS = [150_000, 30_000, 30_000];

// A refused or blipped page retries past a network change mid-run: during the
// 395eff0 ring (2026-11-20) the a11y audit hit net::ERR_NETWORK_CHANGED on the
// lab's own dev server, and build-ai's one shot at goto + waitForSelector then
// starved for its whole budget on a page whose requests died before Vite
// finished transforming it. Every other lab step already retries (check.mjs
// re-settles the network, a11y re-audits, perf.mjs has this same helper); a
// page that never renders still fails here, with the last error.
async function settle(page, url) {
  for (const [attempt, timeout] of NAVIGATION_TIMEOUTS.entries()) {
    const network = watchTransient(page);
    try {
      const response = await page.goto(url, { timeout });
      if (!response?.ok()) throw new Error(response ? `HTTP ${response.status()}` : "No page response");
      if (network.met.length) throw new Error(network.met[0]);
      await page.waitForSelector(".demo-code pre", { state: "attached", timeout: 5000 });
      return;
    } catch (error) {
      if (attempt + 1 === NAVIGATION_TIMEOUTS.length || page.isClosed()) throw error;
      console.warn(`Retrying ${url} after ${error.message.split("\n")[0]}`);
    } finally {
      network.stop();
    }
    await page.waitForTimeout(5000);
  }
}

/** What each data-sd-* attribute does; the generator fails on an unknown one. */
const ATTRIBUTES = {
  "data-sd-living-table": "Grouped native table mounted explicitly with mountLivingTable(root), independent of init(). Metadata folds at container widths of 48rem and 32rem.",
  "data-sd-living-resize": "Hidden until mountLivingTable runs. Width separator supports pointer capture, arrow keys, Shift arrows, Home, End, and Escape to cancel a drag.",
  "data-sd-deck": "On sd-deck: wires the slide deck. The value \"page\" takes the arrow keys, Page Up/Down, Space, Home and End from anywhere on the page and keeps the id of the slide in view in the address.",
  "data-sd-deck-go": "A button that moves its deck: first, prev, next or last. Disabled at the end it points to. Outside the deck, aria-controls names the deck.",
  "data-sd-deck-count": "Gets the text \"3 / 17\": the slide in view and how many there are.",
  "data-sd-deck-full": "A button that shows its deck full screen; aria-pressed is written on it.",
  "data-sd-countdown": "Countdown root mounted explicitly with mountCountdown(root), then set({ remainingMs, running }). Not mounted by init().",
  "data-sd-json": "JSON viewer root mounted explicitly with mountJson(root, data, { expandDepth, copy, label }), then set(next), expandAll(), collapseAll(). Not mounted by init().",
  "data-sd-countdown-value": "Whole seconds remaining, written by mountCountdown. Progress uses an optional labeled role=progressbar child.",

  "data-sd-latest": "On a text element inside an .sd-scene: mountStream writes the newest name of that alert kind (follow, sub, raid, bits) into it.",
  "data-sd-timer": "On a text element inside an .sd-scene: mountStream counts it as mm:ss, down from the number of seconds, or up from 0 with \"up\".",
  "data-sd-goal": "On an .sd-scene-goal: the alert kind that lights one cell per event, with data-value of data-max cells. mountStream draws the cells.",
  "data-sd-goal-value": "On a text element inside an .sd-scene-goal: mountStream writes \"value / max\" into it.",
  "data-sd-slot": "On the sd-cam-feed that renderScene draws, clear with camera: \"hole\": names the area a native source covers. sceneSlots reads its rectangle in the scene's 1920x1080 units.",
  "data-sd-feed": "Scrollable stable-ID rows controlled by an explicit mountFeed(root, options) call, not init().",
  "data-sd-open": "Opens the <dialog> with this id as a modal.",
  "data-sd-close": "Closes the nearest dialog; a value becomes its returnValue.",
  "data-sd-confirm": "On a dialog or form: the exact phrase its [data-sd-confirm-input] must hold before [data-sd-confirm-action] enables. Sets data-matched; clears the input when the dialog closes.",
  "data-sd-confirm-input": "The text field inside a [data-sd-confirm] root that the user types the phrase into. Enter with a match clicks the first enabled action; Enter without one does nothing.",
  "data-sd-confirm-action": "A button inside a [data-sd-confirm] root. Start it disabled; the JS disables it again until the phrase matches.",
  "data-sd-static": "On a dialog: Escape and a backdrop click do not close it. data-sd-static=\"escape\" or \"backdrop\" switches off only that one.",
  "data-sd-toggle": "Opens and closes the .sd-expand with this id; keeps aria-expanded in sync.",
  "data-sd-seg": "Single-select button group (aria-pressed); fires change.",
  "data-sd-key": "Clicks the element when this key combo is pressed (not while typing), e.g. \"a\", \"shift+n\", \"mod+k\".",
  "data-sd-tip": "Tooltip text shown on hover and focus.",
  "data-sd-tip-for": "ID of a template or hidden element whose contents appear in a rich tooltip.",
  "data-sd-tip-side": "Tooltip side: top, bottom, left or right.",
  "data-sd-reltime": "On <time datetime>: shows \"3m ago\" or \"in 2h\", refreshes every 30s, and fills data-sd-tip with the exact local and UTC time. Use with class sd-reltime and tabindex=\"0\".",
  "data-sd-reltime-locale": "Locale of the relative text and the exact time, e.g. \"en\".",
  "data-sd-reltime-style": "Relative text style: narrow (default), short or long.",
  "data-sd-side": "Popover side: top, bottom, left, right, or start and end, which follow the text direction.",
  "data-sd-align": "Popover alignment: start, center or end.",
  "data-sd-anchor": "Positions a popover against this selector instead of its trigger.",
  "data-sd-copy": "Copies the text of the element matched by this selector and confirms with a toast. If copying is unavailable or denied, shows a danger toast asking the user to select the line instead.",
  "data-sd-toast": "Shows this text as a toast on click (data-tone colors it).",
  "data-sd-theme": "Switches the theme (ink, graphite, paper, auto) and remembers it.",
  "data-sd-theme-cycle": "Steps to the next theme on click.",
  "data-sd-shell": "App shell control: sidebar (pin/collapse), aside (right panel), drawer (phones), close, or resize (on a .sd-sidebar-resize separator: drag, arrow keys, Home and End set the sidebar width between aria-valuemin and aria-valuemax, remembered per sidebar id).",
  "data-sd-section": "On a rail item: shows the sidebar panel with the same data-section.",
  "data-sd-window": "Title bar window button: minimize, maximize or close (Tauri window API, else an sd:window event).",
  "data-sd-telemetry": "Title bar runtime metrics. Use a Tauri command (default runtime_stats), manual or fps-only.",
  "data-sd-t": "Telemetry value slot: cpu, mem, fps, resident, virtual, fpsAvg, fpsLow, threads, uptime, read or write.",
  "data-sd-ornaments": "Ornaments painted as the background. Placements br (default), tl, tr, bl, top, bottom, center or none; add one style word (contours, lattice, waveform, dashed, book or stack) to draw art instead of the dust; space-separated.",
  "data-sd-ornaments-size": "Ornament size in px (default 340).",
  "data-sd-ornaments-seed": "Seed for the art styles contours, lattice and waveform: a number or any text, so each item gets its own picture.",
  "data-sd-ornaments-still": "Turns off the ornament sparkle on this element.",
  "data-sd-ornaments-style": "Ornament style: circuit draws grid traces ending in pads instead of square dust.",
  "data-sd-art": "Draws a living subject from ART_SETS, including ghost and custom outlines registered with defineArt(). Use data-tone for the status light and data-flip to mirror it.",
  "data-sd-art-id": "A stable ID for the face, color and personality of a subject or mascot. Omit it for the catalog look.",
  "data-sd-art-tint": "The editor's tint as JSON. Overrides the color and style generated from data-sd-art-id.",
  "data-sd-mascot": "Draws a character from ART_SETS.mascots, including Ghost, or a character registered with defineMascot(). Change data-mood to set its expression or aria-busy to show work.",
  "data-sd-mascot-press": "Makes a subject or mascot smile on press. Buttons and links already do this.",
  "data-sd-mascot-still": "Stops idle motion, pointer tracking and animated reactions on this subject or mascot.",
  "data-sd-iris": "Shorthand for data-sd-mascot=\"iris\".",
  "data-sd-iris-still": "Same as data-sd-mascot-still.",
  "data-sd-edges": "Replaces the border with the glowing edge (bright corners, faint sides).",
  "data-sd-glow": "On a <span class=\"sd-glow\"> (the last child of a part): mode words hover (unlit until hovered, focused, busy or flashed), follow (the light tracks the pointer, lighting the nearest edge from outside the part), keys (flash on each keystroke inside), press (flash on a press, Enter or Space), progress (an arc to --glow-progress) and breathe (a slow brightness loop). No attribute is a steady lit edge. Color is --glow, else the part's data-tone, else accent.",
  "data-sd-glow-key": "On a <span class=\"sd-glow\">: flashes when this key is pressed anywhere, typing included (display only). Same key form as data-sd-key.",
  "data-sd-particles": "Trace a host or its arc rings with particles. Use always (default), hover (also keyboard focus, touch and busy) or busy (aria-busy=true).",
  "data-sd-particles-path": "Choose edge (default), bottom, line, svg, text or silhouette. Arc rings and SVG shapes supply their own geometry. Line follows aria-valuenow on a progress bar.",
  "data-sd-particles-render": "Replace the source artwork with particles (replace, default) or keep the artwork visible behind them (overlay).",
  "data-sd-particles-motion": "Choose trail (default), assemble, wave or scatter. Trail and assemble scatter and regroup on artwork changes. Assemble then rests until the next change.",
  "data-sd-particles-density": "Particle density multiplier, 0.1 to 4. Default 1.6.",
  "data-sd-particles-speed": "Particle clock multiplier, -4 to 4. Negative runs in reverse. Default 1.",
  "data-sd-particles-size": "Particle size in CSS pixels, 0.5 to 5. Default 1.7.",
  "data-sd-particles-spread": "Scatter distance in CSS pixels, 0 to 80. Default 18.",
  "data-sd-particles-glow": "Intensity of the light around particles, 0 to 3. Default 1.4. Zero switches the glow off.",
  "data-sd-particles-halo": "Light radius in CSS pixels, 0 to 64. Default 14.",
  "data-sd-particles-aura": "Strength of the wide, soft light beyond the halo, 0 to 2. Default 1. Zero leaves only the tight glow.",
  "data-sd-particles-pulse": "Strength of the light that travels along the trail, 0 to 3. Default 0.25.",
  "data-sd-particles-sparks": "Amount of loose sparks, 0 to 3. Default 0.25.",
  "data-sd-particles-radius": "How far the pointer reaches in CSS pixels, 0 to 240. Default 86.",
  "data-sd-particles-repulsion": "How strongly the pointer pushes nearby particles away, 0 to 4. Default 1.2.",
  "data-sd-particles-attraction": "How strongly the pointer draws in particles, 0 to 4. Default 0.65.",
  "data-sd-particles-trail": "Fraction of the path occupied by the tail, 0 to 1. Default 0.48.",
  "data-sd-particles-lifetime": "Particle life in milliseconds at normal speed, 100 to 6000. Default 1500.",
  "data-sd-particles-reassembly": "Time for scattered particles to gather back in milliseconds, 80 to 3000. Default 700.",
  "data-sd-particles-opacity": "Particle opacity, 0 to 1. Default 1.",
  "data-sd-particles-seed": "Seed for repeatable particle placement, 0 to 65535. Default 1.",
  "data-sd-particles-paused": "Hold the particles at their current positions until the attribute is removed.",
  "data-sd-rain": "Turns a <canvas class=\"sd-rain\"> into the digital rain backdrop.",
  "data-sd-rain-style": "Rain style: glyphs (default) or squares.",
  "data-sd-rain-skip": "Selector for elements that cover the rain, so it skips drawing under them.",
  "data-sd-rain-toggle": "Button that turns the rain on or off (remembered).",
  "data-sd-pinmap-zoom": "Enable wheel and keyboard zoom, drag to pan and double-click to reset on a pin map.",
  "data-sd-pinmap-zoom-in": "Zoom in on the pin map named by aria-controls.",
  "data-sd-pinmap-zoom-out": "Zoom out on the pin map named by aria-controls.",
  "data-sd-pinmap-zoom-reset": "Restore the pin map named by aria-controls to its original scale and position.",
  "data-sd-pinmap": "Selects an image region or point. Use manual for app-owned selection or calibrate to move and resize spots.",
  "data-sd-globe": "Mounts sd-globe on a canvas; the value \"spin\" starts the 6 deg/s eastward spin.",
  "data-sd-globe-view": "Start view \"lat,lon,zoom\" (zoom 1 fits the sphere in the canvas).",
  "data-sd-globe-static": "Turns interaction off; the canvas becomes role=img.",
  "data-sd-globe-zoom": "Zoom button (in, out, reset) acting on the canvas named by aria-controls.",
  "data-sd-arcs": "Mounts arc rings on the host: concentric rings cut into arcs on a canvas that morph between data-state (wait, think, work, search, write, step, parallel, progress, done). Reads data-state, data-value, data-active, data-lines, data-cuts, data-paused, data-tone, data-line, data-sweep, --sd-arcs-colors and --sd-arcs-sweep and writes none; the author sets role and aria-label.",
  "data-sd-decor": "Mounts a particle canvas that marks the selected row, behind or around its text, and drops the row's raised fill while it draws. The value is the kind: embers, march, snow, rain, circuit, confetti, mesh, leaves, sparkles, dapple or voice (empty is embers). Removing it removes the canvas. The engine writes only data-sd-talker, on a voice row in a group.",
  "data-sd-decor-color": "How the particles are colored: element, custom (--sd-decor-color), spectrum, sweep, radiance (default), heat or person (the host's --who, else its own color; the default of voice).",
  "data-sd-decor-text": "What the particles do at the row's text: around, behind or front. Without it each kind uses its own.",
  "data-sd-decor-direction": "ltr (default) or rtl: the way the particles travel. A voice row defaults to rtl.",
  "data-sd-decor-tempo": "Speed from 0.25 to 3; default 1.",
  "data-sd-decor-density": "Particle count from 0.25 to 2.5; default 1.",
  "data-sd-decor-avoid": "How strongly particles keep off the row's text when it is around, from 0 to 3; default 1, 0 is none.",
  "data-sd-decor-pile": "How far leaves build up on the row's bottom edge before the oldest fade, from 0 to 3; default 1, 0 fades a leaf as it lands.",
  "data-sd-decor-voice": "The version of a voice row: envelope (default), scope, segments, loudness, memo, waves, strata, words, trail or skyline. All draw the same level history, fed with decorLevel(host, peak, average) or decorMeter(host, analyserNode).",
  "data-sd-decor-group": "On a voice row or an ancestor: rows with the same value share one active talker, chosen from their levels. The engine writes data-sd-talker on each and fires sd:talker. A row in no group draws at full strength.",
  "data-sd-decor-talker": "What the active talker's row wears, drawn in its canvas: fill (default), glow or off.",
  "data-sd-decor-highlight": "The color of that mark: match (default, the waveform's coloring), person (the row's --who) or custom (--sd-decor-highlight, default --sd-accent).",
  "data-sd-decor-strength": "How strong the highlight is, from 0 to 1; default 0.65.",
  "data-sd-decor-edge": "off (default) or on: a 3px bar on the row's start edge while it is the active talker.",
  "data-sd-decor-recede": "How far the rows that are not the active talker dim and shorten, from 0 to 1; default 0.75.",
  "data-sd-decor-paused": "Holds the row's last frame and stops drawing while present (any value but off), so an app can rest a decorator while nobody is using it.",
  "data-sd-talker": "Written by the engine on a voice row in a group: active while it holds the floor, recent once it has gone quiet or lost the floor and its highlight fades, absent otherwise. Style on it; never write or render it. sd:talker bubbles from the row with detail.state active, recent or idle.",
  "data-sd-fps": "Frame-rate counter; the number goes in a child <b>.",
  "data-sd-combobox": "Text input with a filtered listbox (role=combobox, aria-controls).",
  "data-sd-input-hint": "Opt-in on an input or textarea: warns under the field about leading or trailing spaces, tabs, line breaks, non-breaking and zero-width characters, with a Clean button. Value whitespace, or empty.",
  "data-sd-tags": "Tag entry: Enter or comma adds, Backspace removes; hidden inputs carry the values.",
  "data-sd-number": "Number stepper: − and + buttons with data-step.",
  "data-sd-palette": "On a <dialog class=\"sd-command\">: a command palette with filtering and arrow keys.",
  "data-sd-shortcuts": "On a <dialog>: the keyboard shortcut sheet; ? opens it.",
  "data-sd-autogrow": "Textarea grows with its content.",
  "data-sd-enter-submit": "Enter submits the form; Shift+Enter adds a line.",
  "data-sd-suggest": "Id of an .sd-suggest list opened by the trigger character (mentions).",
  "data-sd-trigger": "Character that opens the suggestion list (default @). Several characters may be given (\"@#\").",
  "data-sd-trigger-start": "On the textarea: a character that opens the suggestion list only as the first character of the text (\"/\" for slash commands).",
  "data-sd-contextmenu": "Id of a menu opened at the pointer on right click, Shift+F10 or the menu key.",
  "data-sd-follow": "On a feed scroller: keeps the newest row in view while the reader is at the bottom and runs the .sd-feed-jump button after it.",
  "data-sd-reaction": "Reaction toggle with a count; fires sd:reaction.",
  "data-sd-poll": "Poll: choosing an option marks it and reveals the shares.",
  "data-sd-spoiler": "On an .sd-spoiler: click, Enter or Space toggles aria-expanded to reveal or hide its text; fires sd:spoiler.",
  "data-sd-cw": "On the .sd-cw-toggle button of a content warning: click flips aria-expanded to show or hide the media; fires sd:cw.",
  "data-sd-chart": "On a <figure>: init a chart from its JSON <script> (initCharts from signal-design/charts).",
  "data-sd-chart-scale": "Container of buttons (data-value clamp|p95|p90|linear|log) that switch a chart's scale mode.",
  "data-sd-scroll-tab": "Give this scroll box a tab stop while it scrolls (tables and code get one automatically).",
  "data-sd-scrollbars": "Set by init() or initScrollbars() on <html>: auto hides scrollbars when idle, always keeps them.",
  "data-sd-scrolling": "Set by the JS on a scroller while it moves (scrollbar shows).",
  "data-sd-scrolling-page": "Set by the JS on <html> while anything scrolls (idle motion pauses).",
  "data-sd-sweep": "Set progress on a label to show the value of --sd-sweep from 0 to 1.",
  "data-sd-predict": "Marks a prediction target: it gets data-sd-predicted and an sd:predict event when the mouse heads for it, hovers, touches or focuses it, once per approach. sd-rail-tile, sd-thread-chip, button.sd-shot, [data-sd-open] and a row decorator ([data-sd-decor] or a row holding a canvas.sd-decor) are targets without it; \"off\" on a target or an ancestor opts out.",
  "data-sd-prefetch": "A prediction target that also prefetches a same-origin URL (the value, else the href) with <link rel=prefetch> when predicted.",
  "data-sd-prerender": "A prediction target that prerenders a same-origin page (the value, else the href) with a speculation rule when predicted; prefetches it where speculation rules are missing.",
  "data-sd-predicted":"Set by the JS on the target the pointer is predicted to reach; cleared when the prediction moves on.",
  "data-sd-check-ignore": "Space-separated rule names (\"color\", \"primary\", ...) that signal-design check skips for this element and what it holds. For what is right on purpose, such as a palette swatch.",
  "data-sd-game-open": "Opens the non-modal .sd-game-window with this id and moves focus to its header; toggles when the element is also the window's data-sd-game-home.",
  "data-sd-game-close": "Closes the nearest .sd-game-window and restores focus to its opener or home.",
  "data-sd-game-home": "Id of the HUD element a .sd-game-window unfolds from and folds back into.",
  "data-sd-game-lane": "Viewport lane where a homed .sd-game-window docks (start or end); opening one closes another in the same lane.",
  "data-sd-game-home-open": "Set on a window's home element while its .sd-game-window is open, so CSS hides the home.",
  "data-sd-game-state": "Set on a homed .sd-game-window while transitioning or open (opening, open or closing).",
  "data-sd-template": "Names a <template> inside a game tracker host (quest or objective) cloned by renderTracker.",
};

/** What each semantic token is for. */
const ROLES = {
  canvas: "Page background.",
  surface: "Panels a step above the page: rail, sidebar, cards, the shell's content box.",
  raised: "Hover rows and raised controls.",
  overlay: "Popovers, menus, dialogs, tooltips.",
  line: "Hairlines and default borders.",
  "line-strong": "Control borders and dividers that must read.",
  fg: "Main text.",
  "fg-muted": "Secondary text: descriptions, leads, subtitles.",
  "fg-subtle": "Labels and meta.",
  "fg-faint": "The quietest readable text (still 4.5:1): hints, timestamps.",
  primary: "Primary button background.",
  "on-primary": "Text on primary.",
  accent: "Signal: selected, active, now: the current rail tile's bar, a chosen option card, the palette's active result. Focus rings and current nav links use fg, not accent.",
  success: "Signal: approved, passing.",
  danger: "Signal: irreversible, risk, reject, errors.",
  warning: "Signal: costly.",
  pending: "Signal: unproven, waiting, low confidence.",
  extra: "Signal: people and presence.",
  backdrop: "Behind modal dialogs and drawers.",
  "shell-bg": "Behind the app shell's content box, where the rain shows.",
  container: "The app shell's main content box.",
  flash: "Highlight for a progress label or stream alert.",
};

const server = await createServer({
  root: resolve(root, "showcase"),
  logLevel: "error",
  server: {
    port: 0,
    strictPort: false,
    watch: null,
    hmr: false,
    headers: { "Cache-Control": "private, max-age=300" },
  },
});
await server.listen();
const port = server.httpServer.address().port;
const browser = await chromium.launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(() => localStorage.setItem("sd-theme", "ink"));
  /* ---- components: every block of every library page, in registry order --- */
  const blocks = [];
  for (const { file, group } of LIBRARY) {
    try {
      await settle(page, `http://localhost:${port}/${file}`);
    } catch (error) {
      throw new Error(`reading ${file}: ${error.message}`, { cause: error });
    }
    blocks.push(
      ...(await page.evaluate((section) =>
        [...document.querySelectorAll(".demo-block")].map((b) => {
          const pres = [...b.querySelectorAll(":scope > .demo-code pre:not([id$='-react'])")];
          const html = pres[0]?.textContent ?? "";
          const usage = [...b.querySelectorAll(":scope > .demo-usage")].map((u) => u.textContent.trim().replace(/\s+/g, " ")).join(" ");
          return {
            id: b.id,
            section,
            title: b.querySelector(":scope > .demo-head > h2")?.textContent.trim(),
            usage,
            needsJs: b.querySelector(".demo-code .demo-usage")?.textContent.trim().replace(/\s+/g, " ").replace(/ CSS: .*$/, "") ?? "",
            html,
            js: pres[1]?.textContent ?? null,
          };
        }),
      group.title)),
    );
  }
  const unknown = new Set();
  const components = blocks.map((b) => {
    // Classes come from class="" only (data-sd-tip is an attribute, not sd-tip).
    const classAttrs = [...b.html.matchAll(/class="([^"]*)"/g)].map((m) => m[1]).join(" ");
    const classes = [...new Set(classAttrs.split(/\s+/).filter((c) => c.startsWith("sd-")))].sort();
    const attributes = [...new Set(b.html.match(/data-sd-[a-z-]+/g) || [])].sort();
    for (const a of attributes) if (!ATTRIBUTES[a]) unknown.add(a);
    return { id: b.id, section: b.section, title: b.title, classes, attributes, usage: b.usage, js: b.needsJs, html: b.html, ...(b.js ? { script: b.js } : {}) };
  });
  if (unknown.size) throw new Error(`Describe these attributes in ATTRIBUTES: ${[...unknown].join(", ")}`);

  /* ---- tokens ------------------------------------------------------------ */
  const tokens = await page.evaluate(
    ({ ROLES }) => {
      const hex = (text) => {
        const n = (text.match(/[\d.]+/g) || []).map(Number);
        const isColorFn = text.startsWith("color(");
        const [r, g, b, a = 1] = isColorFn ? [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1] : n;
        const h = (v) => Math.round(v).toString(16).padStart(2, "0");
        return `#${h(r)}${h(g)}${h(b)}${a < 1 ? h(a * 255) : ""}`;
      };
      const lum = (h) => {
        const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const ratio = (a, b) => {
        const [x, y] = [lum(a.slice(0, 7)), lum(b.slice(0, 7))].sort((p, q) => q - p);
        return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
      };
      const probe = document.createElement("span");
      document.body.append(probe);
      const color = (expr, host = probe) => {
        host.style.color = "";
        host.style.color = expr;
        return hex(getComputedStyle(host).color);
      };
      const chart = document.createElement("figure");
      chart.className = "sd-chart";
      document.body.append(chart);
      const chartProbe = document.createElement("span");
      chart.append(chartProbe);
      const CHART = ["down", "up", "in", "out", "rtt", "jitter", "1", "2", "3", "4", "5", "6", "heat", "ok", "grid", "tick", "accent", "warning", "critical", "burst", "surge", "drop"];
      const out = {};
      for (const theme of ["ink", "graphite", "paper"]) {
        document.documentElement.dataset.theme = theme;
        const t = { color: {}, chart: { mono: {}, spectrum: {} } };
        for (const [role, about] of Object.entries(ROLES)) {
          t.color[role] = { $type: "color", $value: color(`var(--sd-${role})`), $description: about };
        }
        const canvas = t.color.canvas.$value;
        const surface = t.color.surface.$value;
        const raised = t.color.raised.$value;
        for (const role of ["fg", "fg-muted", "fg-subtle", "fg-faint", "accent", "success", "danger", "warning", "pending"]) {
          const v = t.color[role].$value;
          t.color[role].$extensions = { "signal.contrast": { canvas: ratio(v, canvas), surface: ratio(v, surface), raised: ratio(v, raised) } };
        }
        for (const scheme of ["mono", "spectrum"]) {
          chart.dataset.chartTheme = scheme;
          for (const k of CHART) t.chart[scheme][k] = { $type: "color", $value: color(`var(--sd-chart-${k})`, chartProbe) };
        }
        out[theme] = t;
      }
      document.documentElement.dataset.theme = "ink";
      const rootStyle = getComputedStyle(document.documentElement);
      const read = (name) => rootStyle.getPropertyValue(name).trim();
      const sizes = {};
      for (const s of ["2xs", "xs", "sm", "base", "md", "lg", "xl", "2xl", "3xl", "4xl", "5xl"]) sizes[s] = { $type: "dimension", $value: read(`--text-${s}`) };
      const tracking = {};
      for (const s of ["tight", "wide", "caps", "widest", "display"]) {
        const v = read(`--tracking-${s}`);
        if (v) tracking[s] = { $type: "dimension", $value: v };
      }
      probe.remove();
      chart.remove();
      return {
        themes: out,
        typography: {
          family: { $type: "fontFamily", $value: getComputedStyle(document.body).fontFamily, $description: "The default text face (--sd-font-sans: Geist Sans), regular 400, medium 500 and semibold 600; data-font swaps it for the system UI font (SF Pro, Segoe UI), Leon Sans or Source Code Pro. Code uses --sd-font-mono (Source Code Pro)." },
          size: sizes,
          tracking,
        },
        shape: {
          radius: Object.fromEntries(
            [
              ["mark", "A checkbox, switch, badge, count, kbd, tag, inline code."],
              ["control", "A button, icon button, chip, pill, text field, avatar, rail tile, rail item, tooltip."],
              ["round", "A radio."],
            ].map(([step, use]) => [step, { $type: "dimension", $value: read(`--sd-radius-${step}`), $description: use }]),
          ),
        },
        motion: { "ease-out": { $type: "cubicBezier", $value: read("--ease-out") }, duration: { $type: "duration", $value: "120ms–200ms", $description: "State changes only." } },
      };
    },
    { ROLES },
  );

  /* ---- write ------------------------------------------------------------- */
  const header = { $schema: undefined, name: "signal-design", version: pkg.version, generatedBy: "scripts/build-ai.mjs" };
  const componentsFile = { ...header, about: "Every block from the library pages: classes, attributes, copyable HTML, the JS it needs, and a usage note.", components };
  const tokensFile = { ...header, about: "Signal tokens resolved per theme, in W3C design-token form. Use the CSS variables (--sd-<role>, --sd-chart-<name>) in code, never these values.", ...tokens };

  const htmlData = {
    version: 1.1,
    globalAttributes: Object.entries(ATTRIBUTES).map(([name, description]) => ({ name, description })),
  };
  const cssData = {
    version: 1.1,
    properties: Object.entries(tokens.themes.ink.color).map(([role, t]) => ({
      name: `--sd-${role}`,
      description: `${t.$description} ink ${t.$value} · graphite ${tokens.themes.graphite.color[role].$value} · paper ${tokens.themes.paper.color[role].$value}`,
    })),
  };

  // Same output on every OS: a Windows checkout may have CRLF line endings.
  const agents = readFileSync(resolve(root, "AGENTS.md"), "utf8").replace(/\r\n/g, "\n");
  const pages = readFileSync(resolve(root, "docs/building-pages.md"), "utf8").replace(/\r\n/g, "\n");
  const full =
    agents.trimEnd() +
    "\n\n---\n\n" +
    pages.trimEnd() +
    "\n\n---\n\n# Component reference (generated)\n\nEvery block from the library pages, with its copyable HTML. " +
    "`JS:` says what `init()` must wire.\n" +
    components
      .map(
        (c) =>
          `\n## ${c.section} / ${c.title}\n\n${c.usage}\n\nClasses: ${c.classes.join(", ") || "none"}\n${c.js ? `\n${c.js}\n` : ""}\n\`\`\`html\n${c.html.trim()}\n\`\`\`\n${c.script ? `\n\`\`\`js\n${c.script.trim()}\n\`\`\`\n` : ""}`,
      )
      .join("");

  const files = {
    "ai/components.json": JSON.stringify(componentsFile, null, 1) + "\n",
    "ai/tokens.json": JSON.stringify(tokensFile, null, 1) + "\n",
    "vscode/html-data.json": JSON.stringify(htmlData, null, 1) + "\n",
    "vscode/css-data.json": JSON.stringify(cssData, null, 1) + "\n",
    "llms-full.txt": full.endsWith("\n") ? full : full + "\n",
  };
  let stale = [];
  if (validate) {
    console.log(`AI files build: ${Object.keys(files).length} files would be written, none were.`);
  } else for (const [path, body] of Object.entries(files)) {
    const file = resolve(check ? root : out, path);
    const current = existsSync(file) ? readFileSync(file, "utf8").replace(/\r\n/g, "\n") : null;
    if (check) {
      if (current !== body) stale.push(path);
      continue;
    }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
    console.log(`wrote ${path} (${(body.length / 1024).toFixed(0)} KB)`);
  }
  if (check && stale.length) {
    console.log(`Out of date: ${stale.join(", ")}. Run: node scripts/build-ai.mjs`);
    process.exitCode = 1;
  } else if (check) console.log("AI files are up to date.");
  console.log(`${components.length} components, ${Object.keys(ATTRIBUTES).length} attributes, ${Object.keys(ROLES).length} roles x 3 themes`);
} finally {
  await browser.close();
  await server.close();
}
