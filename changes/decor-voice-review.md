### Fixed
- `decorMeter()` stops by itself once its host is out of the document. Before, a meter whose stop function was dropped kept reading its `AnalyserNode` on every frame after the row was gone.
- A voice row moved under another `data-sd-decor-group`, or whose ancestor's group value changes, joins the new group within a fifth of a second while it draws. Before, it stayed in the group it mounted in.
- `mountDecor()`'s `edge` option takes `"on"` only, as its type says; `true` no longer turns the edge on.
