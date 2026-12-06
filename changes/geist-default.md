### Changed
- Geist Sans is the default text face (`--sd-font-sans`, `data-font="geist"`), and `FONTS` and `restoreFont` default to `geist`. The system UI font (SF Pro, Segoe UI) stays selectable with `data-font="system"`. The core stylesheet alone still fetches no font file and falls back to the system stack.
