### Added
- `sd-globe`: opt-in control-room layers. `atmosphere` draws Earth as seen
  from orbit: a corona and limb light in `rimTone` around a smoothly shaded
  ocean, land as an organic stipple with lit shorelines, and halos that bloom
  like city lights. `backside` shows the far side faintly through the sphere,
  `coast` lights shorelines alone, and `rings` draws geodesic circles on the
  surface with optional `pulse`, `dashed` and `halo`. Arcs take
  `style: "mesh"` (a fine constellation line) or `style: "stream"` (a river of
  particles in three lanes, `particles`, `speed`). Points take
  `size`, `halo` and `showLabel`. `radiusScale`, `spinRate` and
  `autoLabels: false` tune the drawing.
- `sd-globe`: `borders: true` draws Natural Earth 1:50m country borders as
  fine lines, and `cities: true` lights the 640 most populous places, the
  largest metros with a soft bloom on dark themes. Both stay off by default
  and take the sweep tone inside a sweep's band.
  `signal-design/js/globe/borders-50m` and `signal-design/js/globe/cities-50m`
  export the data and their decoders.
- `globe.project(id)`, `globe.projectLatLon(lat, lon)` and `globe.geometry()`
  return CSS pixels for DOM callouts and rings around the sphere, and
  `globe.sweep({ lat, lon, tone, duration, onComplete })` sends a wavefront
  across the sphere that lights the land behind it.
- A "Threat and containment" block on the Globe page.
- A "Security operations" example app (`security.html`): a horsem4n threat
  control room around the enhanced globe, with country borders, city
  lights and a star map behind it, a 24-hour activity dial, a
  dot-matrix shield, one threat to isolate with a containment sweep, regional
  origins, the response sequence, attack vectors and notable events.
- `signal-design/js/globe/land-50m` exports the new mask: `LAND_RLE` (run
  lengths of the 960x480 grid) and `decodeLand()` (one byte per cell, and an
  error when the runs are cut short or overrun the grid).
  `signal-design/js/globe/land` still exports the 1:110m `LAND` bit string.

### Changed
- `sd-globe` land comes from Natural Earth 1:50m at 0.375 degrees, with the
  largest lakes carved out, instead of 1:110m at 0.75 degrees. Islands such as
  Cuba, Japan and the UK, and seas such as the Great Lakes, the Red Sea and
  the Mediterranean, now show. The flat globe keeps its 0.75 degree dot
  spacing.
- `sd:globe-view` also fires when the canvas resizes or `radiusScale` changes,
  so callouts placed with `project()` stay on their points.

### Fixed
- `sd-globe` spins again: every frame reset the frame clock, so the spin,
  active-arc pulses, ring ripples and stream particles stood still. A globe
  in a collapsed or hidden container no longer throws while drawing, a
  `sweep()` that replaces a running one runs the old `onComplete` once and
  leaves no stray timer, and point labels are 12px.
