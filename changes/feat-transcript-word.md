### Added
- `sd-word`: a transcript word that seeks the media when pressed. `data-state`
  is `low` (amber, dashed line), `alt` (pink, double line), `fixed` (grey,
  dotted line) or `verified` (green, thin line), so each state differs by shape
  as well as color. `--conf` (0 to 1) deepens a low word's fill the less sure
  the model was, `aria-current` marks the selected word, `data-playing` the
  word under the playhead and `data-match` a search hit. `sd-word-note` sets a
  second word or a percent after it, `sd-words` gives a transcript the line
  height its fills need and `sd-word-time` leads a line. CSS only: the app owns
  the state.
