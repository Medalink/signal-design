### Fixed
- `PopoverContent`: a panel closed by Escape or a click outside stays closed when its parent renders again before the browser's `toggle` event arrives. Before, that render opened it again, and the browser merged the close and the reopen into one `toggle` that kept it open.
