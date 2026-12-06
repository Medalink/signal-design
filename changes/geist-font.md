### Added
- `data-font="geist"`: Geist Sans as an opt-in text font (`css/fonts/geist`, bundled, OFL, 69 KB, weights 400 to 600), with a metric-matched fallback, a picker choice and a type specimen.

### Fixed
- `setFont` preloads every weight a face uses (Geist and Source Code Pro 600 included), so a pick no longer swaps in a semibold late.
