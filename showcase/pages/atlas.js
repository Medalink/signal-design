import { mountAtlas } from "../../src/js/atlas.js";
import { mountLibrary } from "../library.js";
import { manuscript } from "./atlas-manuscript.js";
import { arabicManuscript, arabicStrings } from "./atlas-arabic.js";
import { bibleSpec } from "./atlas-bible-data.js";

mountLibrary();

const bibleRoot = document.querySelector("#atlas-bible .sd-atlas");
const libraryRoot = document.querySelector("#atlas-library .sd-atlas");
const library = mountAtlas(libraryRoot, manuscript);
const arabicRoot = document.querySelector("#atlas-arabic .sd-atlas");
const arabic = mountAtlas(arabicRoot, arabicManuscript, { locale: "ar-EG", strings: arabicStrings });
const bible = mountAtlas(bibleRoot, await bibleSpec());
window.sdAtlasDemo = { bibleRoot, bible, libraryRoot, library, arabicRoot, arabic };
