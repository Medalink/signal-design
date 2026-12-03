### Fixed
- Hover styles no longer stay on after a tap on a touch screen. Every `:hover`
  rule is now inside `@media (hover: hover)`; keyboard focus and `data-active`
  styles still apply everywhere.
- The root sets `text-size-adjust: 100%` beside the `-webkit-` form.
