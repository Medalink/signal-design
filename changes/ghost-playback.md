### Fixed

- Ghosts now accept every Signal theme and use the ID’s defaults for unknown saved features. Use `parseGhostTint` to read a saved appearance and `resolveGhostTheme` to select the matching drawing.
- Offscreen ghosts wait to animate. Pausing a preview holds its position and resuming continues the same drift. Unrecognized moods no longer interrupt playback.
- When a message changes a ghost’s resting face mid-reaction, the new face appears as its color fades and the last particles finish moving.
