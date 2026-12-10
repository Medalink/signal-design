### Fixed
- `sd-deck`: a slide no longer shows a focus ring around its whole content
  after a click or a link put the focus on it and a key, a button or a link
  then moved the deck. The ring shows on a slide reached with Tab and follows
  the deck's keys from there. The script writes `data-focus="moved"` on a
  slide that took the focus any other way.
