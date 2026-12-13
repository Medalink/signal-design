# Living ghosts

A string, number or bigint gives a person, project or object a repeatable
appearance. The ID is hashed locally as UTF-8 text, so `42` and `"42"` draw
the same ghost. Case, whitespace, leading zeroes and Unicode normalization
matter. Missing IDs and objects throw a `TypeError`. No account,
network, React or `init()` is needed. [Open the ghost editor](https://medalink.github.io/signal-design/lib-ghosts.html#ghost-editor).

## Customize a ghost

Use `mountGhostEditor` with Signal’s stylesheet and an empty element. The
editor previews the ID’s own face until you supply a saved `tint`. It works
with the same IDs and appearances as `mountGhost`, `ghostSvg` and `ghostDataUri`.

```html
<div id="editor"></div>
<img id="thumbnail" width="48" height="48" alt="Garden project">
```

```js
import { ghostDataUri, mountGhostEditor, parseGhostTint } from "signal-design/ghost";

const id = "project:42";
const key = "ghost:" + id;
function preview(tint) {
  document.querySelector("#thumbnail").src = ghostDataUri(id, { tint });
}
const editor = mountGhostEditor(document.querySelector("#editor"), id, {
  tint: parseGhostTint(localStorage.getItem(key)),
  onChange: preview,
  onSave(tint) {
    if (tint) localStorage.setItem(key, JSON.stringify(tint));
    else localStorage.removeItem(key);
  },
});
preview(editor.tint);
```

Choose eyes, mouth and cheeks under **Face**. **Body** includes feet,
wave count, arms and accessories. **Adjust** opens depth, sway and cycle
controls. **Color** sets hue and tone. **Persona** changes the greeting,
idle behavior and movement. Click the ghost to greet it, play a reaction,
pause it or check the 28px preview.

**Shuffle look** keeps the persona, movement, tone and foot tuning.
**Reset** selects the original appearance for this ID (`null`).
**Revert** restores the last saved look. Both change the draft, leaving
storage to the app. Save the complete tint with its ID to reproduce the
look, including motion. `parseGhostTint` accepts a tint object or its JSON.
It returns `null` for a missing or unreadable tint, uses the ID’s defaults
for unknown features and fills in missing foot settings. The shorter
`ghostLook` code is approximate.

| Editor option | Effect |
|---|---|
| `tint` | Saved appearance. Omit it or pass `null` to start with the ID’s original look. |
| `onChange(tint)` | Receives each draft, including Reset and Revert. Use it to update another view. |
| `onSave(tint)` | Adds the Save button. Return a promise to disable editing until it settles. Throw an `Error` with a user-facing message to keep the draft and allow another attempt. |
| `theme`, `motion`, `paused` | Same limits as the player. These affect previews only. |
| `status` | Optional text alongside the save controls, such as who can see the result. |
| `labels` | Override any of the `GhostEditorLabels` strings per instance. The formatters `hueValue`, `waves`, `percent` and `cycleMs` take numbers. |

Read `editor.id`, `editor.tint` and `editor.dirty` at any time. To try another ID
as an edit, call `editor.setIdentity(id, tint)`. Omit the tint to use that ID’s
defaults. Revert restores the saved ID and tint together. To open a separate
record with its own save handler, mount again on the same element.

Call `editor.update({ paused: true })` to update options. A changed `tint`
updates the saved look and keeps any unsaved draft. Call `editor.destroy()`
before removing the host.

The [Art editor](../../../README.md#art-mascots-and-scenes) uses these controls
for the ghost and every other Signal subject. Its save handler receives
`{ name, id, tint }` so an app can restore the outline and appearance together.

In the catalog, **Save ghost** keeps a look in the current browser by ID.
**Copy settings** copies JSON containing `id` and `tint`. Use
`mountGhost(el, id, { tint })` to show it elsewhere. **Download SVG** saves
the current draft as a still in the displayed theme.

## Mount a ghost

Load [Signal’s stylesheet](../../../README.md) once for sizing and drift.
Without a bundler, use `dist/signal.css` and import from `./dist/ghost.js`
in the [release archive](https://github.com/Medalink/signal-design/releases/latest).
Use a stable ID from your own data. When several kinds of object share a
numbering scheme, prefix the number with its kind, as in `project:42`.

```html
<span class="sd-avatar sd-avatar-xl" id="garden" role="img" aria-label="Garden project"></span>
```

```js
import { mountGhost } from "signal-design/ghost";

const ghost = mountGhost(document.querySelector("#garden"), "project:42");
ghost.setMood("greet");
```

Call `ghost.react("❤️")` to play an emoji reaction or `ghost.setMood("celebrate")`
when something happens. Each instance reacts independently, even when two
show the same ID. Use `ghost.setRestingMood("happy")` to change the expression
the ghost returns to after a reaction, or pass `null` to restore the ID’s face.
Call `ghost.setPaused(true)` to rest and `ghost.setPaused(false)`
to resume. Call `ghost.destroy()` before removing the host. Mounting again
on that host replaces the previous ghost.

For a long list, pass the drawing detail along with the mode, such as
`{ mode: "image", size: "medium" }` for 28px avatars. This avoids measuring
each host during mounting and also works before the host enters the
document. Each avatar uses a cached image and
switches to live SVG only during a shape change. Small images (22px and
below) skip temporary expressions. The default `live` mode uses inline SVG.

## Generate a still

`ghostSvg` returns an SVG string and `ghostDataUri` returns an image source.
Both work without a DOM or stylesheet, including on the server.

```js
import { ghostDataUri, ghostDefaults, ghostSvg } from "signal-design/ghost";

const id = "project:42";
const svg = ghostSvg(id);
const tint = ghostDefaults(id);
tint.style.accessory = 1;
const src = ghostDataUri(id, { theme: "paper", tint });
```

## Options

| Option | Effect |
|---|---|
| `theme` | Any Signal theme. `resolveGhostTheme(name)` maps it to the ink or paper drawing. `auto` follows the OS and falls back to ink on the server. Stills default to ink. Mounted ghosts follow the nearest theme unless supplied one. |
| `size` | Drawing detail, `small`, `medium` or `large`. Stills default to large. Mounts use the initial width. Set the displayed size with `--sd-avatar-size` or a size class. |
| `presence` | `awake`, `sleepy` with closed eyes and a slower drift, or `offline` in grey. |
| `tint` | A hue in degrees, tone (0 soft, 1 medium, 2 deep) and optional style. Start with `ghostDefaults(id)` to change individual features. |
| `robot` | Draw a robot with the same seeded face and color. |
| `mood` | Resting expression. Use `greet`, `typing`, `calm`, `curious`, `focused`, `happy`, `laughing`, `love`, `surprised`, `sad`, `celebrate`, `approve` or `annoyed`. |
| `motion` | Mounted ghosts support `full`, `bob` (drift and expressions) and `still`. Reduced motion always wins. Hidden and offscreen ghosts rest. |
| `follow` | Set to `false` to turn off pointer tracking. |

For a custom look, edit the `style` object returned by `ghostDefaults(id)`.
Use zero for the original feature or a number from the table. For example,
`tint.style.accessory = 1` adds a sprout without changing the face.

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
`sway` in percent and `cycleMs` in milliseconds. A sway of zero holds the feet still.

## React

Pass the ID separately from the accessible label. Use a new
`reaction` object for each cue or a ref to call `setMood` and `react`.
React sizes are `sm`, `md`, `lg` and `xl` (default). Set `paused` to
control playback. React cleans up the instance on unmount.

```jsx
import { Ghost, GhostEditor } from "signal-design/react";

<Ghost ghostId="project:42" label="Garden project" size="xl" />

function ProjectEditor({ project, saveLook }) {
  return (
    <GhostEditor
      ghostId={project.id}
      tint={project.tint}
      labels={{ save: "Save project icon", chatSize: "List size" }}
      onSave={tint => saveLook(project.id, tint)}
    />
  );
}
```

`GhostEditor` accepts the same options as `mountGhostEditor`. It replaces
the draft when `ghostId` changes and cleans up its preview on unmount.

## IDs and labels

The ID stays out of the drawing. Use an independent label when the picture
conveys information, or hide a decorative avatar from assistive technology.
The compact `ghostLook(id, tint)` code stores an approximation of the shape
and color that `ghostLookDataUri(look)` can draw without the ID. Neither
the image nor the code uniquely identifies a record.
