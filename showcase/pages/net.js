import { mountNet } from "../../src/js/index.js";
import { mountLibrary } from "../library.js";

mountLibrary();

let seed = 7;
const net = mountNet(document.getElementById("demo-net"), { layers: [4, 6, 6, 3], seed });
document.getElementById("demo-net-pass").addEventListener("click", () => net.pass());
document.getElementById("demo-net-seed").addEventListener("click", () => net.set({ seed: (seed += 1) }));
