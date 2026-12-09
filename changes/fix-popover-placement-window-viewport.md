### Fixed
- `place()` keeps a popover, menu, tooltip or hover card inside the window it
  is in: it reads the floating element's own viewport, not the main window's,
  so a React `PopoverContent` portalled into a window opened with
  `window.open` no longer opens hundreds of pixels from its trigger (#89).
- React `PopoverContent` follows scroll and resize in its own window, and its
  menu's arrow keys and focus return read that window's focused element.
