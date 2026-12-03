### Changed
- `sd-progress` and `sd-poll-option` fills now animate `transform: scaleX()`
  instead of `width`, so the change runs on the compositor with no layout. The
  look is the same; the indeterminate bar is unchanged.
