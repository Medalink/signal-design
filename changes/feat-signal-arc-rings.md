### Added
- `sd-arcs`: arc rings, a loader of concentric rings cut into arcs whose motion says what running work is doing. `data-state` is `wait`, `think`, `work`, `search`, `write`, `step`, `parallel`, `progress` or `done`, and a change morphs from one motion into the next. `data-value`, `data-active`, `data-lines` (1 to 6), `data-cuts` (1 to 8), `data-paused` and `data-tone` tune it; `sd-arcs-sm` and `sd-arcs-lg` set the size. `init()` mounts `[data-sd-arcs]`; `mountArcs(host)` mounts one host. The engine reads the attributes and writes none.
- `Arcs` for React, with `arcs.<state>` labels for its accessible name.
- The "Arc rings" library page under Components, Status.
