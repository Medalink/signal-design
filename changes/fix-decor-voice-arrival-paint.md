### Fixed
- `decorLevel` / voice decor: a voice row no longer drops a reading when the next frame comes more than 250 ms after it.
- Voice decor: a row that wakes twice before it draws, such as one switched to `voice` and paused at once, no longer writes the time it slept twice.
