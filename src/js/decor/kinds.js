/**
 * Every decor kind, in the order the library lists them. An entry is
 * `{ text, color?, direction?, talk?, init(row), wake?(row), step(row, dt, ctx) }`: `talk` marks a
 * kind that joins a talker group (see talker.js), `wake` runs when a mount starts drawing the kind (a sleeping mount wakes, or an awake one switches to it), `text` is how the kind treats the
 * host's text when the author names none, `color` the color mode it takes when the
 * author names none (radiance without it), `direction` the way it travels when the
 * author names none (ltr without it), `init` readies the row's particles
 * and state whenever the kind or the geometry changes, and `step` draws one
 * frame. The engine knows no kind by name, so a new kind is one entry here.
 */
import { circuit } from "./circuit.js";
import { dapple, march, mesh } from "./fields.js";
import { confetti, embers, leaves, rain, snow, sparkles } from "./particles.js";
import { voice } from "./voice.js";

export const KINDS = { embers, march, snow, rain, circuit, confetti, mesh, leaves, sparkles, dapple, voice };
