### Added
- `sd-net` + `mountNet(root, { layers, seed, weights })`: a layered network
  of weights, a square per unit and a line per weight, heavier the larger the
  weight and dashed when it is negative. `pass()` lights the layers first to
  last; `set()`, `clear()` and `destroy()`; `sd-net-ends` for a caption.
