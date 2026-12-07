### Added
- `sd-glow`: a part's 1px edge lit in one color, brightest where the light is, with a soft halo. A span as the last child of any part; the color is `--glow`, else the part's `data-tone`, else accent. `data-sd-glow` takes `hover`, `follow` (the light tracks the pointer and lights the nearest edge from outside the part), `keys`, `press`, `progress` (`--glow-progress`) and `breathe`; `aria-busy="true"` on the part runs a light round the edge. `data-sd-glow-key` flashes on a key, a part with `data-sd-key` flashes when its hotkey fires, and `initGlow()` and `flashGlow()` are exported from `signal-design/js` (`init()` calls `initGlow()`). New motion tokens `--sd-motion-glow-flash`, `--sd-motion-glow-orbit` and `--sd-motion-glow-breathe`. The showcase has an Edge glow page.

### Changed
- `AGENTS.md`, `DESIGN.md`, `PRODUCT.md` and the library's rules page now name `sd-glow` as the one glow instead of forbidding glow outright; a glow of your own is still forbidden.
