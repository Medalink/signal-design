### Fixed
- `sd-progress`, `sd-meter`, flow stage lines and the game loot timer read `--value` from their element again. The game bars registered `--value` as a non-inheriting property, so a fill drawn in `::before` or `::after` saw 0 instead of the value set on its host; it now inherits as it did before.
