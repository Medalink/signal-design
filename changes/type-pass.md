### Changed
- Labels, table heads, nav links, badges, counts, status lines and section
  heads show as written: no uppercase and no wide tracking, in weight 500
  (400 for hints and meta lines). Only `sd-wordmark` and the title-bar name
  stay uppercase and tracked.
- Headings and titles are semibold (600): display sizes at `-0.035em`, titles at
  `-0.02em`. `--font-weight-semibold` and `--font-weight-bold` are 600,
  `--tracking-display` is `-0.035em` and `--tracking-tight` is `-0.02em`.
  `strong` and `b` stay 500.
- `sd-badge` has no hairline and takes a 14% fill of its tone; a pending badge
  keeps its dashed edge, and a badge without a tone takes the field fill.
- A table head has no fill and a 1px bottom rule in `--sd-line`.
- The `type` check accepts weights 400, 500 and 600 in any face.

### Added
- `--font-weight-medium` (500), also usable as `font-medium`.
- Source Code Pro as the text face has a 600 weight. Leon Sans keeps 400 and
  500, and its headings render at 500 (`font-synthesis-weight: none`).
