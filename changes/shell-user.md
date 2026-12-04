### Added
- `sd-shell-user`: a cell under the rail and the sidebar for the signed-in user, `--shell-foot` (4rem) tall, with `sd-shell-user-name`, `sd-shell-user-actions` (icon buttons; `data-tone` colors one as a status) and `sd-shell-user-more`. The actions fold into the one menu button when the cell is narrow or carries `data-folded`; beside a collapsed sidebar the cell keeps the avatar and that button. On phones it sits at the bottom of the drawer.
- In a `data-joined` main beside a user cell, a dock with a composer is `--shell-foot` tall and fills the bottom of the main area, its buttons are 36px with 22px icons, and the typing line floats over the bottom of the content.
- React: `ShellUser` (with `folded`), `ShellUserName` and `ShellUserActions`.

### Changed
- The chat mock uses the 6rem rail and the 4rem top bars, a user cell with four actions (security, network, relay stats, settings) in place of the sidebar foot, and a mic beside the composer's add button.
