import { mountLibrary } from "../library.js";
import { mountTreeDemo } from "../tree-demo.js";

mountLibrary();

for (const sample of document.querySelectorAll('.demo-block [role="tree"]')) mountTreeDemo(sample);
