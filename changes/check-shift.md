### Added
- `signal-design check` has a `shift` rule. It holds each font response back
  600ms, records layout shifts, and fails a page whose worst shift window is
  0.1 or more, naming the elements that moved. `--skip shift` and
  `data-sd-check-ignore="shift"` turn it off.

### Fixed

- The example apps no longer jump down by the height of the showcase bar when it mounts: their pages now wait for the script that mounts it before first paint.
