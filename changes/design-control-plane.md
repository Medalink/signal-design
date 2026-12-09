### Added
- `sd-heatgrid` (library page Heat grid): one square per item, for a crowd that has to stay countable (50 agents over a dozen places). A square takes its color from `data-status` and its brightness from `--v`. The lanes layout (`sd-heatgrid-lanes`, `sd-heatgrid-stage`, `sd-heatgrid-lane`, `sd-heatgrid-pool`) draws every slot of every lane as a square (`data-slot="free"`, `data-slot="closed"`), shows load against a limit with `sd-heatgrid-load`, keeps what waits outside the limit in `sd-heatgrid-wait` and `sd-heatgrid-queue`, keeps the squares of one group together (`sd-heatgrid-set`), lists the groups (`sd-heatgrid-sets`, `sd-heatgrid-entry`), and takes `data-layout="strips"`, `data-color="set"` and `data-lit`. The rows by columns layout (`sd-heatgrid-board`, `sd-heatgrid-cols`, `sd-heatgrid-row`) stacks into a list in a narrow container; a column head can carry `sd-heatgrid-slots` (`data-limit="theoretical"` dashes the free ones) and an `sd-heatmap` strip.
- `sd-hosts` of `sd-host` tiles (library page Hosts and breakouts): one machine or lane each, with `sd-host-head`, `sd-host-name`, `sd-host-role`, `sd-host-line`, `sd-host-note`, `sd-host-load` and `sd-host-heat`; `data-tone`, `data-resting` and `data-alert`; `sd-host-press` when the tile holds its own controls.
- `sd-breakouts` of `sd-breakout` sections: detail that opens under the thing that was pressed, with `sd-breakout-head`, `sd-breakout-title`, `sd-breakout-meta`, `sd-breakout-facts` and `sd-breakout-actions`.
- `sd-meter-row`: a name, an `sd-meter` and its reading on one line; `data-tone` colors the reading like its bar.
- `sd-changes` of `sd-change` rows: a decision log with `sd-change-at`, `sd-change-who`, `sd-change-what` and `sd-change-why`.
- `sd-matrix`: a rule table with one answer per cell; `data-tone` washes a cell.
- `sd-statusbar[data-cells]` with `sd-statusbar-cell` (`data-grow`, `data-hide`), `sd-statusbar-icons`, `sd-statusbar-glyph` and `sd-shares`: a status bar of raised cells, each a small figure and its value.
- `sd-preview` on an `sd-hovercard`: a state report with `sd-preview-head`, `sd-preview-title`, `sd-preview-rows` and `sd-preview-foot`.
- `sd-table[data-stack]` stacks rows on a phone and prints each cell's `data-label`. `sd-row[data-wrap]` wraps a long row title instead of cutting it. `sd-schedule[data-labels="whole"]` never cuts a block label.
- Live states: `data-alert` pings the mark of an `sd-host`, an `sd-row` or an `sd-statusbar-glyph` until the state clears; `sd-flow` takes `data-wrap`, `data-live` and `data-new`.
- Control plane example (`showcase/control-plane.html`): eight pages for a fleet of machines, built only from Signal parts. Every machine, repo, account and number on it is invented.

### Changed
- Numbers, times, counts and chart labels are set in the text face with tabular figures, not in Source Code Pro. The new token `--sd-font-data` (utility `font-data`) holds that face and follows `data-font`, so a picked text face carries its numbers. Source Code Pro (`--sd-font-mono`, `font-mono`) stays for code, commands, keys and hashes. An app that sets its own numbers with `font-mono` keeps them in mono until it moves them to `font-data tabular-nums`.
- Charts and the globe read their label face from `--sd-font-data`.
- The meter's target tick shows only when `--target` is set.
