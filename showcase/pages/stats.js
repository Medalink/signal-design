import { mountLibrary } from "../library.js";
import { mountTableSort } from "../sort-demo.js";
import sortSource from "../sort-demo.js?raw";
import { mountWorstData } from "../worst-case.js";

document.querySelector("#components-data [data-demo-js]").textContent =
  sortSource.replace(/^export /, "") + '\nmountTableSort(document.getElementById("project-stats"));';
mountLibrary();
mountTableSort(document.getElementById("project-stats"));
mountWorstData("stats");
