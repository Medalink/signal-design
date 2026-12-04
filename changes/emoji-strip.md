### Changed
- `sd-emoji-cats`: each category button is a 32px square around its emoji (44px on a touch screen, where the row wraps instead of squeezing them) and the row starts at the picker's edge. Before, the buttons stretched to share the row's width. The current category has a fill, and a hovered one a lighter fill and its color; the underline is gone. A `data-group` button's initials are `--sd-fg-subtle` at rest instead of faded.

### Fixed
- A hovered or focused emoji in `sd-emoji-grid` shows its fill in ink and graphite. The fill was the popover's own color there, so nothing changed.
- A reaction you added keeps a stronger fill than the others on a hovered, selected, mentioned, current or edited message.
