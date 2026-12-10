### Added
- `sd-deck`: a slide deck. `data-sd-deck` on the deck, `sd-deck-slides` >
  `sd-slide` for the slides and an optional `sd-deck-bar` with
  `data-sd-deck-go="first|prev|next|last"` buttons, a `data-sd-deck-count` and
  an `sd-progress`. The arrow keys, Page Up/Down, Space, Home and End, a swipe
  and a link to a slide's id all move it; `data-sd-deck="page"` keeps the
  slide in the address. `goToSlide(deck, to)`, `initDeck()` and the `sd:deck`
  event; labels `deck.count` and `deck.slide`.
