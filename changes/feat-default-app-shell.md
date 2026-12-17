### Changed
- The App Shell now fills the window edge to edge by default. Its navigation bar and dock sit one tone below the content, and the rail keeps a plain background. Existing `data-joined` markup still works.

### Added
- Frameless desktop apps can put menus and commands beside the brand in the draggable title bar. React 19 now includes `Titlebar` and `WindowControls`. Use `desktopOnly` in React or `data-desktop-only hidden` in HTML to hide the bar in browser tabs.
