### Fixed
- `sd-dialog-head`: the close button is `--sd-hit` (44px) square on a coarse pointer. The 32px rule for the head outranked the touch rule, so a phone got a 32px target.
- `sd-check-bare` with a switch: the switch track is centered in the label. A negative top margin meant for a switch beside text pinned the track to the top of the 44px touch target, 13px above the text next to it.
