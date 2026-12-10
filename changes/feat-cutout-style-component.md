### Fixed
- `sd-cutout` draws crisp at any position and in every engine. The part now
  paints as an ordinary box, so its straight edges, borders and text snap to
  the pixel grid like any other part, and only the corner is clipped out,
  anti-aliased. Before, Chromium drew the whole outline with `border-shape`,
  which smeared 1px lines over two pixels when the part sat between pixels.
- The border along a cut is an even 1px band in the part's own border color,
  on an option, button, chip, pill, note, callout and poll option.
- A cut part keeps its shadow in Safari, and a cut dialog or
  popover keeps its shadow everywhere; the shadow stops at the cut.

### Changed
- A `round` cut is half a circle around the mark with a tight curve out to
  each edge (`--cutout-round` defaults to 0.414 of the cut's radius, was two
  thirds).
- A see-through mark shows the part's fill behind it, in every engine.

### Removed
- `--cutout-corner` and `sd-cutout-fill`: the part's own `border-radius`
  rounds its other corners, and every child is clipped at the cut.
