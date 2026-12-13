### Changed
- Look up every editable subject in `ART`, including Ghost, the other characters and drawings registered through `defineArt`. Use `ART_SETS` to list them by group.

### Fixed
- Switching drawings in the same visible player keeps the busy animation running. Offscreen drawings stay still.

### Removed
- The separate Ghost imports, React components and browser bundle have moved to [Signal Art](src/js/art/README.md#moving-an-existing-ghost-integration). Choose `"ghost"` with `mountArt`, `mountArtEditor`, `Art` or `ArtEditor`. Existing IDs, tints and compact codes still work.
