### Added
- An elevation scale: `--sd-shadow-1` (a resting card), `-2` (a card under the
  pointer, the shell's content box), `-3` (a menu, popover, tooltip or toast)
  and `-4` (a dialog, the command panel or a sheet). Each step is a contact
  shadow and an ambient one, tuned per theme; ink and graphite add a top glint
  and a faint rim on floating layers, paper a faint rim on cards.
- `--sd-card`, the fill of a card: the raised tone on ink and graphite, white on
  paper, so paper lifts a white card instead of sinking a grey one.
- `--sd-shadow-control` for a plain button, chip, pill and flow job.
- Tailwind's `shadow-2xs` to `shadow-2xl` resolve to the elevation steps.

### Changed
- Panels, cards, stat boxes, notes, callouts, empty states, banners, files, link
  cards, polls, event cards, task lists, tiles, the catch-up bar, voice
  messages, the composer, checklists, living tables and manuscript pages take `--sd-card` and `--sd-shadow-1`. A card
  that is a link or a button rises to `--sd-shadow-2` under the pointer.
- `sd-shell-content` drops its hairline for `--sd-shadow-2`.
- Dialogs, the command panel and sheets take `--sd-shadow-4`; sheets no longer
  use a one-sided edge shadow. `--sd-lift` is now `--sd-shadow-3`.
- On paper a plain button, chip, pill and flow job lose their hairline
  (`--sd-fill-edge` is transparent in every theme) for `--sd-shadow-control`.
- `kbd` and `sd-kbd` are a filled cap with a bottom edge, not an outlined box.
- `signal-design check`: the `shadows` rule passes the elevation steps and
  `--sd-shadow-control`, and judges a shadow in transition by the value it is
  heading to.
- The App shell and Charts examples no longer set `data-sd-edges` on the
  content box.
