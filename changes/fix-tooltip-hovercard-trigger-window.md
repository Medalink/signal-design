### Fixed
- React `Tooltip`, `HoverCard` and `HoverCardHost` open in their trigger's own
  window: a trigger rendered into a window opened with `window.open` gets its
  tip or card beside it in that window, not in the main one, and Escape, a
  press elsewhere, scrolling and resizing there act on it (#90). An object
  anchor given to `HoverCardHost`'s `show()` can name its window's document as
  `ownerDocument`; a plain rect still opens the card in the main window.
