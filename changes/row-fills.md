### Added
- `--sd-card-on-raised`: the fill of a card that sits on `--sd-raised`. It is `--sd-card-lift` in ink and graphite, where a card and `--sd-raised` are the same color, and `--sd-card` in paper, where they already differ.

### Fixed
- What sits inside a message keeps its own fill on every row fill, in every theme. Cards, the thread chip, a content warning cover and reaction buttons now take a fill from the row they are in: a row on `--sd-raised` (focused, held, `data-hover`, `data-selected`, a failed mention or current row) and a `data-mention` row lift them at rest, and a current or edited row gives chips `--sd-fg` at 12% over `--sd-tone-3`. Before, a card was invisible on a mention row in ink, on a selected row in paper, and a chip matched a hovered current row in graphite and paper.
- A thread chip or a reaction under the pointer inside a message steps one fill above the row's lift. The row's rule used to win, so hovering one changed nothing.
- `sd-item-mark` lifts with its row when the row is hovered or current. It used to end on the same fill as the row.
