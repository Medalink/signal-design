### Added
- `--sd-safe-top`, `--sd-safe-bottom`, `--sd-safe-left` and `--sd-safe-right` CSS tokens on `:root` wrapping `env(safe-area-inset-*, 0px)`.
- `sd-dialog-mobile-full` (and `mobileFull` on React `Dialog`) for full-screen mobile dialogs below `48rem` with safe-area padding and a scrolling `sd-dialog-body`.
- `sd-bottom-nav`, `sd-bottom-nav-item`, `sd-stepper` (`-bottom`, `-btn`, `-trigger`, `-label`, `-title`, `-meta`), `sd-picker-grid` and `sd-picker-cell`, with React 19 exports `BottomNav`, `BottomNavItem`, `StepBar`, `StepButton`, `StepTrigger`, `PickerGrid` and `PickerCell`.

### Changed
- `.sd-sheet`, `.sd-sheet-left`, `.sd-sheet-bottom` and `.sd-shell[data-phone-nav="bottom"] > .sd-rail` use `--sd-safe-top` / `--sd-safe-bottom`; `.sd-sheet[open]` uses flex column layout so `.sd-dialog-body` scrolls cleanly without clipping, and `.sd-sheet-bottom` caps at `min(var(--sheet-max, 88dvh), var(--sd-view-height, 100dvh))`.
- Under `@media (pointer: coarse)`, interactive controls set `touch-action: manipulation`, and `.sd-toolbar` enables smooth horizontal touch scrolling with `overscroll-behavior-x: contain` and comfortable padding.
