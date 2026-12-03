### Added
- Motion role tokens: `--sd-ease-enter`, `--sd-ease-exit`, `--sd-ease-move` and `--sd-motion-press` (80ms), `--sd-motion-fast` (120ms), `--sd-motion-enter` (180ms), `--sd-motion-exit` (120ms), `--sd-motion-move` (200ms). `--ease-out`, `--ease-in-out` and the `animate-*` utilities still work.
- Exits for floating layers: popover, menu, tooltip, hover card, toast, dialog, command panel, sheets and `::backdrop` leave in the exit role, faster than they arrive, through `@starting-style` and `transition-behavior: allow-discrete`.
- `data-leaving` on a tooltip, hover card or toast while its exit plays; the JS removes the element when its transitions have had their time. React tooltips, hover cards and toasts stay mounted for their exit.
- Press feedback: `sd-btn`, `sd-chip`, `sd-pill`, segmented buttons and button-like `sd-row` answer `:active` in 80ms; release takes 120ms. No bounce.
- Disclosure: `details` opens and closes by height (`interpolate-size: allow-keywords` and `::details-content`) where the browser supports both; elsewhere it still toggles at once. An open `details` does not clip what it holds.

### Changed
- Popovers, menus, tooltips and hover cards scale in from 0.97 at the edge that faces the trigger instead of sliding 4px; dialogs and the command panel rise 8px and scale from 0.985.
- `place()` writes `transform-origin` with `data-side`, measures the layer by its layout size, and no longer holds a point-anchored layer 4px higher.
- Inline durations in component CSS now use the motion roles. A state that changes in place (hover, checked, current) keeps `--ease-out` at `--sd-motion-fast`; what changes size or place takes `--sd-motion-move` on `--sd-ease-move`. Loops, the stepped ASCII and art animations, the `sd-alert-in` overshoot, `sd-cell-hit`, `sd-current-fade` and the machine demo stay as written.
- `prefers-reduced-motion` and the theme-swap no-transition rule also cover `::backdrop` and `::details-content`.

### Fixed
- `sd-sheet-left` entered from the right; it now enters from the left.
