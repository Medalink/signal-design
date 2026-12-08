### Fixed
- `sd-decor` `circuit` always runs traces across the whole row. About one
  layout in 150 left the stretch beside the text empty when no trace found a
  way past it; a layout with a gap is now drawn again, up to four times, and
  the fullest one is kept.
