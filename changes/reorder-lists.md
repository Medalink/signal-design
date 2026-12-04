### Added
- `data-sd-sort`: lists a person can reorder. While an ancestor carries `data-sd-sorting`, the direct children of each `data-sd-sort="name"` move inside their list and into other lists of the same name. They move by drag (mouse or pen), by clicking an item and then the place it goes, or by Space or Enter, the arrow keys and Space again; Escape puts the item back. Each move fires `sd:sort` on the list it landed in, with `detail.item`, `from`, `to` and `index`. `init()` wires it; the page turns the mode on and off and saves the order.
- Labels `sort.picked`, `sort.moved`, `sort.dropped` and `sort.back` for what a screen reader hears during a move.
- Icons `save`, `unlock` and `forward`. The set has 115 icons.
- `sd-sidebar-sub`: an indented 16px row under a sidebar link, such as a person inside a voice channel.
- `sd-name-kind`: a faint suffix inside a name, such as `-agent` after an agent's name.
- `--sd-card-lift`: the card fill one step up, for a card on a hovered row.

### Changed
- A lone button or link in an `sd-item-group` sits at the end of the row. It sat right after the label when the label was plain text.
- A `data-sd-sort` block inside an `sd-sidebar-group` has no start padding, so its links line up with links placed straight in the group.
