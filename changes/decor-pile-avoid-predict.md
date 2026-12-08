### Added
- `sd-decor`: `data-sd-decor-avoid` (0 to 3, default 1; `avoid` in `mountDecor`
  and `<Decor>`) sets how strongly particles keep off the row's text when it is
  `around`, and `data-sd-decor-pile` (0 to 3, default 1; `pile`) sets how many
  leaves the `leaves` kind holds on the bottom edge, `round(pile * row width /
  9)`, before the oldest fade.
- `sd-decor`: a row with a decorator is a pointer-prediction target without
  `data-sd-predict`. While `sd:predict` is on it, until `data-sd-predicted`
  leaves, the drawing runs up to 1.6 times faster and 1.5 times brighter,
  peaking as the pointer arrives, and eases back over about 600ms.
- A kind registry entry may name its own default `color`, and `decorColor(kind,
  color)` returns it. The playground's "Particle color" has a "Per kind" button
  that writes no attribute.

### Changed
- `sd-decor` `mesh` defaults to the `element` color, so its links read across
  the whole row; under `radiance` they faded to faint orange a short way from
  the text. `data-sd-decor-color="radiance"` still gives the old look.
- `sd-decor` `confetti` pieces have velocity and are pushed round the text by a
  force that rises toward the label box, and dim near it, instead of being bent
  at a fixed band and cut off inside the box.
- `sd-decor` `leaves` that land stay and pile up (a third of the row's height at
  most), and the oldest fade only past the pile's capacity; before, each faded
  1.4 to 3 seconds after landing.
