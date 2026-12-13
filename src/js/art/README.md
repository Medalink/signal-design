# Signal Art

Choose a subject and give it an ID. The subject sets the outline. The ID
picks a repeatable face, color and persona. A saved `tint` overrides individual
features. Whisper uses [Ghost](https://medalink.github.io/signal-design/lib-art.html?subject=ghost#art-editor).
Other apps can use [any built-in subject](../../../README.md#art-mascots-and-scenes)
or [supply a drawing](#register-a-drawing).

Load [Signal’s stylesheet](../../../README.md) once. Import the player and editor
from `signal-design/art`. Without a bundler, use `dist/signal.css` and import
from `./dist/art.js` in the [release archive](https://github.com/Medalink/signal-design/releases/latest).
If the page already loads `./dist/signal.js`, import the Art functions from
that file too. This keeps the page and its custom drawings in one registry.
The JavaScript examples work without React or `init()`.

## Edit a profile

Pass `name` and `id` to keep the subject and ID fixed. This gives the profile
the full set of appearance controls without showing the ID, picker or export
tools. The app decides where to store a change.

```html
<div id="editor"></div>
<img id="thumbnail" width="48" height="48" alt="Garden project">
```

```js
import { artDataUri, mountArtEditor, parseArtTint } from "signal-design/art";

const name = "sprout";
const id = "project:42";
const key = JSON.stringify([name, id]);
function preview(look) {
  document.querySelector("#thumbnail").src = artDataUri(look.name, look);
}
const editor = mountArtEditor(document.querySelector("#editor"), {
  name, id,
  tint: parseArtTint(localStorage.getItem(key)),
  onChange: preview,
  onSave({ tint }) {
    if (tint) localStorage.setItem(key, JSON.stringify(tint));
    else localStorage.removeItem(key);
  },
});
preview(editor.value);
```

**Face** changes eyes, mouth and cheeks. **Body** includes feet, wave count,
arms and accessories. **Adjust** opens depth, sway and cycle controls.
**Color** sets hue and tone. **Persona** changes the greeting, idle behavior
and movement. Press the preview to greet it, play a reaction, pause motion
or switch to the 28px preview.

**Shuffle look** keeps the persona, movement, tone and foot tuning.
**Reset** selects the current ID’s original appearance (`tint: null`).
**Revert** restores the last saved ID and appearance. Only **Save** calls
`onSave`. A rejected save keeps the draft for another attempt.

| Editor option | Effect |
|---|---|
| `tint` | Saved appearance for a fixed ID. Omit or pass `null` for its original look. |
| `onChange(look)` | Receives the draft as `{ name, id, tint }`, including Reset and Revert. |
| `onSave(look)` | Adds the Save button. Return a promise to disable editing until it settles. Throw an `Error` with a user-facing message to explain a failure. |
| `theme`, `motion`, `paused` | Same limits as the player. These affect previews only. |
| `status` | Optional text alongside the save controls. |
| `labels` | Override the appearance controls with `ArtEditorLabels`. The formatters `hueValue`, `waves`, `percent` and `cycleMs` take numbers. |

Read `editor.value` and `editor.dirty` at any time. Use
`editor.update({ paused: true })` to update options. For a fixed record,
`editor.update({ tint })` updates the saved look and preserves unsaved edits.
Mount again to open another record. Call `editor.destroy()` before removing the host.

## Offer a choice of subjects

Omit `id` to show the [Art picker](https://medalink.github.io/signal-design/lib-art.html#art-editor).
Omit `subjects` to include all registered drawings. Set `name` to pick the
first subject shown. Each subject keeps its draft as you switch between
them with the picker or `editor.select("router")`.

To build a picker in your own app, use `ART_SETS` for the groups of names
and `ART[name]` for each subject’s label and default ID. For example,
`ART.ghost.label` gives `"Ghost"`. Custom outlines join `ART_SETS.custom`.

```js
import { mountArtEditor } from "signal-design/art";

const key = (name, id) => JSON.stringify([name, id]);
const editor = mountArtEditor(document.querySelector("#editor"), {
  subjects: ["ghost", "router", "squirrel"],
  load: (name, id) => JSON.parse(localStorage.getItem(key(name, id))),
  onSave(look) {
    const json = JSON.stringify(look);
    localStorage.setItem(key(look.name, look.id), json);
    localStorage.setItem(key(look.name), json);
  },
});
```

The picker calls `load(name)` on first opening a subject and `load(name, id)`
when someone types an ID or presses **Next ID**. Return the saved record
synchronously or return `null` to use the defaults. **Copy settings** copies
the draft as JSON. **Copy code** includes the player and any custom outline.
Both include the ID. **Download SVG** saves a still in the chosen theme.

## Register a drawing

Call `defineArt` once before creating the picker or player. The
[Cabin example](https://medalink.github.io/signal-design/lib-art.html?subject=cabin#art-editor)
uses a shape defined by the page itself.

```js
import { defineArt, mountArt } from "signal-design/art";

defineArt("cabin", {
  label: "Cabin",
  profile: [
    [13, 46, 0, -3], [13, 28, 0, 0], [7, 28], [9, 24], [30, 9],
    [34, 9], [55, 24], [57, 28], [51, 28, 0, 0], [51, 46, 0, 3],
  ],
  top: 9, cy: 31, width: 19, base: 18, bottom: 49,
  back: "M40 13V8h7v10",
  front: "M13 28L32 14L51 28M28 22h8M14 41h6M44 41h6M15 45h4M45 45h4",
});
const player = mountArt(document.querySelector("#garden"), "cabin", { id: "project:42" });
```

Choose a unique lowercase name starting with a letter. Digits and hyphens
are allowed. Work on a 64 by 64 canvas. Trace `profile` from the lower left,
over the top and down the right side. Signal closes the path with the
animated feet. Supply at least three points. Use `[x, y]` for a smooth curve,
`[x, y, dx, dy]` to set the tangent or `[x, y, 0, 0]` for a corner.

Set `top` at the crown of the shape and `cy` at the face. Optional
`width` and `base` are half widths of the body and feet. The defaults
are 16 for `width`, the body width for `base` and 49 for `bottom`.
Use SVG path data for optional marks in `front` and `back`. Signal supplies
the strokes, face, arms, accessories and motion. A saved look stores the
subject’s name, so register the same definition wherever you display it.

## Mount a player

```html
<span class="sd-avatar sd-avatar-xl" id="garden" role="img" aria-label="Garden project"></span>
```

```js
import { mountArt } from "signal-design/art";

const player = mountArt(document.querySelector("#garden"), "ghost", { id: "project:42" });
player.setMood("greet");
```

Call `player.react("❤️")` or `player.setMood("celebrate")` to play a cue.
Each instance reacts independently. Use `player.setRestingMood("happy")`
to change the expression it returns to, or pass `null` to restore its own
face. Call `player.setPaused(true)` to pause and `player.setPaused(false)`
to resume. Call `player.destroy()` before removing the host. Mounting
again on the same host replaces the previous player or editor.

For a long list, pass `{ mode: "image", size: "medium" }` for 28px avatars.
Explicit detail avoids measuring each host during mounting. Image mode
uses cached stills and switches to live SVG for shape changes. Small
images (22px and below) skip temporary expressions. The default `live`
mode uses inline SVG.

## Generate a still

`artSVG` returns SVG markup and `artDataUri` returns an image source.
Both work without a DOM or stylesheet, including on the server.

```js
import { artDataUri, artDefaults, artSVG } from "signal-design/art";

const id = "project:42";
const svg = artSVG("oak", { id });
const tint = artDefaults("oak", id);
tint.style.accessory = 1;
const src = artDataUri("oak", { id, theme: "paper", tint });
```

| Option | Effect |
|---|---|
| `id` | A string, number or bigint. Omit for the subject’s catalog ID. |
| `theme` | Any Signal theme. `resolveArtTheme(name)` maps it to ink or paper. Mounted art follows the nearest theme by default. Stills default to ink. |
| `size` | Drawing detail of `small`, `medium` or `large`. Stills default to large. Players use the initial width. Set display size with CSS. |
| `presence` | `awake`, `sleepy` with closed eyes and a slower drift, or `offline` in grey. |
| `tint` | Hue in degrees, tone (0 soft, 1 medium, 2 deep) and optional style. |
| `robot` | Use a robot face. |
| `mood` | Resting expression. Try `greet`, `typing`, `calm`, `curious`, `focused`, `happy`, `laughing`, `love`, `surprised`, `sad`, `celebrate`, `approve` or `annoyed`. |
| `motion` | Players support `full`, `bob` (drift and expressions) and `still`. Reduced motion takes precedence. Hidden and offscreen players rest. |
| `follow` | Set to `false` to turn off pointer tracking. |

Use the `style` object from `artDefaults(name, id)` to change features.
Zero keeps the ID’s default for each field.

| Field | Choices in order, starting at 1 |
|---|---|
| `eyes` | Round, tall, sleepy, content, curious, wide |
| `mouth` | Smile, open, flat, smirk, cat, grin |
| `hem` | Two, three, four, five or six waves |
| `arms` | Hidden, shown |
| `accessory` | Sprout, halo, ears, flower, crown, bow, headphones |
| `cheeks` | Blush, freckles, stars |
| `persona` | Mellow, playful, shy, curious, cheeky |
| `energy` | Gentle, still |

Set `tint.style.feet = { ...DEFAULT_FEET, shape: FEET.wisps }` for trailing
wisps. Other shapes are `FEET.waves` and `FEET.two`. Adjust `depth` and
`sway` in percent and `cycleMs` in milliseconds. Zero sway holds the feet still.

## React

```jsx
import { Art, ArtEditor } from "signal-design/react";

function Profile({ profile, save }) {
  return (
    <>
      <Art name="ghost" artId={profile.id} label={profile.name}
        avatarSize="xl" tint={profile.tint} />
      <ArtEditor name="ghost" artId={profile.id} tint={profile.tint}
        labels={{ save: "Save profile", chatSize: "List size" }}
        onSave={({ tint }) => save(profile.id, tint)} />
    </>
  );
}
```

Omit `artId` on `ArtEditor` to offer the picker. Changing a fixed record’s
`name` or `artId` starts a new draft. Use `avatarSize` (`sm`, `md`, `lg`, `xl`)
for avatar sizing, or omit it to use `sd-art`. Pass a new `reaction` object
for each cue, or use `playerRef` to call `setMood` and `react`. React cleans
up on unmount.

## IDs and saved appearances

IDs are hashed locally as UTF-8 text. `42`, `42n` and `"42"` agree. Case,
whitespace, leading zeroes and Unicode normalization matter. Use your own
stable IDs. Prefix them with a kind like `project:` if several kinds of
objects share a numbering scheme. Use a separate accessible label when
the picture conveys information. The ID stays out of the SVG.

Save `{ name, id, tint }` to reproduce the appearance. `parseArtTint` accepts
a tint object or its JSON, returns `null` for an unreadable tint and uses
defaults for unknown features and missing foot settings. `artCode(id, tint)`
stores an approximate look in 12 hexadecimal characters. Pass the subject
separately to `artCodeDataUri(name, code)` to draw it without the ID. The
image and code can each be shared by several records.

## Moving an existing Ghost integration

Keep your IDs, saved tints and compact codes. Import from `signal-design/art`
and pass `"ghost"` as the subject. For example, `mountGhost(el, id, options)`
becomes `mountArt(el, "ghost", { ...options, id })`. Use
`mountArtEditor(el, { name: "ghost", id, tint, onSave })` and read
`editor.value.tint`. The callback receives the whole look.
In React, use `Art` and `ArtEditor` with `name="ghost"` and `artId`.
Move avatar sizing to `avatarSize` and the playback handle to `playerRef`.

| Previous integration | Signal Art |
|---|---|
| `ghostSvg(id, options)` | `artSVG("ghost", { ...options, id })` |
| `ghostDataUri(id, options)` | `artDataUri("ghost", { ...options, id })` |
| `ghostDefaults(id)` | `artDefaults("ghost", id)` |
| `parseGhostTint(value)` | `parseArtTint(value)` |
| `ghostLook(id, tint)` | `artCode(id, tint)` |
| `ghostLookDataUri(code, options)` | `artCodeDataUri("ghost", code, options)` |
| `GhostTint`, `GhostMood`, `GhostEditorLabels` | `ArtTint`, `ArtMood`, `ArtEditorLabels` |
| `sd-ghost-drift`, `ghostAvatarMark` | `sd-art-drift`, `artAvatarMark` |
