### Changed
- `sd-cutout` takes the proportions of the checkbox card it came from. The
  mark is 1.5em (rounded up to an even pixel), so the cut scales with the
  part's text; `--cutout-size` still sets another size. The gap is a sixth
  of the mark (was a quarter; 3px at least), which makes the cut's radius
  16px around a 24px mark, and the curve back to each edge of a `round` cut
  is exactly 0.414 of that radius.
- A chosen cut `sd-option` keeps Signal's 2px `accent` edge and the edge
  follows the cut (was a 1px line). Its other three corners take
  `--sd-radius-control`.
- `sd-cutout-check` is filled `accent` when it is on (was `primary`) and
  its tick is five sixths of the mark.
