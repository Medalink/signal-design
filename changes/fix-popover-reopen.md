### Fixed
- `PopoverContent`: a panel a user re-opens right after closing opens again. Before, the close's late `toggle` report forced the state closed and the re-opened panel never appeared.
- `PopoverContent` now follows a close as soon as the browser asks for it in `beforetoggle`, so a render inside the unreported window cannot act on stale state; a parent that refuses the close still gets the panel put back when the `toggle` arrives.
