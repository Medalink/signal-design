export default {
  when: [
    "HUD navigation over a live encounter or open world: square topographic minimap, bearing compass, draggable fog-veiled world map, world-anchored objective markers, quest tracker and zone arrival text.",
  ],
  notWhen: [
    "Geographic real-world data maps with street tiles or latitude/longitude projections (see Globe and Atlas).",
    "Annotated static screenshots with pinned comments (see Pinmap).",
  ],
  usage: "&lt;div class=\"sd-game-minimap\"&gt;\n  &lt;div class=\"sd-game-minimap-stage\"&gt;\n    &lt;canvas class=\"sd-game-minimap-canvas\"&gt;&lt;/canvas&gt;\n    &lt;span class=\"sd-game-minimap-north\" aria-hidden=\"true\"&gt;N&lt;/span&gt;\n  &lt;/div&gt;\n  &lt;div class=\"sd-game-minimap-meta\"&gt;\n    &lt;span class=\"sd-game-minimap-zone\"&gt;The Sunken Bellfoundry&lt;/span&gt;\n    &lt;span class=\"sd-game-minimap-coords\"&gt;0, -5&lt;/span&gt;\n    &lt;span class=\"sd-game-minimap-clock\"&gt;00:42&lt;/span&gt;\n  &lt;/div&gt;\n&lt;/div&gt;",
  api: [
    { name: "mountMinimap(canvas, options)", type: "function", desc: "Mounts a DPR-2 square topographic minimap with cached marching-squares terrain, arena overlay, telegraphs, blips, square pings, edge-clamped objective arrows and <code>getView()</code>." },
    { name: "renderCompass(el, data, now?)", type: "function", desc: "Updates a masked horizontal bearing tape, sliding objective diamonds, edge clamp and numeric heading/distance readout." },
    { name: "mountWorldMap(host, spec, options)", type: "function", desc: "Interactive procedural region map with <code>travelFrom()</code> minimap zoom-out, keyboard-focusable pins, animated <code>accent</code> routes, Track bar, LOD labels, pan/zoom and linked region list." },
    { name: "renderMarker(el, data, viewport)", type: "function", desc: "Positions a square world-anchored objective marker and clamps it to the viewport edge with a rotating directional arrow." },
    { name: "renderMarkers(layer, markers, viewport)", type: "function", desc: "Reconciles a layer of objective markers from a <code>&lt;template&gt;</code> by <code>data-key</code>." },
    { name: "renderTracker(host, quests, now, options?)", type: "function", desc: "Reconciles tracked quests, objectives and pinned map entries with live distance, untrack control (<code>onUntrack</code>), count pops, completion collapse and countdown timers." },
    { name: "showZone(el, zone)", type: "function", desc: "Displays a typographic zone arrival banner with hard text edge and sweeping hairline rule." },
    { name: "generateWorldSpec(seed)", type: "function", desc: "Builds seeded region polygons, discovery states and route polylines for <code>mountWorldMap</code>." },
  ],
  a11y: [
    "Every minimap and world map button exposes an explicit <code>aria-label</code> and <code>aria-pressed</code> where stateful.",
    "World map canvas stage supports keyboard panning (<code>Arrow</code> keys), zoom (<code>+</code>/<code>-</code>) and reset (<code>0</code>) with a visible focus ring.",
    "Zone banners announce with <code>role=\"status\" aria-live=\"polite\"</code>. Quest text wraps freely with no truncation.",
  ],
  motion: [
    "Minimap terrain is cached in an overscanned offscreen canvas so rotation and short walks blit in one call.",
    "Compass ticks and markers animate on <code>transform</code>. Quest objective completion sweeps a strikethrough then collapses via <code>grid-template-rows</code>.",
    "Reduced motion stops ping expansion, urgent pulsing, count pops and fog transitions while keeping data accurate.",
  ],
  related: ["game-rules", "game-bars", "game-actions"],
};
