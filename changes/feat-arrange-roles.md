### Added
- `data-sd-sort-drag`: on the ancestor of `data-sd-sort` lists, a mouse or pen
  drag on an item turns `data-sd-sorting` on by itself and fires
  `sd:sortstart` (`detail.item`), so a page can offer save and undo without a
  separate unlock step.
- `sd-roster`: role groups reorder as a `data-sd-sort` list; while arranging,
  every role folds to its head.

### Changed
- Reorder announcements name an item by its leading heading when it has no
  `aria-label` or `summary`.
