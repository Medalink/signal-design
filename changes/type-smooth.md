### Changed
- Text face on Windows 11: `--sd-font-system` now tries Segoe UI Variable through a local alias face, so weight 500 renders as a true Medium (it was Semibold) and large text uses the display optical size. Italics stay the true Segoe UI Italic, Semibold Italic and Bold Italic. Windows 10, macOS and Linux are unchanged.
- Root rendering: `font-kerning: normal` replaces `text-rendering: optimizeLegibility`, which changed no pixel in paired screenshots.
- Tracking: `--tracking-caps` 0.14em to 0.1em, `--tracking-widest` 0.16em to 0.12em, `--tracking-display` -0.03em to -0.02em. `sd-pill` follows `--tracking-widest`.
