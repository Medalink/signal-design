### Added
- A three-step radius scale: `--sd-radius-mark` (2px), `-control` (4px) and `-round` (999px). Tailwind's `rounded-xs` resolves to mark and `rounded-sm` to `rounded-4xl` to control.
- `src/components/radius.css`, one registry that gives each part its role. Buttons, icon buttons, chips, pills, text fields, the composer, segmented controls, badges, counts, tags, keys, inline code, avatars, rail tiles, rail items and tooltips are rounded. Cards, tiles, menus and their items, popovers, dialogs, sheets, toasts, code blocks, shell chrome, tables, rows, progress tracks and charts stay square.

### Changed
- The `corners` rule of `signal-design check` passes a corner that is 0, one of the three tokens, a circle (50% or more) or at least half the shorter side. Any other radius is reported as off the radius scale.
- `sd-avatar` is a rounded square: mark up to 24px, control above. `sd-avatar-grid` clips to the same radius. Dots, status squares, presence squares and typing squares stay square.
- A checkbox and a switch take the mark radius, and a radio is round. A slider and its thumb stay square.
- `sd-seg` gains 2px of padding and 4px shorter buttons, so its mark-radius buttons sit inside the control-radius track at the same overall height; `sd-seg-sm` buttons stay 24px tall, so it grows 2px.

### Removed
- The global `border-radius: 0 !important` rule in the base layer.
