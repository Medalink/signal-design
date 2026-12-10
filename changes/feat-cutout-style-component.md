### Changed
- `sd-cutout` takes its spacing from the mark: the gap is a quarter of
  `--cutout-size` (3px at least), a square mark sits flush in the part's
  corner, and every curve lands on a whole pixel, so the cut's edge and a
  border along it draw smooth at 1x. `data-cutout="… out"` hangs a square mark
  half past the edge, and a button, chip or pill keeps its label clear of the
  cut. `--cutout-reach` and `--cutout-reach-block` give how far the cut runs
  along each edge.

### Fixed
- A cut `sd-option` shows its selected edge along the cut in engines without
  `border-shape`, and a cut `sd-composer`, `sd-preview` and `sd-host` keep
  their one edge instead of an outline all round or none.
