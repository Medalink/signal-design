### Added
- The app shell's page has three alignments. `data-align="start"` or `"center"` on `sd-shell-main` holds the header, content and dock to `--shell-measure` (64rem, set on `sd-shell` or `sd-shell-main`) at the left or in the center of the main area; `full`, or no attribute, fills it as before. A window narrower than the measure and every phone show the page full width. In a `data-joined` main the surface and the bar stay full width and the content and the dock's contents take the measure.
- React: `<ShellMain align="full | start | center">`.
- Every app mock in the showcase has a "Page" control (Full, Left, Center) in its top bar.

### Fixed
- The rain backdrop measures the page again when `data-align` changes, so it is drawn up to the page's new edges.
