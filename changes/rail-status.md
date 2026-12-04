### Added
- `data-unreachable` on `sd-rail-tile`: a place that cannot be reached shows a danger ring that pulses, a corner mark with an exclamation point, and a dimmed tile or picture. React: `<RailTile unreachable>`.
- `nudgeTile(tile)` in `signal-design/js`: shakes a rail tile once (400ms) and spreads a ring from it, for something new in a place that is not open. It sets `data-nudge` and clears it when the shake ends.

### Changed
- The current `sd-rail-tile` is marked by an accent ring around the tile, 2px out, that fades to 40% and back in a slow loop. The 40px accent bar on the rail's outer side is gone. The ring is drawn around the tile, so it reads the same on initials, an icon and an uploaded picture.
- `data-unread` on `sd-rail-tile` no longer draws a 10px bar on the rail's outer side. A tile with a corner count needs no other mark; a tile without one gets a 10px square on its top corner.
- Tiles in `sd-rail-list` sit 12px apart (was 6px), so the ring and a corner count on the next tile never meet.
- Reduced motion keeps the rings and stops the loops and the shake. A Windows contrast theme draws the current ring in `Highlight`.
