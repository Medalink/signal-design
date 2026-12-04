### Added
- `signal-design check` rules `target` (hit area under 24 by 24px, or 44 by 44px on the 375px pass), `transition` (`transition-property: all`), `zoom` (a viewport meta that disables zoom) and `scheme` (root `color-scheme` against the theme background). Each can be skipped with `--skip` or exempted with `data-sd-check-ignore`.
- `src/components/interface.css`: `touch-action: manipulation` on controls, `overscroll-behavior: contain` on dialogs, sheets, popovers and menus, `scroll-margin` on headings and targets, `scroll-padding` on the page (`--sd-scroll-pad` for a sticky bar), a 24px hit area for table-cell links, machine nodes and gutter markers, and no text selection on drag grips.

### Changed
- The vanilla tooltip (`data-sd-tip`) waits 400ms for a resting mouse; moving to another trigger while a tip is open, or within 300ms of one closing, shows at once. Keyboard focus and touch still show at once; a mouse press no longer skips the wait.
- On a touch screen, steppers, pagination, breadcrumbs, segmented controls, nav tabs, file download and add-reaction buttons, text-link buttons, a bare switch, the message select box, the edit-hint keys and a link that fills a table cell reach 44px, with no change to their look at rest. A title bar with window controls is 44px tall there.
- A plain button and a ghost button fill one step darker while pressed than while hovered.
- The React `Button` shows `busy` only after 200ms and keeps it for at least 500ms, so a short wait does not flash. The label stays.

### Fixed
- A context menu opened within 8px of the right or bottom edge of the window sat beside the pointer, so releasing the button could dismiss it. It now slides under the pointer.
