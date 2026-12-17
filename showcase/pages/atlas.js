import { mountAtlas } from "../../src/js/atlas.js";
import { mountLibrary } from "../library.js";
import { manuscript } from "./atlas-manuscript.js";
import { bibleSpec } from "./atlas-bible-data.js";

mountLibrary();

const bibleRoot = document.querySelector("#atlas-bible .sd-atlas");
const libraryRoot = document.querySelector("#atlas-library .sd-atlas");
const library = mountAtlas(libraryRoot, manuscript);
const bible = mountAtlas(bibleRoot, await bibleSpec());
window.sdAtlasDemo = { bibleRoot, bible, libraryRoot, library };
