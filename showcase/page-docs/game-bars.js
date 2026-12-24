export default {
  when: [
    "Any bounded value that changes during combat or exploration: health, mana, energy, rage, focus, aether, boss phases, casts, experience and threat.",
    "Situations where lost value needs to linger briefly as a white trail so hits read clearly in motion.",
  ],
  notWhen: [
    "Discrete counts without a maximum (see Badges).",
    "Historical trends over time (see Charts).",
  ],
  usage: "&lt;div class=\"sd-game-bar\" data-resource=\"health\" data-size=\"unit\" role=\"meter\"\n  aria-label=\"Health\" aria-valuemin=\"0\" aria-valuemax=\"12400\" aria-valuenow=\"9300\"\n  style=\"--value: 0.75\"&gt;\n  &lt;span class=\"sd-game-bar-label\"&gt;Health&lt;/span&gt;\n  &lt;span class=\"sd-game-bar-value\"&gt;9,300&lt;/span&gt;\n&lt;/div&gt;",
  api: [
    { name: "sd-game-bar", type: "class", desc: "Single-element value bar with track, trail, incoming heal, fill, absorb shield, segment ticks and leading edge light." },
    { name: "--value", type: "token", def: "0", desc: "Filled fraction from 0 to 1." },
    { name: "--absorb", type: "token", def: "0", desc: "Shield overlay fraction from 0 to 1." },
    { name: "--incoming", type: "token", def: "0", desc: "Incoming heal preview fraction from 0 to 1." },
    { name: "--segments", type: "token", def: "0", desc: "Draws inner dividers when greater than 1." },
    { name: "data-resource", type: "attribute", desc: "Sets resource color: <code>health</code>, <code>mana</code>, <code>energy</code>, <code>rage</code>, <code>focus</code>, <code>aether</code>, <code>absorb</code>." },
    { name: "data-reaction", type: "attribute", desc: "Sets allegiance color: <code>friendly</code>, <code>neutral</code>, <code>hostile</code>." },
    { name: "data-size", type: "attribute", def: "unit", desc: "Height preset scaled by <code>--sd-game-scale</code>: <code>boss</code> (32px), <code>unit</code> (28px), <code>party</code> (24px), <code>cast</code> (20px), <code>nameplate</code> (10px), <code>resource</code> (8px), <code>experience</code> (6px)." },
    { name: "data-state", type: "attribute", desc: "Health thresholds: <code>low</code> (35% or less) or <code>critical</code> (20% or less)." },
    { name: "renderBar(el, meter, options)", type: "function", desc: "Idempotent writer that updates custom properties, ARIA, grouped value text, trend direction, hit flash and threshold state." },
  ],
  a11y: [
    "Uses <code>role=\"meter\"</code> with <code>aria-valuemin</code>, <code>aria-valuemax</code>, <code>aria-valuenow</code> and a clear <code>aria-label</code>.",
    "Short bars hide visual text while keeping their accessible name and value intact.",
  ],
  motion: [
    "Drops hold the white ghost trail for 240ms then drain over 620ms.",
    "Heals snap immediately with no trail and pulse the leading edge light.",
    "Critical health breathes on <code>--sd-game-motion-pulse</code> (1000ms). Reduced motion turns off pulse, shake and trail transitions.",
  ],
  related: ["game-rules", "game-actions"],
};
