### Changed
- No card, box or content row draws a colored line on its start edge. What each one says now:
  - `sd-message`: no edge for an own, mentioned, selected, current, edited or failed message. The fills stay (`--sd-mention-fill`, `--sd-current-fill`, `--sd-raised`), and a failed row has its `sd-message-status`. The row's start padding is 16px (was 14px plus the 2px edge), so text does not move.
  - `sd-poll` with `data-tone`: no edge; its `sd-poll-head` badge carries the state.
  - `sd-link-card`: no grey, tone or hover edge. A linked card underlines its title on hover. A `data-blocked` card keeps its dashed border and toned note.
  - `sd-banner`: no edge; its `<b>` lead keeps the tone.
  - `sd-callout` with `data-tone`: no edge; its title keeps the tone.
  - `sd-stat-box` with `data-tone`: no edge; a 6px square in the tone sits before the label (ringed for `pending`), drawn in `CanvasText` in a Windows contrast theme.
  - `sd-schedule-row` in conflict: no edge; the row keeps its alert fill.

### Removed
- `--edge` on `sd-message`. Put an author or role color on the name with `--who`.
- `data-edge` on `sd-row`. A risk row shows its `data-tone` on the dot and on a word in the meta line.
