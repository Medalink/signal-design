---
name: Signal
description: A quiet, monochrome design library with soft depth and soft-cornered controls, where color is reserved for meaning.
colors:
  canvas: "#000000"
  surface: "#0a0a0a"
  raised: "#191a1d"
  overlay: "#191a1d"
  line: "#262626"
  line-strong: "#333333"
  line-control: "#676767"
  fg: "#fafafa"
  fg-muted: "#a3a3a3"
  fg-subtle: "#949494"
  fg-faint: "#828282"
  primary: "#fafafa"
  on-primary: "#050506"
  accent: "#00d4ff"
  success: "#00ff88"
  danger: "#ff3366"
  warning: "#ff6a00"
  pending: "#ffb800"
  extra: "#8855ff"
  accent-deep: "#00718f"
  success-deep: "#00804a"
  danger-deep: "#c8003a"
  warning-deep: "#ad3f00"
  pending-deep: "#7a5c00"
  extra-deep: "#5b2fd1"
typography:
  display-xl:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "4.125rem"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.02em"
  display:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "2.375rem"
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "1.4375rem"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "-0.025em"
  lead:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.12em"
  wordmark:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "0.90625rem"
    fontWeight: 500
    letterSpacing: "0.28em"
  data:
    fontFamily: "\"Geist\", \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.35
    fontFeature: "\"tnum\""
  reading:
    fontFamily: "\"Literata\", \"Literata Fallback: Georgia\", \"Literata Fallback: Times New Roman\", \"Iowan Old Style\", \"Palatino Linotype\", Palatino, Georgia, \"Times New Roman\", serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.7
rounded:
  none: "0px"
  mark: "2px"
  control: "4px"
  round: "999px"
spacing:
  unit: "4px"
  page-top: "56px"
  page-x: "24px"
  page-x-phone: "16px"
  panel: "22px"
components:
  button:
    backgroundColor: "transparent"
    textColor: "{colors.fg}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "7px 16px"
    height: "34px"
  button-hover:
    backgroundColor: "{colors.raised}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
    padding: "7px 16px"
    height: "34px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.fg}"
    rounded: "{rounded.control}"
    padding: "7px 16px"
  button-link:
    backgroundColor: "transparent"
    textColor: "{colors.fg-subtle}"
    padding: "0"
  button-sm:
    padding: "3px 10px"
    height: "26px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "6px 10px"
    height: "34px"
  badge:
    backgroundColor: "transparent"
    textColor: "{colors.fg-subtle}"
    rounded: "{rounded.mark}"
    padding: "2px 7px"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    rounded: "{rounded.control}"
    padding: "3px 10px"
    height: "28px"
  pill:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.control}"
    padding: "5px 12px"
  panel:
    backgroundColor: "transparent"
    rounded: "{rounded.none}"
    padding: "{spacing.panel}"
    width: "560px"
  card:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.none}"
  item-current:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.fg}"
---

# Design System: Signal

## Overview

**Creative North Star: "The Instrument Panel"**

Signal is the black face of a lab instrument. At rest it is greys on near-black: quiet labels, numbers in a monospaced face, panels that sit a step above the surface behind them. Nothing is lit until something reads out. When a check passes, a job fails, a cost lands or a value is selected, one small mark lights in the one color that means that thing, and goes dark again when the state ends. The panel is the same on every app it is fitted to; Whisper, Publighter and Watcher differ in what they measure, not in how the readouts look.

Parts are quiet, and they have a place in depth. A region is a tone with square edges; a card rests one step above it on a soft shadow; a menu floats above that; a dialog above everything. A control a person presses or types into, a text label and an icon part have a soft corner from a three-step radius scale; what holds content is square. Sets of content are set apart by space: the gap between two groups is at least twice the gap inside one. A tile or card holds one thing, and its fill groups that thing's parts. State changes the tone, the text or the step (a background steps from canvas to raised, a label brightens, a card that can be pressed rises under the pointer), never the shape. Density is that of a working tool: 34px controls, 16px body, sentence-case labels, content in a 720px column or a full app shell.

The system rejects the default look of neighboring kits: pill buttons, a radius picked per part, hand-written drop shadows, glass, a glow of your own and decorative color are all forbidden (the one glow is `sd-glow`, a part's edge lit in a signal color), and the `signal-design check` command fails a page that uses them. Depth comes only from the elevation scale and corners only from the radius scale.

**Key Characteristics:**
- Radius has roles: mark 2px, control 4px, round for a radio. Cards, menus, dialogs, regions, tables and small marks stay square.
- Space groups content: 48px between regions, 24px between blocks, 12px between items. A tile or card holds one thing; cards do not nest.
- Soft depth: tonal steps for regions, a four-step elevation scale for what sits above them. Lines only where they mean something.
- Monochrome by default; six signal colors, each with one meaning.
- One text face in three weights (400 text, 500 labels and controls, 600 headings); numbers, times and counts in the same face with tabular figures; Source Code Pro for code only; Literata only for long-form prose.
- Transitions of 80–200ms, each in a motion role (press, state, enter, exit, move); loops are allowed (the ornament sparkle, the typing squares, the rain while work runs).
- Four themes from one set of role tokens: ink (default), graphite, paper, auto.

## Colors

Near-black greys carry everything; six saturated signals are reserved for meaning and appear only as small marks. The frontmatter holds the ink theme (the default); every role switches per theme at runtime through `--sd-*` variables.

### Primary
- **Instrument White** (`--sd-primary`): the primary button's fill, the one filled control per view. It is the text color, not a hue: on ink it is near-white, on paper near-black.

### Signals
Each signal is a role, set through `data-tone` or a `--sd-*` token, and appears as a dot, an edge, a hairline border, a word or an 8% wash. Never as a large fill.
- **Selection Cyan** (`--sd-accent`): selected, active, now: text marks and highlights, a resize grip while dragged or focused, the timeline's "now" line, an Active badge, the ring around the current rail tile, the edge and corner of a chosen option card, the start edge of the command palette's active result. Focus rings and current nav links and tabs are Text, not cyan.
- **Pass Green** (`--sd-success`): approved, passing, your position.
- **Risk Pink** (`--sd-danger`): irreversible, high risk, reject, invalid fields.
- **Cost Orange** (`--sd-warning`): costly. A deep orange, warmer than the amber.
- **Pending Amber** (`--sd-pending`): unproven, waiting, low confidence. A gold, and told from orange by shape too: its dot and status square are ringed with a centre pip, its badge edge is dashed.
- **Presence Violet** (`--sd-extra`): people and presence; the fallback name color in conversations.

The `-deep` variants are the same hues dark enough to read on paper; the paper theme maps each role to its deep value.

### Neutral
- **Canvas Black** (`--sd-canvas`): the page.
- **Surface** (`--sd-surface`): one step up: rail, sidebar, cards, field fills, the shell's content box.
- **Raised** (`--sd-raised`): hover rows, the current item, raised controls.
- **Overlay** (`--sd-overlay`): popovers, menus, dialogs, tooltips.
- **Hairline** (`--sd-line`): default borders and dividers.
- **Strong Hairline** (`--sd-line-strong`): control borders and dividers that must read.
- **Control Edge** (`--sd-line-control`): a field's edge, held at 3:1 against every surface (WCAG 1.4.11).
- **Text** (`--sd-fg`): main text, focus rings, the current item's edge.
- **Muted Text** (`--sd-fg-muted`): descriptions, leads, subtitles.
- **Subtle Text** (`--sd-fg-subtle`): labels and meta.
- **Faint Text** (`--sd-fg-faint`): the quietest readable text (still 4.5:1): hints, timestamps, the quiet half of a display line.

### Themes

Ink is the frontmatter. The other themes move these roles:

| Role | graphite | paper |
|---|---|---|
| canvas | #151515 | #ffffff |
| surface | #1a1a1a | #f6f6f7 |
| raised | #242424 | #eeeef0 |
| fg | #f5f5f5 | #050506 |
| fg-muted | #adadad | #2e2e33 |
| fg-faint | #8b8b8b | #6a6a72 |
| danger | #ff4775 | the `-deep` value |

On paper every signal takes its `-deep` value. The full per-theme set is in `ai/tokens.json`.

`auto` follows the OS: ink, or paper when it asks for light. Any element may carry `data-theme` to theme a subtree. Charts add `data-chart-theme="mono"` (greys, default) or `"spectrum"`.

### Named Rules
**The Lit Readout Rule.** Color appears only when it means something: status, risk, selection. Navigation, headings, icons and current links stay grey; the selection markers under Selection Cyan are the only current-item color. If a colored mark could be removed without losing information, it should not be there.

**The Tokens Not Values Rule.** Code reads `--sd-*` variables or the Tailwind utilities on them (`bg-canvas`, `text-fg-muted`, `border-line`). The hex values here are a reference; hard-coding one breaks every other theme.

**The Small Mark Rule.** A signal is a dot, a 1–3px edge, a hairline border at 40–45% mix, a word, or a wash at 8%. Only two small parts are filled solid: a toned primary button (the view's one action, when that action is the status, such as Approve or Delete) and a solid badge. A signal never fills a panel, a header or a region.

## Typography

**Display Font:** Geist Sans (bundled), through `--sd-font-sans`
**Body Font:** the same face
**Data Font:** the text face with tabular figures, through `--sd-font-data`, for numbers, charts, times and counts
**Code Font:** Source Code Pro (bundled), through `--sd-font-mono`, for code, commands, keys and hashes
**Reading Font:** Literata (bundled), through `--sd-font-reading`, for prose read at length only

**Character:** one plain face does all interface work at three weights, so hierarchy comes from size, weight and grey. Headings are semibold and tracked tight; nothing is bold and no label is set in capitals. The readout is the same face in tabular figures, so numbers line up without a second family; the mono face is kept for code.

A font picker (`data-font`) can swap the text face for the system UI face (SF Pro, Segoe UI), Leon Sans or Source Code Pro; numbers and charts follow the text face, code and the rain stay mono, and Literata is unaffected.

### Hierarchy
- **Display XL** (400, 4.125rem, 1.04): hero lines on landing surfaces; 3.125rem on phones.
- **Display** (400, 2.375rem, 1.18, -0.02em): the page's display line, often two-tone: the second clause in faint text ("32 open. 8 done."); 1.75rem on phones.
- **Title** (400, 1.4375rem, 1.3, -0.025em): page titles.
- **Panel title** (400, 1.1875rem, 1.4, -0.025em, text color): a panel's or a row's title, in sentence case.
- **Lead** (400, 1.1875rem, 1.55, muted): the sentence under a title.
- **Body** (400, 1rem, 1.5): all running text and controls.
- **Label** (500, 0.875rem, sentence case, subtle): section heads, field labels, badges, status lines.
- **Wordmark** (500, 0.90625rem, 0.28em, uppercase): the product name.
- **Data** (the text face, 400, 0.75rem, tabular figures): chart labels, counts, times, initials. Nothing is set smaller than 0.75rem.

### Named Rules
**The Three Weights Rule.** Only 400, 500 and 600 exist; `font-semibold` and `font-bold` resolve to 600. Regular is text, medium is labels, controls and strong text, semibold is headings and titles. Never reach for 700.

**The Names Not Families Rule.** Set families through `font-sans`, `font-data`, `font-mono`, `font-reading` or their variables, never by name, so the font picker works.

**The Reading Room Rule.** Literata is for a manuscript or an article, with real italics and a semibold for strong text. Interface text never uses it.

## Layout

Two spatial models. A reading page is one centered column: 720px (`sd-page`), 1024px wide (`sd-page-wide`), with 56px above and 24px gutters (28px and 16px on phones). An app uses the Signal App Shell: a rail of places (96px, or 72px for tile rails), a resizable sidebar (288px), the main area (header or bar, content, optional dock for a composer), an optional aside (288px) and a status bar. Settings sit in panels capped at 560px, 1024px, or fluid.

Spacing runs on Tailwind's 4px unit. Controls are 34px tall (26px small); panels pad 22px; stacked panels sit 16px apart. The split between desktop and phone chrome is 768px (`sd-desktop-only`, `sd-phone-only`). Pages must not scroll horizontally at 1280, 768 or 375px.

## Elevation & Depth

Regions are tonal: canvas, then surface, then the tone ladder (`--sd-tone-0` chrome, `-1` side panels, `-2` content, `-3` raised), each a small step lighter on dark themes. What sits above a region takes one of four elevation steps. Each step is two neutral shadows, a short contact shadow and a longer ambient one, tuned per theme. A step draws no rim and no hairline: a raised part is told from what it sits on by a small tone step and the shadow. On paper a card is one tone step darker than the white content box.

| Step | Token | What takes it |
|---|---|---|
| 1 | `--sd-shadow-1` | A resting card: panel, card, stat box, note, callout, poll, file, tile, composer. Filled with `--sd-card`. |
| 2 | `--sd-shadow-2` | A card that can be pressed, under the pointer or focused. The shell's content box. |
| 3 | `--sd-shadow-3` | A menu, popover, tooltip, toast, hovercard. `--sd-lift` is the older name. |
| 4 | `--sd-shadow-4` | A dialog, the command panel, a sheet. |

A plain button, chip, pill and flow job take `--sd-shadow-control`: a slight 1px drop. Where a bar or panel meets what scrolls beside it, it takes an edge shadow (`--sd-edge-below`, `-above`, `-left`, `-right`): a short soft falloff with no hard line. Tailwind's `shadow-sm` to `shadow-2xl` resolve to the four steps; its inset-shadow, drop-shadow and text-shadow utilities stay cleared.

### Named Rules
**The Scale Only Rule.** Every shadow is a token from the scale. A hand-written `box-shadow`, a colored shadow, a glow of your own, glass and backdrop blur are forbidden. `sd-glow` lights a part's 1px edge and draws its own halo; it is the only glow. A higher step means closer to the reader and nothing else: do not raise a part to make it look important.

## Shapes

Corners come from the radius scale (2px, 4px and round) and belong to controls, text labels and icon parts; cards, menus, dialogs, regions, tables and rows are square, and the away and busy squares and status marks are 6px squares. Lines are rare and 1px where they appear (a field's bottom edge, a badge, a toned button); emphasis moves to a 2–3px edge on one side (the current rail item's 3px fg bar, a selected message's start edge, a toned card's top edge). Forms are rectangles and lines; no circles and no notches. The parts named for round shapes (the counter pill, chips, avatars) are squares with the control corner.

## Components

### Buttons
Quiet fills that brighten under the pointer.
- **Shape:** the control radius (4px), no visible border on a plain button.
- **Default:** `--sd-field-fill` (the text color at 4% over whatever it sits on) with `--sd-shadow-control`, fg text, 34px tall, 7px 16px padding, 0.02em tracking.
- **Hover / Focus:** the fill gains 6% of the text color over 120ms; the label shimmers once. Focus is a 1px fg outline 2px out. Pressed drops 1px.
- **Primary:** filled with Instrument White, on-primary text, weight 500, no border; hover dims to 88% opacity. One per view.
- **Ghost / Link:** ghost drops the border; link is subtle text with a hairline underline 3px below, brightening to fg on hover.
- **Toned:** `data-tone` colors the text and a 40% hairline; hover adds an 8% wash and strengthens the hairline to 70%. A toned primary button fills solid with the tone and sets canvas-colored text.
- **Disabled / Busy:** disabled takes the label in `--sd-fg-faint` (4.5:1 or better in every theme) on a near-empty fill, with no tone or primary fill; busy dims to 70% and says so in words.

### Chips and Badges
- **Chip:** a token with the control radius on `--sd-field-fill` with `--sd-shadow-control`, 28px tall, 3px 10px padding, fg text at 0.9375rem; a button chip shimmers on hover.
- **Pill:** a counter with the control radius ("↑ 21 new above"): `--sd-field-fill` with `--sd-shadow-control`, muted text in medium weight, tabular numbers.
- **Badge:** sentence-case label in medium weight, 2px 7px padding, a fill of its tone at 14% (the field fill by default), text in the tone mixed 20% toward the text color so it keeps 4.5:1, no border (pending keeps a dashed edge). The solid badge fills with the tone, with canvas-colored medium text.
- **Status:** a 6px square dot in the tone, then a word in muted text with tabular numbers.

### Cards / Containers
- **Corner Style:** square. A card, panel, menu, popover, dialog, sheet and toast have no radius.
- **Background:** `--sd-card` for cards and panels: the raised tone on dark themes, white on paper.
- **Shadow Strategy:** the first elevation step at rest; the second under the pointer when the card can be pressed (see Elevation & Depth).
- **Border:** none. Header, body and footer are set apart by type and spacing. A toned card colors only its top edge.
- **Internal Padding:** 22px for panels.

### Inputs / Fields
- **Style:** surface fill, 1px control-edge border (3:1), the control radius (4px), 34px tall, 6px 10px padding. Inputs are styled unclassed.
- **Focus:** the fill steps up (fg at 10% over the field fill) and the bottom edge stays; no glow. A `select` focused from the keyboard also takes the 1px fg outline, since it has no caret. An invalid field keeps its danger ring.
- **Error / Disabled:** invalid fields take a Risk Pink border (`:user-invalid` or `aria-invalid`).
- **Field:** a label above, the control, a faint hint below.

### Navigation
- **Style:** grey. Slim nav is sentence-case words in subtle text; tabs are subtle text on a hairline, with a 1px fg line under the selected one; sidebar links and list items take a raised fill and a 2px fg start edge when current.
- **States:** hover and current brighten to fg; navigation text is never colored. Current is marked with `aria-current`, `aria-selected` or `aria-pressed`, and the CSS keys on those attributes.
- **Mobile:** the slim nav strip scrolls; the shell collapses its sidebar and swaps chrome at 768px.

### Display Line
The page's voice: one display-size sentence in two tones, the second clause faint. "32 open. 8 done." It replaces a heading plus a subtitle.

### Digital Rain
A canvas backdrop of falling mono glyphs behind the app shell. It is still until work runs (`rain.busy(true)`) and stops when the work ends; reduced motion keeps it still.

### Ornaments
Faint, still line art behind content (`data-sd-ornaments`): dust by default, or contours, lattice, waveform, dashed, book or stack by subject. They never move and never compete with text.

## Do's and Don'ts

### Do:
- **Do** read every color from a `--sd-*` role or its Tailwind utility, so all four themes work.
- **Do** take every corner from the radius scale, keep containers, regions and small marks square, and keep a line 1px where one is needed.
- **Do** set groups apart with space, at least twice the gap between groups as inside one; a tile or card holds one thing.
- **Do** write labels in sentence case, and set headings in semibold with tight tracking.
- **Do** separate regions by tone (canvas, surface, the tone ladder) and what sits above them by an elevation step.
- **Do** color only status, risk and selection, through `data-tone` and the six roles, as small marks.
- **Do** use one primary button per view.
- **Do** style state through ARIA and `data-*` attributes (`aria-current`, `aria-pressed`, `data-open`, `data-tone`), and let one writer own each state.
- **Do** give every transition a motion role and only on state change: `--sd-motion-press` (80ms), `--sd-motion-fast` (120ms on `--ease-out`), `--sd-motion-enter` with `--sd-ease-enter` (180ms), `--sd-motion-exit` with `--sd-ease-exit` (120ms), `--sd-motion-move` with `--sd-ease-move` (200ms).
- **Do** set numbers in the data face (`font-data`) with tabular figures, and code in Source Code Pro (`font-mono`).
- **Do** copy markup from `ai/components.json` and run `signal-design check --a11y` on the result.

### Don't:
- **Don't** write a radius of your own (`rounded-[7px]`, `border-radius: 12px`), round a card, menu, dialog, bar, sidebar or table, or make a pill or circle of a button, chip or avatar.
- **Don't** put a card inside a card, or a box around a whole page section.
- **Don't** set a label in capitals with wide tracking (only a wordmark is), or use a weight above 600.
- **Don't** write a `box-shadow` by hand, color a shadow, or use a glow of your own, glass or backdrop blur.
- **Don't** color navigation, headings or icons, or use a hue directly (`text-pink`, `#ff3366`).
- **Don't** fill a header, panel or region with a signal color; only a toned primary button and a solid badge are solid.
- **Don't** name a font family directly.
- **Don't** set interface text in Literata.
- **Don't** build a custom dropdown, tooltip, modal, tabs or sidebar layout; use the native element plus Signal, and `sd-shell` for app frames.
