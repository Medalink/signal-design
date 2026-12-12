import { mountLibrary } from "../library.js";
import { mountToolbar } from "../toolbar-demo.js";

mountLibrary();
for (const bar of document.querySelectorAll(".demo-block .sd-toolbar")) mountToolbar(bar);
