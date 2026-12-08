import { mountLibrary } from "../library.js";
import { mountInspector } from "../../src/js/dev.js";

mountLibrary();

document.getElementById("demo-dev-inspector-toggle").addEventListener("click", () => mountInspector().toggle());
