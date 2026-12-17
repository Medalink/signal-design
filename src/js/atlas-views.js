import { atlasLabels } from "./atlas-labels.js";
import { wallView } from "./atlas-view-wall.js";
import { arcsView } from "./atlas-view-arcs.js";
import { bundleView } from "./atlas-view-bundle.js";
import { ringView } from "./atlas-view-ring.js";
import { matrixView } from "./atlas-view-matrix.js";
import { shelfView } from "./atlas-view-shelf.js";
import { constellationView } from "./atlas-view-constellation.js";
import { flowView } from "./atlas-view-flow.js";
import { readerView } from "./atlas-view-reader.js";
import { heatView } from "./atlas-view-heat.js";

export const atlasViews = [
  wallView, arcsView, bundleView, ringView, matrixView,
  shelfView, constellationView, flowView, readerView, heatView,
].map(view => ({ ...view, label: atlasLabels[view.id] }));
