### Added
- `sd-scrub`: a seek track for media. It is a `role="slider"` whose `--progress`
  (0 to 1) shades what has played and places the head. `sd-scrub-chapter`
  (`--from`, `--to`, `aria-current` for the chapter playing) draws the chapters
  as segments, and `sd-scrub-flag` (`--at`, `data-tone`) marks a moment that
  needs a look: `danger` is full height, `pending` the lower half and `success`
  the upper half, so the tones differ by shape too. 28px tall, 44px on a touch
  screen. CSS only: the app owns the media and the keys.
