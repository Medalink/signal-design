### Added

- `renderScene(root, { scene, fields, layers, camera })`: draws the `start`,
  `game`, `brb` or `end` stream scene by name, so an app can render a scene
  without the showcase page. It starts the scene's rain and draws its mascot
  itself. Field text only ever becomes text nodes (`\n` breaks a line, `*word*`
  is emphasis), and an unknown scene name throws.
- `SCENE_TABLE`, `SCENE_LAYERS` and `SCENE_FIELDS`: each scene's layers and the
  default text of every field it reads.
- `camera: "hole"` leaves the game scene's camera frame transparent, with no
  rain and no background, marked `data-sd-slot="cam"`. `sceneSlots(root)` (and
  the result's `slots()`) reads each slot's rectangle in the scene's
  1920x1080 units.
- `sd-cam-rain`, `sd-cam-mascot`, `data-camera` and `[data-layer][data-off]`:
  the camera frame's rain and mascot, the camera mode, and a scene layer that
  is left out and hidden. The bar of a `data-clear` scene is transparent.

### Changed

- The stream showcase and the stream setup page draw their scenes and read
  their layer and field table from the library instead of their own copies.
