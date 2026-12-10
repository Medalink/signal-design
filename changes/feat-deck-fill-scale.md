### Added
- `sd-deck`: `data-fill` on a slide gives the height left under its heading to
  the block marked `sd-slide-fill`, and a chart in that block fills it.
  `sd-slide-backdrop` is a layer behind a slide's content, for a canvas or a
  picture.
- `sd-deck`: `data-scale` on the deck grows type, space and the measure with
  the deck past 1280 by 720, so a slide fills a large screen. `--deck-scale` is
  the ratio, for a length of your own. Nothing shrinks under that size.
- `sd-deck`: `data-enter` on the deck makes the blocks of a slide rise in after
  a key or a button. The script writes `data-arrived` on that slide.
- `sd-deck`: F toggles full screen in a deck with a `data-sd-deck-full` button.
