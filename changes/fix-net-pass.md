### Fixed
- `mountNet()`: the promise of a `pass()` that `clear()`, `set()`,
  `destroy()` or another `pass()` cut short now resolves instead of staying
  pending, and a weight that is not a number is drawn from the seed instead of
  as `NaN`.
