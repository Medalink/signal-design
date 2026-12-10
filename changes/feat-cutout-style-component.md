### Added
- `sd-cutout`: a part's corner cut away around a mark that sits in the cut
  (a check, count, status dot, avatar or icon), with a gap all round it.
  `data-cutout` names the corner and `round` for a round mark; every length
  comes from `--cutout-size` and `--cutout-gap`. Chromium draws it with
  `border-shape`, so the part's shadow, border and focus ring follow the cut;
  other engines cut it with `clip-path`. `sd-cutout-check` is a check that
  fills when the part is pressed, checked or selected, and `sd-cutout-fill`
  cuts a child that paints its own fill.
