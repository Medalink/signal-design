### Fixed
- Pages no longer jump when a bundled font arrives. Source Code Pro, Literata
  and Leon Sans each get metric-matched `local()` fallback faces (`size-adjust`
  and ascent, descent and line-gap overrides read from the woff2), declared in
  that face's own `src/font-<family>.css` and listed after the web family in
  `--sd-font-mono`, `--sd-font-reading` and the Leon Sans and Source Code Pro
  Text `--sd-font-sans`. The showcase home page's layout shift with the
  Source Code Pro file held back fell from 0.535 to 0.007.

### Added
- `scripts/build-font-fallbacks.mjs` (`pnpm build:font-fallbacks`) writes those
  faces from the woff2 files and Capsize's system-font metrics.
