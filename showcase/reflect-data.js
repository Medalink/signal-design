export const VIDEO = { name: "tidal-notes-02.mp4", duration: 205.8, sttSeconds: 1.9 };

/**
 * One entry per paragraph, starting at `t` seconds. A word may end in a marker:
 * [58] is a confidence percent, [41>turbine] adds what a second model heard, and
 * [88<Marlow] says an automatic fix replaced "Marlow".
 */
export const PARAGRAPHS = [
  { t: 4.0, text: "Welcome back to Field Notes on Tidal Energy. I'm Marguerite Ellison, and today we are looking at Marlowe[88<Marlow] Strait, where the tide turns every twelve hours and each turban[41>turbine] catches the flow for nearly[71] an hour." },
  { t: 22.0, text: "Before we measure anything, we need the gauge. The harbour[63>harbor] office keeps a gauge[58] at the end of the quay, and its readings are the only honest record we have of how high the water climbs and how fast it falls." },
  { t: 40.5, text: "A tide table looks like a list of times and heights, but it hides two rhythms. Spring tides come when the sun and moon pull together, and neap[54>nip] tides come when they pull apart. The difference can double the flow past a turban[47>turbine]." },
  { t: 60.0, text: "In the Strait gauge records for last year, the fastest ebb was recorded[69] at three point two metres per second. That is quick enough to move a small boat sideways, and it is the figure every siting study starts from." },
  { t: 78.5, text: "So where does a turban[44>turbine] go? Not in the fastest water, which is rough on blades, but just beside it, where the flow is steady for six hours at a time. We call that the shoulder[62] of the channel." },
  { t: 97.0, text: "Our team at the Harbor[90<Harbour] Light Institute fitted three test frames on the shoulder in March. The first frame was lost to a storm, the second survived, and the third taught us more about cable wear than any paper had." },
  { t: 116.0, text: "Over eleven weeks the survivor turned for four hundred and ten hours and delivered a steady output. The tide tables predicted its best days to within a day, which is why we trust them for planning." },
  { t: 135.0, text: "There were surprises. Kelp[49>help] wrapped the leading edge twice, and a seal took a liking to the support frame. Neither stopped the blades, but both showed up as dips in the output curve, small and easy to miss." },
  { t: 154.0, text: "I get asked whether this scales[66]. It does, slowly. A strait like this one can host a row of frames, but each needs its own cable and its own maintenance window, and those windows depend on the neap tides." },
  { t: 172.0, text: "If you want the full gauge record, it is published in the Strait Flow Study by Ellison and Park[57>Parks], and the tide tables are in the Tidal Atlas, third edition, page forty one. Both links are on screen now." },
  { t: 190.5, text: "Thanks for watching. Next time we look at what happens to a frame at the end of its life. I'm Marguerite Ellison, and this has been Field Notes on Tidal Energy." },
];

export const CHAPTERS = [
  { t: 4.0, title: "Opening" },
  { t: 40.5, title: "Reading the tide tables" },
  { t: 78.5, title: "Siting a turbine" },
  { t: 116.0, title: "What the data showed" },
  { t: 154.0, title: "Questions" },
  { t: 190.5, title: "Closing" },
];

/** Text as the OCR read it: capitals and all. */
export const SLATES = [
  { t: 0.8, lines: ["FIELD NOTES ON TIDAL ENERGY", "PART 2"] },
  { t: 6.0, lines: ["MARGUERITE ELLISON", "HARBOR LIGHT INSTITUTE"] },
  { t: 78.6, lines: ["MARLOWE STRAIT GAUGE", "SPRING AND NEAP"] },
  { t: 176.0, lines: ["HARBORLIGHT.EXAMPLE", "555-0142"] },
  { t: 196.0, lines: ["COASTLINE LEARNING NETWORK"] },
];

export const REFERENCES = [
  { t: 80.0, reference: "Marine Energy Handbook, ch. 4", source: "lower_third" },
  { t: 176.2, reference: "Strait Flow Study, Ellison and Park (2019)", source: "transcript" },
  { t: 183.0, reference: "Tidal Atlas, 3rd ed., p. 41", source: "transcript" },
  { t: 184.0, reference: "Strait Flow Study, Ellison and Park (2019)", source: "slide" },
];

export const GLOSSARY = ["Ellison", "Marlowe", "Harbor", "Light", "Institute", "Strait", "Coastline", "turbine", "neap"];

export const CATALOG = [
  ["Series", "Field Notes on Tidal Energy (Pt 2)"],
  ["Program", "Program 14"],
  ["Speaker", "Marguerite Ellison"],
  ["Organization", "Harbor Light Institute"],
  ["Network", "Coastline Learning Network"],
  ["Websites", ["harborlight.example", "tidenotes.example"]],
  ["Email", "desk@harborlight.example"],
  ["Address", "100 Example Quay, Marlow Bay"],
  ["Phones", ["Studio: 555-0142"]],
  ["Copyright", "© 2019 Harbor Light Institute"],
];

export const QC = [
  ["Video", "1280 × 720 · H.264 · 29.97 fps"],
  ["Audio", "AAC · 48 kHz · Stereo"],
  ["File size", "0.31 GB (MP4)"],
  ["Embedded CC", "None detected"],
  ["Loudness", "−19.2 dB avg · −2.1 dB peak · no clipping"],
  ["Stream QC", "Clean"],
  ["Speech", "148 WPM · 91% speech"],
];
