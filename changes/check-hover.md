### Added
- `signal-design check`: a `hover` rule reports a `:hover` style rule that sits
  outside `@media (hover: hover)`. A tapped element keeps `:hover` on a touch
  screen, so the fill stays on. It reads the style sheets once per URL, skips
  sheets from another origin, and `--skip hover` turns it off. Tailwind's
  `hover:` utilities pass.
