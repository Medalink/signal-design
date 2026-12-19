### Fixed
- `fps`: the frame loop stops as soon as its last subscriber unsubscribes, and
  no longer takes one more 1 s sample after the last `data-sd-fps` counter
  leaves the page (#101).
