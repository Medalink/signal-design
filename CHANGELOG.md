# Changelog

## Unreleased

## 1.5.131 (2026-12-31)

### Fixed
- `decorLevel` / voice decor: a voice row no longer drops a reading when the next frame comes more than 250 ms after it.
- Voice decor: a row that wakes twice before it draws, such as one switched to `voice` and paused at once, no longer writes the time it slept twice.

## 1.5.130 (2026-12-31)

### Fixed
- A voice group's talker marker (`data-sd-talker`, `sd:talker`) now rises and
  clears on time down to 5 frames a second; before, each frame counted at most
  50 ms, so below 20 frames a second it lingered (a page stalled for 4 s moved
  it 50 ms; it now moves it 0.2 s).

## 1.5.129 (2026-12-29)

### Changed
- Update playwright from 1.66.0 to 1.66.1 again: the art showcase page now loads in its WebKit (#102).

## 1.5.128 (2026-12-29)

### Changed
- Return playwright from 1.66.1 to 1.66.0: the WebKit build 1.66.1 ships (revision 2413) lays out the art page about 65 times slower, so the page never finishes loading in the lab.

## 1.5.127 (2026-12-29)

### Changed
- Update vite from 8.4.3 to 8.4.5
- Update playwright from 1.66.0 to 1.66.1
- Update @capsizecss/core from 4.1.3 to 4.1.4

## 1.5.126 (2026-12-27)

### Fixed
- `.sd-sheet-bottom` caps at `--sheet-max` with its documented default of `85dvh` again (1.5.125 raised it to `88dvh`), still no taller than `--sd-view-height`.

## 1.5.125 (2026-12-27)

### Changed
- `.sd-sheet`, `.sd-sheet-left`, `.sd-sheet-bottom` and `.sd-shell[data-phone-nav="bottom"] > .sd-rail` use `--sd-safe-top` / `--sd-safe-bottom`; `.sd-sheet[open]` uses flex column layout so `.sd-dialog-body` scrolls cleanly without clipping, and `.sd-sheet-bottom` caps at `min(var(--sheet-max, 88dvh), var(--sd-view-height, 100dvh))`.
- Under `@media (pointer: coarse)`, interactive controls set `touch-action: manipulation`, and `.sd-toolbar` enables smooth horizontal touch scrolling with `overscroll-behavior-x: contain` and comfortable padding.

### Added
- `--sd-safe-top`, `--sd-safe-bottom`, `--sd-safe-left` and `--sd-safe-right` CSS tokens on `:root` wrapping `env(safe-area-inset-*, 0px)`.
- `sd-dialog-mobile-full` (and `mobileFull` on React `Dialog`) for full-screen mobile dialogs below `48rem` with safe-area padding and a scrolling `sd-dialog-body`.
- `sd-bottom-nav`, `sd-bottom-nav-item`, `sd-stepper` (`-bottom`, `-btn`, `-trigger`, `-label`, `-title`, `-meta`), `sd-picker-grid` and `sd-picker-cell`, with React 19 exports `BottomNav`, `BottomNavItem`, `StepBar`, `StepButton`, `StepTrigger`, `PickerGrid` and `PickerCell`.

## 1.5.124 (2026-12-25)

### Added
- Silk dye studio example app (`showcase/silk-dye.html`): a full-bleed 3D studio table for dyeing silk in four phases (Prep, Apply, Dry, Unfold) with a bottom status bar in cells. Habotai and four other weaves from 1 to 10 momme, Dharma acid, Procion MX, Jacquard Silk Colors and Dye-Na-Flow lines plus custom dyes, seven applicators, folds with bleed between touching layers, flip, cuts, drying with gravity on a rod, a swatch calibration solver and a recipe with PNG export. WebGL2 with a flat 2D view where the browser draws 3D in software.
- Fold the silk again and again (half across, half lengthwise, diagonal, a 3-panel pleat or a drawn crease, ten folds and more), dye through every layer, then unfold one fold at a time or all at once. The Dry preview (P) keeps an unfolded view of the dried result beside the table in every phase, with the crease lines and a mark on each layer the next drop will reach.
- `sd-studio`: a full-bleed canvas workbench. A bar with phase tabs and actions (`sd-studio-bar`, `sd-studio-phases`, `sd-studio-actions`), a stage (`sd-studio-stage`, `sd-studio-canvas`, `sd-studio-overlay`, `sd-studio-hud`, `sd-studio-tools`, `sd-studio-notice`), a preview pane that opens beside it with `data-preview="true"` and stacks below on phones (`sd-studio-preview`), a dock of phase controls (`sd-studio-dock`, `sd-studio-panel`) and a bottom status bar in cells that wraps on narrow windows. Dock helpers lay out controls (`sd-studio-fields`, `sd-studio-pair`, `sd-studio-row`, `sd-studio-select-grow`, `sd-studio-switches`, `sd-studio-params`, `sd-studio-hint`) and show values (`sd-studio-readout`, `sd-studio-result`, `sd-studio-profiles`, `sd-studio-table` with `sd-studio-num` cells). On phones the notice sits above the camera tools, and in a Windows contrast theme swatches keep their colors and the HUD and notice take a system outline. The studio fills the visible viewport, and `--sd-studio-height` and `--sd-studio-min-height` bound a studio that does not fill the window. The Silk dye studio is built from it with no styles of its own.
- `sd-swatch-rack` of `sd-swatch` color buttons (`--who`, `aria-pressed`, 44px on touch), `sd-swatch-chip` and `sd-swatch-active` to name the chosen color, and `sd-color-input` for a native color input on the field fill.

## 1.5.123 (2026-12-24)

### Added
- Game section (`showcase/pages.js`): twelve library pages documenting live HUD rules (surface plates vs opaque tooltips and windows, six-hue kind tokens via `data-resource`, `data-reaction`, `data-rarity` and `data-school`, and tokenised impact motion roles under `.sd-game`).
- Game CSS and JS components (`src/components/game-*.css`): bars (`sd-game-bar`), action bars (`sd-game-actionbar`, `sd-game-slot`), unit frames and centre cluster (`sd-game-unit`, `sd-game-cluster`), party, raid, boss and nameplates (`sd-game-party`, `sd-game-raid`, `sd-game-boss`, `sd-game-nameplates`), auras and casts (`sd-game-auras`, `sd-game-aura`, `sd-game-cast`), combat feedback (`sd-game-float-layer`, `sd-game-alert-layer`, `sd-game-vignette`, `sd-game-pips`), maps and quest tracker (`sd-game-minimap`, `sd-game-compass`, `sd-game-worldmap`, `sd-game-tracker`), chat, logs and meters (`sd-game-chat`, `sd-game-log`, `sd-game-feed`, `sd-game-meter`, `sd-game-threat`, `sd-game-score`), items and inventory (`sd-game-item`), character sheet and talents (`sd-game-sheet`, `sd-game-xp`), and menus, settings and overlays (`sd-game-menu-list`, `sd-game-window`, `sd-game-plate`, `sd-game-tooltip`). Homed `.sd-game-window` elements (`data-sd-game-home`, `data-sd-game-lane`) unfold from their HUD element into start/end lanes, hide their home (`data-sd-game-home-open`), replace other windows in the same lane and fold back on close; `--sd-game-motion-travel` (360ms) extends the game motion roles. Tooltips inside lane windows open outside toward the centre, level with their anchor.
- Cross-window gear, talents, map and settings interactions: `renderEquipPreview`, `showItemLink`, `clearItemLink`, `flyItem` and `pulseSlot` link items to target slots in `accent`, arc swapped items and count changed stats in `accent` over `--sd-game-motion-travel` (instant under reduced motion); `computeSpendPlan` previews talent paths in `accent` or `warning` with rank cost and learns steps 170ms apart (interruptible by Reset); `minimap.getView()` feeds `worldMap.travelFrom()`, selected map pins draw routes on `--sd-motion-enter` in `accent`, overlapping labels thin out by priority, the Track bar sits beside the map and tracked pins show live distance through `renderTracker`; `mountSettings` applies live (`live: true`) with `data-action="reset-settings"` restoring defaults.
- `signal-design/game` optional module and prebuilt `dist/game.js` bundle (`./dist/game.js` export with TypeScript declarations) providing idempotent `render*` writers, procedural icon and terrain generators, and opt-in `init*`/`mount*` listeners.
- Raid encounter example app (`showcase/game.html`): full live HUD over a procedural arena driven by a seeded fight simulator.
- Ten living HUD parts in `signal-design/game`, each with its own example page: `createAbilityDrops`, `createEnemyFire`, `createAttackShapes` (with `attackCovers`), `createGroupPools`, `createCastStar`, `createEffectOrbits`, `createLivingMap`, `createItemCrystals`, `createPoolMenu` and `createExperienceRings`. Each draws the state passed to `render(state, now)`, takes its colors from Signal's tokens, holds still with reduced motion and returns `null` without WebGL2. All of them share one GPU context.
- `createLivingGround` in `signal-design/game`: health as a living pool on the ground, with damage, shield and charges. `state.danger` from 0 to 1 sets how much red closes in around it, and 0 leaves the red out.
- Every living part in `signal-design/game` returns `null` when the browser would draw WebGL2 in software, so a page shows its fallback instead of freezing.

### Fixed
- Defense feed (`showcase/defense-graph.js`, `showcase/defense-feed.js`): guarded packet travel, packet expiration, and halo decay against zero motion token durations so the 3D scene keeps turning and flashes targets at once; kept packets on the longest contiguous hop chain ending nearest the hub when a middle node is missing; and required an IPv6 address (at least two colons) before stripping a `%` zone suffix so values like `8.8.8.8:53%junk` stay plain host names instead of counting as inbound public addresses.
- `sd-progress`, `sd-meter`, flow stage lines and the game loot timer read `--value` from their element again. The game bars registered `--value` as a non-inheriting property, so a fill drawn in `::before` or `::after` saw 0 instead of the value set on its host; it now inherits as it did before.

## 1.5.122 (2026-12-22)

### Added
- Defense feed shows live events, telemetry, checks and ruleset docs around a fixed network map. Connect server-sent events, WebSocket, NDJSON or a polled JSON array, or explore the sample feed. Includes a dependency-free stdin-to-SSE bridge example with replay backpressure, bounded line reading, origin and host checks, and optional token auth.

## 1.5.121 (2026-12-19)

### Fixed
- `fps`: the frame loop stops as soon as its last subscriber unsubscribes, and
  no longer takes one more 1 s sample after the last `data-sd-fps` counter
  leaves the page (#101).

## 1.5.120 (2026-12-18)

### Changed
- `sd-globe` land comes from Natural Earth 1:50m at 0.375 degrees, with the
  largest lakes carved out, instead of 1:110m at 0.75 degrees. Islands such as
  Cuba, Japan and the UK, and seas such as the Great Lakes, the Red Sea and
  the Mediterranean, now show. The flat globe keeps its 0.75 degree dot
  spacing.
- `sd:globe-view` also fires when the canvas resizes or `radiusScale` changes,
  so callouts placed with `project()` stay on their points.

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

### Fixed
- `sd-globe` spins again: every frame reset the frame clock, so the spin,
  active-arc pulses, ring ripples and stream particles stood still. A globe
  in a collapsed or hidden container no longer throws while drawing, a
  `sweep()` that replaces a running one runs the old `onComplete` once and
  leaves no stray timer, and point labels are 12px.

## 1.5.119 (2026-12-18)

### Added
- Zoom and pan an `sd-pinmap` with the wheel, buttons or keyboard. Keep the selected spot's details in a sticky `sd-pinmap-aside` next to the map.
- Show formatted text and images in Signal tooltips with `data-sd-tip-for`, pointing to a template or hidden element.

## 1.5.118 (2026-12-18)

### Added
- `sd-pinmap` overlays selectable points and status regions on a responsive image. Calibrate positions and sizes with pointer or keyboard and save percentage coordinates from `sd:pinmap-change`.

## 1.5.117 (2026-12-17)

### Fixed
- Atlas searches unread passages in the background and shows a partial count until the read finishes. Set `completeSearch: false` to search only text already loaded.

## 1.5.116 (2026-12-17)

### Fixed
- Atlas pickers grow to fit translated choices and show an ellipsis when space runs out. The Reader link column follows its heading, and long labels stay clear of nearby controls and counts.

## 1.5.115 (2026-12-17)

### Added
- Atlas accepts a final `{ status: string }` from `resolveText` for a passage without text. The message follows the interface direction and stays out of search and highlights.

### Fixed
- Atlas isolates references, section and chapter titles and each end of a link heading. Labels follow their own first strong character even when passage text reads in the other direction.
- `sd-atlas` Shelf now draws 14px link counts inside their blocks, clear of labels and the selected passage. In crowded blocks, counts cover as few passage ticks as possible and disappear only when there is no room.

## 1.5.114 (2026-12-17)

### Added
- Set `data-fill` on Atlas to fit a height-constrained parent and scroll the reading panel independently. Short explorers scroll internally so the drawing stays usable.
- Atlas follows right-to-left interfaces and keeps passage direction independent through `dir` on a section or the spec. Status messages follow the interface, while canvas labels place punctuation according to their own text direction.
- Listen for `sd:atlas-settle` or React `onSettle`, or await `whenSettled()` for a completed drawing including visible text. Drawing failures reject pending waits.
- Translate Atlas controls, accessible names, announcements and diagrams with `strings` and format numbers with `locale`. The `atlasStrings` export lists the English defaults. Change language in place with `setLanguage({ strings, locale })` or React props. The selection, camera, filters and loaded text stay in place.

### Fixed
- Pending text reads release the previous explorer and its canvases on destruction or replacement of the corpus.
- Embedded Atlas controls leave space at the edges for keyboard focus outlines and letters that extend beyond their labels.
- In short embedded explorers, the legend, groups and selected passage scroll with the explorer.
- A call to `whenSettled()` during Reader scrolling waits for the new position to draw.
- Atlas keeps the search label and result count on one line so typing leaves the drawing in place. Long counts end in an ellipsis. Hover or listen to the status for the full count.
- Atlas settle times include the wait for lazy passages that match the current search.
- Reader, Wall and Heat wait only for passage bodies in view. Headings and spacing alone no longer hold up a drawing.
- Atlas retries failed passage reads on a later visit or search without repeatedly requesting visible text. A resolver that throws follows the same retry rules as a rejected promise.
- A blank or whitespace-only search leaves the drawing unchanged and clears the result count.
- The reader shows up to three rows of marks for the strongest links. Its full link count opens the ranked passage list.
- Atlas keeps screen reader labels inside the scrolling reading panel so they cannot add blank space below the explorer.

## 1.5.113 (2026-12-17)

### Fixed
- Atlas reader passage buttons now use the visible number, reference and passage text as their accessible name, including when the text loads later.
- The ten single-view Atlas showcase pages reserve the explorer's height before it mounts, so the page no longer shifts while fonts load.

## 1.5.112 (2026-12-17)

### Changed
- Watcher's default status bar shows running containers, CPU load, health alerts and free WSL memory in the Control Plane layout.

### Added
- Explore books and manuscripts with `sd-atlas` from `signal-design/atlas` and React `Atlas`. Zoom from the text wall into a passage, follow ranked connections and keep the same selection, filters and search across views. Supply labelled links or typed columns for large collections.

## 1.5.111 (2026-12-17)

### Changed
- Watcher shows the Control Plane status bar by default and keeps your saved choice.

### Added
- Inspect CPU, memory, frame rate and process details in the desktop title bar with `sd-titlebar-telemetry` or React's `TitlebarTelemetry`.

### Fixed
- Watcher's title bar and rail use the same geometric mark. The title bar centers the icon beside the app name.

## 1.5.110 (2026-12-17)

### Changed
- React Titlebar is a div so its Window region role is valid

## 1.5.109 (2026-12-17)

### Changed
- The App Shell now fills the window edge to edge by default. Its navigation bar and dock sit one tone below the content, and the rail keeps a plain background. Existing `data-joined` markup still works.

### Added
- Frameless desktop apps can put menus and commands beside the brand in the draggable title bar. React 19 now includes `Titlebar` and `WindowControls`. Use `desktopOnly` in React or `data-desktop-only hidden` in HTML to hide the bar in browser tabs.

## 1.5.108 (2026-12-15)

### Changed
- Update vite from 8.4.0 to 8.4.1
- Update playwright from 1.65.1 to 1.65.2
- Update chart.js from 4.6.2 to 4.6.3
- Update @fontsource/source-code-pro from 5.3.1 to 5.3.2

## 1.5.107 (2026-12-15)

### Added
- Particle lines follow an element's edge, underline, progress, SVG, text, silhouette or arc rings. Use `data-sd-particles="hover"` for hover, keyboard focus and touch, or `busy` for loading. The particles scatter around the pointer and gather into the new shape as the data changes.
- The Particle playground under Examples starts with Trail and steady light. Adjust glow, halo, aura and sparks. Switch to Assemble to let particles come to rest, or try Wave and Scatter. Change the chart data, upload a transparent image locally, simulate an export and copy the settings or HTML.
- Arc rings accept `data-sd-particles` in HTML and `particles` in React. The Arc rings playground has a Particles switch. React's `useParticles(ref, options)` adds the same effect to a button or any other element.

## 1.5.106 (2026-12-15)

### Fixed
- Bottom status bars now use the raised cells shown in Control Plane across the shell, React, the examples and the agent guide. The `statusbar` check points out missing `data-cells` and misplaced cells. Existing plain HTML bars keep their styles.

## 1.5.105 (2026-12-15)

### Fixed
- Open recording keeps the layer and recorded step shown on the Sparks dashboard. Use the scrubber to inspect earlier steps, including gaps.

## 1.5.104 (2026-12-15)

### Fixed
- Replay announces each timeline interval once. Tooltips that repeat a control’s aria-label stay visible without adding a second description. Tooltips stay in the surrounding page landmark or dialog, and other descriptions remain in place when the tooltip closes.

## 1.5.103 (2026-12-15)

### Fixed
- Screen reader users can navigate to each device at the same heading level as the model and request history. The results heading keeps its heading role while announcing filter changes.

## 1.5.102 (2026-12-15)

### Fixed
- The Replay timeline keeps all 48 bars visible on narrow screens. Adjacent bars share a selection button when a single bar would be too small to tap.

## 1.5.101 (2026-12-15)

### Added
- Replay can open on the current model and devices. Select a time interval, filter requests by date, or scrub through the queue. Layer recordings remain separate from request totals.

## 1.5.100 (2026-12-15)

### Added
- `sd-replay` shows the model’s layers and expert lattice while Live waits for output. Rotate the model or select a layer before the first token. Sources can offer **Run demo** when idle. The showcase plays a local sample on request.

## 1.5.99 (2026-12-15)

### Changed
- Replay shows the time of the server sample alongside the trace time. The GPU panels can show recent readings, and hardware and model statistics fit together while waiting for output.

## 1.5.98 (2026-12-15)

### Added
- Replay can show server token totals, input reuse, draft acceptance, time to first token and the fullest stream alongside GPU readings. The header labels the server rate when per-token decode times are unavailable.

## 1.5.97 (2026-12-15)

### Added
- Replay’s sample Live feed alternates between GLM and DeepSeek on the Sparks. Open **Compare expert routes** in History to inspect a simulated 40-layer run and see which experts remain after pruning.
- Replay now shows context used and remaining for measured runs. Open Stats for a breakdown of selected experts, parameters, weight storage, serving capacity and GPU activity. The DeepSeek showcase uses sample measurements.

## 1.5.96 (2026-12-14)

### Added
- Replay can follow a live trace. Turn on Live in the player or History, pause to inspect a token and resume at the newest step. Turning Live off disconnects the source and keeps the last visible frame available for playback. The showcase uses simulated tokens.

## 1.5.95 (2026-12-14)

### Fixed
- Replay counts route windows from one while keeping the recorded IDs visible. A change of mode selects a layer in that window. Layers used only by other modes no longer count as missing data.

## 1.5.94 (2026-12-14)

### Fixed
- In Replay’s Follow token view, each expert ID and routing percentage now read as separate values. Screen readers announce when a weight is unavailable.

## 1.5.93 (2026-12-14)

### Changed
- Jump to a turn or run by number in Replay queues of ten or more. Messages stays selected when the next saved turn also has messages. A history source can label a mixed list as results or a file list as recordings.

## 1.5.92 (2026-12-14)

### Fixed
- Replay keeps Settings and Releases at the foot of the navigation rail while the page loads and gives all four destinations equal space on phones.

## 1.5.91 (2026-12-14)

### Added
- Explore recorded model runs by thread or date with `mountReplay`. Rotate the full layer stack, inspect an expert, follow one prediction and scrub saved tokens. The Replay example runs entirely on sample data and shows how gaps and totals-only turns appear.

### Fixed
- The AI file generator reuses shared assets across library pages. If a page stalls, the generator reports its name and retries within the validation time budget.
- The production showcase check reopens a page when all its errors came from a temporary connection failure.
- The overview responds to the first channel tap and composer input while the deploy animation loads. Pause becomes available once the animation is ready.

## 1.5.90 (2026-12-14)

### Fixed
- The React editor’s Restore chapters button wraps below the selection when the row runs out of room on a narrow screen.
- The built Charts page loads its gallery, including live feed controls and formatter examples. The component wall and tree samples support keyboard selection and expansion.
- Menu due dates and reminders, event responses, welcome labels, emoji search and heatgrid details now respond in the examples.
- Chat search now takes you to the matching channel or member. The thread example opens the selected conversation and keeps a separate draft for each thread.
- Host details, mode selection, roster groups, the manuscript controls and the cutout count now respond in the showcase.

## 1.5.89 (2026-12-14)

### Changed
- Opening or closing a detail panel in Control Plane’s Decisions view keeps the rest of the log in place.
- Space groups moving stars and dust on touchscreens and in small backgrounds. Up to twelve bright stars twinkle independently, keeping the sky at twenty animations or fewer in every region.

### Fixed
- Find in document now reports zero matches on an empty document and keeps the editor open.
- The React demos now apply and remember theme and font choices in the showcase bar. Selecting a chapter in the resizable editor updates the manuscript panel.

## 1.5.88 (2026-12-14)

### Changed
- Space gives the brightest stars fine white rays and individual bursts of light on black. Adjust Glow and Rays independently while foreground dust drifts past the stars.
- Full sky fills the browser window on phones without native fullscreen support. Tap the sky to return to the controls.

## 1.5.87 (2026-12-14)

### Fixed
- Space now drifts visibly from the first second on phone screens, including in the home catalog. Adjust Sky drift to control how far stars and foreground dust move.

## 1.5.86 (2026-12-14)

### Added
- `signal-design/space` draws a scalable star map on black with separate controls for bright and faint stars, dust, galaxies, twinkle and parallax.

### Fixed
- The React editor’s @Jane mention links to the Marks manuscript again. Following the link focuses the manuscript and keeps the editor open.

## 1.5.85 (2026-12-14)

### Fixed
- Keyboard users can choose a menu item without a competing tooltip reopening as focus returns. Generated listbox and option IDs now stay consistent when palettes open in a different order.
- Control Plane shows the right destinations in repository schedules, respects the latest navigation, and keeps job and batch panels usable when work finishes. Work and Storage handle enrolling a new machine and undoing enrollment while its details are open.
- Repaired broken gallery links, wired up the account, billing, job and speaker demos, and added feedback when a call cannot enter full screen or a prediction arrives too late. The countdown now offers Pause only while running.

## 1.5.84 (2026-12-13)

### Changed
- Look up every editable subject in `ART`, including Ghost, the other characters and drawings registered through `defineArt`. Use `ART_SETS` to list them by group.

### Fixed
- Switching drawings in the same visible player keeps the busy animation running. Offscreen drawings stay still.

### Removed
- The separate Ghost imports, React components and browser bundle have moved to [Signal Art](src/js/art/README.md#moving-an-existing-ghost-integration). Choose `"ghost"` with `mountArt`, `mountArtEditor`, `Art` or `ArtEditor`. Existing IDs, tints and compact codes still work.

## 1.5.83 (2026-12-13)

### Changed
- The [Art editor](https://medalink.github.io/signal-design/lib-art.html#art-editor) includes Ghost, every built-in illustration and an example drawing supplied by the page. Choose a subject and ID to customize it, preview reactions and copy its settings or player code.
- Old Ghost editor links open Art with Ghost selected. The catalog remembers separate looks for each subject and ID and reads earlier saved appearances.

## 1.5.82 (2026-12-13)

### Changed
- `signal-design/art` and `dist/art.js` now include ID-based avatars, compact appearance codes, motion, expressions and the full editor for every subject. Supply a subject and ID to edit a single record without showing its ID or any export controls. Choose Ghost just like any other character.
- `defineArt` accepts a custom outline with optional front and back paths. It joins the same picker, player and SVG export as the built-in subjects.
- Reset clears customization for the ID on screen. Revert brings back the last saved ID and appearance together.

## 1.5.81 (2026-12-13)

### Changed
- Flower, Waves, Moon, Sun, Grass and Squirrel have more natural outlines at
  chat size and in the Art editor. The shared Whisper controls still adjust
  their faces, movements, accessories and reactions.

### Fixed
- Tauri windows can start Signal without event-listener permission. Custom title bars follow window resizes through the WebView and keep the last known maximize state if the window cannot report it.

## 1.5.80 (2026-12-13)

### Fixed
- `signal-design check --a11y` runs its accessibility audit on pages whose Content Security Policy blocks inline scripts.
- Ghosts now accept every Signal theme and use the ID’s defaults for unknown saved features. Use `parseGhostTint` to read a saved appearance and `resolveGhostTheme` to select the matching drawing.
- Offscreen ghosts wait to animate. Pausing a preview holds its position and resuming continues the same drift. Unrecognized moods no longer interrupt playback.
- When a message changes a ghost’s resting face mid-reaction, the new face appears as its color fades and the last particles finish moving.

## 1.5.79 (2026-12-13)

### Fixed
- Ghosts and mascots now return to the same resting face after a blink, even when you switch characters or moods.

## 1.5.78 (2026-12-13)

### Fixed
- The ghost editor keeps persona names together in narrow settings panels and avoids repeated layout work when changing a ghost’s appearance.
- Changing a number formatter keeps the active slider focused. Pausing the preview dims unavailable reactions, and Adjust now names every field it expands.
- A ghost returning from an emoji reaction reveals its latest resting expression.

## 1.5.77 (2026-12-13)

### Changed
- All four mascots, 15 technology drawings and 16 nature drawings have their own scalable outlines and use Whisper’s ghost player for faces, movement and reactions. Existing art markup and scene names still work.

### Added
- The Art page opens the shared ghost editor for every subject. Save a look per subject, try it at chat size, copy live code or download a still SVG.
- Use `mountArt`, `mountArtEditor`, `artDefaults` and `artDataUri` from `signal-design/art`, or `Art` and `ArtEditor` from `signal-design/react`.

## 1.5.76 (2026-12-13)

### Added
- Customize any ID’s living ghost in the [ghost editor](https://medalink.github.io/signal-design/lib-ghosts.html#ghost-editor). Edit the face, feet, arms, accessories, color, persona and motion, preview reactions and export the look. Embed it with `mountGhostEditor` from `signal-design/ghost` or `GhostEditor` from `signal-design/react`.

## 1.5.75 (2026-12-13)

### Changed
- The Device frames gallery shows the Garden Club conversation from Chat. Send a message in the phone, play the exchange on the laptop, or compare the same channel across screen sizes.

### Added
- `signal-design/ghost` draws the same ghost for any stable ID as a standalone SVG, an image or a live avatar. The React `Ghost` component shares its expressions, emoji reactions, presence and motion settings.
- The release archive includes `dist/ghost.js` for pages that load ghosts without a bundler.

### Fixed
- Opening the ASCII gallery on a fresh showcase dev server no longer reloads
  other pages. The performance runner discards interrupted measurements and
  retries the affected page in a fresh browser context.

## 1.5.74 (2026-12-13)

### Added
- Frame screenshots, recordings and live HTML with `sd-device` and group multiple screen sizes with `sd-device-spread`. React apps can import `DevicePhone`, `DeviceTablet`, `DeviceLaptop`, `DeviceBrowser` and `DeviceSpread` from `signal-design/react`.

### Fixed
- `signal-design check` skips empty radius values on video sources when the browser returns no computed styles for them.

## 1.5.73 (2026-12-12)

### Added
- `mountSalesTrend` compares new and existing users, revenue, acquisition and operating costs, and ROI by period. Select a period by touch, mouse or keyboard, or open the data table for exact amounts, margin and cost per new user.

### Fixed
- The Stats example keeps container names in view while scrolling through metrics. Sort arrows have room before a column is selected, and narrow stat grids fit two readings per row.
- Notes keep inline code and countdown values in the sentence, including inside a narrow disclosure.

## 1.5.72 (2026-12-12)

### Changed
- The catalog shows more components on phones. Filters, search and the docs menu leave more room for results in landscape.
- The API reference keeps the member, default and description together on phones. Wider screens retain the four columns.
- Heat grids, host details, voice messages and market rows adapt to narrow panels. Touch controls have more room, including comment markers and heat grid cells.

### Fixed
- Tapping the docs filter, category tabs or a section keeps the drawer open. Matching links stay in reach when the keyboard takes up most of the screen.
- Rotating a phone with navigation open restores access to the page in both HTML and React shells. Short screens can scroll the whole rail.
- The examples, component previews and setup controls fit narrow screens without shrinking the text.

## 1.5.71 (2026-12-12)

### Fixed
- The component docs link back to the catalog group on phones and keep every mention visible in the Composer preview.
- Slide decks keep keyboard focus on the visible slide when you press an arrow key immediately after Tab.

## 1.5.70 (2026-12-12)

### Changed
- The showcase opens on a catalog of live components. Filter by group or switch to an alphabetical list. Links keep the chosen view.
- Search accepts class names with or without a leading dot. Component breadcrumbs return to the matching catalog group.
- The reference links directly to demos and offers copyable HTML, JavaScript and React examples at full and phone widths. Try project tabs, pagination, form validation, filters, text formatting and a silent voice-note timeline in place.
- Buttons and segmented controls use medium labels. Pressed buttons show their selection, and busy buttons keep their labels and dimensions.
- Hover changes a link’s color or a control’s fill while the text stays still. The reference compares hover with keyboard focus and keeps progress labels opt-in.
- The catalog wave can be paused and respects reduced motion. Heat grid groups sit together alongside Hosts, and Flow jobs stand out against their dotted board.
- Checkmarks, switch thumbs, tab markers, picker lists, reactions and chart values now move with their controls. Try the weekly chart at normal or quarter speed in Layout.
- Changing the catalog group or view brings the new results into place. Sort the tables in the catalog and Stats guide by selecting a column heading.

### Fixed
- Scrolling away from the Machine example preserves its size and queue. Playback pauses when reduced motion turns on.
- Schedule rows share a gutter with the axis and use softer time block edges. Narrow layouts give each driver a full-width track.
- Tapping the bottom of a component name in the catalog list opens that component. Adjacent links keep separate touch targets.
- Turning on reduced motion settles active transitions and stops the timing replay.
- Text fields and the message composer show a visible keyboard focus ring. Arrow keys switch between preview and code in the reference.
- The command palette and combobox identify the active option to screen readers. Field examples describe the current hint or error.
- Short chips keep their touch targets, slide controls fit narrow phones and selected event replies stay legible in Paper.
- A busy button keeps its indicator under the pointer. Hovered status labels, event replies and counts keep their contrast, and reduced motion skips press travel and animation delays.
- Segments and icon toggles show selection with fill alone. The outline follows keyboard focus. Frozen diagram nodes keep their dashed status mark and show a separate focus ring.
- The slide deck guide explains the full-screen toggle and keeps its instructions in place as fonts load.
- Direct links to examples and reference sections land below the toolbar. Page transitions start consistently and stream alerts use the same entrance timing as other layers.
- Radio choices keep a focus outline when navigating with arrow keys in WebKit. Save and Cancel in the Rules guide now update or restore the example setting.

## 1.5.69 (2026-12-11)

### Fixed
- A conversation feed no longer throws a `ResizeObserver` TypeError when text
  is added straight under a `data-sd-follow` feed, such as when the showcase home switches
  channels.

## 1.5.68 (2026-12-11)

### Changed
- The stream showcase and the stream setup page draw their scenes and read
  their layer and field table from the library instead of their own copies.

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

## 1.5.67 (2026-12-10)

### Fixed
- `sd-deck`: a slide out of view that takes the focus, as Tab onto the next
  slide does in Chromium, now scrolls into view, so the count, the progress
  bar and `aria-current` follow the focus (#96).

## 1.5.66 (2026-12-10)

### Added
- Control plane example: a Flow page that opens the example, a board of the
  whole continuous flow with live work on it and a Devices lens that shows every
  device at once, and a Network page that maps a home network. Both run on
  invented data. The board, node, port and cable parts they use live in the
  showcase only.

### Fixed
- `sd-deck`: a slide no longer shows a focus ring around its whole content
  after a click or a link put the focus on it and a key, a button or a link
  then moved the deck. The ring shows on a slide reached with Tab and follows
  the deck's keys from there. The script writes `data-focus="moved"` on a
  slide that took the focus any other way.

## 1.5.65 (2026-12-10)

### Added
- Charts: `--sd-chart-text-scale` multiplies the size of the text a chart draws
  (ticks, legend, tooltip, marker and bar labels), so a chart on a large screen
  stays readable. A deck with `data-scale` sets it for the charts on its slides.
  A value under 1 counts as 1.
- `sd-deck`: `data-fill` on a slide gives the height left under its heading to
  the block marked `sd-slide-fill`, and a chart in that block fills it.
  `sd-slide-backdrop` is a layer behind a slide's content, for a canvas or a
  picture.
- `sd-deck`: `data-scale` on the deck grows type, space and the measure with
  the deck past 1280 by 720, so a slide fills a large screen. `--deck-scale` is
  the ratio, for a length of your own. Nothing shrinks under that size.
- `sd-deck`: `data-enter` on the deck makes the blocks of a slide rise in after
  a key or a button. The script writes `data-arrived` on that slide.
- `sd-deck`: F toggles full screen in a deck with a `data-sd-deck-full` button.
- `sd-token`: `data-state="weighted"` fills a token as strongly as its `--w`
  from 0 to 1, and `aria-current="true"` marks the one token those weights are
  read from, so a strip can show how much one token draws on the others.

## 1.5.64 (2026-12-10)

### Changed
- `sd-deck`: the keyboard reaches a slide through `tabindex="0"` on each
  `sd-slide` instead of on `sd-deck-slides`, so a slide taller than the deck
  scrolls with the arrow keys. When the deck moves and the focus was in the
  slide that left, the focus goes to the slide that arrived.

### Added
- `sd-net` + `mountNet(root, { layers, seed, weights })`: a layered network
  of weights, a square per unit and a line per weight, heavier the larger the
  weight and dashed when it is negative. `pass()` lights the layers first to
  last; `set()`, `clear()` and `destroy()`; `sd-net-ends` for a caption.

### Fixed
- `sd-deck`: a slide now holds its positioned content, so a visually hidden
  label inside a slide no longer widens the page, and the deck's column no
  longer grows past its container.
- `sd-deck`: an address that cannot be decoded no longer stops `init()`. On a
  `data-sd-deck="page"` deck, an address that names an element inside a slide
  opens that slide and is kept, and an address that names no slide is left
  alone until the deck moves.
- `sd-deck`: a count, a `data-sd-deck-go` button and a `data-sd-deck-full`
  button outside the deck that name it with `aria-controls` now get their
  text, their disabled end and `aria-pressed`.
- `sd-deck`: Page Down, Page Up and Space scroll a slide taller than the deck
  before they change slide, a focused part that scrolls sideways inside a
  slide keeps the arrow keys, and a deck inside a dialog or popover takes its
  keys.
- `goToSlide()`: a slide whose id is a name on `Object.prototype`, such as
  `constructor`, opens by id.
- `mountNet()`: the promise of a `pass()` that `clear()`, `set()`,
  `destroy()` or another `pass()` cut short now resolves instead of staying
  pending, and a weight that is not a number is drawn from the seed instead of
  as `NaN`.

## 1.5.63 (2026-12-10)

### Added
- `sd-deck`: a slide deck. `data-sd-deck` on the deck, `sd-deck-slides` >
  `sd-slide` for the slides and an optional `sd-deck-bar` with
  `data-sd-deck-go="first|prev|next|last"` buttons, a `data-sd-deck-count` and
  an `sd-progress`. The arrow keys, Page Up/Down, Space, Home and End, a swipe
  and a link to a slide's id all move it; `data-sd-deck="page"` keeps the
  slide in the address. `goToSlide(deck, to)`, `initDeck()` and the `sd:deck`
  event; labels `deck.count` and `deck.slide`.
- `sd-token-strip` > `sd-token`: a line of text cut into the tokens a language
  model reads. `data-id` prints a token's number under it and
  `data-state="next"` marks a token not written yet. CSS only.

## 1.5.62 (2026-12-10)

### Fixed
- Living tables: the fold tiers are CSS now, a container query on `.sd-living-table` with each cell placed by its own `data-fold`, and `mountLivingTable()` adds the behavior, roles and folded labels. Markup whose folding cells carry `data-fold` lays out before the mount as it does after, so the table and the page below it no longer jump when the script runs (the showcase's layout shift at 768px drops from 0.225 to 0.018). The mount no longer writes the `--sd-living-*-tracks` and `--sd-living-*-area` inline properties, and the layout no longer needs subgrid (Chromium 105+, Safari 16+, Firefox 121+). A folded label comes from the header at mount, so a label that wraps its cell still moves the table a little unless the cell carries `data-label`. Closes #95.

## 1.5.61 (2026-12-10)

### Fixed
- `signal-design check` waits for a slot in the machine's build queue when `fleet` is on the PATH and no `fleet slot` above it holds one; elsewhere it runs as before. `SIGNAL_DESIGN_IN_SLOT=1` runs it without the queue.

## 1.5.60 (2026-12-10)

### Fixed
- `PopoverContent`: a panel a user re-opens right after closing opens again. Before, the close's late `toggle` report forced the state closed and the re-opened panel never appeared.
- `PopoverContent` now follows a close as soon as the browser asks for it in `beforetoggle`, so a render inside the unreported window cannot act on stale state; a parent that refuses the close still gets the panel put back when the `toggle` arrives.
- `Geist Fallback` has a face for each weight Signal sets: 400 and 500 on Arial, sized to Geist at that weight, and 600 on Arial Bold. Medium labels, buttons and tabs and semibold headings no longer set 2 to 5% narrower until Geist arrives, so their lines stop rewrapping when it does.
- `data-sd-autogrow`: a textarea that `init()` meets with no width (hidden, or while its layout is changing) waits for one, and grows again when its width changes. Before, it took the height of its placeholder wrapped one letter per line, up to its `max-height`.
- `signal-design check`: the shift rule sets text without hinting, as desktop Chrome does. Headless Chromium's full hinting moved each glyph of a system fallback font to the pixel grid, so a matched fallback still measured 4 to 8% off at some sizes.

## 1.5.59 (2026-12-10)

### Changed
- `sd-cutout` takes the proportions of the checkbox card it came from. The
  mark is 1.5em (rounded up to an even pixel), so the cut scales with the
  part's text; `--cutout-size` still sets another size. The gap is a sixth
  of the mark (was a quarter; 3px at least), which makes the cut's radius
  16px around a 24px mark, and the curve back to each edge of a `round` cut
  is exactly 0.414 of that radius.
- A chosen cut `sd-option` keeps Signal's 2px `accent` edge and the edge
  follows the cut (was a 1px line). Its other three corners take
  `--sd-radius-control`.
- `sd-cutout-check` is filled `accent` when it is on (was `primary`) and
  its tick is five sixths of the mark.

## 1.5.58 (2026-12-10)

### Fixed
- `PopoverContent`: a panel closed by Escape or a click outside stays closed when its parent renders again before the browser's `toggle` event arrives. Before, that render opened it again, and the browser merged the close and the reopen into one `toggle` that kept it open.

## 1.5.57 (2026-12-10)

### Changed
- A `round` cut is half a circle around the mark with a tight curve out to
  each edge (`--cutout-round` defaults to 0.414 of the cut's radius, was two
  thirds).
- A see-through mark shows the part's fill behind it, in every engine.

### Fixed
- `sd-cutout` draws crisp at any position and in every engine. The part now
  paints as an ordinary box, so its straight edges, borders and text snap to
  the pixel grid like any other part, and only the corner is clipped out,
  anti-aliased. Before, Chromium drew the whole outline with `border-shape`,
  which smeared 1px lines over two pixels when the part sat between pixels.
- The border along a cut is an even 1px band in the part's own border color,
  on an option, button, chip, pill, note, callout and poll option.
- A cut part keeps its shadow in Safari, and a cut dialog or
  popover keeps its shadow everywhere; the shadow stops at the cut.

### Removed
- `--cutout-corner` and `sd-cutout-fill`: the part's own `border-radius`
  rounds its other corners, and every child is clipped at the cut.

## 1.5.56 (2026-12-10)

### Changed
- `sd-cutout` takes its spacing from the mark: the gap is a quarter of
  `--cutout-size` (3px at least), a square mark sits flush in the part's
  corner, and every curve lands on a whole pixel, so the cut's edge and a
  border along it draw smooth at 1x. `data-cutout="… out"` hangs a square mark
  half past the edge, and a button, chip or pill keeps its label clear of the
  cut. `--cutout-reach` and `--cutout-reach-block` give how far the cut runs
  along each edge.

### Fixed
- A cut `sd-option` shows its selected edge along the cut in engines without
  `border-shape`, and a cut `sd-composer`, `sd-preview` and `sd-host` keep
  their one edge instead of an outline all round or none.

## 1.5.55 (2026-12-10)

### Added
- `sd-cutout`: a part's corner cut away around a mark that sits in the cut
  (a check, count, status dot, avatar or icon), with a gap all round it.
  `data-cutout` names the corner and `round` for a round mark; every length
  comes from `--cutout-size` and `--cutout-gap`. Chromium draws it with
  `border-shape`, so the part's shadow, border and focus ring follow the cut;
  other engines cut it with `clip-path`. `sd-cutout-check` is a check that
  fills when the part is pressed, checked or selected, and `sd-cutout-fill`
  cuts a child that paints its own fill.

## 1.5.54 (2026-12-10)

### Changed
- The color rule no longer reads stale styles from skipped wall tiles

## 1.5.53 (2026-12-09)

### Changed
- Schedule axis ticks center on their lines again in WebKit

## 1.5.52 (2026-12-09)

### Changed
- Numbers, times, counts and chart labels are set in the text face with tabular figures, not in Source Code Pro. The new token `--sd-font-data` (utility `font-data`) holds that face and follows `data-font`, so a picked text face carries its numbers. Source Code Pro (`--sd-font-mono`, `font-mono`) stays for code, commands, keys and hashes. An app that sets its own numbers with `font-mono` keeps them in mono until it moves them to `font-data tabular-nums`.
- Charts and the globe read their label face from `--sd-font-data`.
- The meter's target tick shows only when `--target` is set.

### Added
- `sd-heatgrid` (library page Heat grid): one square per item, for a crowd that has to stay countable (50 agents over a dozen places). A square takes its color from `data-status` and its brightness from `--v`. The lanes layout (`sd-heatgrid-lanes`, `sd-heatgrid-stage`, `sd-heatgrid-lane`, `sd-heatgrid-pool`) draws every slot of every lane as a square (`data-slot="free"`, `data-slot="closed"`), shows load against a limit with `sd-heatgrid-load`, keeps what waits outside the limit in `sd-heatgrid-wait` and `sd-heatgrid-queue`, keeps the squares of one group together (`sd-heatgrid-set`), lists the groups (`sd-heatgrid-sets`, `sd-heatgrid-entry`), and takes `data-layout="strips"`, `data-color="set"` and `data-lit`. The rows by columns layout (`sd-heatgrid-board`, `sd-heatgrid-cols`, `sd-heatgrid-row`) stacks into a list in a narrow container; a column head can carry `sd-heatgrid-slots` (`data-limit="theoretical"` dashes the free ones) and an `sd-heatmap` strip.
- `sd-hosts` of `sd-host` tiles (library page Hosts and breakouts): one machine or lane each, with `sd-host-head`, `sd-host-name`, `sd-host-role`, `sd-host-line`, `sd-host-note`, `sd-host-load` and `sd-host-heat`; `data-tone`, `data-resting` and `data-alert`; `sd-host-press` when the tile holds its own controls.
- `sd-breakouts` of `sd-breakout` sections: detail that opens under the thing that was pressed, with `sd-breakout-head`, `sd-breakout-title`, `sd-breakout-meta`, `sd-breakout-facts` and `sd-breakout-actions`.
- `sd-meter-row`: a name, an `sd-meter` and its reading on one line; `data-tone` colors the reading like its bar.
- `sd-changes` of `sd-change` rows: a decision log with `sd-change-at`, `sd-change-who`, `sd-change-what` and `sd-change-why`.
- `sd-matrix`: a rule table with one answer per cell; `data-tone` washes a cell.
- `sd-statusbar[data-cells]` with `sd-statusbar-cell` (`data-grow`, `data-hide`), `sd-statusbar-icons`, `sd-statusbar-glyph` and `sd-shares`: a status bar of raised cells, each a small figure and its value.
- `sd-preview` on an `sd-hovercard`: a state report with `sd-preview-head`, `sd-preview-title`, `sd-preview-rows` and `sd-preview-foot`.
- `sd-table[data-stack]` stacks rows on a phone and prints each cell's `data-label`. `sd-row[data-wrap]` wraps a long row title instead of cutting it. `sd-schedule[data-labels="whole"]` never cuts a block label.
- Live states: `data-alert` pings the mark of an `sd-host`, an `sd-row` or an `sd-statusbar-glyph` until the state clears; `sd-flow` takes `data-wrap`, `data-live` and `data-new`.
- Control plane example (`showcase/control-plane.html`): eight pages for a fleet of machines, built only from Signal parts. Every machine, repo, account and number on it is invented.

## 1.5.51 (2026-12-09)

### Fixed
- React `Tooltip`, `HoverCard` and `HoverCardHost` open in their trigger's own
  window: a trigger rendered into a window opened with `window.open` gets its
  tip or card beside it in that window, not in the main one, and Escape, a
  press elsewhere, scrolling and resizing there act on it (#90). An object
  anchor given to `HoverCardHost`'s `show()` can name its window's document as
  `ownerDocument`; a plain rect still opens the card in the main window.

## 1.5.50 (2026-12-09)

### Fixed
- `place()` keeps a popover, menu, tooltip or hover card inside the window it
  is in: it reads the floating element's own viewport, not the main window's,
  so a React `PopoverContent` portalled into a window opened with
  `window.open` no longer opens hundreds of pixels from its trigger (#89).
- React `PopoverContent` follows scroll and resize in its own window, and its
  menu's arrow keys and focus return read that window's focused element.

## 1.5.49 (2026-12-09)

### Added
- `sd-pixelbars`: columns of square pixels, with a y axis in pixels, an x
  axis, a hover guide and a readout slot. The app emits one `<i>` per unit of
  value and a stack can mix series pixel by pixel; a wide column emits a row
  of squares per unit so the bar fills its slot. The CSS owns the pitch, the
  axes and the guide.
- `sd-pie` with `mountPie(root, slices)`: a part-to-whole pie with rounded
  slices and even gaps, shaded by series slot so it follows `data-chart-theme`,
  with a linked legend that lifts each slice on hover.
- `sd-linkgraph` with `mountLinkGraph(root, data)`: a link map of one site's
  mentions, links and citations in rings per relationship, with search, type
  and ring filters, pan, zoom buttons and a details readout.
- `sd-assets`: a card of named rows with a price, a change and a seven-day
  sparkline in the same tone, for the quote list beside a portfolio: column
  heads, a name with its ticker, and a tone-colored change.
- `crm.html`, a CRM company record example: a sidebar of places and lists, a
  breadcrumb and the company with its connection and last email, underline
  tabs with counts over an activity timeline grouped by when, and the record
  details in a side panel.

## 1.5.48 (2026-12-09)

### Added
- `sd-decor`: `data-sd-decor-paused`, the `paused` option of `mountDecor` and the `paused` prop of React `Decor` hold the last frame and stop drawing, so an app can rest a decorator while nobody is using it instead of drawing it at the display rate.

## 1.5.47 (2026-12-09)

### Changed
- The chat showcase's update card is wide, fills most of the window and keeps one height. Its version panel shows Installed and New side by side, with Size, Channel and Released below and where the release came from (a trusted relay in green). What's Changed? and Checksums are tabs, and only the open tab scrolls. A checksum and its state read green when the installer matches and red when it does not.
- The chat showcase's update banner carries a dark orange circuit that runs right to left, and left to right while an update downloads and installs, faster and brighter as the download progresses. Its buttons have a solid fill, and it no longer shows the channel badge.
- `sd-decor` circuit routes its traces around every group of the row's content, not only the widest, and a button or an element with a filled background (a badge) counts as its whole box.

## 1.5.46 (2026-12-09)

### Fixed
- Charts with the `core` preset label the line between the bandwidth and latency panels with the bandwidth zero. The latency panel's top value no longer sits on it, where it read as a bandwidth figure.

## 1.5.45 (2026-12-09)

### Changed
- Reorder announcements name an item by its leading heading when it has no
  `aria-label` or `summary`.

### Added
- `data-sd-sort-drag`: on the ancestor of `data-sd-sort` lists, a mouse or pen
  drag on an item turns `data-sd-sorting` on by itself and fires
  `sd:sortstart` (`detail.item`), so a page can offer save and undo without a
  separate unlock step.
- `sd-roster`: role groups reorder as a `data-sd-sort` list; while arranging,
  every role folds to its head.

## 1.5.44 (2026-12-09)

### Added
- `linkQuality`, `linkLoad`, `linkEase`, `linkTier` and `LINK_TIERS` in `signal-design/js`: the call link fold the call dock and the voice rows use, folding RTT, jitter, loss and delivery into 0 (Excellent) to 4 (Emergency) and traffic into 0 to 1. A vital that is not measured adds nothing, and `linkQuality` is `null` when none is.

## 1.5.43 (2026-12-09)

### Changed
- `sd-decor`: tempo and density glide to a new value (a time constant of 0.8 s) instead of jumping, so an app can set them from a poll. Mesh, circuit, dapple and march still follow the density at once.
- `sd-decor`: when the density grows after the first fill, the new particles come in at the edge instead of appearing in the middle of the row.
- `sd-call-volume`: the value beside the label is set in the mono face with tabular figures, so it does not jitter while a slider moves.
- `sd-spark`: `init()` redraws a sparkline whenever its `data-values`, `data-min` or `data-max` change, so an app only sets the attribute and no longer calls `drawSpark`. Fewer than two values clears it, and a name the library wrote ("Trend: ...") is rewritten with the values; a sparkline with an `aria-label` of its own keeps it, and one with `aria-hidden="true"` gets none.

### Added
- `sd-decor`: a graceful exit. Removing `data-sd-decor` (or calling `handle.leave()`) stops adding particles, lets the ones in flight finish and fade over twice `--sd-motion-move` (embers lose lift and fall), then removes the canvas. Setting the attribute again during the exit, or `handle.stay()`, keeps the same canvas. `destroy()` stays immediate, and so does the exit under reduced motion and forced colors.
- `sd-decor`: `decorQuality(host, quality, fate)` (and the mount's and the React ref's `quality()`) tells a voice row about the link its voice came over: a quality from 0 (best) to 4 (worst) and whether this moment of audio was heard, repaired or dropped (`DECOR_FATES`). The `skyline` version colors each bar by the quality it arrived with, draws a repaired bar in `--sd-fg-muted` and a dropped one as a mark on the base line.
- `sd-sidebar-sub`: a person's row in a voice channel raises its fill while `data-speaking` is on it, and carries `--sd-decor-color: var(--sd-success)`, so `data-sd-decor="embers"` runs green embers on it.
- `sd-call`: `--call-link`, a number from 0 to 4, colors the link dot and `--sd-decor-color` along one ramp of status tokens (green, yellow, orange, burnt red), so the dock's embers can show the link: the color is the quality, `data-sd-decor-density` and `-tempo` are the bandwidth.
- `sd-spark`: `data-min` and `data-max` keep the scale at least that wide, so a steady link reads as a flat line instead of a stretched one.

### Fixed
- `sd-spark`: the end marker is a square again on a wide sparkline; it was a flat bar when the sparkline was stretched past 100px.

## 1.5.42 (2026-12-09)

### Added
- Reflect reviewer example page: a transcript review screen for a video. A
  pinned frame sits over a chaptered scrub track, a queue of low-confidence and
  disagreeing words clears as each one is fixed or approved, and chapters,
  catalog facts, references, automatic fixes and on-screen slates sit in a side
  panel. It is built from `sd-word`, `sd-scrub`, timed `sd-item` rows and the
  existing shell, fields, segmented controls and status bar.

### Fixed
- `decorMeter()` stops by itself once its host is out of the document. Before, a meter whose stop function was dropped kept reading its `AnalyserNode` on every frame after the row was gone.
- A voice row moved under another `data-sd-decor-group`, or whose ancestor's group value changes, joins the new group within a fifth of a second while it draws. Before, it stayed in the group it mounted in.
- `mountDecor()`'s `edge` option takes `"on"` only, as its type says; `true` no longer turns the edge on.

## 1.5.41 (2026-12-08)

### Changed
- A decor kind can set its own default direction: `voice` is `rtl` and every other kind stays `ltr`.
- `sd-decor` writes one attribute on its host now: `data-sd-talker`, on a voice row in a group. A row of any other kind is left as it was.

### Added
- `sd-decor` has a `voice` kind: a level history that scrolls across a row and rests on a baseline until it is fed, with the newest reading at the right edge (`rtl` is the kind's default direction, and `around` its text mode). Ten versions are chosen by `data-sd-decor-voice` (React `voice`, `DECOR_VOICES`): `envelope` (default), `scope`, `segments`, `loudness`, `memo`, `waves`, `strata`, `words`, `trail` and `skyline`.
- `decorLevel(host, peak, average)` feeds a voice row one reading (linear 0 to 1; the last reading holds 250ms, then the row is silent), `decorMeter(host, analyserNode)` reads an `AnalyserNode` every frame and returns a function that stops it, and a `mountDecor()` handle has `level(peak, average)`. The React `Decor` takes a `ref` with the same `level()`, which re-renders nothing. The library plays no voice of its own.
- `data-sd-decor-color="person"` colors a row with its `--who`, else its own color. It is the default of `voice`, and `DECOR_COLORS` lists it.
- `data-sd-decor-group` (on a voice row or an ancestor; `group` in `mountDecor()` and `Decor`) makes rows share one active talker, chosen from their levels: a short "yeah" shows its waveform without taking the highlight from the one speaking, and about a second of speech does. The engine writes `data-sd-talker="active"` or `"recent"` on a row and dispatches a bubbling `sd:talker` with `detail.state`. Inside a group the names of decorated rows read grey, a mix of their color when recent and the full color when active.
- The active row wears a highlight drawn in its canvas: `data-sd-decor-talker` (`fill` default, `glow`, `off`), `data-sd-decor-highlight` (`match` default, `person`, `custom` with `--sd-decor-highlight`), `data-sd-decor-strength` (default 0.65), `data-sd-decor-edge` (`off` default, `on`: a 3px bar on the start edge), and `data-sd-decor-recede` (default 0.75) dims and shortens the other rows.
- A Voice waveforms page in the showcase shows the ten versions as three-person calls that share one simulated conversation, with a microphone button. `scripts/checks/decor-voice.mjs` drives it.

## 1.5.40 (2026-12-08)

### Added
- `sd-item-time` and `data-wrap` on `sd-item`: a row that jumps to a time, such
  as a chapter, a slate or a log entry. The mono time leads the row and lines
  the titles up, and with `data-wrap` the row fills its container and its title
  and second line wrap instead of ending in an ellipsis. An ordinary `sd-item`
  still cuts a long title.

## 1.5.39 (2026-12-08)

### Added
- `sd-scrub`: a seek track for media. It is a `role="slider"` whose `--progress`
  (0 to 1) shades what has played and places the head. `sd-scrub-chapter`
  (`--from`, `--to`, `aria-current` for the chapter playing) draws the chapters
  as segments, and `sd-scrub-flag` (`--at`, `data-tone`) marks a moment that
  needs a look: `danger` is full height, `pending` the lower half and `success`
  the upper half, so the tones differ by shape too. 28px tall, 44px on a touch
  screen. CSS only: the app owns the media and the keys.

## 1.5.38 (2026-12-08)

### Added
- `sd-word`: a transcript word that seeks the media when pressed. `data-state`
  is `low` (amber, dashed line), `alt` (pink, double line), `fixed` (grey,
  dotted line) or `verified` (green, thin line), so each state differs by shape
  as well as color. `--conf` (0 to 1) deepens a low word's fill the less sure
  the model was, `aria-current` marks the selected word, `data-playing` the
  word under the playhead and `data-match` a search hit. `sd-word-note` sets a
  second word or a percent after it, `sd-words` gives a transcript the line
  height its fills need and `sd-word-time` leads a line. CSS only: the app owns
  the state.

## 1.5.37 (2026-12-08)

### Fixed
- `sd-decor` `circuit` always runs traces across the whole row. About one
  layout in 150 left the stretch beside the text empty when no trace found a
  way past it; a layout with a gap is now drawn again, up to four times, and
  the fullest one is kept.

## 1.5.36 (2026-12-08)

### Changed
- `sd-decor` `mesh` defaults to the `element` color, so its links read across
  the whole row; under `radiance` they faded to faint orange a short way from
  the text. `data-sd-decor-color="radiance"` still gives the old look.
- `sd-decor` `confetti` pieces have velocity and are pushed round the text by a
  force that rises toward the label box, and dim near it, instead of being bent
  at a fixed band and cut off inside the box.
- `sd-decor` `leaves` that land stay and pile up (a third of the row's height at
  most), and the oldest fade only past the pile's capacity; before, each faded
  1.4 to 3 seconds after landing.
- Showcase knowledge map (`knowledge.html`): items drift slowly while idle,
  a flicked drag glides to a stop, and topic jumps, fit and zoom ease instead
  of jumping. The map is one flat sheet: only while you drag or glide do the
  far items trail a little behind, and zoom and jumps move everything
  together. The item the pointer is heading for (Signal's pointer prediction)
  grows and shows its first line and how many stories link to it; moving the
  mouse dims nothing and lights up no link lines, which are drawn on a canvas.
  Alt + mouse wheel resizes the items without moving them, and the size is
  kept for the next visit. Reduced motion keeps everything still.

### Added
- `sd-decor`: `data-sd-decor-avoid` (0 to 3, default 1; `avoid` in `mountDecor`
  and `<Decor>`) sets how strongly particles keep off the row's text when it is
  `around`, and `data-sd-decor-pile` (0 to 3, default 1; `pile`) sets how many
  leaves the `leaves` kind holds on the bottom edge, `round(pile * row width /
  9)`, before the oldest fade.
- `sd-decor`: a row with a decorator is a pointer-prediction target without
  `data-sd-predict`. While `sd:predict` is on it, until `data-sd-predicted`
  leaves, the drawing runs up to 1.6 times faster and 1.5 times brighter,
  peaking as the pointer arrives, and eases back over about 600ms.
- A kind registry entry may name its own default `color`, and `decorColor(kind,
  color)` returns it. The playground's "Particle color" has a "Per kind" button
  that writes no attribute.

## 1.5.35 (2026-12-08)

### Added
- Showcase: a knowledge map example app (`knowledge.html`) of short stories
  about blood, DNA and RNA. 3D renders, credited public-domain and openly
  licensed photos, number cards and questions sit at three depths that pan at
  different speeds as you drag; scroll or pinch to zoom, point at one to light
  its links, open one to read its story and follow the linked stories.
- `sd-decor`: a row decorator that marks the selected row with particles drawn on a canvas, in ten kinds (`embers`, `march`, `snow`, `rain`, `circuit`, `confetti`, `mesh`, `leaves`, `sparkles`, `dapple`). `data-sd-decor` mounts it from `init()`, or call `mountDecor(host, options)`; React `<Decor>` renders only the canvas. It takes a color (`element`, `custom`, `spectrum`, `sweep`, `radiance` by default, `heat`; the custom color is `--sd-decor-color`), a text mode (`around`, `behind`, `front`), a direction, a tempo from 0.25 to 3 and a density from 0.25 to 2.5. It never changes the row's text or attributes, sleeps off screen and while the tab is hidden, and is not drawn under reduced motion or `forced-colors: active`, where the row keeps its raised fill.
- The Row decorators library page, `DECOR_KINDS`, `DECOR_COLORS` and `DECOR_TEXT`.

## 1.5.34 (2026-12-08)

### Fixed
- Menus: a checked or selected item shows keyboard focus again. Its 8% fill outranked the 10% focus fill, so arrowing onto it changed nothing; focus now lifts it to 14%, as hover does.

## 1.5.33 (2026-12-08)

### Added
- `watchStructure(shell)` is exported from `signal-design/js`, so a React app that renders `.sd-shell` by hand, without `init()` or `AppShell`, can keep the shell's `data-has-*` attributes in step (1.5.23 moved the shell's layout onto them).

## 1.5.32 (2026-12-08)

### Changed
- Update vite from 8.3.8 to 8.4.0
- Update @types/react from 19.3.0 to 19.3.3

## 1.5.31 (2026-12-08)

### Changed
- Showcase: the Blocks and links page is now Banners and files; the Composer summary no longer lists the emoji picker.

### Added
- Library pages for Tree, Toolbar, Manuscript, Marks and gutters, and Stream overlays, so each of those parts has its own page, sidebar entry, overview tile and search result.
- Showcase: 23 components that sat inside broader library pages have a page of their own, each with doc sections, a tile on the home wall, and a search entry: Regions, Input hints, Typed confirmation, Hover card, Snippet, JSON viewer, Relative time, Weighted bar, Checklist, Spoilers, Threads, Catch-up card, Emoji picker, Activity inbox, Voice notes, Content warnings, Polls and decisions, Event card, Task list, Acknowledge bar, Link cards, Group welcome and Design inspector. Old links to their blocks follow to the new pages.

### Fixed
- `sd-emoji-picker`: a closed picker in a popover no longer takes up space and clicks at its place on the page.

## 1.5.30 (2026-12-07)

### Added
- `sd-arcs`: six more line styles through `data-line` (`bold`, `hairline`, `squares`, `cells`, `ticks`, `taper`; `flat` stays the default) and `ARC_LINES`.
- `sd-arcs`: owner-defined colors. `--sd-arcs-colors` gives each ring a color, cycling from the outer ring, and `--sd-arcs-sweep` paints one gradient around the rings, mixed in oklch. `data-sweep` is `pinned`, `spin` or `ride`.
- React `Arcs` takes `line`, `colors`, `sweep` and `sweepMode`.

## 1.5.29 (2026-12-07)

### Changed
- `sd-glow` has a wider halo, reaching about 50px, and its light rises above the top edge. Lower down, the line fades faster.
- `follow` starts lighting a part at 96px, the same reach as the light (was 80px).

### Added
- `sd-glow-saturated` on the glow span draws the line in the pure color, without the white core.

## 1.5.28 (2026-12-07)

### Changed
- Make the edge glow smooth and keep the glow around it quiet

## 1.5.27 (2026-12-07)

### Changed
- Brighten the edge glow to match the reference tile

## 1.5.26 (2026-12-07)

### Added
- `sd-arcs`: arc rings, a loader of concentric rings cut into arcs whose motion says what running work is doing. `data-state` is `wait`, `think`, `work`, `search`, `write`, `step`, `parallel`, `progress` or `done`, and a change morphs from one motion into the next. `data-value`, `data-active`, `data-lines` (1 to 6), `data-cuts` (1 to 8), `data-paused` and `data-tone` tune it; `sd-arcs-sm` and `sd-arcs-lg` set the size. `init()` mounts `[data-sd-arcs]`; `mountArcs(host)` mounts one host. The engine reads the attributes and writes none.
- `Arcs` for React, with `arcs.<state>` labels for its accessible name.
- The "Arc rings" library page under Components, Status.

## 1.5.25 (2026-12-07)

### Changed
- `AGENTS.md`, `DESIGN.md`, `PRODUCT.md` and the library's rules page now name `sd-glow` as the one glow instead of forbidding glow outright; a glow of your own is still forbidden.

### Added
- `sd-glow`: a part's 1px edge lit in one color, brightest where the light is, with a soft halo. A span as the last child of any part; the color is `--glow`, else the part's `data-tone`, else accent. `data-sd-glow` takes `hover`, `follow` (the light tracks the pointer and lights the nearest edge from outside the part), `keys`, `press`, `progress` (`--glow-progress`) and `breathe`; `aria-busy="true"` on the part runs a light round the edge. `data-sd-glow-key` flashes on a key, a part with `data-sd-key` flashes when its hotkey fires, and `initGlow()` and `flashGlow()` are exported from `signal-design/js` (`init()` calls `initGlow()`). New motion tokens `--sd-motion-glow-flash`, `--sd-motion-glow-orbit` and `--sd-motion-glow-breathe`. The showcase has an Edge glow page.

## 1.5.24 (2026-12-07)

### Changed
- Redesign Publighter showcase and polish Signal menus

## 1.5.23 (2026-12-07)

### Fixed
- Shell: DOM inserts and removals anywhere under `.sd-shell` no longer
  recalculate the whole page's style. The grid now learns the shell's shape
  from self-collapsing tracks (a missing sidebar or status bar collapses its
  track on its own), and the remaining structure conditions are `data-has-*`
  attributes that `init()` and `AppShell` keep in step with the DOM, written
  only when a part is added or taken away. A shell rendered without either
  sets the attributes by hand (documented on `.sd-shell` in shell.css). On the
  issue's 2,700-element page, 200 insert/remove cycles under the shell went
  from 9–12 ms of style recalculation to about 0.1 ms.

## 1.5.22 (2026-12-06)

### Fixed
- Calibrated `Geist Fallback` `size-adjust` (`102.5122%`, `ascent-override: 98.0372%`, `descent-override: 28.7771%`) to match Geist Sans's rendered Latin prose width and prevent line-wrap layout shifts (`CLS`) when the font loads.

## 1.5.21 (2026-12-06)

### Changed
- Geist Sans is the default text face (`--sd-font-sans`, `data-font="geist"`), and `FONTS` and `restoreFont` default to `geist`. The system UI font (SF Pro, Segoe UI) stays selectable with `data-font="system"`. The core stylesheet alone still fetches no font file and falls back to the system stack.

## 1.5.20 (2026-12-06)

### Added
- `signal-design/dev` and `mountInspector({ shortcut, open })`: an opt-in development panel that switches theme and font live and runs Signal's `corners`, `shadows`, `type`, `primary`, `label`, `overflow` and `target` rules on the live page, outlining each offender. It shares its rules with `signal-design check`, and an app that never imports it ships none of it.
- Showcase: a type playground on the Type page (face, weight, size, tracking and numerals on typed text, a side-by-side comparison of the four faces and a glyph strip), and copyable React tabs next to HTML and JS on the buttons, fields, overlays, badges, avatars, JSON viewer and relative time blocks.

### Fixed
- Showcase: the Type page quoted `tracking-display` as −0.02em, `tracking-tight` as −0.025em and `font-semibold` as 500; they are −0.035em, −0.02em and 600.

## 1.5.19 (2026-12-06)

### Added
- `data-sd-input-hint="whitespace"` on an input or textarea warns about leading or trailing spaces, tabs, line breaks, non-breaking spaces and zero-width characters, with a Clean button. `findWhitespaceIssues` and `cleanWhitespace` are exported from `signal-design/js`; React `Input` and `Textarea` take `whitespaceHint`.

## 1.5.18 (2026-12-06)

### Added
- `sd-json`, `mountJson(root, data, { expandDepth, copy, label })` and React `JsonView`: a collapsible JSON viewer on native `<details>` in the grey ramp, with arrow-key navigation, Expand all, Collapse all and Copy JSON. Circular references, functions, `undefined` and BigInt show as text and never throw.

## 1.5.17 (2026-12-06)

### Added
- `sd-reltime` (`data-sd-reltime` on a `<time datetime>`) and React `RelativeTime`: relative text such as "3m ago" or "in 2h" that refreshes every 30 seconds while the page is visible, with the exact local and UTC time on hover and keyboard focus. `formatRelativeTime`, `formatExactTimestamp`, `syncRelativeTimes` and `initRelativeTime` are exported from `signal-design/js`.

## 1.5.16 (2026-12-06)

### Added
- `sd-snippet` and React `Snippet`: one copyable line for a command, SHA, URL or token. A long line scrolls inside it and is never cut, the `$` prompt stays out of a selection, and `sd-snippet-inline` fits it into a sentence.

## 1.5.15 (2026-12-06)

### Added
- `data-sd-confirm`, `data-sd-confirm-input` and `data-sd-confirm-action`: typed confirmation. A dangerous action stays disabled until the input holds the exact phrase, and a dialog clears the input when it closes. React `ConfirmInput` reports `onMatchChange`; `initConfirm` and `syncConfirm` are exported from `signal-design/js`.

## 1.5.14 (2026-12-06)

### Added
- `data-font="geist"`: Geist Sans as an opt-in text font (`css/fonts/geist`, bundled, OFL, 69 KB, weights 400 to 600), with a metric-matched fallback, a picker choice and a type specimen.

### Fixed
- `setFont` preloads every weight a face uses (Geist and Source Code Pro 600 included), so a pick no longer swaps in a semibold late.

## 1.5.13 (2026-12-05)

### Fixed
- `sd-tabs`: a tab no longer shrinks below its label when the row is narrower than its tabs. Each tab could shrink to its 24px minimum, so the labels ran into each other; now the row scrolls as it was meant to.

## 1.5.12 (2026-12-05)

### Fixed
- `sd-nav`: a link no longer shrinks below its text when the strip is narrower than its links. `min-width: 24px` let each link shrink to 24px, so the words ran into each other; now the strip scrolls as it was meant to.

## 1.5.11 (2026-12-05)

### Fixed
- `sd-tabs`: the selected tab's underline is no longer clipped. A tab hung 1px below its row, and the row scrolls sideways, so the row cut the line off. The tab now sits inside the row.

## 1.5.10 (2026-12-05)

### Fixed
- `sd-dialog-head`: the close button is `--sd-hit` (44px) square on a coarse pointer. The 32px rule for the head outranked the touch rule, so a phone got a 32px target.
- `sd-check-bare` with a switch: the switch track is centered in the label. A negative top margin meant for a switch beside text pinned the track to the top of the 44px touch target, 13px above the text next to it.

## 1.5.9 (2026-12-04)

### Changed
- The ornament sparkle layer no longer shifts content in grid and gapped flex scrollers

## 1.5.8 (2026-12-04)

### Changed
- The bottom bar is optional and off by default. The README shell block, the app-with-navigation row and `showcase/chat.html` no longer include it.
- On a tablet with a touch screen the bar is 44px tall so its buttons reach the touch size, and the toaster stays above it.
- A chosen `sd-poll-option` is outlined in `--sd-line-control` (3:1 against the card) instead of the full-strength text color; its fill step is unchanged.
- A message row no longer takes a fill under the pointer, so the hover fills of the controls inside it stand out. The actions bar, `:focus-within`, `data-hover` and `data-sd-held` behave as before.
- `data-mention` is quieter: `--sd-mention-fill` drops from 7% to 2.5% of the text color and the start edge is `--sd-fg-subtle` instead of `--sd-fg`. The reply reference line (`sd-message-ref`) is `--sd-fg-faint` instead of `--sd-fg-subtle`, still above 4.5:1.
- A `sd-composer` that fills the shell's dock is a bar, so its corners are square, and so is its `sd-composer-reply` strip. That is the dock of a plain `sd-shell-main`, and of a joined one beside a `sd-shell-user` panel on a desktop. A composer used as a field (on its own, or inset in a joined dock) keeps its 4px corners.
- Labels in the showcase, `fps.js` and the docs samples are written in sentence
  case in the source (`Running`, `Optional`, `Shown on phones`), so they read
  correctly when a stylesheet stops uppercasing them. Acronyms, units, file
  names and code identifiers keep their own case; avatar and rail-tile initials,
  wordmarks and `kbd` stay capitals.
- `sd-emoji-cats`: each category button is a 32px square around its emoji (44px on a touch screen, where the row wraps instead of squeezing them) and the row starts at the picker's edge. Before, the buttons stretched to share the row's width. The current category has a fill, and a hovered one a lighter fill and its color; the underline is gone. A `data-group` button's initials are `--sd-fg-subtle` at rest instead of faded.
- The vanilla tooltip (`data-sd-tip`) waits 400ms for a resting mouse; moving to another trigger while a tip is open, or within 300ms of one closing, shows at once. Keyboard focus and touch still show at once; a mouse press no longer skips the wait.
- On a touch screen, steppers, pagination, breadcrumbs, segmented controls, nav tabs, file download and add-reaction buttons, text-link buttons, a bare switch, the message select box, the edit-hint keys and a link that fills a table cell reach 44px, with no change to their look at rest. A title bar with window controls is 44px tall there.
- A plain button and a ghost button fill one step darker while pressed than while hovered.
- The React `Button` shows `busy` only after 200ms and keeps it for at least 500ms, so a short wait does not flash. The label stays.
- `sd-feed-jump` is one button at the end of the row, not a bar: no fill, no edge shadow and no text on the left. The button takes an opaque `--sd-overlay` fill and `--sd-shadow-3`, so it reads over the rows under it, and the row lets clicks through to those rows. Text beside the button (`<span>Viewing older messages</span>`) is still read out and is no longer shown; leave it out, or keep it for a count. `sd-btn-ghost` on the button is no longer needed.
- A focused text field no longer turns its edge to `--sd-fg`. Its fill steps up (`--sd-fg` at 10% over `--sd-field-fill`) and the bottom edge keeps `--sd-line-control`. This covers `input`, `textarea`, `select` and `sd-tags`; `sd-composer` lifts its fill by 4%, joined to the shell or not, and the field of `sd-message-edit` steps up to `--sd-fg` at 12% over `--sd-tone-3`. A `select` focused from the keyboard takes the 1px focus ring, since it has no caret. In a Windows contrast theme a focused field still takes a `Highlight` edge.
- A poll option with `data-tone` has no border when it is also `aria-pressed`: the tone fill marks it.
- A card inside a hovered or focused message (`sd-file`, `sd-link-card`, `sd-poll`, `sd-event-card`, `sd-tasklist`, `sd-voice`) lifts `--sd-card` itself, so the fills inside it lift with it. Before, the card rose to the fill of a poll option's track and of a file's type tile, and they disappeared.
- The icon set has a new look. `icon(name)` and `<Icon>` draw round caps and corners that are small curves (they were square and mitered), the stroke stays 1.5px on screen at any size (`vector-effect="non-scaling-stroke"`; a 16px icon had a 1px stroke), and an icon's closed shapes carry a 16% fill of its color in a `path.sd-icon-tone` under the lines. The 112 icons keep their names and their size; each path in `ICONS` now has curves at its corners.
- 68 of the 112 icons are redrawn on one set of proportions. Every drawing is centered on the 24 grid, mirrored where its shape is symmetric, and on the half grid (a dot mark is a line 0.01 long). A wide or tall shape sits in a 16 by 10 box (8:5, the golden ratio to 1%): `check`, `container`, `link`, `view`, the bubble of `comment` and the screen of `desktop`, and upright `bolt`, `bookmark`, `file` and `logs`. A round shape is 16 across (`clock`, `block`, `globe`), a square 15, and parts take their sizes from 16, 10, 6, 4 and 2.5 where the drawing allows. `play` is 12 by 14 with its center of mass on the middle of the grid (it was 10 by 14, two thirds of a unit left of it). `shield-alert` and `shield-check` have a new outline with twelve points (it had five). `minimize` stays low, as before.
- The check mark of a checkbox and the chevron of a select have round caps.
- `sd-voice-play` no longer sets a 2.5 stroke on its icon; the steady stroke replaces it.
- `sd-message-menu` is 272px wide when it has a tile row. A `sd-menu-sep` in it is space, as in every other menu; it used to be a 6px bar.
- No card, box or content row draws a colored line on its start edge. What each one says now:
  - `sd-message`: no edge for an own, mentioned, selected, current, edited or failed message. The fills stay (`--sd-mention-fill`, `--sd-current-fill`, `--sd-raised`), and a failed row has its `sd-message-status`. The row's start padding is 16px (was 14px plus the 2px edge), so text does not move.
  - `sd-poll` with `data-tone`: no edge; its `sd-poll-head` badge carries the state.
  - `sd-link-card`: no grey, tone or hover edge. A linked card underlines its title on hover. A `data-blocked` card keeps its dashed border and toned note.
  - `sd-banner`: no edge; its `<b>` lead keeps the tone.
  - `sd-callout` with `data-tone`: no edge; its title keeps the tone.
  - `sd-stat-box` with `data-tone`: no edge; a 6px square in the tone sits before the label (ringed for `pending`), drawn in `CanvasText` in a Windows contrast theme.
  - `sd-schedule-row` in conflict: no edge; the row keeps its alert fill.
- Presence is told by color, not by a dot. `sd-avatar[data-status="online"]` has no corner square: the avatar keeps its `data-tone` color, or takes `extra` when it has none. `data-status="offline"` turns the avatar grey (grey initials on a grey fill, a picture in greyscale at 45%) and has no hollow square. `away`, `afk` and `busy` keep their corner square.
- `sd-roster-row[data-presence="online"]` no longer draws a green square on `sd-roster-avatar`; the name's `--who` color says the person is here. An offline row greys its `sd-avatar` as well as its picture.
- The items of an `sd-menu` sit 2px apart, so the fill of a focused item and the fill of a hovered one do not touch. A menu of ten items is 18px taller.
- A poll option's share bar is 20% of the text color instead of 12%, so it shows against the option, and its count is `--sd-fg-muted` so it keeps 4.5:1 over the bar.
- A selected box no longer takes a full-strength outline. A pressed or checked `sd-chip`, the current `sd-pagination` page, a current or selected `sd-flow-job` and a pressed `sd-machine-node` take `--sd-line-control` (3:1), and the page and a chip with no tone also take a fill step (a toned chip keeps its fill, so its colored text stays at 4.5:1). Focus rings stay `--sd-fg`.
- `sd-rail-home` is the rail's head cell: `--shell-head` tall, in the content tone, square, with an edge shadow under it like the sidebar head and the bar. It held an inset rounded mark before. A `sd-rail-tile` inside it is the rail's first place.
- The `corners` rule of `signal-design check` passes a corner that is 0, one of the three tokens, a circle (50% or more) or at least half the shorter side. Any other radius is reported as off the radius scale.
- `sd-avatar` is a rounded square: mark up to 24px, control above. `sd-avatar-grid` clips to the same radius. Dots, status squares, presence squares and typing squares stay square.
- A checkbox and a switch take the mark radius, and a radio is round. A slider and its thumb stay square.
- `sd-seg` gains 2px of padding and 4px shorter buttons, so its mark-radius buttons sit inside the control-radius track at the same overall height; `sd-seg-sm` buttons stay 24px tall, so it grows 2px.
- The chat mock's rail has two menus: the dashed tile opens Create group and Join group, and the tile at the foot opens Activity, Inbox, Address book, Scheduled, Saved, Create group, Join group and Getting started.
- `sd-rail-item` is a box with the control radius, set 8px in from the rail's edges: a 22px icon over a 15px label in medium weight. It was edge to edge, with a 26px icon and a 15px label in regular weight.
- The current `sd-rail-item` is marked by a 3px bar 20px tall at the rail's outer edge, which grows in when the item becomes current. It was a 2px bar the height of the item.
- Items in `sd-rail-list` and `sd-rail-tools` are 2px apart, and `sd-rail-home` is inset 8px with the control radius, so its hover fill matches an item's.
- The current `sd-rail-tile` is marked by an accent ring around the tile, 2px out, that fades to 40% and back in a slow loop. The 40px accent bar on the rail's outer side is gone. The ring is drawn around the tile, so it reads the same on initials, an icon and an uploaded picture.
- `data-unread` on `sd-rail-tile` no longer draws a 10px bar on the rail's outer side. A tile with a corner count needs no other mark; a tile without one gets a 10px square on its top corner.
- Tiles in `sd-rail-list` sit 12px apart (was 6px), so the ring and a corner count on the next tile never meet.
- Reduced motion keeps the rings and stops the loops and the shake. A Windows contrast theme draws the current ring in `Highlight`.
- A lone button or link in an `sd-item-group` sits at the end of the row. It sat right after the label when the label was plain text.
- A `data-sd-sort` block inside an `sd-sidebar-group` has no start padding, so its links line up with links placed straight in the group.
- The selected button of an `sd-seg` and a pressed `sd-toolbar-btn` no longer draw a 1px line in `--sd-fg` along their bottom edge. The selected one has a stronger fill (14% of `--sd-fg`, was 10%) and, in `sd-seg`, `--sd-shadow-control`. A selected segment that is disabled keeps a 1px ring in `--sd-line-strong`.
- The elevation steps `--sd-shadow-1` to `-4` are two soft shadows and nothing else. The 1px top glint on ink and graphite and the 1px rim (around a card on paper, and around a floating layer in every theme) are gone, so a raised part is told apart by its tone step and a slight shadow.
- The edge shadows `--sd-edge-below`, `-above`, `-left` and `-right` are a soft 8px falloff with no 1px line.
- `--sd-shadow-control` is a slight 1px drop in every theme. It was a top glint on dark themes and a 1px ring on paper.
- On paper `--sd-card` is `--sd-tone-1`, one step darker than the white content box. It was white.
- The chat mock uses the 6rem rail and the 4rem top bars, a user cell with four actions (security, network, relay stats, settings) in place of the sidebar foot, and a mic beside the composer's add button.
- The hover shimmer no longer dims the whole label on its first frame. The band now crosses text that keeps its color before and after it, so nothing jumps when a sweep starts or ends. One sweep takes 500ms (was 1s), and 700ms on links (was 1.4s); `--sd-sweep-duration` still overrides both. `data-sd-sweep="progress"` is unchanged: the text ahead of its band stays dimmed.
- `sd-message-ref`, `sd-thread-chip`, `sd-roster-more`, `sd-feed-jump` and `sd-message-edit-hint` are 14px (were 13px), and `sd-voice-speed` is 14px (was 12px).
- With `data-phone-nav="bottom"`, a rail item's label in the phone tab bar is 14px (was 11px).
- The unit in `sd-stat-value small`, and `sub` and `sup`, are never under 12px.
- Labels, table heads, nav links, badges, counts, status lines and section
  heads show as written: no uppercase and no wide tracking, in weight 500
  (400 for hints and meta lines). Only `sd-wordmark` and the title-bar name
  stay uppercase and tracked.
- Headings and titles are semibold (600): display sizes at `-0.035em`, titles at
  `-0.02em`. `--font-weight-semibold` and `--font-weight-bold` are 600,
  `--tracking-display` is `-0.035em` and `--tracking-tight` is `-0.02em`.
  `strong` and `b` stay 500.
- `sd-badge` has no hairline and takes a 14% fill of its tone; a pending badge
  keeps its dashed edge, and a badge without a tone takes the field fill.
- A table head has no fill and a 1px bottom rule in `--sd-line`.
- The `type` check accepts weights 400, 500 and 600 in any face.

### Added
- The app shell's bottom bar has three compartments: `sd-statusbar-rail` (a cell exactly as wide as the rail, content centered, one tone step off the bar with an edge shadow toward it), `sd-statusbar-start` and `sd-statusbar-end` (groups of `sd-statusbar-seg` facts, toggles, buttons and links). `sd-statusbar-value` sets a readout in the text color beside its muted label. On phones the bar still keeps only `.sd-status`.
- React: `StatusbarRail`, `StatusbarStart`, `StatusbarEnd` and `StatusbarValue`.
- The shell demo has a "Bottom bar" control with Off and five variations to copy from: status line, tools, key hints, metrics and activity. The choice is remembered and the demo opens with the bar off.
- README "Bottom bar" documents the compartments and copyable markup for a toggle, an icon button with a popover, a status mark, a readout, key hints and service badges.
- `signal-design check` rules `target` (hit area under 24 by 24px, or 44 by 44px on the 375px pass), `transition` (`transition-property: all`), `zoom` (a viewport meta that disables zoom) and `scheme` (root `color-scheme` against the theme background). Each can be skipped with `--skip` or exempted with `data-sd-check-ignore`.
- `src/components/interface.css`: `touch-action: manipulation` on controls, `overscroll-behavior: contain` on dialogs, sheets, popovers and menus, `scroll-margin` on headings and targets, `scroll-padding` on the page (`--sd-scroll-pad` for a sticky bar), a 24px hit area for table-cell links, machine nodes and gutter markers, and no text selection on drag grips.
- `sd-regions`, `sd-region`, `sd-region-head`, `sd-region-title`, `sd-region-meta`: groups told apart by space instead of boxes. `data-divided` draws a faint rule between bands, and `data-axis="x"` sets columns that stack at 48rem.
- `--sd-space-item` (12px), `--sd-space-block` (24px) and `--sd-space-region` (48px; 32px and 16px at 40rem and narrower), and the `--sd-line-faint` rule color in every theme.
- `sd-stat-sm`, and `sd-stat` takes `sd-stat-end` and a `data-tone` on its `sd-stat-sub`, so a number needs no box.
- `ICON_FILLS` from `signal-design/js/icons`: the shapes of each icon that take the fill, or an empty string for an icon of lines only.
- `sd-menu-tiles`: a row of equal tiles in a `sd-menu`, icon over label, for the few actions a long menu is opened for most. Each tile is a `role="menuitem"`; Left and Right move along the row, and Down leaves it.
- A menu item with its own `popovertarget` opens a menu beside it. It gets a chevron and stays filled while that menu is open; Right arrow opens it, Left arrow or Escape goes back to the item, and choosing an item in it closes the menus it came from. Put `data-sd-side="end"` on the popover.
- `data-sd-side` takes `start` and `end`, which follow the text direction: `end` is right of the trigger, and left of it in a right-to-left page.
- Icon `forward`.
- A poll option takes `data-tone`: its share bar is 30% of the tone, its count 60% of it, and its text is `--sd-fg` in medium. `data-tone="success"` marks the option in the lead, so the winner is green and the viewer's own vote keeps its outline. Text stays at 4.5:1 over the bar in every tone and theme.
- A three-step radius scale: `--sd-radius-mark` (2px), `-control` (4px) and `-round` (999px). Tailwind's `rounded-xs` resolves to mark and `rounded-sm` to `rounded-4xl` to control.
- `src/components/radius.css`, one registry that gives each part its role. Buttons, icon buttons, chips, pills, text fields, the composer, segmented controls, badges, counts, tags, keys, inline code, avatars, rail tiles, rail items and tooltips are rounded. Cards, tiles, menus and their items, popovers, dialogs, sheets, toasts, code blocks, shell chrome, tables, rows, progress tracks and charts stay square.
- `sd-rail-tile` takes `data-add`: a dashed tile with no fill for a button that adds a place, such as one that opens a create or join menu. It fills on hover and while its menu is open.
- `data-unreachable` on `sd-rail-tile`: a place that cannot be reached shows a danger ring that pulses, a corner mark with an exclamation point, and a dimmed tile or picture. React: `<RailTile unreachable>`.
- `nudgeTile(tile)` in `signal-design/js`: shakes a rail tile once (400ms) and spreads a ring from it, for something new in a place that is not open. It sets `data-nudge` and clears it when the shake ends.
- `data-sd-sort`: lists a person can reorder. While an ancestor carries `data-sd-sorting`, the direct children of each `data-sd-sort="name"` move inside their list and into other lists of the same name. They move by drag (mouse or pen), by clicking an item and then the place it goes, or by Space or Enter, the arrow keys and Space again; Escape puts the item back. Each move fires `sd:sort` on the list it landed in, with `detail.item`, `from`, `to` and `index`. `init()` wires it; the page turns the mode on and off and saves the order.
- Labels `sort.picked`, `sort.moved`, `sort.dropped` and `sort.back` for what a screen reader hears during a move.
- Icons `save`, `unlock` and `forward`. The set has 115 icons.
- `sd-sidebar-sub`: an indented 16px row under a sidebar link, such as a person inside a voice channel.
- `sd-name-kind`: a faint suffix inside a name, such as `-agent` after an agent's name.
- `--sd-card-lift`: the card fill one step up, for a card on a hovered row.
- `--sd-card-on-raised`: the fill of a card that sits on `--sd-raised`. It is `--sd-card-lift` in ink and graphite, where a card and `--sd-raised` are the same color, and `--sd-card` in paper, where they already differ.
- The app shell's page has three alignments. `data-align="start"` or `"center"` on `sd-shell-main` holds the header, content and dock to `--shell-measure` (64rem, set on `sd-shell` or `sd-shell-main`) at the left or in the center of the main area; `full`, or no attribute, fills it as before. A window narrower than the measure and every phone show the page full width. In a `data-joined` main the surface and the bar stay full width and the content and the dock's contents take the measure.
- React: `<ShellMain align="full | start | center">`.
- Every app mock in the showcase has a "Page" control (Full, Left, Center) in its top bar.
- `sd-shell-user`: a cell under the rail and the sidebar for the signed-in user, `--shell-foot` (4rem) tall, with `sd-shell-user-name`, `sd-shell-user-actions` (icon buttons; `data-tone` colors one as a status) and `sd-shell-user-more`. The actions fold into the one menu button when the cell is narrow or carries `data-folded`; beside a collapsed sidebar the cell keeps the avatar and that button. On phones it sits at the bottom of the drawer.
- In a `data-joined` main beside a user cell, a dock with a composer is `--shell-foot` tall and fills the bottom of the main area, its buttons are 36px with 22px icons, and the typing line floats over the bottom of the content.
- React: `ShellUser` (with `folded`), `ShellUserName` and `ShellUserActions`.
- The `type` rule of `signal-design check` has a size floor. It fails any text under 12px, and a nav link, sidebar link, rail item, tab, breadcrumb, menu item, button, field or field label under 14px. A key hint, badge, count or avatar inside one keeps the 12px floor, and text inside a `role="img"` picture is not checked.
- `--font-weight-medium` (500), also usable as `font-medium`.
- Source Code Pro as the text face has a 600 weight. Leon Sans keeps 400 and
  500, and its headings render at 500 (`font-synthesis-weight: none`).

### Fixed
- A hovered or focused emoji in `sd-emoji-grid` shows its fill in ink and graphite. The fill was the popover's own color there, so nothing changed.
- A reaction you added keeps a stronger fill than the others on a hovered, selected, mentioned, current or edited message.
- A context menu opened within 8px of the right or bottom edge of the window sat beside the pointer, so releasing the button could dismiss it. It now slides under the pointer.
- Arrow keys in a menu skip hidden items. Before, moving onto a hidden item left focus where it was.
- A scrolling box with `data-sd-ornaments` (the shell's content box in a chat page, for one) no longer grows a second pair of scrollbars. Its sparkle layer was sized in whole pixels from the box's outer size, so at a fractional size (browser zoom, a scaled display) it was a fraction of a pixel too tall; the scrollbar that caused took its width from the box, the layer was then too wide as well, and both scrollbars stayed. The layer's width now follows the box in CSS, its height is the exact height of the visible area, and squares that belong under a scrollbar are clipped there.
- The sparkle on a padded scrolling box sits on the corner art. In Chromium it was drawn one top padding lower, off the art and past the bottom edge, which gave a short page a scrollbar it did not need. A long page also had a hidden sideways scroll range as wide as its scrollbar.
- A flex scrolling box with a `gap` and `data-sd-ornaments` lays its content out as it does without ornaments. The sparkle layer is the box's first child, so it took one gap: every row sat 12px lower in a column with `gap: 12px`, and the scroll range was 12px longer.
- What sits inside a message keeps its own fill on every row fill, in every theme. Cards, the thread chip, a content warning cover and reaction buttons now take a fill from the row they are in: a row on `--sd-raised` (focused, held, `data-hover`, `data-selected`, a failed mention or current row) and a `data-mention` row lift them at rest, and a current or edited row gives chips `--sd-fg` at 12% over `--sd-tone-3`. Before, a card was invisible on a mention row in ink, on a selected row in paper, and a chip matched a hovered current row in graphite and paper.
- A thread chip or a reaction under the pointer inside a message steps one fill above the row's lift. The row's rule used to win, so hovering one changed nothing.
- `sd-item-mark` lifts with its row when the row is hovered or current. It used to end on the same fill as the row.
- The rain backdrop measures the page again when `data-align` changes, so it is drawn up to the page's new edges.

### Removed
- `--edge` on `sd-message`. Put an author or role color on the name with `--who`.
- `data-edge` on `sd-row`. A risk row shows its `data-tone` on the dot and on a word in the meta line.
- The global `border-radius: 0 !important` rule in the base layer.
- `--sd-glint`, `--sd-rim`, `--sd-rim-float` and `--sd-edge`.

## 1.5.7 (2026-12-03)

### Changed
- Selector matching is cheaper on large pages. The disabled-part rules in `disabled.css` and the card shadow rule in `depth.css` were tested against every element; they are now written so the browser files them under a tag, an attribute or a class and rejects the rest early. On the showcase overview (about 2,300 elements) selector matching took 679 to 883 ms before and 496 to 561 ms after, over a page load plus a hover sweep (Chromium trace, CPU slowed 4x, three runs each). A 760-element page shows no measurable change. The rules style the same elements as before, and the stylesheet is 130 bytes larger gzipped.

### Added
- `pnpm perf:lab` (`scripts/perf-lab.mjs`): a headless measurement of dist bytes, `init()` time, input-to-frame latency, style and layout cost, and the selectors that cost most. `pnpm perf --headless` runs the existing pass without opening a window.

### Fixed
- The showcase bar check measured the appearance panel's buttons while the panel was still scaling in, so a 40px button could read as 39.9px and fail in WebKit. It now waits for the panel's entrance to finish.

## 1.5.6 (2026-12-03)

### Fixed
- A context menu closed as the mouse button was released in Safari and other WebKit views (and wherever a right-click opens the menu on the press). The scale-in added in 1.5.4 started the menu a few pixels away from the pointer, so the release landed outside it and light dismiss closed it. A menu opened at a point now overlaps the pointer by 2px and scales in around the pointer itself, in `place()` and in `data-sd-contextmenu`.

## 1.5.5 (2026-12-03)

### Changed
- The shift rule's first window starts at the first shift

## 1.5.4 (2026-12-03)

### Changed
- Popovers, menus, tooltips and hover cards scale in from 0.97 at the edge that faces the trigger instead of sliding 4px; dialogs and the command panel rise 8px and scale from 0.985.
- `place()` writes `transform-origin` with `data-side`, measures the layer by its layout size, and no longer holds a point-anchored layer 4px higher.
- Inline durations in component CSS now use the motion roles. A state that changes in place (hover, checked, current) keeps `--ease-out` at `--sd-motion-fast`; what changes size or place takes `--sd-motion-move` on `--sd-ease-move`. Loops, the stepped ASCII and art animations, the `sd-alert-in` overshoot, `sd-cell-hit`, `sd-current-fade` and the machine demo stay as written.
- `prefers-reduced-motion` and the theme-swap no-transition rule also cover `::backdrop` and `::details-content`.

### Added
- Motion role tokens: `--sd-ease-enter`, `--sd-ease-exit`, `--sd-ease-move` and `--sd-motion-press` (80ms), `--sd-motion-fast` (120ms), `--sd-motion-enter` (180ms), `--sd-motion-exit` (120ms), `--sd-motion-move` (200ms). `--ease-out`, `--ease-in-out` and the `animate-*` utilities still work.
- Exits for floating layers: popover, menu, tooltip, hover card, toast, dialog, command panel, sheets and `::backdrop` leave in the exit role, faster than they arrive, through `@starting-style` and `transition-behavior: allow-discrete`.
- `data-leaving` on a tooltip, hover card or toast while its exit plays; the JS removes the element when its transitions have had their time. React tooltips, hover cards and toasts stay mounted for their exit.
- Press feedback: `sd-btn`, `sd-chip`, `sd-pill`, segmented buttons and button-like `sd-row` answer `:active` in 80ms; release takes 120ms. No bounce.
- Disclosure: `details` opens and closes by height (`interpolate-size: allow-keywords` and `::details-content`) where the browser supports both; elsewhere it still toggles at once. An open `details` does not clip what it holds.

### Fixed
- `sd-sheet-left` entered from the right; it now enters from the left.

## 1.5.3 (2026-12-03)

### Added
- `signal-design check` has a `shift` rule. It holds each font response back
  600ms, records layout shifts, and fails a page whose worst shift window is
  0.1 or more, naming the elements that moved. `--skip shift` and
  `data-sd-check-ignore="shift"` turn it off.
- `scripts/build-font-fallbacks.mjs` (`pnpm build:font-fallbacks`) writes those
  faces from the woff2 files and Capsize's system-font metrics.

### Fixed
- The example apps no longer jump down by the height of the showcase bar when it mounts: their pages now wait for the script that mounts it before first paint.
- Pages no longer jump when a bundled font arrives. Source Code Pro, Literata
  and Leon Sans each get metric-matched `local()` fallback faces (`size-adjust`
  and ascent, descent and line-gap overrides read from the woff2), declared in
  that face's own `src/font-<family>.css` and listed after the web family in
  `--sd-font-mono`, `--sd-font-reading` and the Leon Sans and Source Code Pro
  Text `--sd-font-sans`. The showcase home page's layout shift with the
  Source Code Pro file held back fell from 0.535 to 0.007.

## 1.5.2 (2026-12-03)

### Changed
- Text face on Windows 11: `--sd-font-system` now tries Segoe UI Variable through a local alias face, so weight 500 renders as a true Medium (it was Semibold) and large text uses the display optical size. Italics stay the true Segoe UI Italic, Semibold Italic and Bold Italic. Windows 10, macOS and Linux are unchanged.
- Root rendering: `font-kerning: normal` replaces `text-rendering: optimizeLegibility`, which changed no pixel in paired screenshots.
- Tracking: `--tracking-caps` 0.14em to 0.1em, `--tracking-widest` 0.16em to 0.12em, `--tracking-display` -0.03em to -0.02em. `sd-pill` follows `--tracking-widest`.

## 1.5.1 (2026-12-03)

### Changed
- `sd-progress` and `sd-poll-option` fills now animate `transform: scaleX()`
  instead of `width`, so the change runs on the compositor with no layout. The
  look is the same; the indeterminate bar is unchanged.

### Added
- `signal-design check`: a `hover` rule reports a `:hover` style rule that sits
  outside `@media (hover: hover)`. A tapped element keeps `:hover` on a touch
  screen, so the fill stays on. It reads the style sheets once per URL, skips
  sheets from another origin, and `--skip hover` turns it off. Tailwind's
  `hover:` utilities pass.

### Fixed
- Hover styles no longer stay on after a tap on a touch screen. Every `:hover`
  rule is now inside `@media (hover: hover)`; keyboard focus and `data-active`
  styles still apply everywhere.
- The root sets `text-size-adjust: 100%` beside the `-webkit-` form.

## 1.5.0 (2026-12-03)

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

## 1.4.101 (2026-12-01)

### Changed
- The "Network atlas" example app: at 1200px and wider the globe fills the
  whole content area and the route, latency, hops, cut links, network stats
  and outage scenarios float over it as translucent overlays (`sd-tone-1`
  mixed to 72%, no blur); hops are one line each. Under 1200px the stacked
  layout is unchanged.

## 1.4.100 (2026-11-29)

### Changed
- `sd-globe` draws a perspective view (camera 4.5 sphere radii out on the
  view axis; the silhouette keeps the old disc radius), land at 0.75 degrees,
  and three flat light bands over the sphere and its land dots.

### Added
- The "Network atlas" example app: a full-screen globe of a sample fibre
  network where you pick two cities, see the route and its latency, and cut
  links to watch traffic reroute.

## 1.4.99 (2026-11-29)

### Added
- `sd-globe`: a canvas globe of points and great-circle routes drawn in Signal's
  rules — square land dots from a Natural Earth 110m mask, tones for status,
  drag/keyboard control, still by default. Mount with `mountGlobe()` or the
  `data-sd-globe` attribute; the Globe page shows land, routes, and spin.

## 1.4.98 (2026-11-28)

### Changed
- The table of parts moved from `AGENTS.md` to `docs/building-pages.md`, linked from the "Building pages" section, and `AGENTS.md` is under 15 KB. The package ships the new file, and `llms-full.txt` still carries the table.

## 1.4.97 (2026-11-24)

### Fixed
- `sd-machine`: a node's accessible name is now the text it shows (its
  `label`, `meta`, note and a checks node's chips), falling back to its id
  when it shows nothing, so it passes Label in Name (WCAG 2.5.3).
- The docs rail tiles, topbar search and link-card examples name their
  controls from their visible text (Label in Name, WCAG 2.5.3), caught by
  axe-core 4.14's default-on `label-content-name-mismatch` rule.

## 1.4.96 (2026-11-24)

### Changed
- Update vite from 8.3.4 to 8.3.8
- Update tailwindcss from 4.3.3 to 4.3.5
- Update playwright from 1.64.1 to 1.65.1
- Update chart.js from 4.5.1 to 4.6.1
- Update axe-core from 4.10.3 to 4.14.1
- Update ascii-magic-art from 1.0.2 to 1.1.0
- Update @tailwindcss/vite from 4.3.3 to 4.3.5
- Update @tailwindcss/cli from 4.3.3 to 4.3.5

## 1.4.95 (2026-11-21)

### Changed
- `sd-machine`: `machine.clear()` re-scales the emptied board, which can
  shrink again once its last linked token is gone.

### Fixed
- `sd-machine`: a linked token's 24x24 hit area no longer shrinks with the
  canvas. A board whose only pressable parts are linked tokens counts as
  pressable, so a touch screen keeps it full size and scrolls, and on other
  pointers the canvas never scales below 24 divided by the closest rest pitch
  between two linked tokens, so two hits stay 24px apart on screen (WCAG 2.2
  `target-size`). The host's `minScale` still wins.

## 1.4.94 (2026-11-21)

### Fixed
- Hover shimmer: an app rule that sets `background` on a link (`.list a:hover { background: … }`) no longer hides the link text while the sweep plays. The sweep's gradient and clip are `!important`; `background-color` stays the app's.
- `sd-uptime`: a `none` cell is a grey square instead of a dashed outline, which disappeared on surfaces close to the line color.

## 1.4.93 (2026-11-20)

### Changed
- `sd-machine`: where the engine picks the slot grid itself, it keeps token
  slots (and queued tokens at a port) at least 24px apart, so crowded linked
  tokens' hit areas never overlap; a node too small to hold its capacity at
  that pitch keeps today's layout.

### Fixed
- `sd-machine`: a linked token keeps its drawn size and gains a real 24x24
  hit target (`sd-machine-hit`, the button that carries its name and focus),
  so a machine with several linked tokens in one box passes axe's
  `target-size` rule (WCAG 2.2 AA) instead of failing on its small token.

## 1.4.92 (2026-11-20)

### Fixed
- A hovered or keyboard-active suggest row (commands, mentions) no longer
  loses its label: the row's fill used the `background` shorthand, which
  wiped the hover shimmer's text-clipped `background-image` and left
  `-webkit-text-fill-color: transparent` painting nothing. The fill is
  `background-color` now, so the shimmer and the tint compose.

## 1.4.91 (2026-11-20)

### Changed
- Inactive `sd-tabs` tabs and `sd-seg` items rest at `--sd-fg-muted`
  instead of `--sd-fg-subtle`, so a disabled one in `--sd-fg-faint` reads
  lower (about 2:1 apart in paper, 1.4:1 in ink).

### Fixed
- Every disabled Signal part keeps its words at 4.5:1 or better in ink,
  graphite and paper instead of fading to 35-50%: disabled fields (value and
  placeholder, WebKit included), field labels and hints, `sd-check` text,
  `sd-menu` items, tree rows, `sd-item`, `sd-sidebar-link`, `sd-icon-btn`,
  `sd-rail-tile`, roster rows, reactions, thread chips, file and image
  attachments, voice controls, flow jobs, slash commands, gutter markers and
  status bar segments (new `components/disabled.css`). Icons and images
  inside drop to 45%; avatars and status counts keep their color. Emoji
  buttons, checkboxes, radios and ranges keep the fade.
- An `sd-btn` that is busy and disabled no longer fades twice.

## 1.4.90 (2026-11-20)

### Fixed
- Disabled plain buttons (no class, not directly inside a Signal part),
  `sd-seg` items, `sd-option` cards, `sd-number` steppers, `sd-chip`,
  `sd-pill` and `sd-tabs` tabs keep their label at `--sd-fg-faint`
  (4.5:1 or better in ink, graphite and paper) instead of fading to 35% or
  50% (about 1.7:1 to 2.4:1). Plain buttons, chips, pills and options also
  drop their fill; a pressed `sd-seg` item or chip keeps its edge. Other
  parts keep the 35% fade as a fallback.

## 1.4.89 (2026-11-20)

### Changed
- `sd-panel-title` is a sentence-case title one size above body (19px,
  `--sd-fg`) instead of a caps label, so it no longer reads like the
  `sd-field-label` under it. DESIGN.md gains a Panel title style to match.

## 1.4.88 (2026-11-20)

### Fixed
- `PaletteOption` (types for `setOptions`) gains `leading?: string | Node`,
  the text or node `setOptions` already renders before the label.

## 1.4.87 (2026-11-19)

### Fixed
- `sd-window-controls` buttons change color over 120ms instead of 100ms,
  inside the 120-200ms range every other transition keeps.

## 1.4.86 (2026-11-19)

### Changed
- Paper: `--sd-surface` is `#f4f4f6` and `--sd-raised` `#e9e9ed`, one step further apart; `--sd-line` is
  15% black and `--sd-line-strong` 30%, so hollow dots, dashed blocks and neutral badges read on white.
- `--sd-fill-edge`: a plain `sd-btn`, `sd-chip`, `sd-pill` and `sd-flow-job` take a 1px hairline in paper
  (`--sd-line`) and none in ink and graphite.

### Fixed
- `sd-key` and `sd-heatmap-key` swatches show their colors: the chart tokens now reach the legends, not only the
  charts, in mono and spectrum on every theme.
- `createChart` with `type: "hbar"` widens its category axis to the longest label, so a narrow ranking chart no
  longer cuts off the start of a long label.
- `sd-flow-board` fades its right edge while stages run past it, and the fade is gone once scrolled to the end
  (browsers with scroll-driven animations; others show the plain edge).
- `sd-dialog-head`: a close button (`data-sd-close`, or the React `DialogHeader` icon button) has a 32px target at
  every size class; the head keeps its height.
- `sd-input-group`: a button attached to the field carries the field's bottom edge, so the line runs under the
  whole group instead of stopping at the button.
- `sd-schedule-now`: the now line runs over the rows but under the blocks, so it no longer crosses a block's label.
- A proposed block's dashed edge takes its full status color, as its legend swatch does, so it reads in mono on paper.

## 1.4.85 (2026-11-19)

### Fixed
- `sd-btn` disabled (`:disabled` or `aria-disabled="true"`): the label is
  `--sd-fg-faint` on a near-empty fill, with no tone, primary fill or
  hairline, instead of 35% opacity. Contrast goes from about 1.8:1 to 5.6:1
  or better in ink, graphite and paper.
- `sd-rail-item` disabled: the label is `--sd-fg-faint` (5.9:1 or better)
  instead of 35% opacity; its icon alone stays dimmed so the item still
  reads as unavailable.

## 1.4.84 (2026-11-19)

### Changed
- Paper: tone outlines (`sd-badge`, `sd-note`, toned `sd-btn`) are 20 points
  stronger and tone tints under plain text (`sd-mark`, `sd-diff`, the gutter
  marker) 4 points stronger, through the new `--sd-outline-boost` and
  `--sd-tint-boost` tokens (0% in ink and graphite). A toned button's hover
  fill keeps 8%, so its text stays at 4.5:1.
- `warning` is a deeper orange (`#ff6a00`, paper `#ad3f00`) and `pending` a
  gold (`#ffb800`, paper `#7a5c00`): 18° apart in hue in ink and graphite
  (was 8°) and 23° in paper (was 13°). Every role still reads at 4.5:1 on
  canvas, surface and raised in all three themes.
- Pending reads apart from warning without color: a pending `sd-dot` (with no
  `data-shape`) and `sd-status` square is ringed with a centre pip, and a
  pending `sd-badge` has a dashed edge.
- Selection markers are `accent`: the bar beside the current `sd-rail-tile`,
  the edge and corner of a chosen `sd-option`, and a 2px start edge on the
  command palette's active result. Nav links, tabs and focus rings stay `fg`.
- Spectrum charts: categorical series `--sd-chart-1…6` are cyan, violet,
  light grey, blue, fuchsia and mid grey, so no category looks like success,
  danger, warning or pending. A marker with `tone: "warning"` draws in the
  warning orange instead of the pending amber, in mono and spectrum.

### Fixed
- `sd-statusbar`: hints that do not fit on one line wrap to a second line
  instead of being cut off at the right edge. Inside `sd-shell`, whose status
  row is one line tall, the bar still stays on one line.
- `sd-titlebar`: a three-track grid keeps the centered brand clear of the
  start and end groups at any width and brand length. Metrics in
  `sd-titlebar-end` that do not fit drop out whole, from the left, which
  replaces the 48rem rule that kept only the first metric. A brand inside
  `sd-titlebar-start` stays at the left edge. The window controls' focus
  ring draws inside the button.
- `sd-toaster`: on a page with an `sd-shell` status bar, toasts sit 12px
  above the bar instead of covering its right end (an FPS readout, a
  connection state). While the phone keyboard is up the bar is hidden and
  toasts keep their usual place.

## 1.4.83 (2026-11-19)

### Fixed
- `sd-titlebar`: under 48rem the bar keeps only its first `sd-titlebar-metric`, so the metrics no longer run into the centered brand (it still drops them all under 32rem).
- `sd-timeline-bar`: a bar too short for both years keeps the start year and ends the other with an ellipsis instead of cutting a digit at its edge.
- `sd-code`: a `pre` whose lines scroll shows a shade on its right edge until it is scrolled to the end, and its horizontal scroll no longer chains to the page. The block's fill is now `--sd-code-bg`.

## 1.4.82 (2026-11-19)

### Fixed
- The frame rate counter (`data-sd-fps`, `fps.subscribe`) no longer reports 0 or 1 fps after the page
  stops drawing for a while, as an off-screen frame or a covered window does. A sample that runs past
  twice its one-second window starts over.

## 1.4.81 (2026-11-19)

### Fixed
- `initRain` (run by `init()`): a second `init()` call no longer mounts every rain canvas again. The guard stored an empty string and tested it as a boolean, so it never held; on the worker path the second mount tried to take a canvas the first had already handed to its worker and threw `InvalidStateError` from `getContext`.

## 1.4.80 (2026-11-19)

### Fixed
- `sd-kv`: the key column and the gap no longer claim a fixed 8rem and 24px in a
  narrow list. In a list about 250px wide the values had about 100px left and
  broke inside words (`Tailwin` over `d`); the column now yields to 30% of the
  list and the gap to 6%, and a wide list lays out as before.

## 1.4.79 (2026-11-19)

### Fixed
- `sd-tabs`: on a touch screen the first tab's label lines up with the row's left edge again; its 44px box grows to the right. A short first label ("All") had moved 11px right in 1.4.78.

## 1.4.78 (2026-11-19)

### Fixed
- `sd-tabs`: a tab with a short label has a 24px wide hit box on a mouse and 44px on touch; its text stays centered and longer tabs are unchanged.
- `sd-voice-speed`: 24px tall and wide on a mouse, as WCAG 2.5.8 asks.
- `a.sd-wordmark`: 24px tall.

## 1.4.77 (2026-11-18)

### Fixed
- The warm-window hover check survives the same one-off WebKit hiccup the
  Escape sequence already re-runs for: the pointerleave that starts the
  window's 300 ms can arrive so late that the hover lands inside it. The
  hover re-runs, and a hover that always shows a tip still fails.
- The React overlays check survives a one-off WebKit hiccup that shows a tip
  inside the warm window: the Escape sequence re-runs, and a run that never
  waits still fails.
- Running the check alone no longer fails the tooltip hovers in WebKit: the
  standalone runner injects the render-whole style the sweep adds, without
  which WebKit will not scroll a skipped content-visibility demo into view.
- `sd-chip`: the remove button's press box is 24px square (44px on a coarse
  pointer) around its 16px glyph. The chip keeps its size on a mouse and is 44px
  tall on a phone, where it was 52px.
- `sd-check-bare`: a bare checkbox or radio is its label's whole target, so the
  label is 24px square (44px on a coarse pointer) with the 16px box centered.
  The box sits 4px further in than before.
- `sd-message-edit-hint`: the Esc and Enter keys are 24px tall targets that keep
  the hint's line height.

## 1.4.76 (2026-11-18)

### Changed
- A UX scorecard measures every showcase page

## 1.4.75 (2026-11-18)

### Fixed
- Long lists stop restyling every element when a row is added or removed. Seven spacing rules move from `* + *` to `:not(:first-child)`, with the same matches and specificity: `.sd-md`, `.sd-md blockquote`, `.sd-message-meta`, `.sd-manuscript-page`, `.sd-input-group`, `.sd-hovercard` and the `.sd-meta` separator.
- `.sd-manuscript-page`: the 0.5em gap after `h1`, `h2` and `h3` now applies to the blocks an editor writes (`p`, lists, `blockquote`, `pre`, `figure`, `table`, `hr`, `img`, headings, `section`, `aside`, `details`). A `div` after a heading keeps the page's 1em gap.

## 1.4.74 (2026-11-18)

### Fixed
- `sd-composer`: the composer shows keyboard focus again. While its text field
  holds focus, the composer's bottom edge turns `--sd-fg` (`Highlight` in a
  Windows contrast theme), the way a text field and `sd-tags` recolor their
  edge. No outline returns around the whole box.
- `button.sd-file` and `a.sd-file`: the row lifts one grey step under the
  pointer, as the other pressable cards do. The type tile steps up with it.
- `sd-btn-ghost`: the hover fill is a 6% `--sd-fg` tint over whatever the
  button sits on, so it shows on a raised card (`--sd-tone-3`) and on a toolbar
  where `--sd-raised` was the same grey or one faint step off. The composer's
  icon buttons take the same tint, and a dismiss or play button over link-card
  media keeps an opaque fill on hover.
- `sd-machine`: a pressable source, line or bare node (a machine mounted with
  `select: true`, or a node with a `link`) tints under the pointer. It drew no
  box, so hovering it changed nothing.
- `mountMachine`: on a touch screen, a machine with pressable nodes (`select:
  true` or a node `link`) no longer shrinks to half size to fit the board. It
  stays at full size and the board scrolls, so a finger can hit a node and its
  labels stay readable. `set(id, { link })` refits the board when it makes a
  node pressable or plain. `minScale` still wins when set.
- `button.sd-mascot` and `a.sd-mascot` (and `sd-iris`): a pressable mascot dims
  to 88% under the pointer, the step a primary button uses.
- `sd-voice-wave`: the seek slider is `--sd-touch` tall on a coarse pointer
  (44 px on a phone) instead of 28 px. The bars keep their height: they now size
  from `--wave-h` (28 px), so set `--wave-h` rather than `height` to change it.

## 1.4.73 (2026-11-16)

### Added
- Charts: `setEvents(events)` replaces the surge and drop markers of a live chart in place, the way `setRanges` replaces its ranges. Before, a host had to destroy the chart and create it again to change its markers, which repainted the canvas over several frames.

## 1.4.72 (2026-11-14)

### Changed
- `sd-message-actions`: the bar sits on the row's first line (`top: -3px`, centered on a one-line row) instead of 20px above the row. It no longer covers the last line of the message above. It still covers the right end of the row's own first line when that line reaches it.

### Fixed
- `sd-message-actions`: a mouse or touch press inside a message no longer shows the bar. It shows for a pointer that hovers (`@media (hover: hover)`), for keyboard focus inside the row (`:has(:focus-visible)`, so Tab still reaches every button), while one of its buttons has `aria-expanded="true"`, and for `data-hover`. Before, `:focus-within` showed it as soon as a press focused a control in the row, and the bar took the release of a tap on an author name or a reply quote. A touch-only screen now shows the bar only through `data-hover` or the keyboard.

## 1.4.71 (2026-11-14)

### Added
- React: `HoverCard` and a `Tooltip` with a `delay` count that delay from a
  path prediction, so they open sooner, never before the pointer arrives.
  `HoverCard` and `ThreadChip` take `onPredict` to load data before the click.

## 1.4.70 (2026-11-14)

### Added
- `sd-machine`: a node or token with a `link` fires a `predict` event (the
  `open` payload plus `via` and `eta`) when the pointer heads for it, so the
  host can load what it opens before the click.

## 1.4.69 (2026-11-14)

### Added
- `data-sd-prerender` and `prerender(url)`: a predicted same-origin page is
  prerendered with a speculation rule, scripts included, so it opens at once.
  Chromium and Edge only; elsewhere it prefetches instead.

## 1.4.68 (2026-11-14)

### Added
- `sd-rail-tile`, `sd-thread-chip`, `button.sd-shot` and `[data-sd-open]` get
  `sd:predict` with no attribute, so an app can load a group, a thread's
  replies, a full image or a dialog's content before the click.
  `data-sd-predict="off"` on a target or an ancestor opts out.

## 1.4.67 (2026-11-14)

### Changed
- Pointer prediction aims at where a slowing pointer will stop instead of the
  first target on its line, and a hover counts only once the pointer comes to
  rest. A scan down a long list of `data-sd-prefetch` links now prefetches the
  one it stops on, not every link it crosses. `eta` is measured at the rate the
  pointer is slowing.

## 1.4.66 (2026-11-14)

### Fixed
- `data-sd-prefetch` and `prefetch(url)` now load the URL in WebKit (Safari,
  Tauri on macOS and Linux), which ignores `<link rel="prefetch">`: there they
  also run a low-priority `fetch()`.

## 1.4.65 (2026-11-14)

### Added
- Pointer prediction: `data-sd-predict` targets get an `sd:predict` event
  (`via` `path`, `hover`, `touch` or `focus`, and `eta` in ms on a path) when
  the mouse heads for them, once per approach, and `data-sd-predicted` while
  predicted. `data-sd-prefetch` links also add `<link rel="prefetch">` for
  their same-origin URL, skipped under Save-Data. `predict(el, fn)`,
  `prefetch(url)` and `initPredict()` from `signal-design/js`; `init()` calls
  `initPredict()`.

## 1.4.64 (2026-11-13)

### Changed
- Switches are 24px tall (`--sd-hit`, 44px, on a coarse pointer) and sliders are 24px tall. The box grows; the 32 by 18 switch track and its thumb, and the slider track and thumb, are drawn at the same size. The switch edge is now an inset shadow, so a consumer that styled its `border-color` sets `--sw-edge` instead.
- `sd-message-ref` is at least 24px tall.

## 1.4.63 (2026-11-11)

### Removed
- `sd-composer`: the 1px `--sd-fg` outline that drew around the whole box while
  the text field held focus. The composer keeps its bottom edge and the caret;
  a focused button inside still takes its own ring.

## 1.4.62 (2026-11-10)

### Fixed
- `data-sd-tip`: a tooltip on a control inside an open modal dialog shows above the dialog instead of behind it.
- `toast()`: a toast raised while a modal dialog is open shows above it and its action button can be clicked. The toaster moves into the open modal and back to the page when it closes.
- `toast()`: a toast with an action stays while its button has keyboard focus and counts down again when focus leaves (WCAG 2.2.1).
- `role="tab"`: the arrow, Home and End keys skip a tab that is `disabled` or `aria-disabled="true"`, so selection and focus stay on the same tab.
- `role="tablist"` with `aria-orientation="vertical"`: ArrowUp and ArrowDown move between tabs. ArrowLeft and ArrowRight still work there, and a horizontal tablist is unchanged.
- `data-sd-shell="drawer"` and React `AppShell`: closing the phone drawer by Escape, the toggle or the scrim returns focus to the control that opened it, if it is still on the page, instead of leaving it on `<body>`.
- `sd-dialog`: Escape with an open `[popover]` (menu, popover, hovercard) closes only the popover; the next Escape closes the dialog. A `popover="manual"` still lets Escape close the dialog.

## 1.4.61 (2026-11-10)

### Fixed
- Windows contrast themes (`forced-colors: active`) no longer hide state. The
  system repaints every fill and drops every shadow, so a pressed segment, the
  current sidebar link, the selected tab and a ticked checkbox looked like their
  neighbours. The selected, pressed or current item now takes the system
  selection colors (`Highlight`, `HighlightText`) in `sd-seg`, `sd-chip`,
  `sd-btn` and `sd-icon-btn` with `aria-pressed`, `sd-tabs`, `sd-nav`,
  `sd-sidenav`, `sd-sidebar-link`, `sd-rail-item`, `sd-item`, `sd-pagination`,
  `sd-reactions`, the emoji picker, `sd-grid-picker`, a selected table or tree
  row, and the focused or active row of an `sd-menu`. A chosen `sd-poll-option`
  and a selected `sd-message` take a `Highlight` frame; the current
  `sd-rail-tile`, `sd-row`, step and option card show their marker.
- In a contrast theme a checkbox shows its tick or dash, a radio its inner
  square and a switch its thumb; a slider shows its track and thumb, and
  `progress` and `meter` show a framed track with the value filled. They were
  blank boxes, and the slider and progress bar were invisible.
- `sd-sidebar-link`, `sd-sidenav` rows and `sd-item` no longer all show the
  current-item edge in a contrast theme.
Nothing changes outside forced colors: every rule is in
`src/components/contrast.css` under `@media (forced-colors: active)`.

## 1.4.60 (2026-11-10)

### Added
- `sd-machine`: a driven machine can say how a node looks and what happened to
  a token. `machine.set(id, { tone, frozen, label, meta })` retones, freezes
  (muted, dashed) and renames a node live; a `checks` node takes
  `set(id, { items })` to rebuild its chips, `keep: true` to leave a finished
  run's chips until the next run, and a finish outcome with
  `items: { name: "done" | "failed" | "skipped" }` to set chips by name (the
  failed step lights red), with `{ outcome: "fail", items }` adding to a named
  outcome. `machine.status(key, status)` retones a held or moving token (a
  stalled run), `machine.fold(key, intoKey)` glides one token into another and
  merges the counts, and `machine.clear()` empties tokens, dots and counts for
  a replay. A `sink` shows `set(id, { value })` with the flip (a release tag),
  and `machine.emit()` on a sink sends a copy down each of its wires.
- `sd-machine`: a `link` on a node, or on a token passed to `machine.start()`,
  makes it a button; a click or Enter fires an `sd:machine` event
  `{ type: "open", node, key, link }` and the host decides what to open.

## 1.4.59 (2026-11-10)

### Added
- `sd-machine` driven mode: a spec with `driven: true` starts nothing by
  itself, and the host draws its own events with `machine.emit()`,
  `machine.start()`, `machine.finish()` and `machine.land()`, naming tokens
  by a key it picks. `instant: true` draws what is already true without a
  glide, and a driven hold's progress follows `hold` as an estimate until
  `finish()`. A line dot judged failed stays failed when another node judges
  it done.

## 1.4.58 (2026-11-09)

### Fixed
- A `sd-machine` board that overflows now takes a tab stop while it actually
  scrolls, so keyboard users can reach and scroll it; the stop goes away when
  the machine fits again. Fixes an axe `scrollable-region-focusable` violation
  at phone width.

## 1.4.57 (2026-11-09)

### Changed
- The docs sidebar is an `aside` landmark now ("Library navigation"), so the
  filter field, the tier radios and the release link sit inside a landmark and
  the axe `region` rule passes on every library page.

### Added
- `sd-machine` and `mountMachine(figure, spec)` from `signal-design/js`: a live
  state machine drawn from one JSON spec. Stations (`box`, `press`, `scan`,
  `checks`, `line`, `source`, `sink`, and any kind added with `defineKind()`)
  hold tokens for a while, pick a weighted outcome and send them down
  right-angle wires. Tokens glide with a short trail, wait at a station's
  port, and with `queue: "latest"` fold into the newest waiting token. A node
  with `judge: true` colors the dots of the line its tokens came from. One
  clock drives every frame; it scales with `speed`, stops off screen and in a
  hidden tab, and under reduced motion nothing plays until asked.
  `machine.set(id, patch)` changes a station while it runs and
  `machine.load(spec)` swaps the machine. Status colors follow
  `data-chart-theme`.
- `sd-machine-chain`: static steps joined by arrows, dashed until a
  `data-status` is set.
- A Machine library page, and a Flow example app that runs continuous flow,
  a pull-request loop, the agent-run queue and a kitchen line, with a station
  inspector and a spec editor.

### Fixed
- The hard-rule sweep no longer loses clicks to mid-transition layouts: the
  shell and chat checks wait out the finite animations of what they just
  toggled or hovered before the next click, and a busy run now warms every
  showcase page once before the pool, so a cold dev-server compile burst
  cannot push a page load past its timeout. A failed step names the locator
  from Playwright's call log, so a lab incident says what did not click.

## 1.4.56 (2026-11-09)

### Fixed
- A hovered message-menu item no longer loses its label: the hover fill used
  the `background` shorthand, which wiped the shimmer's text-clipped
  `background-image` and left `-webkit-text-fill-color: transparent` painting
  nothing. The fill is `background-color` now, so the shimmer and the hover
  tint compose; the danger item's hover fill too.

## 1.4.55 (2026-11-08)

### Changed
- Living table rules are indexed by tag, not tried on every element
- Form and segmented-control rules are indexed by tag, not tried on every element
- Navigation rules are indexed by tag and attribute, not tried on every element
- Base element rules are indexed by tag, not tried on every element
- Chat and feed rules are indexed by class, not tried on every element
- Mascot rules are indexed by class, not tried on every element
- Surface ring colors and muted rows are indexed by class, not tried on every element
- Shimmer color exceptions stop being tried on every element
- Nav-link shimmer rules stop being tried on every element

## 1.4.54 (2026-11-08)

### Changed
- Chart color rules stop being tested against every element on the page

## 1.4.53 (2026-11-08)

### Changed
- Group avatar grid: one rule block and a comment that states the letter math
- Slash commands, pending messages, option cards, invalid fields and small group avatars now read and focus properly

## 1.4.52 (2026-11-08)

### Changed
- A theme switch repaints at once and costs a third less

## 1.4.51 (2026-11-08)

### Changed
- Text fields now show a 3:1 bottom edge so every field reads as a field

## 1.4.50 (2026-11-07)

### Changed
- Status colors reach 4.5:1 on selected fills in every theme

## 1.4.49 (2026-11-07)

### Changed
- Secondary text gets brighter in ink and graphite and darker in paper, for AAA contrast

## 1.4.48 (2026-11-07)

### Changed
- Source Code Pro loads a 12 KB Latin file instead of the 72 KB whole font

## 1.4.47 (2026-11-06)

### Changed
- Charts: `createChart` accepts `unit` to override the preset's unit on the
  axis, thresholds, events and tooltips, so the `bandwidth` preset plots any
  per-second series (tok/s) without printing Gbps.
- Charts: non-Mbps, non-ms values format compactly (`4.4K/min`,
  `2.1M/min`) instead of up to 4 decimals.
- Charts: the `core` preset's `y1` ticks use the first `y1` series' unit
  instead of a hard-coded ` ms`.

## 1.4.46 (2026-11-06)

### Changed
- `sd-rain` clears each frame before painting its background, so a
  transparent `--sd-shell-bg` draws rain over whatever is beneath (a camera
  in an OBS overlay) without smearing.

## 1.4.45 (2026-11-04)

### Changed
- Regions and boxes are told apart by background tone instead of borders. New
  tokens: `--sd-tone-0` to `--sd-tone-3` (chrome, side panels, content,
  raised), `--sd-field-fill` (a field, chip or plain button: the fg mixed in at
  4% over its parent), the edge shadows `--sd-edge-below`, `-above`, `-left`
  and `-right` where a bar or panel meets what scrolls beside it, and
  `--sd-lift` for menus, popovers and dialogs. Tailwind gets `bg-tone-0` to
  `bg-tone-3`.
- The shell: the rail, sidebar, header, dock, aside, titlebar and status bar
  lose their hairlines for tone and edge shadows; rail tiles are filled. The
  main content box keeps its edge.
- Fields, selects, segmented controls, default buttons, chips, cards, polls,
  previews, tables and code blocks are filled, not outlined. Focus, status
  colors, selection markers, dashed drop zones, chart axes, the timeline and
  the checkbox, radio, switch and slider outlines keep their lines.
- `--sd-container` is now `--sd-tone-2`, and `--sd-fg-faint` is a step
  lighter in ink and graphite and a step darker in paper, so it keeps 4.5:1 on
  a field inside a card.

## 1.4.44 (2026-11-04)

### Changed
- `sd-flow` on phones (40rem and narrower): no stage is narrower than
  `--stage-w-min` (15rem), whatever `--stage-w` an app sets inline, so a stage
  head has room for its name, meta and count.
- A stage head keeps its name whole and shortens the meta and count first,
  instead of cutting the name to "A…".
- On phones, the shell header drops out when its `sd-shell-header-end` is
  marked `sd-desktop-only`, instead of leaving an empty bar and gap. Put the
  same status in `sd-shell-topbar-end`.
- The top bar's `sd-wordmark` is at least 44px square, a touch target.
- Every hover shimmer plays to the end after the pointer leaves: buttons,
  tabs, menu items, chips and segmented choices too, not only links.
- The shimmer's band is the text's own color pushed toward `--sd-flash`
  (lighter on dark themes, darker on light) instead of `--sd-flash` itself,
  and the text ahead of it is the same color dimmed instead of
  `--sd-fg-subtle`. A toned button now sweeps in its tone.
- Every link that shimmers now finishes its sweep after the pointer leaves,
  and takes 1.4s: sidebar, rail, nav, breadcrumb and menu links too, not only
  plain text links. Buttons, tabs that are buttons, and other controls still
  stop when the pointer leaves. Links that never shimmered, such as
  `sd-link-card`, still don't.
- The hover shimmer is slower: 1s on controls and 1.4s on text links, up from
  700ms. `@keyframes sd-sweep` stays for code that uses it.

### Added
- `data-phone-nav="bottom"` on `sd-shell`: on phones a shell with no sidebar
  keeps its rail as a tab bar under the page, in thumb reach, instead of
  behind the top bar's menu button. The rail's home link and separator drop
  out, its tools stay at the end, and the bar hides while the keyboard is up.
- `sd-plot` takes `data-readout="stack"`: on phones (40rem and narrower) the
  `sd-plot-readout` sits in a strip above the plot instead of over the line,
  and `--h` stays the chart's height. Wider screens are unchanged.
- `sd-shell-topbar-end`: a slot at the end of the phone top bar, after
  `sd-shell-topbar-label`, for a status or actions.
- Hover shimmer: `--sd-sweep-duration` and `--sd-sweep-easing` set its speed
  and the curve of its progress on any element or ancestor. Its place is the
  registered `--sd-sweep` (0 to 1); `data-sd-sweep="progress"` draws the band
  where the page sets it. `initSweep()` from `signal-design/js` (called by
  `init()`) lets text links and `data-sd-sweep="hold"` finish the sweep after
  the pointer leaves; `data-sd-sweep="hover"` opts a link out.

### Fixed
- On phones, choosing a page link in the drawer's rail (`sd-rail-item` or
  `sd-rail-home` with an `href`) now closes the drawer, in `init()` and in the
  React `RailItem` and `RailHome`. A rail item with `data-sd-section` still
  only opens its sidebar panel. Apps no longer need `data-sd-shell="close"` on
  every rail link.
- Hover shimmer: text no longer disappears while a sweep plays on after the
  pointer leaves. Segmented buttons, breadcrumb links and the current sidebar
  and rail items reset their own `background`, which dropped the sweep's
  gradient but kept its transparent text fill.

## 1.4.43 (2026-11-01)

### Added
- React `Art`: a pixel art piece drawn as React elements, with `tone`,
  `muted`, `flip` and `label`, so a React app needs no `initArt()` and no
  markup strings. `artRects()` from `signal-design/js` gives any framework the
  same rects `artSVG()` draws.

### Fixed
- A chart destroyed in the frame after a theme change no longer repaints and
  throws: the queued theme repaint is cancelled on `destroy()`.

## 1.4.42 (2026-11-01)

### Added
- `data-sd-ornaments-style="circuit"`: ornaments as circuit traces (square
  runs on the grid that end in pads, with vias), in any corner or edge.
- `sd-art` + `data-sd-art`: pixel art pieces in the theme's ink. Fifteen tech
  pieces (router, switch, server, database, chip, signal, wifi, mast,
  battery, globe, packet, terminal, laptop, shield, gear) and sixteen nature
  pieces (pine, oak, sprout, mountain, sun, moon, cloud, birds, rock, grass,
  flower, mushroom, acorn, leaf, waves, signpost), with `data-tone` on their
  signal cells, `data-flip`, `ART_SETS` and `defineArt()`.
- `sd-mascot` + `data-sd-mascot`: mascots that share eight moods
  (`data-mood`) and one behavior: IRIS, the watcher, and an eagle, a squirrel
  and an elephant. Eyes follow the pointer, a press hops, `aria-busy` runs
  each one's loop (IRIS scans, the eagle beats its wings, the squirrel swishes
  its tail, the elephant flaps its ears), and a rare blink. `setMascot()`,
  `setMood()`, `lookAt()`, `mascotSVG()`, `defineMascot()` and the
  `sd:mascot` event drive it from code. `sd-iris` + `data-sd-iris` is IRIS
  shorthand. `initArt(root)` draws pieces and mascots a framework rendered later.
- `sd-art-scene`: pieces and a mascot placed on one cell grid that scales in
  whole pixels, with `sd-art-horizon` for the ground line.
- Showcase: an Art page with the mascots, their moods and sizes, both piece
  sets, six scenes with a mascot swap, circuit ornaments and an empty state.

## 1.4.41 (2026-11-01)

### Fixed
- `sd-message`: a tap on a touch screen no longer tints the row, reveals its `sd-message-actions` bar or swallows the first tap on a button inside it (a thread chip took two taps on iOS). The `:hover` reveal now applies under `@media (hover: hover)`; `:focus-within` and `data-hover` still show the bar, and `sd-reactions-add` stays visible where nothing hovers.

## 1.4.40 (2026-11-01)

### Fixed
- `sd-tasklist`: on a phone every item row is `--sd-touch` tall (44px) and the whole label is the target; on a desktop pointer it stays 30px. The checkbox sits on the first line of a long item instead of its middle. A long name of whoever ticked an item drops under the item (still right-aligned) or is cut with an ellipsis, so it no longer squeezes the item text into mid-word breaks. No markup or React change.

## 1.4.39 (2026-11-01)

### Fixed
- `sd-event-card-rsvp`: pressing an answer no longer resizes it or reflows the other two. The check icon sits in room every answer keeps (absolute, at the start), and the answers share the row in equal growth, wrapping to a stack on a narrow card. No markup or React change.

## 1.4.38 (2026-11-01)

### Fixed
- `sd-ack-count`: the n/m count no longer drops onto a row of its own when the squares wrap on a narrow message. It is drawn before the squares, so it stays beside the Got it button and the strip wraps under it. No markup or React change.

## 1.4.37 (2026-10-31)

### Fixed
- `sd-message-menu`: on a coarse pointer each row is at least `--sd-touch`
  (44px) tall. They stayed at 34px because the menu's own row rule outranked
  the touch rule.

## 1.4.36 (2026-10-31)

### Fixed
- `sd-message-actions` on a coarse pointer stays inside its message and scrolls
  sideways. With its full nine buttons it was wider than a phone and its first
  buttons hung off the left edge.

## 1.4.35 (2026-10-31)

### Changed
- On a coarse pointer every control is now at least 44px tall: `--sd-touch` is
  `--sd-hit` (44px) there, and stays 40px for a mouse. `sd-btn`, `sd-seg`,
  `sd-pill`, `button.sd-chip`, `.sd-message-actions` and the rest that used
  `--sd-touch` follow. Desktop geometry is unchanged.
- `sd-emoji-grid` on a coarse pointer fills its row with as many 44px cells as
  fit (it was a fixed eight columns), so the grid does not overflow its panel.

## 1.4.34 (2026-10-31)

### Fixed
- Icon buttons are 44 by 44 px on a coarse pointer. `sd-icon-btn` measured 36 by
  40, so the Remove and Mark read buttons in `sd-item-actions` were hard to hit.
  The same floor now covers `sd-btn-icon` (the composer buttons, the link card
  dismiss, `sd-voice-play`) and `sd-voice-speed`; a chip's dismiss button keeps
  its 16 px glyph and gains a transparent 44 by 44 hit area. A new `--sd-hit`
  token holds the 44 px. A mouse keeps the desktop sizes.

## 1.4.33 (2026-10-31)

### Added
- React `AckBar`: `showAction={false}` drops the "Got it" button for the
  announcer, who sees the squares, the n/m count and the `waiting` names only.
  The default is unchanged.

## 1.4.32 (2026-10-31)

### Added
- `sd-item-row` and `sd-item-actions`: a trailing action slot for `sd-item`. A box holds the link and an actions cell as siblings, shares hover, focus and current state, shows the action on hover and focus (always on touch), and keeps long text clear of it. Works inside `sd-activity` for Mark read and Remove.

## 1.4.31 (2026-10-31)

### Changed
- The component tables in `AGENTS.md` and `README.md` are generated from one file per entry in `docs/tables/`, so parallel changes no longer edit the same rows. The tables read the same, with a marker comment around each.

## 1.4.30 (2026-10-31)

### Added
- `sd-ack` (+ `-cells`, `-count`, `-waiting`) and React `AckBar`: the "Got it" row under an announced message, with a primary button, a square per member (acknowledged in success, waiting as a pending outline), the n/m count in mono and an optional muted "Waiting on" line for the announcer. After the reader answers, the button reads as done.

## 1.4.29 (2026-10-31)

### Added
- `sd-welcome` (+ `-head`, `-name`, `-count`, `-rules`, `-labels`): the screen a new member sees once on entering a group, as a frameless block for the conversation area or a dialog body. It holds the group tile, name and member count, numbered rules, interest labels as `sd-chip` toggles (a picked one is success with a check) and a primary "Agree and enter" button.

## 1.4.28 (2026-10-31)

### Added
- `sd-tasklist` (+ `-head`, `-label`, `-count`, `-title`, `-items`, `-add`) and React `TaskList`: a checklist posted in a message, with a done/total count, a success progress bar, a checkbox per item with the name of whoever ticked it, and an Add item row. It is separate from the flow's `sd-checklist` (named checks with a result).

## 1.4.27 (2026-10-31)

### Added
- `sd-cw`: an image or attachment (`sd-shot` or `sd-file`) behind a solid cover, with a chip such as `CW · spiders` and a Show button, until the reader opens it. Shown, a strip above the media keeps the chip and a Hide button. `aria-expanded` on `sd-cw-toggle` is the state, closed media is out of sight, tab order and assistive tech, and `data-sd-cw` wires the click and fires `sd:cw`. React gets `ContentWarning` (`label`, `open`, `defaultOpen`, `onOpenChange`, `showLabel`, `hideLabel`).

## 1.4.26 (2026-10-31)

### Added
- `sd-emoji-picker`: a group's own image emoji. A category button with `data-group` shows the group's initials or an `img`, the grid holds `img` buttons (`aria-current` marks the one the footer names), `button[data-add]` is the empty slot to add one, and the footer shows the image with its `:name:` in mono.
- `sd-emoji`: an `img` emoji sized to the line (`1.25em`) inside message text, with `alt=":name:"`.

## 1.4.25 (2026-10-31)

### Added
- `data-recording` on `sd-composer`: swaps the row for the recording bar (`sd-composer-discard`, then `sd-composer-rec` with a blinking pending `sd-dot`, `sd-composer-rec-time` in the pending tone and the live `sd-composer-rec-wave`, then send in its primary look).
- `sd-composer-mic`: a ghost mic button that takes send's place while the composer is empty.

## 1.4.24 (2026-10-31)

### Changed
- Add a no-write AI-files check to run before the push

## 1.4.23 (2026-10-31)

### Added
- `sd-roster-sub`: a mono second line inside `sd-roster-name`, such as the ghost id under a private name. A row that holds one is 48px tall.

## 1.4.22 (2026-10-31)

### Added
- `sd-event-card` (+ `-head`, `-title`, `-line`, `-who`, `-count`, `-rsvp`, `-add`) and React `EventCard`: an event posted in a message, with who is coming and Going, Maybe and Can't buttons. `aria-pressed` marks the viewer's answer, drawn in success with a check.

## 1.4.21 (2026-10-31)

### Changed
- Remove the rows my last AGENTS.md merge duplicated

## 1.4.20 (2026-10-31)

### Added
- `sd-voice` (+ `-play`, `-wave`, `-time`, `-speed`): a voice note inside a message, with a square play and pause button, a waveform of thin bars lit up to `--progress`, the time in mono and a speed chip. The app owns the audio. React `VoiceNote` (`peaks`, `duration`, `position`, `playing`, `speed`, `onPlayingChange`, `onSeek`, `onSpeedChange`): click or drag the waveform to seek, arrow keys seek, Space plays.

## 1.4.19 (2026-10-31)

### Added
- `sd-profile`: a person's card for an `sd-hovercard` or `sd-dialog-body`: a large avatar with the name and status line, an About bio, Groups you share and Message and Call actions.

## 1.4.18 (2026-10-31)

### Added
- Silent mark and send menu, built from what is there. An icon-only `bell-off` item in `sd-message-meta` (`role="img"`, `aria-label="Sent silently"`) marks a message sent without a notification, and `data-sd-contextmenu` on `sd-composer-send` opens an `sd-message-menu` of `sd-menu` rows (Send silently, Send when a person is online, Schedule) on right-click or long press. Showcase block on Composer; no new class.

## 1.4.17 (2026-10-31)

### Added
- `sd-avatar-grid`: a group chat's avatar, up to four members (one letter or picture each) as one two-by-two square the size of one avatar, for a conversation row and its header. React: `AvatarGrid`.

## 1.4.16 (2026-10-31)

### Changed
- The suggestion list now sets `aria-selected="true"` on the active option (as the README already said), so it shows the menu's current marker. A command row is filtered by its name, not by its argument hint.

### Added
- A saved-message row with a reminder on the People page. It needs no new class: `sd-item` with an `sd-item-mark` bookmark, and `sd-badge data-tone="pending"` holding a clock icon and the time.
- `sd-suggest-command`: a slash-command row for the composer's suggestion list, with the command in mono and its arguments faint on the right. `data-sd-trigger-start="/"` opens the list only when the text starts with `/`, so `@` mentions keep working on the same textarea, and `data-trigger` on an option keeps it to one trigger character.

## 1.4.15 (2026-10-31)

### Added
- `sd-activity` and `sd-item-mark`: an activity inbox as tabs over `sd-item` rows, each with a 24px bordered mark, the actor's name in `--who` and a muted action, a faint "group › #channel" line and a mono time. `data-unread` shows a pending-tone square at the row's left edge.

## 1.4.14 (2026-10-31)

### Added
- `sd-catchup` (+ `-head`, `-title`, `-stat`, `-list`, `-mark`, `-text`, `-count`, `-actions`): the "While you were away" card for the feed above the first unread row, with up to three glyph-led lines and two buttons. The new-messages line under it is the existing `sd-marker` with `data-tone="pending"`.

## 1.4.13 (2026-10-31)

### Added
- `sd-thread-chip`: the summary under a root message (up to three avatars, the reply count and the time of the last reply). A button; `aria-expanded` while its thread is open. React `ThreadChip` (`participants`, `label`, `time`, `dateTime`, `open`, `controls`).
- `sd-thread` (+ `-head`, `-title`, `-body`, `-root`, `-replies`, `-foot`): a thread panel for the shell's aside or on its own, with the root message, compact replies and a composer.
- `data-compact` on `sd-message`: no time column, for narrow panels.

## 1.4.12 (2026-10-31)

### Added
- `sd-command-search`: the palette's search field holds an optional icon at the start and a key hint (`sd-kbd`) at the end of the input. `CommandPalette` takes `icon` and `kbd` for them and always renders the input inside this wrapper.
- `sd-menu-lead`: an element before an option's label, centred on the row. `ListItem.leading` sets it in `Combobox` and `CommandPalette`, and `setOptions()` takes `leading` as text or a node. The lib page's command block gains a quick-switcher example.
- `sd-spoiler`: inline text in a message behind a solid block until the reader opens it. `aria-expanded` is the state, closed text is out of selection, find and screen readers, and a faint fill marks it once open. `data-sd-spoiler` wires click, Enter and Space and fires `sd:spoiler`; React gets `Spoiler` (`open`, `defaultOpen`, `onOpenChange`, `label`). New label `spoiler.label`.

### Fixed
- A toned `sd-avatar` inside an `sd-menu` row keeps its own text color instead of taking its fill as the text color, which hid the initials.

## 1.4.11 (2026-10-31)

### Changed
- Lift graphite's extra violet over 4.5:1

## 1.4.10 (2026-10-31)

### Changed
- Reapply "Draw check-double inside the icon inset"
- Revert "Draw check-double inside the icon inset"

## 1.4.9 (2026-10-31)

### Added
- `button.sd-file` (or `a.sd-file`): a file row with no preview under it can be one button that opens the file. It takes the pointer, start-aligned text and the row's own font and color.

## 1.4.8 (2026-10-31)

### Fixed
- `sd-window-controls` gives Signal's own icons (`svg.sd-icon`) a 20px box, so `<Icon name="close">` in a window control is no longer shrunk to an 8px glyph. Hand-drawn SVGs keep their 12px box.

## 1.4.7 (2026-10-31)

### Changed
- `sd-emoji-scroll` styles its category headings at any depth, so a virtualized list that wraps each row in its own element keeps the heading style.

## 1.4.6 (2026-10-31)

### Added
- Icons for a chat app's rows, calls and channel pictures, 44 in all, drawn on the same grid with the same 1.5 square-cap stroke: status (`check-double`, `info`, `help`, `clock`, `timer`, `block`, `shield-check`, `shield-alert`); chat (`select`, `image`, `file`, `join`, `leave`, `bell-off`, `megaphone`, `speaker`, `speaker-off`, `mic`, `phone`, `phone-off`); people and review (`person-remove`, `view-off`); interface (`arrow-right`); and pictures for a channel, a place or a group (`archive`, `bag`, `beaker`, `bolt`, `book`, `building`, `bulb`, `calendar`, `desktop`, `fire`, `flag`, `gift`, `globe`, `home`, `key`, `puzzle`, `rocket`, `tag`, `terminal`, `trophy`, `wrench`). `IconName` lists them, so `<Icon name>` types them.

## 1.4.5 (2026-10-31)

### Added
- `sd-file-preview`: a `<pre>` under an `sd-file` row that shows a text file's first lines, full width, mono and muted, clipped to 7 lines with an ellipsis.

## 1.4.4 (2026-10-31)

### Changed
- `sd-shot` has `max-width: 100%`, so a frame with a set width never overflows a narrow column.

### Added
- `button.sd-shot` as an image attachment: the border strengthens on hover and focus, and `sd-shot-hint` (a decorative icon) fades in then.
- `sd-shot[aria-busy="true"]` shows `sd-shot-status` (a Downloading chip) and hides the hint; `sd-shot[data-failed]` shows `sd-shot-note` (a danger reason) in place of the media, with a dashed border.

## 1.4.3 (2026-10-31)

### Changed
- `.sd-link-card[role="link"]` hovers like `a.sd-link-card` (the start edge turns `fg`) and takes the pointer cursor, so an app that opens the card itself can render a `<div>`. `sd-link-card` is now `position: relative`.

### Added
- `sd-link-card-media`: a link card that is only an image, GIF or `<video>`, shown whole (up to 20rem, `--sd-media-max`, or `sd-link-card-compact` for 6rem) with no padding classes.
- `sd-link-card-dismiss`: a button slot that removes a preview. It holds the top of the end column and floats over the corner of a hero or media card.
- `sd-link-card-thumb-label` and `sd-link-card-thumb-action`: a label and a button over the corners of a media thumb, such as Paused and Play on a GIF.

## 1.4.2 (2026-10-31)

### Added
- An `sd-badge` right after `sd-message-author` says what the author is, such
  as Agent, and keeps 8px from the text. In `sd-roster`, a badge after
  `sd-roster-name` takes the row's end, so a long name truncates first.
- `sd-checklist`: named checks with a square status mark, a result in the
  status color (`data-tone` for an exception) and, on a running check, a
  2px progress line from `--value`. It takes `sd-flow`'s `data-status`
  words and follows `data-chart-theme` (mono or spectrum). CSS only.
- Decision polls: `sd-poll-head` holds the state badge and the time left,
  `data-tone` on `sd-poll` lights its start edge while it waits,
  `data-chosen` marks the picked option (the only one drawn as selected once
  it is set), and `sd-poll-voters` names who tapped an option, each name in
  its `--who`. `sd-poll-foot` is a meta row under the options. A check icon
  (`sd-icon`) in an option's text is spaced and aligned.
- `sd-flow`: a pipeline chart of stages and jobs on a dot grid, joined by
  CSS-drawn edges. `data-status` (`done`, `running`, `queued`, `waiting`,
  `failed`, `skipped`) sets each stage, job and legend mark; edges leave a
  stage solid, dashed or grey by its status; `--value` fills a stage head
  and a running job. Mono or spectrum through `data-chart-theme`. CSS only.
- `sd-link-card-actions`: a row of buttons under a link card's text, for an
  embed shaped like a link card, such as a group invite with Join.

### Fixed
- A disabled `sd-poll-option` (a closed or decided poll) keeps full contrast
  and no hover instead of the 35% disabled-button dim. Long questions and
  option text wrap instead of overflowing, and the count keeps its width.
- A link card's text wraps a long unbroken word instead of widening the card
  past its column.

## 1.4.1 (2026-10-30)

### Changed
- A count in `sd-icon-btn` sits after the icon instead of over its corner,
  so it no longer covers the glyph.
- The chat example is one joined surface and behaves like a live room: the
  feed follows new messages, Rosa's typing ends in a message, your first two
  messages get an answer, R, E, C and P act on the hovered or focused
  message, Up in an empty composer edits your last message, Escape drops a
  reply, a quoted line jumps to its message, the message menu offers Edit and
  Delete on your own messages and Pin or Unpin on any, Delete folds the row
  out with Undo, and Retry resends in place. Reply uses the reply icon
  everywhere. On a phone, a long press opens the message menu with the quick
  reactions over the message, and the keyboard's return key reads Send
  (`enterkeyhint`).
- Gradients are allowed. `signal-design check` no longer fails a CSS gradient,
  as a background or as a mask, and the shell's crumb and action bars fade out
  at their ends again.
- Loops are allowed, decoration included. Rule 6 now asks only that transitions
  run 120–200ms.
- `signal-design check` now fails text in a weight other than 400 and 500 (600
  in the reading face), or in a font family that is not `--sd-font-sans`,
  `--sd-font-mono` or `--sd-font-reading` on that element. The rule is `type`.
- `signal-design check` now fails a color that is the same in the ink and paper
  themes and is not the value of any `--sd-*` token in ink, in paper or in the
  theme the page is in, on a text, background, border or outline. The rule is `color`. Every element with
  `data-theme` flips along with `<html>`, so a themed subtree or an app root is
  checked too. Tints of a token and a person's `--who` and `--edge` pass. A hex
  copied from a token's value passes; the rule cannot tell it from the token.
- `signal-design check` now fails navigation and headings (`h1`-`h6`, `nav a`,
  sidebar links, rail items, tabs, breadcrumb links, and an icon in one) whose
  text color is a signal role. The rule is `nav-color`. Status inside a
  `data-tone`, badge, count, dot or status, and a person's `--who`, pass.
- `signal-design check` now fails a view with more than one visible
  `sd-btn-primary`. The view is the page, or the open dialog or popover the
  button is in. The rule is `primary`; a gallery that shows variants takes
  `data-sd-check-ignore="primary"`.
- `signal-design check` now fails a visible text field or textarea whose only
  name is its placeholder: it has a placeholder and no `<label>`, `aria-label`,
  `aria-labelledby` or `title`. The rule is `label`. axe accepts a placeholder
  as a name; WCAG 3.3.2 does not, because it disappears when the user types.
  The two size demos on the Fields page now have labels.
- The gate is stricter. A project that passed `signal-design check` before can
  fail now on `type`, `color`, `nav-color`, `primary` or `label`. `--skip <rule>`
  or `data-sd-check-ignore="<rule>"` is the way out while the project fixes it.
- Every finding starts with its rule, so the text changed: `console error:` is
  now `console:`, `horizontal overflow Npx` is `overflow: Npx wider than the
  window`, `font not loaded` is `fonts: not loaded`, and `a11y <id>` is
  `a11y: <id>`. A script that matches the old text needs the new.
- The time axis date adapter reads the locale from the chart's options. With no locale set, ticks and tooltips are the same strings as before.
- The five example apps are real app screens instead of ACME demos.
  `shell.html` is a container dashboard: rows open to Restart, Follow logs
  and a Remove that asks first. `chat.html` is a group channel in the full
  app frame: group rail, resizable channel sidebar, a poll, replies, and
  members by role. `form.html` is AI settings: connected servers, a found server,
  command-line agents, and an add-a-server form that validates on blur and
  says why Detect and Connect are off. `charts.html` is a usage stats screen:
  range, tiles, CPU and memory plots with a limit line, and a per-container
  table. `landing.html` is a one-screen download page for a desktop app.
- The chart gallery and the formatting table moved from `charts.html` to the
  charts library page.
- `AGENTS.md` and the README point at `showcase/chat.html` for the whole app
  frame, and at `showcase/shell.html` for a shell with no sidebar.
- The docs now say what `accent` does in the CSS: selected, active, now.
  Focus rings and the current item (`aria-current`) have always used `fg`,
  but `AGENTS.md`, the README, the Cursor rule, the token descriptions and
  the color page said accent was for focus. Hard rule 3 now reads "status and
  selection".
- The accent demos in the showcase read "Select" and "Active" instead of
  "Focus" and "Current".
- On phones `sd-breadcrumb` keeps only the current crumb, with no chevron,
  instead of cutting every crumb to its first letter. A trail with no
  current crumb stays whole.
- On touch screens a key hint goes away: a `kbd` inside `sd-btn`, `sd-pill`,
  `sd-marker-end` or a menu item, and a status bar cluster that is only a
  hint. A `kbd` in a sentence or in `sd-shortcuts` stays.
- On phones `sd-row-title` wraps to two lines before it is cut.
- A field's control keeps `5rem` of scroll margin, so focusing it from a
  failed submit leaves its label and message in view.
- The Cursor rule states the type rule as it is: two weights, 400 and 500,
  and families through `font-sans`, `font-mono` and `font-reading`.

### Added
- `data-sd-follow` on a feed scroller keeps the newest row in view while the
  reader is at the bottom: rows arriving, images loading, a composer or reply
  bar growing under it. Scrolled up, it holds still and shows the
  `sd-feed-jump` bar placed after the scroller; the bar's button rides back
  down in 200ms (at once under reduced motion). A framework that renders the
  jump bar leaves the attribute out.
- `data-joined` on `sd-shell-main` makes the header bar, the content and the
  dock one surface: no gap, no bridges, a hairline under the bar in line with
  the sidebar and aside heads, and the dock inset 16px (8px on phones). A
  composer in a joined dock keeps its own edge, with the typing line over it.
- `initKeyboard()` (called by `init()`): while a phone's on-screen keyboard
  is up it sets `data-sd-keyboard`, `--sd-view-height` and `--sd-view-top`
  on `<html>`, and `sd-shell` fits the screen above the keyboard and moves
  with the page the browser slid up, so the header stays and the composer
  sits on the keyboard. The status bar steps aside while you type. Before,
  iOS slid the whole shell up and the header left the screen. Framework apps
  can call it alone.
- `data-sd-contextmenu` opens its menu on a long press on a touch screen,
  where the finger lifts (iOS sends no right click). The held row carries
  `data-sd-held` and lights like a hover; on a coarse pointer the row starts
  no text selection or system callout.
- `sd-md`: styles for Markdown in a message. `.sd-message-text` styles inline `code`; `sd-md` wraps the blocks of a Markdown message (paragraphs, `blockquote`, `ul`, `ol`, `pre`, `table`), starts under the author and sets its own `white-space`. A fence's language rides on the existing `sd-code` and `sd-code-head`; a table sits in `sd-table-wrap`. Plain element selectors, so any Markdown renderer's output styles without classes.
- `signal-design check` names the rule in every finding: `corners`, `shadows`,
  `type`, `color`, `nav-color`, `primary`, `label`, `overflow`, `fonts`,
  `console`, `a11y`. `--skip <rule,...>` (or `--skip=<rule,...>`, repeats add
  up) turns rules off for a run, and an unknown name exits 2 with the list. An
  element with `data-sd-check-ignore="<rule> ..."` is exempt from those rules,
  itself and what it holds.
- `setLabels`, `getLabel` and `DEFAULT_LABELS` in `signal-design/js`: one table for the words the JS writes into the page (copy toasts, tag remove, sparkline trend, fps, table resize, sidebar toggle, window controls, countdown value text, stream alert defaults). English stays the default; `data-sd-empty` and an `aria-label` on the element still win. README "Translating labels" lists the keys.
- React: `busyText` on `Combobox` and `CommandPalette` (the Loading row), `pinLabel` and `collapseLabel` on `ShellToggle`, and `title` on a `TreeAction`.
- Charts: `locale` (a BCP-47 tag, default `"en"`) and `text` options on `createChart`, `setChartDefaults({ locale, text })`, `DEFAULT_CHART_TEXT`, and an optional `locale` argument on `formatTime`. Month names, am/pm and the 12 or 24 hour clock follow the locale.
- CSS: `--sd-tile-muted-label` replaces the `muted` mark a call tile draws (`sd-tile[data-muted]`).
- `play` and `pause` in the icon set: a right-pointing triangle outline and two vertical bars, on the same 24 grid inside the 4-unit inset, with the same 1.5 stroke, square caps and mitered corners as the rest. `IconName` lists them, and the icon page draws them with every other name.
- Icons: `hash`, `lock`, `reply`, `send`, `pin`, `people`, `settings`,
  `bell`, `smile`, `download`, `minimize`, `maximize`, `restore`,
  `container`, `chart`, `database`, `sliders`, `logs`, `theme` and `rain`.
- `.sd-rail-item:disabled` (and `aria-disabled="true"`) dims a rail section
  that is not available, like a disabled button.
- Checks: `shell-no-sidebar`, `shell-phone-label`, `table-sort-num`,
  and `chart-teardown`.
- `PRODUCT.md` and `DESIGN.md`: the product record and the visual system
  (tokens in front matter, named rules, components) for design agents, with
  `.impeccable/design.json` as its sidecar.
- Checks: `muted-rows` (contrast of muted rows in every theme),
  `form-errors` (a failed submit, in its own tab) and `phone-chrome`
  (breadcrumb, key hints and row titles on a touch phone).

### Fixed
- In the chat example, clicking anywhere on a message that is itself a reply
  started a reply to it: the action bar's Reply button and the reply state
  both used `data-reply`.
- On a touch screen the rail's search item no longer shows "Ctrl K". The
  coarse-pointer rule that hides a shortcut hint now covers a `kbd` directly in
  `.sd-rail-item`, and a rail label that holds only a hint is hidden whole. The
  library pages label that item "Go to a page" and add `aria-keyshortcuts` where
  the rail's search owns Ctrl K (a page with its own command palette keeps the
  key for it). The rule moved from `navigation.css` to `touch.css`.
- The form example's found-server and found-agent rows show a "Model" label over
  their model control. The agent's label says "optional" beside it, as the
  command form's does, instead of a placeholder.
- An `sd-shell` with no `sd-sidebar` kept four grid tracks on phones and
  squeezed `sd-shell-main` to about 96px. It now gets the full width.
- A sortable header with `sd-num` or `data-num` now aligns to the end like
  its cells. `th[data-sort]` used to reset it to the start.
- On phones the page name showed twice: in the top bar label and in the
  crumb chip under it. The chip and its bridge now hide when the top bar
  has a label.
- A chart destroyed before its font loaded threw an unhandled rejection
  when the font arrived.
- A split `sd-shell-header` in a joined `sd-shell-main` now joins as one bar,
  as `sd-shell-bar` does: as tall as the sidebar head with a hairline under
  it, the crumbs and the actions without their boxes, and the actions
  without their fade and its 4rem of padding. Before, the two boxes floated
  apart over the surface and the actions could run off a phone screen.
- Muted sidebar links and muted item avatars fell to 2.6:1 and 3.9:1. Both
  are now muted by color (`--sd-fg-faint`) instead of opacity and a filter,
  and read at 4.5:1 or better in every theme; a muted link returns to `fg`
  on hover and when current. A muted avatar photo is still shown in grey.
- A checkbox or radio with `aria-invalid="true"` now gets the danger border,
  as `:user-invalid` already did.
- The form example lands a failed submit on the first bad field with its
  label in view, keeps a danger banner with a live count at the top, and
  ties every error to its control with `aria-describedby`.
- The shell, chat and landing examples fit a phone: no stacked window
  chrome on chat, a header menu on the landing, a shorter header on shell.
- The `init()` doc comment lists `themeKey`, the shortcut that steps the theme
  (default `"shift+t"`, `""` turns it off), as the README already does. Before,
  the comment named only `theme`, `font` and `scrollbars`.

## 1.4.0 (2026-10-27)

### Changed
- `ToastProvider`'s `.sd-toaster` and `Tooltip`'s tip are manual popovers, so they paint above an open modal `<dialog>`. Their look is unchanged. A toast called while a dialog is open lifts the region above it. A toast over a modal can be read but not used: the page behind a modal is inert, so a click on a toast lands on the dialog (a centered `Dialog` closes on it unless it is `static`, a `Sheet` ignores it), and its action and hover hold work only once the dialog closes.
- React `DialogHeader` renders its title as an `h2` instead of a `span`, so the dialog has a heading for a screen reader, and `aria-labelledby` still points at it. `as` picks another level (`as="h3"`) or the old plain element (`as="span"`). The new `.sd-dialog-title` class resets the heading's type, margin and case, so the title looks exactly as it did.
- React `Tooltip`: one tip is open at a time on the page. Showing a tip closes the one that was open, where two could be open before (one opened by focus and one by hover, say).
- React `Dialog` always writes an `id` on its `<dialog>`: the one you pass (not `undefined`), or a generated one.
- `HoverCard` keeps its card beside the trigger while the page scrolls or resizes, and `HoverCard` and `HoverCardHost` share one card.
- Every optional prop in `signal-design/react` types is `prop?: T | undefined`, so a caller can pass `tone={undefined}` under `exactOptionalPropertyTypes`. `check.mjs` compiles a strict consumer with that option and fails on an optional property that lacks `| undefined`.
- The `@font-face` rules moved out of `tokens.css` into `font-<family>.css`. `signal-design`, `signal-design/css` and `dist/signal.css` still declare every face, so existing consumers get the same stylesheet plus the Literata faces, `--sd-font-reading` and the `sd-reading` rules.
- Showcase: one page per component type instead of nine long section pages.
  The rail holds five sections (Foundations, Components, Patterns, Scripting,
  Examples); each section's sidebar lists its pages under folding groups with
  page counts, and remembers folded groups. With the sidebar pinned a section
  opens its first page; collapsed, it peeks that section's pages in place.
  Crumbs read section, group, page, and each page ends with links to the pages
  before and after it.
- Old links keep working: `lib-components.html#components-buttons` and the
  other retired section pages redirect to the page that holds the block now.
- Field edges reach 3:1 against the page in every theme (WCAG 1.4.11). A new `--sd-line-control` token (Tailwind `border-line-control`) draws the edge of text inputs, selects, textareas, checkboxes, radios, addons, tags, number steppers and the composer. Hairlines between content keep `--sd-line`.
- `pnpm score` counts only what a user can see or reach: it skips visually hidden text, off-screen controls, controls that are already on or disabled, text links and scroll-only boxes on a phone, and schedule blocks (their size is the data). Hover counts a one-step fill change as feedback. `--components <file>` scores a branch's own snippets and usage notes, built with `SD_AI_OUT=dir node scripts/build-ai.mjs`.
- New `--text-3xs` token (12px, Tailwind `text-3xs`) for dense data: chart and schedule labels, counts, receipts, roster labels and small-avatar initials. Every 8 to 11px size in the components now uses it, so no Signal text renders under 12px.
- On a coarse pointer (phones, tablets) every control is at least `--sd-touch` (40px) tall, ranges, color inputs and sortable table headers included. A mouse keeps the desktop density. Text links in a sentence, checkboxes, radios and switches (their label is the target), and parts sized by their data are left alone.

### Added
- `sd-toolbar`: a row of toggle and action buttons with groups and separators, one tab stop, and `aria-pressed` styling (`sd-toolbar-btn`). A row wider than its container scrolls inside itself.
- `sd-manuscript` and `sd-manuscript-page`: a writing surface, one page at a reading measure (`--measure`, 40rem by default) on the canvas, with prose styles for headings, quotes and lists; `data-face="mono"` sets it in Source Code Pro.
- `sd-statusbar-seg`: status bar segments between hairlines, as text, a button, a toggle or a link, with an optional status dot.
- `signal-design/react`: `Toolbar`, `ToolbarGroup`, `ToolbarSeparator`, `ToolbarButton` (a toggle with `pressed` and `onPressedChange`), `ToolbarMore` (the overflow menu), `Manuscript` and `StatusSegment`. The toolbar keeps one tab stop and moves focus with the arrow keys, Home and End.
- Showcase example `react-editor.html`, and checks for the toolbar, status segments and manuscript in Chromium and WebKit.
- `sd-mark`: inline marks for a span of text something is attached to, keyed on `data-mark` (`comment`, `insert`, `delete`, `mention`, `entity`). Suggestions are green and pink like `sd-diff`, the open comment (`aria-current`) is the accent, a mention takes `--who`; comments and entities are grey, a resolved comment dots.
- `sd-hovercard`: a small preview panel that sits beside its trigger.
- `signal-design/react`: `Mark` and `HoverCard`. The card opens on hover after a delay or at once on focus, and closes on Escape, leave or blur; the pointer can move onto it.
- `sd-tree`: a nested document tree on `role="tree"`, rows indented by `--level`, a chevron that turns on `aria-expanded`, the selected item on `aria-selected`, and `data-drop` marks while an item is dragged.
- `signal-design/react`: `Tree` and `TreeItem`. One tab stop, the arrow-key pattern of an ARIA tree, `selected` and `expanded` as props. Reordering is a callback: `onMove` hears a drop or Alt+ArrowUp and Alt+ArrowDown and the app reorders its own data; no drag library.
- `signal-design/react`: `Combobox` and `CommandPalette` on the existing `sd-combobox` and `sd-command`. Items are passed in and filtered by label, keywords and value, or not at all with `filter={false}` for results you fetched; arrows, Enter and Escape, focus kept in the box with `aria-activedescendant`. `.sd-command-list` gets the scrolling list rule that `[data-sd-palette]` already had.
- `signal-design/react`: `RadioGroup` with `Radio` and `SegmentedControl` with `Segment` on native radios (one tab stop, arrow keys, `name` for forms), and `MenuItemCheckbox`, `MenuRadioGroup` and `MenuItemRadio` for `Menu`. A checkbox item leaves the menu open and a radio item closes it, as `init()` does.
- Art ornaments, drawn from Publighter's imagery: name a style next to the placement in `data-sd-ornaments` (`contours`, `lattice`, `waveform`, `dashed`, `book`, `stack`) and that picture replaces the dust. Still, 1px lines and small squares in the theme's text color, kept no louder than the dust (the README lists the contrast budget). `data-sd-ornaments-seed` gives each item its own contours, lattice or waveform.
- `ornamentArt()` and `ORNAMENT_ART` from `signal-design/js`, and the Art ornaments block on the Effects page.
- A check for the art ornaments in Chromium and WebKit: every style, theme and placement renders, is deterministic, adds no node, takes no click, moves nothing, and leaves text its contrast budget.
- `initScrollbars(mode)` in `signal-design/js`: turns on the auto-hiding scrollbars without `init()`. It sets `data-sd-scrollbars` on `<html>`, starts the scroll listener once however often it is called, and is safe beside React.
- `anchor` on `PopoverContent` and `MenuContent`: open a panel at a `{ x, y }` point, a rect, or an element or object with `getBoundingClientRect`, with no trigger. A context menu keeps the pointer in state and passes it as `anchor`. The corner sits on the point. The menu flips or shifts at the viewport edge and then overlaps the point by a few pixels, so a menu opened on mouse down is not light dismissed by the release. Light dismiss, Escape, the arrow keys and focus return all work. `place()` takes the same anchors.
- `Tooltip` props `delay` (milliseconds the pointer must rest before the tip shows; focus shows it at once unless that wait is still running on the trigger, and a touch tap shows it as the finger lifts), `className` (added to the tip) and `onOpenChange`.
- `Switch` and `Checkbox` can go without a `label` when `aria-label` or `aria-labelledby` names them. They render no text span and are only as wide as the control. `CheckboxProps` is unchanged, an interface with a required `label`; `BareCheckboxProps` is the bare shape, `SwitchProps` the labelled switch and `BareSwitchProps` the bare one, and all are exported.
- `Dialog` prop `unmountOnClose`: mounts the children only while the dialog is open and drops them after the fade-out. The default still keeps them mounted.
- `signal-design/react`: typed React 19 components with React as the only writer of state and no `init()`. Buttons, fields (`Field`, `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`), badges, counts, avatars, cards, panels, empty states, tables, `Dialog` and `Sheet` on the native `<dialog>`, `Popover` and `Menu` on the popover API, `Tooltip`, `Tabs`, `ToastProvider` with `useToast()`, and the app shell (`AppShell`, `Rail`, `Sidebar`, `ShellMain`, `ShellToggle`, `useShell()`). `react` and `react-dom` are optional peer dependencies.
- Showcase examples `react.html` and `react-shell.html`, and checks for the bindings: a strict consumer compilation, a server render of every export in plain Node, and dialog, menu, tabs, toast, tooltip, table and shell behavior in Chromium and WebKit.
- React `Dialog` props `closeOnEscape` and `closeOnBackdrop` (default true) switch Escape and a backdrop click on their own. `static` is still the shorthand for both off, and either prop set to `true` turns its own way back on. `CommandPaletteProps` omits both, as it does `static`. The dialog writes what is off in `data-sd-static` (empty for both, `"escape"` or `"backdrop"` for one), and the `init()` handlers honor those values, so a page that also runs `init()` keeps it open too. A plain `data-sd-static` on your own `<dialog>` still turns both off.
- React `Tooltip` prop `closeDelay` (milliseconds, default 0): the tip stays after the pointer leaves the trigger, takes the pointer so it can be reached and read (`.sd-tooltip[data-hoverable]` has `pointer-events: auto`), and closes `closeDelay` after the pointer leaves the tip. Coming back to the trigger or the tip keeps it. Over an open modal `Dialog` the tip is inert, as a toast there is, so it lingers but the pointer cannot reach it. Without it nothing changes.
- React `Tooltip` warm window: a different trigger the pointer reaches while a tip is open, or within 300 ms of one closing, shows its tip at once and skips its `delay`. With no `delay` nothing changes. The trigger a tip just closed on, and any trigger after Escape, blur or a press elsewhere closed the tip, still waits.
- `Sheet side="bottom"` and `sd-sheet-bottom`: a bottom sheet as wide as the screen and as tall as its content up to `--sheet-max` (default 85dvh).
- `DialogHeader closeLabel`: the × button's accessible name, default "Close".
- `Manuscript wrapRef`: a ref to the scroller element around the page (`ref` still reaches the page).
- `Mark kind="find"` and `kind="check"`: a find match is a grey fill and a check match a dashed underline. The current one (`active`, `aria-current`) adds an outline and a heavier line, so it does not depend on color.
- `sd-weighted` and React `WeightedBar`: a bar of segments sized by weight toward a goal. A segment is `drafted`, `current` (outlined) or `planned`, and a trailing `open` segment is what is left to the goal.
- An icon set of 46 square-cap line icons on the 24 grid (history, text formatting, lists, alignment, comment, sparkle, person and account, object and place, edit and delete, copy, external link, sync, warning, chevrons and more). `signal-design/js/icons` exports `ICONS`, `ICON_NAMES` and `icon(name, label?)`, which returns the markup; React gets `<Icon name label>` with `IconName` typed. The component page lists every icon.
- `TreeItem actions`: rename, delete and the like on a tree row. Each action runs from its `key` while the item has focus (`aria-keyshortcuts` lists them) and has a pointer button in the row that is hidden from assistive technology and out of the tab order, so no interactive content sits inside the treeitem. When an action removes the focused item, focus goes to the nearest enabled one.
- `sd-resizable`, `sd-resize-handle` and React `ResizablePanel`: a panel of one size with a drag handle on the edge facing its neighbor (`edge` start, end, top or bottom), for use outside the App Shell. The handle is a focusable `separator` with `aria-valuemin`, `aria-valuemax` and `aria-valuenow` in pixels; the pointer drags it, Arrow keys, Home and End step it, and right-to-left text flips the direction.
- React `HoverCardHost`: the hover card for a trigger React does not render, such as a ProseMirror decoration. `ref.current.show(anchor, content)` opens it beside an element, a rect or a function that returns one; `hide()` closes it after `closeDelay` unless the pointer is on the card; `onOpenChange` hears every close.
- `sd-gutter-block`, `sd-gutter-marker` and React `GutterBlock` and `GutterMarker`: a square button in the page margin, level with a block's first line, for a comment or suggestion attached to the block. `kind="suggestion"` draws a dashed edge, `active` (`aria-current`) a heavier edge and a tint of the accent, `resolved` a faint one, and `side="start"` the other margin.
- Reading face: Literata (OFL, variable, weights 400 to 600, regular and italic, Latin and Latin Extended, 130 KB in four files) with `--sd-font-reading` and the `font-reading` utility. `<Manuscript face="reading">` (`data-face="reading"` on `sd-manuscript-page`) and the new `sd-reading` class set prose in it, with real italics and a semibold for `strong`. Interface text never uses it, and `data-font` does not change it.
- Font opt-out: `signal-design/css/core` (and `dist/signal-core.css`) is the whole library with no `@font-face`. Each face is its own file: `signal-design/css/fonts/source-code-pro`, `leon-sans` and `literata` (and `dist/font-<family>.css`). An app imports the core and the faces it uses, and the bundler copies only those files.
- Usage notes for the element, token, ASCII, field, presence-count and JS setup blocks, so every library block's copyable entry in `ai/components.json` says when to use it.
- `scripts/score.mjs` (`pnpm score`): scores every library block and every showcase page on what CI does not check (visible keyboard focus, hover feedback, 24px targets, phone touch targets, field edges at 3:1, text under 12px, clipped text, overflow, copyable HTML that renders differently on a bare page, classes no rule styles, untested behavior, parts no app composes), weights each finding and ranks them. `docs/scorecard.md` is the first ranking.

### Fixed
- `place()` no longer throws when the element or the anchor is null.
- A `Dialog` with no `DialogHeader` no longer writes an `aria-labelledby` that points at nothing, and a passed `aria-label` now names a dialog that has a header.
- `autoFocus` now works inside a React `Dialog`. React focuses an `autoFocus` field as it mounts, which a closed `<dialog>` cannot take, so the browser fell back to the first focusable element. A dialog now opens with focus on the element inside it that has `data-autofocus` (mark one), whether it mounts open, opens later, or remounts under `unmountOnClose`. `Button`, `IconButton`, `Input`, `Textarea`, `Select`, `Combobox`, `Checkbox` and `Switch` write `data-autofocus` when given `autoFocus`. A native `<input autoFocus>` of your own gets focus when it mounts with the dialog open, including under `unmountOnClose`; in a dialog that stays mounted and opens later, give it `data-autofocus`. With neither, the browser's default holds.
- A disabled `sd-check` (Checkbox, Radio and Switch, with a label or without) is faded once, to half opacity, by the label around it. The control's own disabled fade used to stack on that, so the control showed at one fifth opacity beside text at one half, and a bare switch with no text was nearly invisible. The control now matches its text. Anyone who relied on the fainter look can set `.sd-check > input:disabled { opacity: 0.4 }`.
- Chat showcase: a new reaction escapes its emoji before it goes into the
  markup.
- Ornaments no longer disturb a box's rows when the box has a row utility such as `space-y-*` or `divide-y`. In a scrolling box the sparkle layer took the utility's margin or line and pushed every row down; in a box that does not scroll it was the last child, so the real last row got a trailing margin or a stray divider. The layer is now always the box's first child and never takes a margin or border.
- A menu opened at a point on mouse down is no longer closed by the release. `place()` keeps a `{ x, y }` point inside the element when it flips above or left of the point or shifts at a viewport edge, overlapping it by 1px (5px above it, which also covers the 4px slide-in), where it used to end exactly at the point and leave the pointer just outside. An explicit positive `offset` still keeps its gap.
- `place()` no longer produces `NaNpx` for a rect with only `left` and `top`; a missing `right` or `bottom` counts as the `left` or `top`.
- `Checkbox` and `Switch` with `label={0}` (or `description={0}`) render the text; the check for a bare control treated `0` as no text and left the control with no name.
- Hand-written `label.sd-check` markup with plain text or its own span keeps its full width. The rule that shrinks a label to its control is now `.sd-check-bare`, which React's `Checkbox` and `Switch` add when they have no label or description, instead of every `.sd-check` without a `.sd-check-text` inside.
- A `Dialog` with a `DialogHeader` has its `aria-labelledby` in server-rendered HTML again. The header is found among the children by type, directly or in a fragment, instead of only by its layout effect after hydration; a header wrapped in a component of your own still names the dialog after hydration. A passed `aria-label` still wins, and a closed `unmountOnClose` dialog still points at nothing.
- A React `toast()` lifts the toaster above a dialog only when a modal one is open (`dialog:modal`). A dialog opened with `show()` no longer makes every toast hide and show the toaster again, which could take focus from a toast's button.
- The docs for a toast over a modal dialog say what happens: it is painted above the dialog but the page behind a modal is inert, so a click on it lands on the dialog (a centered `Dialog` closes through its backdrop unless it is `static`, a `Sheet` ignores it) and its action is unreachable. The showcase demo no longer puts an Undo action on a toast shown over its dialog.
- `Tooltip` focus rule: focus shows the tip at once unless the `delay` the pointer started on that trigger is still running, which then decides. A mouse press that focuses a button, or a click that focuses a text input (always `:focus-visible`), is part of the hover and waits out the delay; Tab, and any focus with no delay running, shows it at once, and `delay={0}` behaves as it did before this pull request. A touch tap shows the tip as the finger lifts, whatever the delay, which a tap that never focuses the trigger (Safari buttons) and a `delay` above 0 could not do before, and it stays until the trigger blurs or a press lands elsewhere. Scrolling cancels the touch and hides the tip.
- `initScrollbars()` does nothing when there is no `document`, so calling it in a client entry that is also evaluated on the server does not throw, and it no longer keeps a module-level flag: the DOM ignores the same scroll listener added twice. `signal-design/js` itself now imports in Node: `ornaments.js` and `scrolltabs.js` create their observers on first use instead of at load, with no change in the browser.
- `Checkbox` and `Switch` each have two signatures, the bare one (named by `aria-label` or `aria-labelledby`) first and the labelled one (`CheckboxProps`, `SwitchProps`) last. `Omit<CheckboxProps, "className">`, `Omit<SwitchProps, "className">` and `Omit<ComponentProps<typeof Checkbox>, "className">` spread back into the component, which a union did not allow. `SwitchProps` is now the labelled switch only (`Omit<CheckboxProps, "role">`) and `BareSwitchProps` is the bare one; `Omit` of a bare type makes its name optional again, so a bare wrapper is `BareCheckboxProps & { dense?: boolean }` with the extra prop destructured out.
- A menu opened at a point in the last four rows of the viewport is no longer closed by the release. `place()` kept the panel inside the viewport there, which left the points `vh-4` to `vh-1` outside it while the 4px slide-in ran. The panel now contains the point throughout the slide, so for a point that close to the bottom its last 4px can lie below the viewport.
- `PlaceAnchor` accepts the rect `place()` already placed beside: `left` and `top` are required, `right` and `bottom` are optional, and `width` and `height` are new. A missing `right` or `bottom` is `left` or `top` plus the `width` or `height`, or just `left` or `top` without one; `right` and `bottom` win over the sizes. `{ left, top, width, height }` is now a rect the types accept and `place()` sizes correctly, where it used to count as a rect of no size.
- `Radio` with `description={0}` renders the 0 in its description, as `Checkbox` does, where it left a bare `0` in the label. A label or description that is an empty array or an empty fragment counts as no text in `Checkbox` and `Switch` (the control is marked bare, as for no label) and in `Radio` (no empty description span).
- A React `toast()` no longer throws where `:modal` is not a selector (WKWebView before Safari 16.4). It looks for `dialog[open]` instead, so a toast still shows and lifts above an open dialog there, including one opened with `show()`.
- A long unbroken `sd-kv` value (an email, an id, a URL) wraps inside its column instead of widening the page.
- `.sd-faint` has a rule, and `.sd-option-desc` has its own color.
- A top bar's nav, a status bar and a title bar shrink in a narrow column instead of widening the page; a title bar drops its metrics under 32rem.
- A file input stays inside its column.
- `sd-ascii` holds the piece's space before it loads when `--cols` and `--rows` are set, so the page does not jump.
- A composer docked flush in `sd-shell-dock` gets the dock's 3:1 field edge, and an edited message's field keeps 3:1 on its fill.
- Install docs: the Vite plugin setup is shown, the React section says how to load the CSS and shows `Tabs` with its required `TabList label`, the charts section says to install Chart.js before the first dev run, a duplicated `dist/signal.js` example is gone, and the pin example names a real tag.
- Keyboard focus shows everywhere: nav links no longer clip their ring, checkboxes, radios and button inputs keep the shared ring, the composer outlines itself whether or not it is docked flush, a focused poll option or message scrolls clear of the feed's jump bar, rings stay inside a resizable panel's scrolling body, and a current find or check mark still shows focus.
- Hover shows on a resolved gutter marker, a `<details>` marker, the rail's home link and a linked wordmark. An edited message's field edge turns `--sd-fg` on focus, like any field.
- An `sd-meta` status line that wraps no longer starts its next line with a separator dot.
- Selecting an `sd-table` row no longer pushes its first cell sideways: a table whose rows carry `aria-selected` keeps room for the edge on every row and the header. React `TableRow selected={false}` now renders `aria-selected="false"`.
- Fields side by side in an `sd-form-row` keep their controls at the same height when one field's hint wraps; `sd-field` no longer stretches its control.
- `sd-number` is as tall as an input: its step buttons no longer add the large text line height.
- The remove button in an `sd-chip` is centered on the chip's text.
- A field whose control has `aria-invalid="true"` reddens its label, as `data-invalid` and `:user-invalid` already did.
- `data-sd-edges` keeps the element's own border under its glow, so an edged box's sides never fall below its real edge, reduced motion included.
- Paper's `--sd-line-control` is `#858585`, 3:1 on the shell background too.
- A message author's name and a quoted author take a 40px target on a coarse pointer without changing the line's height.
- Schedule labels keep 4.5:1 on a selected or conflicting row and on spectrum blocks: they lean 30% toward `--sd-fg`.
- On a coarse pointer, window controls keep the title bar's height, message action buttons stay square at 40px, and an inline `sd-message-author` button takes a 40px target without changing its line.
- The resize handles' 24px targets sit 12px each side of their line.
- `sd-sidebar-head` and `sd-rail-home` keep their 4rem height when used outside `sd-shell`, where `--shell-head` is not set.
- Numbers that change or line up in a column now use tabular figures, so they hold still when a digit changes: `sd-meta` times, `sd-badge`, `sd-pill`, `sd-status`, `sd-item-end` and `sd-item-group` counts, `sd-file-meta`, `sd-poll-meta`, `sd-stat-delta` and `sd-stat-sub`, `sd-kv` values, `sd-plot-readout`, `sd-tree-meta`, `sd-statusbar` segments, the `sd-steps` numbers and the `data-sd-countdown-value` seconds.
- `sd-sidebar-resize` and `sd-resize-handle` take a 24px pointer target around their 1px line (WCAG 2.5.8). The line itself does not move.

## 1.3.0 (2026-10-23)

### Changed
- `sd-message`: a new layout for conversations. A 64px time column on the
  left, then the text; the author's name (`sd-message-author`) opens the first
  line and the text follows inline. A grouped follow-up has no time and no
  name, and every row keeps one rhythm (4px above and below a 24px line), with
  no extra gap when the author changes. Avatars are no longer part of a
  message. Markup written for the avatar layout needs the new structure (see
  the Conversation page).
- Names take the person's color through `--who` and fall back to `extra`: the
  author, an `sd-mention` (text only, no fill), a quoted author and the reply
  bar. AGENTS.md rule 3 says so.
- `data-own` gives the viewer's own messages a grey edge instead of a fill.
- `sd-message-actions`: quick reactions, then Add reaction and Reply with key
  tips (`data-key`), then More. 32px targets, rules between the groups, and it
  is revealed by opacity, so Tab reaches it (it used `display: none`).
- `sd-reactions`: emoji first, a small quiet count, soft hairlines, and an
  `sd-reactions-add` button that shows on hover.
- `sd-typing`: the squares step like a cursor while someone types. AGENTS.md
  rule 6 allows live activity to loop while it lasts.
- `sd-composer`: one + (`sd-composer-add`) opens every content type, the text
  starts right after it, and send stays quiet until there is text.
- Paper: conversation hairlines are lighter.

### Added
- `sd-message-time`, `sd-message-tag`, `sd-message-meta`, `sd-message-timer`,
  `data-reply` with `sd-message-ref` and `sd-message-ref-mark`, `data-editing`
  with `sd-message-edit`, and `data-hover` to hold a row's hover while its menu
  is open.
- `sd-message-menu` (icon, label and key rows), `sd-add-menu` (the + menu)
  and `sd-emoji-picker` (search, categories, grid and a footer that names the
  emoji under the pointer).
- `sd-feed-day` (a day line that sticks to the top of the scroller over
  `--sd-feed-bg`), icons in the time column for `sd-event`, and `sd-feed-jump`
  (Jump to present).
- `sd-composer-reply` (the reply bar) and `sd-composer-status` (the typing
  line above the composer); in an `sd-shell-dock` they share one box.
- `sd-shell-dock[data-flush]` rests the dock on the bottom of the window.
- `sd-roster`: people in a large conversation, one section per role with a
  sticky, collapsible head and online / total, rows by `data-presence`
  (`online`, `offline`, `unresolved`) and an `sd-roster-more` row for paging.
- Motion on state change for conversations: `data-new` entrances for rows,
  events, reactions and status icons, `data-flash` for a jumped-to row and
  `data-leaving` to fold a row out.

### Fixed
- `sd-reply > b` no longer shrinks a name to one letter next to a long quote.
- `sd-composer` no longer overflows a narrow container.

## 1.2.0 (2026-10-22)

### Changed
- The ring around a presence square, the ring around a corner
  `sd-badge-count` and the gaps in an `sd-avatar-stack` take the color of
  what they sit on (`--sd-ring`, set by each Signal surface; the page canvas
  elsewhere). They were always `surface` (the stack: `canvas`), which showed
  on canvas, raised rows and overlays.
- A failed message keeps its danger edge while it is `aria-current`; before,
  the current edge hid it.
- Icons are sized to the text's cap height (`1.5cap`, with an `em` fallback)
  in buttons, rows, navigation, messages and the shell, so they follow the
  font instead of fixed px.
- Contributing: changelog entries go in `changes/` fragments, the generated AI
  files are rebuilt on `main` by the `ai-files` workflow, and behavior checks
  live one per file in `scripts/checks/`. See `CONTRIBUTING.md`.
- `font-sans` and `font-mono` now read `--sd-font-sans` and `--sd-font-mono`,
  so Tailwind utilities follow the picker. Charts and the digital rain read
  the code face from `--sd-font-mono` instead of naming it.
- Showcase: the single components page is now an overview plus one page per
  section (Tokens, Elements, Components, Conversation, Inputs, Charts, Effects,
  JS). The overview has a card for every page, and old `#section` links
  redirect to the page that holds them. `showcase/pages.js` is the one list of
  pages; the rail, nav palette, vite inputs and check scripts read it.
- Showcase: every page, library and example, has a bar at the top. It links back
  to the library, says where you are (a grey Mock badge on example apps), lists
  every page in a menu, and holds the theme, the width switch and a settings
  popover for the text font, chart colors, scrollbars and digital rain. It is
  compact on phones. The scrollbars choice is now remembered like the theme.
- Behavior checks in `scripts/checks/` declare the page they run on with
  `export const page = "<id>"`. See `CONTRIBUTING.md`.
- `sd-message[data-mention]` and `[aria-current]` no longer share a fill with the
  pane or with each other: they use new tokens `--sd-mention-fill` (7% of the
  text color) and `--sd-current-fill` (10%), defined in every theme and
  readable on both `--sd-canvas` and `--sd-surface`. Secondary text on those
  rows is lifted from `--sd-fg-faint` to `--sd-fg-subtle` to keep 4.5:1.
  `data-own` and `data-selected` are unchanged.

### Added
- `sd-rail-tile`: a square picture, initials or icon tile for a 72px rail of
  places, with `aria-current` and `data-unread` edges, a dashed `data-pending`
  tile and a corner `sd-badge-count`.
- `--sd-avatar-size` sets an avatar to any size, with the initials and the
  presence square following it; `sd-avatar-md` adds a 28px step.
  `data-status="afk"` is an alias for `away`.
- `sd-sidebar-resize`: a separator on the sidebar's edge. With
  `data-sd-shell="resize"` it drags, steps with the arrow keys, Home and End,
  and remembers the width per sidebar id; `setSidebarWidth(shell, px | null)`
  does it from code and `sd:shell` reports `width`. Without the attribute it
  is CSS and ARIA only, for apps that own the width.
- README "Framework-owned state" and AGENTS.md rule 8: which `data-sd-*`
  attributes to leave out when a framework renders the state, which classes
  then work with CSS alone, and what `init()` wires without an attribute
  (`role="tab"`, `.sd-shell`, popovers, scrollers, `.sd-empty`). The
  components page shows a framework-owned segmented control, expand and
  reaction.
- `sd-icon-text` and `sd-icon`: an icon and a word on one baseline, sized to
  the cap height. In Tailwind, `size-[1.5cap]` with `items-baseline` does the
  same.
- `sd-progress[data-state="indeterminate"]`: a static dashed bar in the
  pending tone for work of unknown size, with no looping motion, and
  `sd-progress-label` for the line above a bar.
- `sd-level`: a live level meter (2 to 8 bars) driven by `--level` from 0 to
  1, with `role="meter"`. Bars change only when the value crosses them; it
  never loops.
- `sd-options` and `sd-option`: selectable option cards with a title,
  description and optional preview, in a wrapping grid. Radios or checkboxes
  inside labels need no JS; buttons use `aria-pressed` or `aria-checked`.
- Link card variants: `sd-link-card-hero` (image, GIF or video on top),
  `sd-link-card-compact`, `sd-link-card-type` for documents, `data-blocked`
  with `sd-link-card-note`, a static loading state on `aria-busy="true"`, and
  `data-tone` on the edge.
- `sd-message` states: `--edge` for an author or role color on the start
  edge, `data-own` for a light own-message tint and `data-selected` for bulk
  selection. Edge order: failed > current > selected > mention > `--edge`.
- `signal-design/ascii`: `mountAscii(el, piece, { at, look, speed })` plays a
  piece from the optional peer `ascii-magic-art` as DOM text in `sd-ascii`.
  Palette colors become three greys by brightness and `data-tone` colors the
  brightest. It is still by default and plays only while the element or its
  closest `[aria-busy]` ancestor is `aria-busy="true"` (or `busy(true)`), on
  screen, in a visible tab and without `prefers-reduced-motion`. The text
  scales to fit its box and never scrolls sideways.
- An ASCII library page with a look switcher, a job that plays its art while it
  runs, a gallery that plays on hover or focus, an empty state and tones.
- Font picker: `data-font="system | leon-sans | source-code-pro"` on `<html>`
  or any element sets the text face; `setFont`, `getFont`, `restoreFont`,
  `FONTS`, `data-sd-font` and the `sd:font` event drive it. `system` (SF Pro)
  stays the default. Code, charts and the rain keep Source Code Pro.
- Leon Sans (OFL, 400-500, 115 KB) and a medium Source Code Pro text face are
  bundled. Each is fetched only when picked.
- Font tokens `--sd-font-sans`, `--sd-font-mono` and `--sd-font-system`.
- `sd-schedule`: a resource schedule grid, a roster over hours with a
  resource column, hour plot, `data-status` blocks (`driving`, `planned`,
  `proposed`, `completed`, `conflict`, unmarked off duty), a now line and
  a legend. Blocks, grid, ticks and the now line share one `--start`/`--end`
  hour scale. Each block has one full-text `sd-schedule-label` that ellipsizes
  at rest. Hover or focus reveals a wrapping label over adjacent slots,
  bounded by the track edges, without moving the time bar or resizing rows.
  A fixed bracket keeps the original interval visible during reveal. Full
  labels include time and status, with each block described by its resource.
  Resource names and details wrap at rest. The now line remains visible over
  highlighted rows and behind expanded labels. Static selection uses
  `data-selected`.
  Focusable static blocks support keyboard and touch access. Labels collapse
  when both hover and focus leave. Rows highlight on `--sd-raised` for hover
  and focus, conflicts tint on `--sd-chart-alert`, and
  `data-chart-theme="mono|spectrum"` switches the whole board black/white
  or full palette via the chart tokens.
- Showcase: each library page opens with what the section is for, its
  principles, and when to use it or leave it out, before the blocks.
- Showcase: a Themes side by side block on the Tokens page.
- `scripts/check-showcase-pages.mjs` and `scripts/check-showcase-bar.mjs`: checks
  for the page chrome, hash redirects and the bar, run by `scripts/check.mjs`.
  `check.mjs` also checks that every registry page has its file, script, rail
  icon and sections, and `--only webkit-1` runs the first WebKit job's pages.
- `scripts/check-showcase-build.mjs`: builds the showcase under `/signal-design/`
  and opens every page with and without `.html`, so a bundler that drops the bar
  fails the check.
- Stream scenes for OBS browser sources: `sd-scene`, a 16:9 frame laid out in
  1920×1080 units (`--sd-u`), with a masked fade, copy (kicker, title, count,
  line), a bottom bar of latest-event labels and socials, a webcam frame with
  a name tag, a goal in square cells, rolling credits and `sd-live`.
- `sd-stream-alert` and `mountStream(scene)`: queued follow, sub, raid and bits
  alerts in their tones, with a burst of flat square particles, a one-pass
  shimmer on the name, `sd:alert` events, and labels, goals and timers that
  update themselves.
- The Stream example: starting soon, in game, BRB and ending scenes on the
  rain field. `stream.html?scene=start|game|brb|end` is one scene alone, ready
  to add to OBS at 1920×1080; `&demo` plays sample alerts.
- `sd-timeline`: CSS-only ranges over a shared axis. A label column, one
  lane per row, bars placed with `--from`/`--to` percentages, a grid and a
  `--now` line on the same scale, axis ticks with `--at`, and an optional
  bracket `sd-timeline-mark` for a span inside the timeline. Tones a bar with
  `data-tone`; `--row-h`, `--label-w` and `--label-gap` tune the geometry.
- `sd-panel-wide` (capped at 1024px) and `sd-panel-fluid` (no cap) for
  settings-style pages; `sd-panel` stays at 560px.
- `sd-seg-wrap`: a segmented control whose items flow onto more rows in a
  narrow container. A plain `sd-seg` still keeps one row.
- `sd-kv-plain`: key-value keys in sentence case that truncate with an
  ellipsis instead of widening the grid. `sd-kv` keeps its small-caps keys.
- `sd-sidebar-head-sm`: a 16px title step (the default is 18px) for a sidebar
  head with an action or a longer title, such as "Direct Messages" in a 240px
  sidebar.

### Fixed
- `sd-sidebar-title` takes its size from its head (`font-size: inherit`), so
  on an `h2` the base heading size no longer overrides `sd-sidebar-head-sm`.
- `sd-message-head > b` and `sd-reply > b`: an author rendered as a `button` or
  `a` inside the `<b>` now truncates with an ellipsis. `<b>` clipped the
  atomic inline-block without one.
- `sd-message-body`: the content column is `minmax(0, 1fr)`, so a long
  unbroken author name no longer widens the row past its container.
- `sd-message-head > b` and `sd-reply > b`: author names truncate with an
  ellipsis (at most 60% and 40% of the row) instead of overflowing; the reply
  name was `flex-shrink: 0`.

## 1.1.1 (2026-10-19)

### Added

- Living Tables support collapsible groups, responsive metadata, and pointer
  or keyboard width resizing through `mountLivingTable(root)`.
- The showcase includes copyable HTML and JavaScript. `refresh()` reconciles
  rows, groups, and parent bounds after a container move.

## 1.1.0 (2026-10-19)

### Fixed
- Copy controls show a danger toast when the Clipboard API is unavailable or
  rejects a write: "Copy unavailable. Select the line instead." Successful
  copies still show "Copied". No insecure clipboard workaround is used.

### Added
- `mountCountdown(root)` presents authoritative remaining time, supports pause,
  resume and resync, and reports running, paused and complete state changes.
  It updates the existing progress component and accessible numeric values.
- `mountFeed(root, options)` preserves stable row anchors across DOM updates,
  navigates rows, reports the above count, and supports suspendable idle return.
- `hotkeys()` accepts sequences such as `g t`, `sequenceTimeout`, and `enabled`.
  Scoped bindings respect modal contexts, native controls, and handled events.

## 1.0.0 (2026-10-19)

### Added
- AI integration: `AGENTS.md` (the contract for agents), `llms.txt` and
  `llms-full.txt`, generated `ai/components.json` (every block's classes,
  attributes, HTML and required JS) and `ai/tokens.json` (every token per
  theme, W3C form, with contrast ratios), VS Code completion data in
  `vscode/`, a Cursor rule in `ai/rules/`, and a Claude Code plugin and
  marketplace with a `signal-design` skill. `pnpm build:ai` regenerates the
  files; CI fails when they are stale.
- `signal-design check <url> [--a11y]`: the hard-rule sweep and an axe audit
  for any project's pages (`bin/`, rules shared with `scripts/check.mjs`).
- Git installs build `dist/` through a `prepare` script.
- `dist/signal.js`, a prebuilt single-file ESM bundle of `signal-design/js`
  (`pnpm build:js`), stamped with the package version — vendoring apps can
  ship it next to `dist/signal.css` with no bundler of their own. Exported
  as `signal-design/dist/signal.js`. The charts entry stays unbundled.
- Release workflow: pushing a `v*` tag builds dist and attaches a
  `signal-design-dist.zip` (signal.css, fonts, and dist/signal.js when
  present) to the GitHub Release.
- Chart types on the same tokens: `line`, `area`, `step`, `bar` (grouped or
  stacked), `hbar`, `histogram`, `scatter`, plus CSS-only `sd-heatmap`,
  `sd-waffle`, `sd-uptime` and `sd-meter`; a gallery on `charts.html`.
- The built `dist/signal.css` carries a `/*! signal-design <version> */`
  banner from `package.json`, so vendored copies can be identified.
- `sd-plot`, a chart an app draws itself as SVG (`sd-plot-inline` for
  sparklines), with tone-colored line, soft area, hairline grid, dots,
  crosshair, readout and empty note.
- `sd-stat-box`, a boxed stat with a tone edge for dashboards, plus
  `sd-stat-sub` and a `sd-stat-end` action slot; `sd-stat-box-sm`.
- Sortable table headers: `th[data-sort]` with `aria-sort` arrows.
- A dashboard-style stat box, plot and sortable-header demo in the showcase.
- App shell for frameless desktop windows: `sd-titlebar` with `sd-window-controls`
  (Tauri window API, or an `sd:window` event), macOS layout.
- `sd-shell-bar`, a solid header bar, and `sd-shell-dock`, a box below the
  content; both a gap apart with bridges, and skipped by the rain.
- Conversation and list pieces: `sd-item`, `sd-message`, `sd-reply`,
  `sd-mention`, `sd-event`, `sd-reactions`, `sd-receipts`, `sd-typing`,
  `sd-composer`, `sd-suggest`, `sd-banner`, `sd-file`, `sd-link-card`,
  `sd-poll`, `sd-tiles`, `sd-grid-picker`, avatar status, `sd-badge-count`,
  `sd-icon-btn`, `sd-popover-panel`, and a context menu.
- Inputs: `sd-combobox`, command palette (`setOptions`), `sd-tags`,
  `sd-number`, `sd-steps`, `sd-shortcuts`, `sd-spark`, `sd-bars`, `sd-diff`.
- Italic font faces.
- Page concepts: chat app, multi-step form, landing page.
- TypeScript types (`src/js/index.d.ts`).
- CI: the check suite in Chromium and WebKit on every push and pull request.
- `data-sd-rain-skip` to keep rain off covering elements outside a shell.
- Charts (`signal-design/charts`, Chart.js as an optional peer): bandwidth,
  latency and the stacked core view; mono and spectrum themes; scale modes
  with a symmetric log scale; bands, envelopes, thresholds, ranges, events,
  heat, forecast, live updates, value tags, selection and a guarded effects
  layer. `charts.html` shows all of it.
- `sd-plot` reads the chart tokens and follows `data-chart-theme`;
  `data-series` picks a series color.
- Redesigned landing page.

### Changed
- Text is set in SF Pro (the system UI font; Segoe UI on Windows) in regular
  and medium (500) in every theme. Source Code Pro stays bundled for code,
  charts and the rain. Bold rules now use `--font-weight-semibold` instead of
  a literal 600.
- Breadcrumbs on phones shrink each crumb to its first letter (Home > P > B);
  icon-only crumbs stay, full names stay readable to screen readers.
- Showcase: a slim top bar with the page links and the width switch replaces
  the floating Width button.
- The light theme is called paper: `data-theme="paper"`, `setTheme("paper")`,
  the `paper:` Tailwind variant. `light` still works everywhere as an alias
  (attribute, `setTheme`, `data-sd-theme`, a saved preference, `light:`).
- Accessibility: every showcase page passes axe-core WCAG 2.2 AA in all
  themes at desktop and phone width (`pnpm a11y`, in CI). Faint text is now
  4.5:1 on every surface (ink `#828282`, graphite `#8b8b8b`, light `#6a6a72`;
  subtle greys step up with it); graphite's danger is `#ff4775`; muted rows
  use color, not opacity; avatars pick dark or white ink (`--sd-on-tone`);
  shortcut groups are headings above separate lists (`p.sd-shortcuts-group`).
  New: `.sd-skip` skip link, and `init()` gives scrolling boxes a tab stop.
- Responsive shell: tablets (768–1023px) keep the rail and peek the sidebar;
  below 1200px the right panel floats over the content and starts closed;
  phone overlays sit under the title bar and close on Esc or a click outside.
  Phones are now under 768px. The composer hint hides on phones.
- Showcase: a Width button on every page previews it at 1440, 1024, 768, 390
  and 360px; checks cover 1024 and 768px too.
- Performance pass (Chrome, CPU slowed 4x, `pnpm perf`). Idle main-thread
  work per 3 s: components 915 → ~400–700 ms, shell 446 → 131, chat 442 →
  157, charts 1180 → 121–212.
  - Ornament sparkle runs as CSS opacity animations (three grouped layers per
    ornament) instead of SVG animation, and pauses while anything scrolls
    (`data-sd-scrolling-page` on `<html>`).
  - Ornaments for elements the browser isn't rendering (content-visibility,
    display: none) paint when they come into view.
  - The FPS counter samples 1 s out of every 4 s.
  - Chart effects draw at 30 fps on timer-scheduled frames, color strings
    are cached, and packets ride bandwidth lines only.
  - Showcase: off-screen sections use `content-visibility: auto`; charts
    below the fold build when they come near.
- Scrolling is much cheaper. The shell's content and sidebar scrollers get
  their own GPU layer (`will-change: scroll-position`); auto-hiding
  scrollbars restyle only the scroller, not its subtree, and touch the DOM
  only when the state changes; charts no longer redraw every frame after a
  live update (the effects layer rings the new point). The components page
  updates its crumbs and sidebar once scrolling settles.
- Shift+T steps the theme on every page (`init({ themeKey })`, `cycleTheme()`).
- The components page runs in the Signal App Shell: rail sections, a
  sidebar listing every block, crumbs that follow the scroll, a display
  panel (chart colors, scrollbars, code views, rain) and a status bar.
  Every block flips between Preview and Code in place, with copyable HTML
  and a note of the JS it needs. It now shows every component used on the
  example pages, plus a Charts section.
- `.sd-shell` uses `overflow: clip`, so anchor jumps can't slide the frame.
- Dropdown lists in Chromium use Signal's overlay and a white (or black)
  selected row instead of the OS blue (`appearance: base-select`).
- Empty states get a sparkling center ornament; `data-sd-ornaments="center"`.
- File cards wrap their upload progress under the name.
- Corner backgrounds are now called ornaments: `data-sd-ornaments`,
  `data-sd-ornaments-size`, `data-sd-ornaments-still`, `paintOrnaments`,
  `ornamentShapes`, `ORNAMENT_STYLES` (were `data-sd-corners`, `paintCorners`,
  `cornerShapes`, `CORNER_STYLES`).
- Ornaments sparkle slowly (off for reduced motion;
  `data-sd-ornaments-still` opts out).
- Graphite is now the lighter dark mode: `#0f0f0f` frame, `#151515` page,
  `#1a1a1a` panels, `#242424` raised, `#2e2e2e`/`#3d3d3d` lines, and ink's
  two-level text (`#f5f5f5`, `#a3a3a3`).
- Ink: crisper two-level text contrast. Text `#fafafa`, secondary text
  `#a3a3a3` (was `#d4d4d4`), subtle `#8a8a8a`, solid `#262626` lines.
- Rain pauses while its canvas is off screen.
- The hover shimmer keeps badge counts readable.
- The status bar is optional; without one its row collapses.
- The title bar and status bar use the rail background (`--sd-surface`).

### Fixed
- Window-control icons no longer render as black squares: `.sd-window-controls svg`
  now defaults to `fill: none; stroke: currentColor` (stroke-width 1.5), so the
  documented minimal markup — bare `<path>`/`<rect>` with no attributes — is
  visible on a dark title bar.
- An `.sd-shell` with no `.sd-sidebar` child no longer reserves the 18rem
  sidebar column: the content now fills the space beside the rail and scales
  with the window, same as a collapsed sidebar.
- Shell region components (`sd-rail`, `sd-sidebar`, `sd-shell-main`,
  `sd-shell-aside`, `sd-shell-status`, `sd-shell-topbar`, `sd-titlebar`) now
  claim their named grid area only as direct children of `.sd-shell`. Used
  standalone in an app's own layout, they no longer create implicit tracks in
  the host grid.

## 0.0.0

- Baseline: tokens, themes (ink, graphite, light, auto), every HTML element,
  components, the Signal App Shell, digital rain, corner ornaments, border
  glow, auto-hiding scrollbars, hover shimmer, FPS counter, vanilla JS.
