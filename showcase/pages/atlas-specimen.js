import { mountAtlas } from "../../src/js/atlas.js";
import { mountLibrary } from "../library.js";
import { manuscript } from "./atlas-manuscript.js";

mountLibrary();

const root = document.querySelector("[data-atlas-view]");
mountAtlas(root, manuscript, { views: [root.dataset.atlasView] });
