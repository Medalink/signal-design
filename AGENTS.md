# Signal design library: guide for AI agents

Read this before writing UI with Signal (`signal-design`). It is the contract:
what to install, the rules the design holds to, the parts to build from, and
how to check your work. The full component reference, with copyable HTML for
every part, is in `llms-full.txt` and `ai/components.json`.

Changing Signal itself rather than using it? Read `CONTRIBUTING.md` too. The component
tables in `docs/building-pages.md` and `README.md` are generated: add a file in `docs/tables/` instead of
editing a row.

## What it is

A quiet, monochrome design library with soft depth and soft-cornered controls: CSS components (`sd-` classes) on
Tailwind CSS v4 or as one prebuilt stylesheet, plus a small dependency-free JS
module that wires behavior through attributes. Optional charts on Chart.js.
It runs in browsers and in Tauri (WebView2, WKWebView, WebKitGTK).

## Install (from GitHub, not npm)

```bash
pnpm add github:Medalink/signal-design        # or: npm install github:Medalink/signal-design
pnpm add github:Medalink/signal-design#v1.2.0 # pin a tag or commit for reproducible builds
```

**With Tailwind v4** (no build step needed for Signal itself):

```css
/* app.css */
@import "tailwindcss";
@import "signal-design";
```

**Without Tailwind**: link `dist/signal.css` and keep `dist/fonts/` next to it.
`dist/` is built by the package's `prepare` script on a git install. If
`node_modules/signal-design/dist/` is missing, allow the script and reinstall
(npm: `npm approve-scripts signal-design`; pnpm: add `signal-design` to
`onlyBuiltDependencies`). Each GitHub Release
also has `signal-design-dist.zip` with `signal.css`, `signal.js` and the fonts.

**JS** (optional, but anything with a `data-sd-*` attribute needs it):

```js
import { init } from "signal-design/js";
init(); // once, after the DOM exists; every listener is delegated, so later markup works too
```

**Charts** (optional): `pnpm add chart.js@^4.5`, then `import { createChart } from "signal-design/charts"`.

**React 19** (optional): `import { Button, Dialog, Tabs } from "signal-design/react"` gives
typed components that render the `sd-` classes with React as the only writer.
They need no `init()`; do not call it on those pages. For auto-hiding
scrollbars there, call `initScrollbars()` from `signal-design/js` instead, and
`initKeyboard()` so a shell stays above the phone keyboard, `initPredict()` for `sd:predict`
and `data-sd-prefetch`, and `initGlow()` for the `follow`, `keys` and `press`
modes of `sd-glow` (and `flashGlow()`). A `.sd-shell` rendered by hand
rather than through `AppShell` needs `watchStructure(shell)` once. `<Decor>`
renders only the canvas inside the row it marks, so leave `data-sd-decor` off
that row. A voice row's `data-sd-talker` is written by the engine, so do not
render it; feed levels through the `Decor` ref's `level()`.

## Hard rules (do not break these)

1. **Radius has roles.** Only a control a person presses or types into, a
   text label and an icon part are rounded, a little, on a three-step scale:
   `--sd-radius-mark` (2px: a checkbox, switch, badge, count, tag, `kbd`,
   inline code, a button inside a segmented control), `--sd-radius-control`
   (4px: a button, icon button, chip, pill, text field, the composer (square where it fills the shell's dock as a bar), a
   segmented control, avatar, rail tile, rail item, tooltip) and
   `--sd-radius-round` (a radio). Tailwind's `rounded-xs` resolves to
   `mark` and `rounded-sm` to `rounded-4xl` to `control`. What holds or
   divides content stays square: cards, tiles, panels, menus and their items,
   popovers, dialogs, sheets, toasts, code blocks, the shell's content and
   bars, the sidebar, the rail, tables and their rows, list rows, dividers,
   progress tracks, a slider and its thumb, charts. Small marks stay square too (`sd-dot`,
   `sd-status`, the presence square, the `sd-typing` squares). No radius of
   your own (`rounded-[7px]`, `border-radius: 12px`), and no circle or stadium
   on anything else. The one cut into a part is `sd-cutout`, a corner cut away
   around a mark, its curves set by the mark's size and the gap; a cut
   `sd-option` takes `--sd-radius-control` on its other corners.
2. **Tone, depth and space, not lines.** Regions are told apart by background steps
   (`--sd-tone-0` chrome, `-1` side panels, `-2` content, `-3` raised;
   `--sd-field-fill` for a field, chip or plain button), not by borders. Sets
   of content are told apart by space: `--sd-space-region` (48px) between
   regions, `--sd-space-block` (24px) between a region's blocks and
   `--sd-space-item` (12px) between items. At 40rem and below the first
   two gaps become 32px and 16px. Keep items closer to their own group
   than to the next one. A tile or card (`sd-stat-box`, `sd-card`,
   `sd-panel`) holds one thing (a readout, a file, a poll, one section of a
   form), and its fill is what groups that thing's parts; do not put one inside
   another to group them. Content that needs no fill goes in a `sd-region` (a
   title row, then its content straight on the page) inside a `sd-regions`. What
   sits above a region takes an elevation step, each a soft two-layer shadow
   tuned per theme, with no rim and no hairline: `--sd-shadow-1` a resting card (filled with `--sd-card`),
   `-2` a card under the pointer, `-3` a menu,
   popover, tooltip or toast, `-4` a dialog or sheet. Flow jobs use the card steps
   over a dotted board. Plain buttons, chips and pills use `--sd-shadow-control`. Tailwind's `shadow-sm` to
   `shadow-2xl` resolve to these steps. Where a bar or panel meets what
   scrolls beside it, it takes an edge shadow
   (`--sd-edge-below`, `-above`, `-left`, `-right`). No shadow of your own, no
   colored shadow, no glass, and no glow of your own: the one glow is `sd-glow`,
   a part's 1px edge lit in a signal color or a person's own color (below). Lines stay only where
   they mean something: focus, a status color, the current or selected item, a
   dashed pending or drop zone, chart axes, the timeline, the outline of a
   checkbox, radio, switch or slider, the rule under a table head, and the bottom edge of a text field. A
   text field (input, select, textarea) keeps its fill and a 1px bottom edge in
   `--sd-line-control`, 3:1 against what surrounds it (WCAG 1.4.11), so it reads
   as a field. When an input sits in a composite that is itself the field (a tag
   list, the composer), the composite takes that edge and the input has none.
3. **Color means something.** Only status and selection are colored, via the roles
   `accent`, `success`, `danger`, `warning`, `pending`, `extra` (`data-tone="danger"`,
   `text-danger`). Everything else, navigation included, is black, white and grey.
   Focus rings and current nav links and tabs (`aria-current`) are `fg`, not a
   color. Four selection markers are `accent`: the ring around the current
   `sd-rail-tile`, the edge and corner of a chosen `sd-option`, a
   `sd-cutout-check` that is on, and the start
   edge of the command palette's active result. A resize grip
   (`sd-sidebar-resize`, `sd-resize-handle`) is a 3px `accent` line while it is
   dragged or focused: it shows the edge that moves, so it stands in for the
   ring. Pending marks differ from
   warning by shape too: a ringed `sd-dot` and `sd-status` square, a dashed
   `sd-badge` edge.
   An `sd-glow` takes the part's `data-tone` or a signal role; a glow in a
   color of the user's own is set with `--glow`, like a person's `--who`.
   An `sd-arcs` takes signal roles or a person's own colors through
   `--sd-arcs-colors` (one per ring, cycling) or `--sd-arcs-sweep` (a gradient
   around the rings).
   An `sd-decor` marks the selected row with particles in the row's own color,
   a color of the user's own through `--sd-decor-color`, a person's own through
   `--who` (`person`, the default of the `voice` kind, which draws that
   person's level and marks the one speaking), or Signal's palette as
   `spectrum`, `sweep`, `radiance` or `heat`, because it marks selection.
   Never use hues directly (`text-pink`, `#ff3366`). In a conversation every
   name is colored: names take the person's color through `--who` (user data)
   and fall back to `extra`.
4. **Tokens, not values.** Colors come from `--sd-*` variables or the Tailwind
   utilities built on them (`bg-canvas`, `bg-surface`, `text-fg-muted`, `border-line`).
   Never hard-code a hex value; themes would break.
5. **Two faces, three weights, plus one face to read.** One text face in regular (400, text),
   medium (500, labels and controls) and semibold (600, headings and titles, tracked tight:
   `--tracking-display` on display sizes, `--tracking-tight` on titles); numbers, times and counts in the same face with
   tabular figures (`font-data`, `--sd-font-data`); Source Code Pro (bundled) for code only.
   Labels, table heads, nav links and badges are written in sentence case and shown as written:
   no `uppercase` and no wide tracking, except on a wordmark.
   The text face is Geist Sans unless the font picker swaps it, for example for the system UI font
   (SF Pro; Segoe UI Variable on Windows 11, Segoe UI before it) (see Fonts). Set families through `font-sans` / `font-data` / `font-mono`
   or `var(--sd-font-sans)` / `var(--sd-font-data)` / `var(--sd-font-mono)`, never by name. No other weights, and no bold.
   The one exception is prose to be read at length (a manuscript, an article):
   `font-reading` / `var(--sd-font-reading)`, Literata, with real italics and a
   semibold for strong text. Interface text never uses it.
   Body copy starts at 16px. Navigation, buttons, fields and their labels are at least
   14px (`--text-2xs`), and a rail label is 15px (`--text-sm`). Nothing is under
   12px (`--text-3xs`), and 12 and 13px are only for dense data: a count, an axis
   tick, initials, a key hint, a timestamp. Never make text smaller to fit a
   layout or to look refined: keep the size and change the layout.
6. **Motion says what happened.** Every transition takes a role. A press answers in 80ms
   (`--sd-motion-press`). A state that changes in place (hover, checked, current) fades in
   120ms (`--sd-motion-fast` on `--ease-out`). A layer arrives in 180ms, slowing down, from
   the side of what opened it (`--sd-motion-enter`, `--sd-ease-enter`) and leaves in 120ms,
   speeding up (`--sd-motion-exit`, `--sd-ease-exit`). What changes size or place takes 200ms
   (`--sd-motion-move`, `--sd-ease-move`). Nothing bounces. Write the tokens, not durations.
   Hover changes text color or control fill. Keep letters opaque and still.
   Reserve `data-sd-sweep="progress"` for a value the page supplies. Use
   `--sd-control-hover`, `--sd-control-active` and `--sd-control-selected` for
   neutral fills. Segments, toolbar choices and icon toggles use fill alone for
   selection. Reserve the outline for keyboard focus. Keep the selected fill
   when a neighbor is hovered. Pressed standalone text buttons and chips can use
   `--sd-line-selected` for their border.
   Animate the changing part, such as a checkmark, thumb or disclosure arrow.
   Update the value and ARIA state immediately. A new action can interrupt
   the previous transition. Keep keyboard focus visible throughout. With
   reduced motion, settle any work in progress and show the final state.
   An edge glow flashes for 420ms (`--sd-motion-glow-flash`), runs its busy light
   once round in `--sd-motion-glow-orbit` and breathes over `--sd-motion-glow-breathe`.
   Loops are allowed, decoration included (the ornament sparkle, the `sd-typing` squares,
   the `sd-decor` particles and voice waveforms); `prefers-reduced-motion` stops them.
7. **Style state, not classes.** The JS writes ARIA and `data-*` (`aria-pressed`,
   `aria-expanded`, `aria-current`, `aria-selected`, `data-open`, `data-tone`);
   the CSS keys on those. Set the same attributes from your own code to drive state.
8. **One writer per state.** When React, Vue or Svelte renders a piece's state,
   leave out its `data-sd-*` behavior attribute (`data-sd-seg`, `data-sd-toggle`,
   `data-sd-shell`, `data-sd-section`, `data-sd-reaction`, `data-sd-poll`,
   `data-sd-open`, `data-sd-combobox`, `data-sd-follow`…) and render the ARIA and `data-*` state
   yourself. `init()` also wires `role="tab"` and `.sd-shell` without an
   attribute; see README "Framework-owned state" before calling it there.

9. **Bottom status bars use cells.** The default App Shell includes the
   [Control Plane](showcase/control-plane/bar.js) bottom bar. Put
   `<footer class="sd-statusbar sd-shell-status" data-cells>` before the scrim
   with direct `sd-statusbar-cell` children. Omit it when there is no persistent
   status. Keep the primary count and essential actions available on phones.

## Themes

`<html data-theme="ink">` (default, near-black) · `graphite` (lighter dark) ·
`paper` (white; `light` is an older alias) · `auto` (ink, or paper when the OS
asks for light). `setTheme("paper")` switches and remembers; Shift+T cycles.
Any element can carry `data-theme` to theme a subtree. Charts add
`data-chart-theme="mono"` (default, greys) or `"spectrum"` (full palette).

## Game interfaces

Import game helpers from `signal-design/game` (or `dist/game.js` without a bundler). The `render*` functions need no `init()` call; they are idempotent writers keyed to a caller-owned clock (`now` in seconds). Call `initActionBars()`, `initAuras()`, `initWindows()`, `initChat(host)`, `initLog(host)`, `initMeter(host)` or `initScoreboard(host)` only for the parts that wire pointer or keyboard listeners.

Place game HUD markup inside a `.sd-game` root. Every hard rule above holds unchanged except three rules that adapt for a live viewport:

1. **Surface: plates for HUD text, opaque layers above.** A bar is its own element with no container. Parts that live on the HUD and carry running text (chat, tracker, meters) use `--sd-game-plate`, a translucent tone 0 surface with no border, radius or blur; text drawn straight on the world uses `--sd-game-text-edge`, a hard 1px edge in tone 0. Layers that open over the HUD are opaque: tooltips use tone 1 with `--sd-shadow-3`, and windows (`.sd-game-window`, opened with `data-sd-game-open` and closed with `data-sd-game-close`) use tone 2 with `--sd-shadow-4`. Add `data-sd-game-home="<id>"` and `data-sd-game-lane="start"` or `"end"` to dock a window in a side lane, unfold it from its HUD element, hide that element with `data-sd-game-home-open` while open (closing any other window in the same lane), and fold back on close; set `--sd-game-lane-edge`, `--sd-game-lane-top`, `--sd-game-lane-bottom`, `--sd-game-lane-start-w` and `--sd-game-lane-end-w` on `.sd-game` to size the lanes. Tooltips anchored inside a lane window open outside it toward the centre, level with the anchor. Windows without `data-sd-game-home` stay free and draggable.
2. **Color: kinds from the same six hues.** The attributes `data-resource`, `data-reaction`, `data-rarity` and `data-school` map onto Signal's six signal roles or grey through `--sd-game-*` tokens, setting `--tone` the way `data-tone` does. Class colors pass through `--who`. The line from an item to its slot, the lit destination slot, a previewed talent path and a selected map pin are selection markers and take `accent`. No new hue enters.
3. **Motion: impact is allowed.** Six tokenised roles extend Signal's transitions: `--sd-game-motion-hit` (160ms flash and 2px shift), `--sd-game-motion-trail-hold` plus `--sd-game-motion-trail` (240ms hold then 620ms drain), `--sd-game-motion-pop` on `--sd-game-ease-pop` (260ms, the one overshoot), `--sd-game-motion-float` (1100ms rise and fade), `--sd-game-motion-pulse` (1000ms critical health breath) and `--sd-game-motion-travel` (360ms on `--sd-ease-move`, an item or view travelling between two places). Window unfolding uses `--sd-motion-enter` on `--sd-ease-enter` and folding uses `--sd-motion-exit` on `--sd-ease-exit`. Gear previews link an item to its slot (`showItemLink`, `clearItemLink`, `renderEquipPreview`), fly swapped items along an arc (`flyItem`, `pulseSlot`) and count changed stats in `accent` over `--sd-game-motion-travel`; talent previews (`computeSpendPlan`) highlight a path in `accent`, or `warning` when the player is short, with its rank cost and learn steps 170ms apart (Reset interrupts); `minimap.getView()` feeds `worldMap.travelFrom()` over `--sd-game-motion-travel`, a selected pin draws its route on `--sd-motion-enter` and a tracked pin shows live distance through `renderTracker`; `mountSettings` applies as the control moves (`live: true`) with `data-action="reset-settings"` returning every setting. Loops are allowed for live danger and readiness. With `prefers-reduced-motion: reduce`, values update at once with no shake, float, pulse, unfold, travel or orbit.

Radius (`--sd-radius-control` on slots and buttons, `--sd-radius-mark` on keycaps and counts, square on frames, bars, plates, windows and marks), tokens, faces and weights (`--sd-game-scale` resizes boxes without lowering text below Signal's floors), state attributes (`--value`, `--cooldown`, `--gcd`, `data-state`, `data-usable`, `data-proc`), one writer and glow (`sd-glow` marks only procs, cooldown endings, critical health and incoming damage) all hold unchanged.

## Fonts

`<html data-font="geist">` (default, Geist Sans, bundled) · `system` (SF Pro, Segoe UI) ·
`leon-sans` (Leon Sans, bundled) ·
`source-code-pro` (Source Code Pro as the text face). `setFont("leon-sans")`
loads the face, then switches and remembers it; `<button data-sd-font="leon-sans">`
does the same on click. Any element can carry `data-font`. Only the text face
changes, and numbers and charts follow it through `--sd-font-data`: code and the rain stay in `--sd-font-mono`. A framework that
renders the choice sets `data-font` itself.

`<Manuscript face="reading">` (or `class="sd-reading"`, or `font-reading`) sets
long-form prose in Literata, which `data-font` does not change.

**Ship only the faces you use.** The default stylesheet declares all of them
(Source Code Pro 6 files, Leon Sans, Geist, Literata 4). To ship fewer, import the core
and one file per face:

```css
@import "tailwindcss";
@import "signal-design/css/core";            /* no font files */
@import "signal-design/css/fonts/literata";  /* also: source-code-pro, leon-sans, geist */
```

Without Tailwind, link `dist/signal-core.css` and `dist/font-<family>.css`.
A face you leave out falls back to the system stack.

## Building pages

Start with the decision the page supports. Show the object, its state and the
next action together. Give the primary style to at most one action per view.
A read-only view may need none. Move details behind a disclosure when the
outcome is clear without them.

Use the [visual catalog](https://medalink.github.io/signal-design/#home-components)
to compare live parts. Find a pattern by `title` or `classes` in
`ai/components.json` and start from its HTML.

The table of parts, one row per need (app shell, buttons, forms, overlays, lists, chat, data, art, React), is in [`docs/building-pages.md`](docs/building-pages.md). Read it before choosing markup.

Start an app with the edge-to-edge frame in [App Shell](showcase/shell.html).
Place `sd-shell-bar` above `sd-shell-content` in `sd-shell-main`. The bar and
optional dock use tone 1 and edge shadows. The content fills the remaining
space in tone 2. In a frameless desktop app, put `sd-titlebar` first in
`sd-shell`, with `sd-titlebar-nav` for app commands and `sd-window-controls`
at the end. For CPU, memory and FPS, put `sd-titlebar-telemetry` before
the window controls. The rail and title bar use tone 0.

Mark status with words and a `data-tone` role. Mark the current location with `aria-current`.
Use `sd-desktop-only` / `sd-phone-only` (split at 768px) for chrome that changes on phones.

Check the same layout with long labels, no results, a pending action and a
recoverable error. Keep the action in place as feedback appears. A toggle
keeps its accessible name while `aria-pressed` changes. A busy button takes
`aria-busy` and its handler guards against duplicate work.

## Accessibility (your part)

The library meets WCAG 2.2 AA contrast and wires keyboard behavior. You still must:
- give every icon-only control an `aria-label`;
- have one `<h1>` per page (use `class="sd-sr-only"` if it should not show);
- start the page with `<a class="sd-skip" href="#main">Skip to content</a>` and give
  the target `id="main" tabindex="-1"`;
- label a desktop title bar: `role="region" aria-label="Window"`;
- keep focus visible (do not remove outlines);
- label every field with visible text (`sd-field-label`); a placeholder is a hint
  that disappears when you type, not a label;
- respect `prefers-reduced-motion` in any motion you add;
- in a Windows contrast theme (`forced-colors: active`) the system repaints every
  fill, and Signal's parts show selected, pressed and current state in the system
  colors. State you draw with a fill of your own needs one there too
  (`background-color: Highlight; color: HighlightText` under
  `@media (forced-colors: active)`).

## Translating labels

The words Signal's JS writes (toasts, aria-labels, empty rows) are English by
default. Replace them once with `setLabels({ "copy.done": "Kopiert" })` from
`signal-design/js`; keys and placeholders are in README "Translating labels".
React components take the same words as props (`closeLabel`, `emptyText`,
`busyText`, `pinLabel`, `collapseLabel`). `createChart(canvas, { locale })` sets
the language of a chart's dates and `text` its other words.

## Check your work

```bash
npx signal-design check http://localhost:5173/          # your running app
npx signal-design check http://localhost:5173/ --a11y   # plus an axe WCAG 2.2 AA audit
```

It loads each URL in Chromium (Playwright). Every finding starts with the rule
it breaks:

- `corners`: a corner radius that is not on the radius scale
  (`--sd-radius-mark`, `-control`, `-round`). Square
  passes, and so does a full circle or stadium.
- `shadows`: a blurred shadow that is not an elevation step or an edge shadow
  (`--sd-shadow-1` to `-4`, `--sd-shadow-control`, `--sd-edge-*`). The halo of
  an `sd-glow` passes.
- `type`: text in a weight other than 400, 500 and 600, or in a family that is not `--sd-font-sans`, `--sd-font-data`, `--sd-font-mono` or
  `--sd-font-reading`, or under the size floor: any text under 12px, or a
  nav link, sidebar link, rail item, tab, breadcrumb, menu item, button, field
  or field label under 14px. A key hint, badge, count or avatar inside one
  keeps the 12px floor, and text inside a `role="img"` picture is not checked.
- `color`: a color that is the same in the ink and paper themes and is not the
  value of any `--sd-*` token in ink, in paper or in the theme the page is in,
  such as a hex you wrote. Every element with `data-theme` flips along with the
  page, so a themed subtree or an app root is checked too. Tints of a token and a person's `--who` and `--edge`
  pass. A hex copied from a token's value passes too: the gate cannot tell it
  from the token, so write the token.
- `nav-color`: a heading, nav link, sidebar link, rail item, tab or breadcrumb
  link (or an icon in one) whose text color is a signal role. Status inside a
  `data-tone`, badge, count, dot or status, and a person's `--who`, pass.
- `primary`: more than one visible `sd-btn-primary` in a view. The view is the
  page, or the open dialog or popover the button is in. A gallery that shows
  variants side by side takes `data-sd-check-ignore="primary"`.
- `label`: a visible text field or textarea with a placeholder and no `<label>`,
  `aria-label`, `aria-labelledby` or `title`. axe accepts a placeholder as a name;
  it should not, because it disappears when the user types. The rule asks only
  for a name; the visible label (see Accessibility) is still yours to add.
- `hover`: a style rule whose selector has `:hover` outside `:not()` and sits
  outside `@media (hover: hover)` or `(any-hover: hover)`. A tapped element
  keeps `:hover` on a touch screen, so the fill stays on. Read from the style
  sheets once per URL; Tailwind's `hover:` utilities already pass.
- `overflow`: horizontal overflow at 1280/768/375px.
- `shift`: a layout shift of 0.1 or more while the fonts arrive. The check holds
  each font back 600ms, then reads Chrome's layout shift and names what moved.
  It sets text without hinting, as desktop Chrome does, so a fallback's widths
  are the ones a reader sees. Give a fallback font the web font's metrics
  (`size-adjust` and the `ascent-override`, `descent-override` and
  `line-gap-override` of a `local()` face), one face for each weight the page
  uses, or reserve the space. Content that moves on purpose takes
  `data-sd-check-ignore="shift"`.
- `fonts`: a font that did not load.
- `target`: a control with a hit area under 24 by 24px, or 44 by 44px on the
  375px pass (a touch screen). Grow it with a pseudo-element or padding, not a
  bigger drawing.
- `transition`: a style rule with `transition-property: all`, or a `transition`
  shorthand that names no property. List the properties.
- `zoom`: a viewport meta that disables zoom (`user-scalable=no`, or a
  `maximum-scale` under 2).
- `scheme`: the root `color-scheme` disagrees with the theme background (dark
  scheme on a light page, or light on a dark one), so native controls and
  scrollbars would clash.
- `statusbar` flags a bottom status bar missing `data-cells` or direct
  `sd-statusbar-cell` children. See the Navigation example.
- `console`: a console error.
- `a11y`: an accessibility violation (with `--a11y`).

Needs `playwright` (and `axe-core` for `--a11y`) installed, and
`npx playwright install chromium` once.

`--skip color,fonts` (or `--skip=color,fonts`; repeats add up) turns rules off
for the whole run; an unknown name exits 2.
`data-sd-check-ignore="color"` on an element exempts it and what it holds from
the rules it names (`"color type"` for two). It is for what is right on purpose,
such as a palette swatch; never use it to hide a violation.

## Files for tools

| File | What |
|---|---|
| `ai/components.json` | Every block: id, section, title, classes, `data-sd-*` attributes, copyable HTML, required JS, a JS snippet where one applies |
| `ai/tokens.json` | Every token resolved per theme (W3C design-token form), with contrast ratios |
| `llms-full.txt` | This guide plus every component's HTML, as one text file |
| `vscode/html-data.json`, `vscode/css-data.json` | Editor completions for `data-sd-*` and `--sd-*` |
| `src/js/index.d.ts`, `src/js/charts/index.d.ts`, `src/react/index.d.ts` | Types for the JS API, the charts API and the React components |
| `README.md` | Human documentation |

## Common mistakes

- Writing a radius or a `box-shadow` by hand, or rounding a container (a
  card, a menu, a dialog) or a region (a bar, a sidebar, a table). Use a radius
  step for the first, an elevation step for the second, and leave containers
  and regions square.
- Putting a card inside a card, or a box around a whole page section. A tile
  or card holds one thing; set groups apart with space (`--sd-space-region`).
- Setting a label in capitals (`uppercase`, `tracking-caps`) or a heading in
  bold. Write the label in sentence case; a heading is semibold (600).
- Shrinking text to fit or to look refined (a 12px nav label, an 11px tab
  bar). Keep the size and change the layout.
- Drawing a rim, hairline or border around a card or layer to set it apart.
  Use a tone step and its elevation shadow.
- Coloring navigation, headings or icons. Keep them grey; color is for status.
- Dimming text with `opacity`. It drops contrast under 4.5:1; use `text-fg-muted`
  or `text-fg-faint`.
- Writing `color: #...` or `bg-[#...]`. Use a role token.
- Forgetting `init()`, so `data-sd-*` attributes do nothing.
- Keeping `data-sd-seg`, `data-sd-toggle` or `data-sd-reaction` on markup whose
  `aria-pressed`, `aria-expanded` or `data-open` a framework renders. Two
  writers drift apart; drop the attribute.
- Building a custom dropdown, tooltip, modal or tabs. Use the native element plus Signal.
- Wrapping the app in your own sidebar layout instead of `sd-shell`.

## Agent Traffic Control

Before working on an issue, follow [the ATC contributor skill](skills/atc/SKILL.md).
