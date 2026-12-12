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
  fg-muted: "#b8b8b8"
  fg-subtle: "#aaaaaa"
  fg-faint: "#9a9a9a"
  primary: "#fafafa"
  on-primary: "#050506"
  accent: "#00d4ff"
  success: "#00ff88"
  danger: "#ff4775"
  warning: "#ff6a00"
  pending: "#ffb800"
  extra: "#9d73ff"
  accent-deep: "#006c89"
  success-deep: "#007342"
  danger-deep: "#c8003a"
  warning-deep: "#ad3f00"
  pending-deep: "#7a5c00"
  extra-deep: "#5b2fd1"
typography:
  display-xl:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "4.125rem"
    fontWeight: 600
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  display:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "2.375rem"
    fontWeight: 600
    lineHeight: 1.18
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "1.4375rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  lead:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.375
  label:
    fontFamily: "Geist, \"Geist Fallback\", -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"SF Pro Display\", \"Segoe UI Variable Signal\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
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
  item: "12px"
  block: "24px"
  region: "48px"
  page-top: "56px"
  page-x: "24px"
  page-x-phone: "16px"
  panel: "22px"
components:
  button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "7px 16px"
    height: "38px"
  button-hover:
    backgroundColor: "{colors.raised}"
  button-primary:
    typography: "{typography.control}"
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
    padding: "7px 16px"
    height: "38px"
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
    height: "30px"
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
    backgroundColor: "{colors.raised}"
    rounded: "{rounded.none}"
  item-current:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.fg}"
---

# Signal design principles

## Designing a view

Start with the decision someone needs to make. In a deployment list, show the service, its state and the next action together. Put the commit, actor and timing in the expanded row. A reader should be able to spot the failed service without opening every row.

| Decision | Use | Check |
|---|---|---|
| Which action matters most? | A primary button when there is a clear next step. Use plain or ghost buttons for alternatives. | A read-only view can have no primary action. |
| Which parts belong together? | Put the label beside its value. Use the item, block and region spacing tokens. | A heading and its content stay closer together than adjacent groups. |
| What changed? | Put the state on the affected part. Pair a colored mark with a word or a distinct shape. | Turn off color and motion. Current, waiting, failed and complete should still be distinguishable. |
| What can move on a small screen? | Wrap actions, stack columns and put secondary detail behind a disclosure. | Long names, translated labels, focus rings and the next action remain reachable. |

Apply the same hierarchy to the empty view, work in progress, errors and results. Keep the action in place as feedback appears. Use the element's native state or its ARIA attribute to drive the visual change, with a single writer for that state.

## Colors

The frontmatter describes ink. In the app, each role follows the theme through a `--sd-*` variable.

### Status and selection

| Role | What it communicates | Examples |
|---|---|---|
| `--sd-accent` | A specific selection or position | Chosen option, current rail tile, active command result, timeline marker |
| `--sd-success` | A completed or healthy state | Passed check, approved change |
| `--sd-danger` | A failure or irreversible action | Invalid field, delete confirmation |
| `--sd-warning` | An action that needs attention | Added cost, reduced capacity |
| `--sd-pending` | A result still to come | Waiting for review, check in progress |
| `--sd-extra` | People and presence | Fallback for a name without its own `--who` color |

Use the role name in `data-tone`. Pair the tone with a readable label. Pending also has a distinctive shape, with a dashed badge edge or a ringed status square.

### Neutral surfaces and text

| Use | Token |
|---|---|
| Page background | `--sd-canvas` |
| A side panel or raised surface | `--sd-surface`, `--sd-raised` |
| Cards, fields and floating layers | `--sd-card`, `--sd-field-fill`, `--sd-overlay` |
| Primary action and its label | `--sd-primary`, `--sd-on-primary` |
| Main text, focus and current navigation | `--sd-fg` |
| Descriptions, metadata and quieter text | `--sd-fg-muted`, `--sd-fg-subtle`, `--sd-fg-faint` |
| Field edge with 3:1 contrast against its surroundings | `--sd-line-control` |
| Selected segment or icon toggle | `--sd-control-selected` |
| Border on a pressed standalone text button or chip | `--sd-line-selected` |
| A line that conveys structure, such as a table header rule | `--sd-line`, `--sd-line-strong` |

### Themes

Graphite lightens the dark surfaces. Paper uses darker signals on light surfaces.

| Role | graphite | paper |
|---|---|---|
| canvas | #151515 | #ffffff |
| surface | #1a1a1a | #f4f4f6 |
| raised | #242424 | #e9e9ed |
| fg | #f5f5f5 | #050506 |
| fg-muted | #c2c2c2 | #2e2e33 |
| fg-faint | #a3a3a3 | #5a5a64 |
| danger | #ff4775 | the `-deep` value |

On paper every signal takes its `-deep` value. The full per-theme set is in `ai/tokens.json`.

`auto` follows the OS: ink, or paper when it asks for light. Any element may carry `data-theme` to theme a subtree. Charts add `data-chart-theme="mono"` (greys, default) or `"spectrum"`.

### Color in use

Navigation, headings, focus rings and current links use neutral foreground colors. Keep status color close to its meaning, in a mark, word, edge or light wash. A toned primary button can carry the meaning of the action itself, such as Delete. A solid badge can identify a state. Page regions stay neutral.

Use `--sd-*` variables or their Tailwind utilities in the app. The hex values here describe roles in one theme.

## Typography

**Display Font:** Geist Sans (bundled), through `--sd-font-sans`
**Body Font:** the same face
**Data Font:** the text face with tabular figures, through `--sd-font-data`, for numbers, charts, times and counts
**Code Font:** Source Code Pro (bundled), through `--sd-font-mono`, for code, commands, keys and hashes
**Reading Font:** Literata (bundled), through `--sd-font-reading`, for prose read at length only

**Character:** one plain face does all interface work at three weights, so hierarchy comes from size, weight and grey. Headings are semibold and tracked tight; nothing is bold and no label is set in capitals. The readout is the same face in tabular figures, so numbers line up without a second family; the mono face is kept for code.

A font picker (`data-font`) can swap the text face for the system UI face (SF Pro, Segoe UI), Leon Sans or Source Code Pro; numbers and charts follow the text face, code and the rain stay mono, and Literata is unaffected.

### Hierarchy

| Role | Weight | Size and leading | Tracking |
|---|---|---|---|
| Display XL, `sd-display sd-display-xl` | 600 | 66px / 1.04, 50px on phones | `--tracking-display` |
| Display, `sd-display` | 600 | 38px / 1.18, 28px on phones | `--tracking-display` |
| Title, `sd-title` | 600 | 23px / 1.3 | `--tracking-tight` |
| Lead, `sd-lead` | 400 | 19px / 1.55 | `--tracking-tight` |
| Body | 400 | 16px / 1.5 | Normal |
| Label, `sd-label` | 500 | 14px | Normal, sentence case |
| Wordmark, `sd-wordmark` | 500 | 14.5px | `--tracking-wordmark`, capitals |

Display tracking is −0.035em and tight tracking is −0.02em. Use the tokens so the samples and the product stay in sync. Navigation, controls and field labels start at 14px. The 12px step is reserved for dense data such as chart ticks, counts, initials and timestamps. Keep body copy at 16px or larger. A line that does not fit calls for more room or a new row.

`font-sans` follows the text picker. Use `font-data` with tabular figures for comparable values, `font-mono` for code and `font-reading` for long passages in Literata. Regular text is 400, controls and labels are 500, headings are 600. Both `font-bold` and `font-semibold` resolve to 600.

## Layout

Two spatial models. A reading page is one centered column: 720px (`sd-page`), 1024px wide (`sd-page-wide`), with 56px above and 24px gutters (28px and 16px on phones). An app uses the Signal App Shell: a rail of places (96px, or 72px for tile rails), a resizable sidebar (288px), the main area (header or bar, content, optional dock for a composer), an optional aside (288px) and a status bar. Settings sit in panels capped at 560px, 1024px, or fluid.

The item, block and region gaps are 12px, 24px and 48px. At 40rem and below, the block and region gaps become 16px and 32px. The desktop and phone chrome switch at 768px (`sd-desktop-only`, `sd-phone-only`). Keep the document within the viewport at 1280, 768 and 375px. Give a wide table or code sample its own keyboard-accessible scroller.

## Elevation & Depth

Regions are tonal: canvas, then surface, then the tone ladder (`--sd-tone-0` chrome, `-1` side panels, `-2` content, `-3` raised), each a small step lighter on dark themes. What sits above a region takes one of four elevation steps. Each step is two neutral shadows, a short contact shadow and a longer ambient one, tuned per theme. A step draws no rim and no hairline: a raised part is told from what it sits on by a small tone step and the shadow. On paper a card is one tone step darker than the white content box.

| Step | Token | What takes it |
|---|---|---|
| 1 | `--sd-shadow-1` | A resting card: panel, card, stat box, note, callout, poll, file, tile, composer. Filled with `--sd-card`. |
| 2 | `--sd-shadow-2` | A card that can be pressed, under the pointer or focused. The shell's content box. |
| 3 | `--sd-shadow-3` | A menu, popover, tooltip, toast, hovercard. `--sd-lift` is the older name. |
| 4 | `--sd-shadow-4` | A dialog, the command panel, a sheet. |

Plain buttons, chips and pills use `--sd-shadow-control`. Flow jobs use `--sd-shadow-1` over the dotted board and `--sd-shadow-2` on hover. Where a bar or panel meets what scrolls beside it, it takes an edge shadow (`--sd-edge-below`, `-above`, `-left`, `-right`): a short soft falloff with no hard line. Tailwind's `shadow-sm` to `shadow-2xl` resolve to the four steps; its inset-shadow, drop-shadow and text-shadow utilities stay cleared.

Every shadow is a token from the scale. A hand-written `box-shadow`, a colored shadow, a glow of your own, glass and backdrop blur are forbidden. `sd-glow` lights a part's 1px edge and draws its own halo; it is the only glow. A higher step means closer to the reader and nothing else: do not raise a part to make it look important.

## Shapes

Corners come from the radius scale (2px, 4px and round) and belong to controls, text labels and icon parts; cards, menus, dialogs, regions, tables and rows are square, and the away and busy squares and status marks are 6px squares. Lines are rare and 1px where they appear (a field's bottom edge, a badge, a toned button); emphasis moves to a 2–3px edge on one side (the current rail item's 3px fg bar, a selected message's start edge, a toned card's top edge). Only radios take the round step. Use `sd-cutout` for the corner around a status mark. The parts named for round shapes (the counter pill, chips, avatars) are squares with the control corner.

### Interaction states

| State | What the user sees |
|---|---|
| Hover | The control under the pointer takes `--sd-control-hover`. A text link changes color. Letters stay still and opaque. |
| Press | The fill reaches `--sd-control-active`. Buttons move down 1px when motion is enabled. |
| Selected | A segment, toolbar choice or icon toggle uses fill alone. Keep `--sd-control-selected` after release and when the pointer moves. A pressed chip or standalone text button keeps its border. |
| Keyboard focus | A neutral outline follows the focused control independently of selection. Leave room for it inside scrolling lists. |
| Busy or disabled | Keep the label and busy indicator legible as the pointer moves across the control. |

Use these fills for neutral controls. Keep the primary action and status colors
distinct. Hover only the part that acts. In a card containing separate actions,
hovering one button should leave the other controls and the title alone.

Try three adjacent choices. Select the middle one, move keyboard focus to
the last and hover the first. You should be able to point to all three states
at once in Ink, Graphite and Paper. In forced colors the system highlight
marks the selection and the outline follows focus.

Check each label against the fill beneath it at rest, on hover and
after the pointer leaves. Keep text at 4.5:1 throughout. Include a badge
inside a link and a selected action inside a hovered row.

### Motion timing

| Interaction | Token | Timing | Behavior |
|---|---|---|---|
| Press | `--sd-motion-press` | 80ms | Respond on press, even if the action runs on release. |
| Hover or selection | `--sd-motion-fast` | 120ms | Change the fill and label together using `--ease-out`. |
| Open a layer | `--sd-motion-enter` | 180ms | Start near the trigger and slow into place with `--sd-ease-enter`. |
| Close a layer | `--sd-motion-exit` | 120ms | Accelerate toward the trigger with `--sd-ease-exit`. |
| Move or resize | `--sd-motion-move` | 200ms | Move related parts together using `--sd-ease-move`. |
| Highlight a signal edge | `--sd-motion-glow-flash` | 420ms | Flash once when an event arrives. |

Move the part that changed. A check grows inside its box. A switch thumb
travels across the track. Sorting turns the arrow and keeps the heading in
place. The rows update as soon as the person chooses a column.

Keep the target, label and keyboard focus steady when an icon responds.
If Sync becomes busy, keep the button in place while its busy marks appear.
A second action can interrupt the first. Try reversing a switch halfway
through its travel and changing tabs with the arrow keys held down.

With reduced motion, show the final state straight away. Switching that
preference on during a transition should settle the control, including a
chart or panel it changes. The [motion example](showcase/lib-layout.html)
lets you compare selection, travel and timing at a quarter of normal speed.

## Components

### Buttons

Start with `sd-btn`. It uses the control radius, `--sd-field-fill`, `--sd-shadow-control` and a medium label with normal tracking. Its 22px line, 7px vertical padding and 1px edge give a 38px button with a single line of text. Touch targets grow to 44px.

| Situation | Treatment |
|---|---|
| One clear next step | Use `sd-btn-primary` once. The label stays at full contrast while the fill changes on hover. |
| Several comparable actions | Give them the same weight. Use `sd-actions` so the row can wrap. |
| Optional action in a toolbar | Use `sd-btn-ghost`. For a text action, use `sd-btn-link`. |
| An action with a consequence | Name the consequence in the label. A `data-tone` role can reinforce it. |
| A toggle stays selected | Keep the name stable. Set `aria-pressed` for the persistent state. |
| Work in progress | Set `aria-busy`. Three marks fit inside the button without moving the text or its neighbors. Guard against repeat submissions. |
| Action unavailable | Use `disabled`. A faint label on a quiet fill stays readable. |

### Chips and Badges
- **Chip:** a token with the control radius on `--sd-field-fill` with `--sd-shadow-control`, 28px tall, 3px 10px padding, fg text at 0.9375rem; an interactive chip changes fill on hover and keeps its edge when selected.
- **Pill:** a counter with the control radius ("↑ 21 new above"): `--sd-field-fill` with `--sd-shadow-control`, muted text in medium weight, tabular numbers.
- **Badge:** sentence-case label in medium weight, 2px 7px padding, a fill of its tone at 14% (the field fill by default), text in the tone mixed 20% toward the text color so it keeps 4.5:1, no border (pending keeps a dashed edge). The solid badge fills with the tone, with canvas-colored medium text.
- **Status:** a 6px square dot in the tone, then a word in muted text with tabular numbers.

### Cards / Containers
- **Corner Style:** square. A card, panel, menu, popover, dialog, sheet and toast have no radius.
- **Background:** `--sd-card` for cards and panels: the raised tone on dark themes, tone 1 on paper.
- **Shadow Strategy:** the first elevation step at rest; the second under the pointer when the card can be pressed (see Elevation & Depth).
- **Border:** none. Header, body and footer are set apart by type and spacing. A toned card colors only its top edge.
- **Internal Padding:** 22px for panels.

### Inputs / Fields
- **Style:** surface fill, 1px control-edge border (3:1), the control radius (4px), 34px tall, 6px 10px padding. Inputs are styled unclassed.
- **Focus:** the fill steps up (fg at 10% over the field fill) and the bottom edge stays; no glow. Text fields and selects take a 1px fg outline on focus. An invalid field keeps its danger ring.
- **Error / Disabled:** invalid fields take a Risk Pink border (`:user-invalid` or `aria-invalid`).
- **Field:** a label above, the control, a faint hint below.

### Navigation
- **Style:** grey. Slim nav is sentence-case words in subtle text; tabs use a foreground line under the selected one; sidebar links and list items take a raised fill and a 2px fg start edge when current.
- **States:** hover and current brighten to fg; navigation text is never colored. Current is marked with `aria-current`, `aria-selected` or `aria-pressed`, and the CSS keys on those attributes.
- **Mobile:** the slim nav strip scrolls; the shell collapses its sidebar and swaps chrome at 768px.

### Display Line
Use a display line for a short title or a pair of related readings. In “32 open. 8 done.” the second reading takes the quieter foreground.

### Digital Rain
A canvas backdrop of falling mono glyphs behind the app shell. It is still until work runs (`rain.busy(true)`) and stops when the work ends; reduced motion keeps it still.

### Ornaments
Keep `data-sd-ornaments` behind content. Choose dust, contours, lattice, waveform, dashed, book or stack to suit the subject. Use `data-sd-ornaments-still` for a static drawing.

## Do's and Don'ts

### Do:
- **Do** read every color from a `--sd-*` role or its Tailwind utility, so all four themes work.
- **Do** take every corner from the radius scale, keep containers, regions and small marks square, and keep a line 1px where one is needed.
- **Do** separate groups with the spacing tokens. A tile or card holds one thing.
- **Do** write labels in sentence case, and set headings in semibold with tight tracking.
- **Do** separate regions by tone (canvas, surface, the tone ladder) and what sits above them by an elevation step.
- **Do** color only status, risk and selection, through `data-tone` and the six roles, as small marks.
- **Do** reserve the primary style for at most one action per view.
- **Do** style state through ARIA and `data-*` attributes (`aria-current`, `aria-pressed`, `data-open`, `data-tone`), and let one writer own each state.
- **Do** use the [motion timing](#motion-timing) for each interaction and keep the result readable with motion off.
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
