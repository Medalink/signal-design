### Fixed
- The showcase bar check measured the appearance panel's buttons while the panel was still scaling in, so a 40px button could read as 39.9px and fail in WebKit. It now waits for the panel's entrance to finish.
