### Changed
- Presence is told by color, not by a dot. `sd-avatar[data-status="online"]` has no corner square: the avatar keeps its `data-tone` color, or takes `extra` when it has none. `data-status="offline"` turns the avatar grey (grey initials on a grey fill, a picture in greyscale at 45%) and has no hollow square. `away`, `afk` and `busy` keep their corner square.
- `sd-roster-row[data-presence="online"]` no longer draws a green square on `sd-roster-avatar`; the name's `--who` color says the person is here. An offline row greys its `sd-avatar` as well as its picture.
- The items of an `sd-menu` sit 2px apart, so the fill of a focused item and the fill of a hovered one do not touch. A menu of ten items is 18px taller.
