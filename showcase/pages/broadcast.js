import { mountStream } from "../../src/js/index.js";
import { mountLibrary } from "../library.js";

mountLibrary();

const NAMES = ["lumen_fox", "graywave", "kitebox", "ostrander", "tidepool"];
let n = 0;

for (const [sceneId, fireId] of [["broadcast-scene-start", "broadcast-scene-fire"], ["broadcast-scene-game", "broadcast-overlay-fire"]]) {
  const stream = mountStream(document.getElementById(sceneId), { hold: 2600 });
  document.getElementById(fireId).addEventListener("click", (event) => {
    const button = event.target.closest("[data-fire]");
    if (button) stream.alert({ kind: button.dataset.fire, name: NAMES[n++ % NAMES.length] });
  });
}
