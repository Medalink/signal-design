export default {
  intro: "An SVG star map on black. Choose a region and adjust the starlight and motion.",
  usage: `&lt;div id="night" style="position: relative; aspect-ratio: 16 / 9"&gt;&lt;/div&gt;

&lt;script type="module"&gt;
  import { mountSpace } from "signal-design/space";
  const space = mountSpace(document.getElementById("night"));
&lt;/script&gt;`,
  api: [
    { name: "mountSpace(host, options)", type: "function", desc: "Adds a background to a positioned host. Returns update, play, pause and destroy." },
    { name: "ra, dec, width", type: "option", def: "18, 46, 72", desc: "Right ascension, declination and horizontal field of view in degrees. Width ranges from 40 to 100 degrees before cropping." },
    { name: "stars, faint, dust, galaxies", type: "option", def: "100, 85, 38, 18", desc: "Layer strength from 0 to 100. Bright stars have apparent magnitude below 6." },
    { name: "glow, rays", type: "option", def: "88, 90", desc: "Brightness of the halos and the fine rays around the brightest stars, each from 0 to 100." },
    { name: "twinkle, drift", type: "option", def: "85, 55", desc: "Variation in each halo and movement through the sky from 0 to 100." },
    { name: "playing", type: "option", def: "true", desc: "Pass false for a still background." },
  ],
  responsive: ["The map fills the host and crops from the center. SVG keeps star edges sharp at any resolution."],
  motion: [
    "On touchscreens and in small backgrounds, nearby stars and dust move in groups. Up to twelve bright stars twinkle independently.",
    "Movement pauses offscreen or when the tab is hidden. Reduced motion keeps all layers still.",
  ],
  a11y: ["The background ignores pointer input and is hidden from assistive technology. Keep foreground content in a positioned sibling above it."],
  notes: [
    "The catalog contains 41,411 stars from <a href=\"https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=V/137D\">XHIP</a>, via <a href=\"https://github.com/ofrohn/d3-celestial\">D3-Celestial</a>. North is up and east is left.",
    "Stars shine white on black. The glow, rays and drifting dust are simulated.",
    "Galaxies are faint marks at the positions of M31, M32, M33 and M110. Set dust, galaxies, twinkle and drift to zero for catalog stars alone.",
  ],
  related: ["rain", "globe", "ornaments"],
};
