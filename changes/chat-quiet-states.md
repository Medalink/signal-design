### Changed
- A chosen `sd-poll-option` is outlined in `--sd-line-control` (3:1 against the card) instead of the full-strength text color; its fill step is unchanged.
- A message row no longer takes a fill under the pointer, so the hover fills of the controls inside it stand out. The actions bar, `:focus-within`, `data-hover` and `data-sd-held` behave as before.
- `data-mention` is quieter: `--sd-mention-fill` drops from 7% to 2.5% of the text color and the start edge is `--sd-fg-subtle` instead of `--sd-fg`. The reply reference line (`sd-message-ref`) is `--sd-fg-faint` instead of `--sd-fg-subtle`, still above 4.5:1.
