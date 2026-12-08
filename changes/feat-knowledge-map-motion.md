### Changed
- Showcase knowledge map (`knowledge.html`): items drift slowly while idle,
  a flicked drag glides to a stop, and topic jumps, fit and zoom ease instead
  of jumping. The map is one flat sheet: only while you drag or glide do the
  far items trail a little behind, and zoom and jumps move everything
  together. The item the pointer is heading for (Signal's pointer prediction)
  grows and shows its first line and how many stories link to it; moving the
  mouse dims nothing and lights up no link lines, which are drawn on a canvas.
  Alt + mouse wheel resizes the items without moving them, and the size is
  kept for the next visit. Reduced motion keeps everything still.
