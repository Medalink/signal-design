### Added
- `sd-decor`: a graceful exit. Removing `data-sd-decor` (or calling `handle.leave()`) stops adding particles, lets the ones in flight finish and fade over twice `--sd-motion-move` (embers lose lift and fall), then removes the canvas. Setting the attribute again during the exit, or `handle.stay()`, keeps the same canvas. `destroy()` stays immediate, and so does the exit under reduced motion and forced colors.

- `sd-sidebar-sub`: a person's row in a voice channel raises its fill while `data-speaking` is on it, and carries `--sd-decor-color: var(--sd-success)`, so `data-sd-decor="embers"` runs green embers on it.

- `sd-call`: `--call-link`, a number from 0 to 4, colors the link dot and `--sd-decor-color` along one ramp of status tokens (green, yellow, orange, burnt red), so the dock's embers can show the link: the color is the quality, `data-sd-decor-density` and `-tempo` are the bandwidth.

### Changed
- `sd-decor`: tempo and density glide to a new value (a time constant of 0.8 s) instead of jumping, so an app can set them from a poll. Mesh, circuit, dapple and march still follow the density at once.

- `sd-decor`: when the density grows after the first fill, the new particles come in at the edge instead of appearing in the middle of the row.

- `sd-call-volume`: the value beside the label is set in the mono face with tabular figures, so it does not jitter while a slider moves.
