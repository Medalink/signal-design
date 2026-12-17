export default {
  intro: "Find a passage, compare where names and themes occur, and follow links between passages.",
  when: [
    "Explore a book, a manuscript or a collection whose reading order matters.",
    "Compare recurring phrases and inspect the evidence behind a connection.",
  ],
  notWhen: [
    "Use a table for a short list of references or a ranked list of search results.",
    "Use a manuscript for uninterrupted reading.",
  ],
  usage: `&lt;div id="book" data-chart-theme="spectrum"&gt;&lt;/div&gt;
&lt;script type="module"&gt;
  import { mountAtlas } from "signal-design/atlas";
  const atlas = mountAtlas(document.querySelector("#book"), {
    title: "Field notes",
    sections: [{ id: "spring", title: "Spring", units: [
      { id: "a", text: "Swifts returned on the seventh." },
      { id: "b", text: "The swifts nested under the eaves." }
    ] }],
    layers: [{ id: "birds", label: "Swifts", hits: [
      { sectionId: "spring", position: 0, term: "swifts" },
      { sectionId: "spring", position: 1, term: "swifts" }
    ] }],
    links: { from: [0], to: [1], weight: [3] }
  }, { view: "wall", views: ["wall", "arcs"] });
&lt;/script&gt;`,
  api: [
    { name: "mountAtlas(root, spec, options)", type: "function", desc: "Mounts one explorer. Specify a label or starting preset id in options. getAtlas(root) returns the controller." },
    { name: "view, views, setView(id)", type: "function", desc: "Set the initial view and the ordered choices. A single choice hides the picker. Switching preserves the selection, search, layers and each camera. Choose wall, arcs, bundle, ring, matrix, shelf, constellation, flow, reader or heat." },
    { name: "groups, division", type: "property", desc: "Set section.group for color and section.division for a higher-level label. Supply groups as an ordered list of id, label and optional tone. Otherwise the first occurrence sets the order." },
    { name: "sections", type: "property", desc: "Ordered sections with unique ids, titles and units. Empty sections occupy no global unit positions. Each unit has an id and optional chapter, label, reference and text. For lazy reading, pass unitCount and chapterBreaks." },
    { name: "resolveText(sectionId, position)", type: "function", desc: "Return passage text, null for the reference, or { status: message } for a final interface message. Promises work too. Search and highlighting skip messages. For translated messages, read the current language in the resolver and switch it before calling setLanguage, or pass a new resolver to update." },
    { name: "layers", type: "property", desc: "Give each layer an id, label, chart slot (1–6) or tone, and hits or spans. Positions are zero-based within a section. Span ends are inclusive. A unitId overrides position." },
    { name: "links", type: "property", desc: "Connect from and to points by sectionId and position. Give the link an id, kind, optional weight, predicate and layerId. For a large corpus, pass an AtlasLinkTable with parallel from and to columns of global unit indices (Int32Array or number[]), optional weight (Float32Array or number[]) and a shared kind. Global indices start at zero in section order." },
    { name: "applyPreset(id, duration)", type: "function", desc: "Apply activeLayers, showLinks, linkKinds, sweep and view from a named preset." },
    { name: "setLayers(ids), setShowLinks(on), setSearch(query)", type: "function", desc: "Filter the display. Search covers supplied text and any passages already loaded by resolveText. Press Enter to read the first match." },
    { name: "flyTo(view, { duration }), zoomBy(factor, x, y), reset()", type: "function", desc: "Use mode overview or read. A reading view takes sectionId, position and zoom. Zoom ranges from 1 to 24. Reset fits the corpus." },
    { name: "select(point), sweep(), getState()", type: "function", desc: "Select a unit by location, a section by sectionId, a block by index or a hit, span or link by type and id. Pass null to clear. Replay a scan or inspect camera, filters, selection and sweep progress." },
    { name: "update(spec), destroy()", type: "function", desc: "Replace the corpus or disconnect the observer and listeners and remove the controls." },
    { name: "sd:atlas-select, sd:atlas-view, sd:atlas-filter, sd:atlas-viewmode", type: "event", desc: "Each event includes view. The select event carries { view, selection }, with null for a cleared selection. React Atlas exposes the controller through ref and accepts spec, view, views, label, preset, chartTheme, onSelect, onView, onFilter and onViewMode." },
  ],
  keyboard: [
    ["Arrow keys", "Move the selection or pan a zoomed view."], ["+ / = / −", "Zoom in or out."], ["0", "Fit the entire corpus."],
    ["Enter", "Select at the centre of the canvas."], ["Escape", "Clear the selection."],
  ],
  a11y: ["The focusable canvas has an application role. The reading panel lists eight linked passages at a time, ordered by weight. Select Show more to reach the rest."],
  motion: ["Reduced motion makes scans and camera transitions instant. A hidden or off-screen canvas stops drawing."],
  responsive: ["Drag to pan, pinch or wheel to zoom, and double-click to switch between reading and overview."],
  notes: ["The showcase loads the public-domain King James Version from a local copy of the thiagobodruk/bible English KJV text. <a href='https://www.openbible.info/labs/cross-references/'>OpenBible.info cross references, CC BY 4.0</a>. The example uses the first verse of each target and ranks links by votes. Consumers supply their own corpus."],
  related: ["globe", "charts", "machine"],
};
