### Fixed
- `sd-deck`: a slide now holds its positioned content, so a visually hidden
  label inside a slide no longer widens the page, and the deck's column no
  longer grows past its container.
- `sd-deck`: an address that cannot be decoded no longer stops `init()`. On a
  `data-sd-deck="page"` deck, an address that names an element inside a slide
  opens that slide and is kept, and an address that names no slide is left
  alone until the deck moves.
- `sd-deck`: a count, a `data-sd-deck-go` button and a `data-sd-deck-full`
  button outside the deck that name it with `aria-controls` now get their
  text, their disabled end and `aria-pressed`.
- `sd-deck`: Page Down, Page Up and Space scroll a slide taller than the deck
  before they change slide, a focused part that scrolls sideways inside a
  slide keeps the arrow keys, and a deck inside a dialog or popover takes its
  keys.
- `goToSlide()`: a slide whose id is a name on `Object.prototype`, such as
  `constructor`, opens by id.

### Changed
- `sd-deck`: the keyboard reaches a slide through `tabindex="0"` on each
  `sd-slide` instead of on `sd-deck-slides`, so a slide taller than the deck
  scrolls with the arrow keys. When the deck moves and the focus was in the
  slide that left, the focus goes to the slide that arrived.
