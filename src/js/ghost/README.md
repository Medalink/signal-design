# Living ghosts

A string, number or bigint gives a person, project or object a repeatable
appearance. The ID is hashed locally as UTF-8 text, so `42` and `"42"` draw
the same ghost. Case, whitespace and leading zeroes matter. No account,
network, React or `init()` is needed. [Try an ID in the catalog](https://medalink.github.io/signal-design/lib-ghosts.html).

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

Use `mode: "image"` for a long list. Each avatar uses a cached image and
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
| `theme` | `ink` or `paper`. Stills default to ink. Mounted ghosts follow the nearest Signal theme, including changes to `auto`. |
| `size` | Drawing detail, `small`, `medium` or `large`. Stills default to large. Mounts use the initial width. Set the displayed size with `--sd-avatar-size` or a size class. |
| `presence` | `awake`, `sleepy` with closed eyes and a slower drift, or `offline` in grey. |
| `tint` | A hue in degrees, tone (0 soft, 1 medium, 2 deep) and optional style. Start with `ghostDefaults(id)` to change individual features. |
| `robot` | Draw a robot with the same seeded face and color. |
| `mood` | Resting expression. Use `greet`, `typing`, `happy`, `laughing`, `love`, `surprised`, `sad`, `celebrate`, `approve` or `annoyed`. |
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
import { Ghost } from "signal-design/react";

<Ghost ghostId="project:42" label="Garden project" size="xl" />
```

## IDs and labels

The ID stays out of the drawing. Use an independent label when the picture
conveys information, or hide a decorative avatar from assistive technology.
The compact `ghostLook(id, tint)` code stores an approximation of the shape
and color that `ghostLookDataUri(look)` can draw without the ID. Neither
the image nor the code uniquely identifies a record.
