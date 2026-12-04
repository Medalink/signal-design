### Added
- `sd-menu-tiles`: a row of equal tiles in a `sd-menu`, icon over label, for the few actions a long menu is opened for most. Each tile is a `role="menuitem"`; Left and Right move along the row, and Down leaves it.
- A menu item with its own `popovertarget` opens a menu beside it. It gets a chevron and stays filled while that menu is open; Right arrow opens it, Left arrow or Escape goes back to the item, and choosing an item in it closes the menus it came from. Put `data-sd-side="end"` on the popover.
- `data-sd-side` takes `start` and `end`, which follow the text direction: `end` is right of the trigger, and left of it in a right-to-left page.
- Icon `forward`.

### Changed
- `sd-message-menu` is 272px wide when it has a tile row. A `sd-menu-sep` in it is space, as in every other menu; it used to be a 6px bar.

### Fixed
- Arrow keys in a menu skip hidden items. Before, moving onto a hidden item left focus where it was.
