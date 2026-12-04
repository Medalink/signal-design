### Added
- The app shell's bottom bar has three compartments: `sd-statusbar-rail` (a cell exactly as wide as the rail, content centered, one tone step off the bar with an edge shadow toward it), `sd-statusbar-start` and `sd-statusbar-end` (groups of `sd-statusbar-seg` facts, toggles, buttons and links). `sd-statusbar-value` sets a readout in the text color beside its muted label. On phones the bar still keeps only `.sd-status`.
- React: `StatusbarRail`, `StatusbarStart`, `StatusbarEnd` and `StatusbarValue`.
- The shell demo has a "Bottom bar" control with Off and five variations to copy from: status line, tools, key hints, metrics and activity. The choice is remembered and the demo opens with the bar off.
- README "Bottom bar" documents the compartments and copyable markup for a toggle, an icon button with a popover, a status mark, a readout, key hints and service badges.

### Changed
- The bottom bar is optional and off by default. The README shell block, the app-with-navigation row and `showcase/chat.html` no longer include it.
- On a tablet with a touch screen the bar is 44px tall so its buttons reach the touch size, and the toaster stays above it.
