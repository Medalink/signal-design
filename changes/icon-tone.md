### Changed
- The icon set has a new look. `icon(name)` and `<Icon>` draw round caps and corners that are small curves (they were square and mitered), the stroke stays 1.5px on screen at any size (`vector-effect="non-scaling-stroke"`; a 16px icon had a 1px stroke), and an icon's closed shapes carry a 16% fill of its color in a `path.sd-icon-tone` under the lines. The 112 icons keep their names and their size; each path in `ICONS` now has curves at its corners.
- 68 of the 112 icons are redrawn on one set of proportions. Every drawing is centered on the 24 grid, mirrored where its shape is symmetric, and on the half grid (a dot mark is a line 0.01 long). A wide or tall shape sits in a 16 by 10 box (8:5, the golden ratio to 1%): `check`, `container`, `link`, `view`, the bubble of `comment` and the screen of `desktop`, and upright `bolt`, `bookmark`, `file` and `logs`. A round shape is 16 across (`clock`, `block`, `globe`), a square 15, and parts take their sizes from 16, 10, 6, 4 and 2.5 where the drawing allows. `play` is 12 by 14 with its center of mass on the middle of the grid (it was 10 by 14, two thirds of a unit left of it). `shield-alert` and `shield-check` have a new outline with twelve points (it had five). `minimize` stays low, as before.
- The check mark of a checkbox and the chevron of a select have round caps.
- `sd-voice-play` no longer sets a 2.5 stroke on its icon; the steady stroke replaces it.

### Added
- `ICON_FILLS` from `signal-design/js/icons`: the shapes of each icon that take the fill, or an empty string for an icon of lines only.
