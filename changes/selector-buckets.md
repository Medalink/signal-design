### Changed
- Selector matching is cheaper on large pages. The disabled-part rules in `disabled.css` and the card shadow rule in `depth.css` were tested against every element; they are now written so the browser files them under a tag, an attribute or a class and rejects the rest early. On the showcase overview (about 2,300 elements) selector matching took 679 to 883 ms before and 496 to 561 ms after, over a page load plus a hover sweep (Chromium trace, CPU slowed 4x, three runs each). A 760-element page shows no measurable change. The rules style the same elements as before, and the stylesheet is 130 bytes larger gzipped.

### Added
- `pnpm perf:lab` (`scripts/perf-lab.mjs`): a headless measurement of dist bytes, `init()` time, input-to-frame latency, style and layout cost, and the selectors that cost most. `pnpm perf --headless` runs the existing pass without opening a window.
